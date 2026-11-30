const crypto = require('node:crypto');

const { pool: defaultPool } = require('../db/pool');
const { withSerializableRetry } = require('../db/transaction');
const { HttpError } = require('../http/errors');
const { sendData, sendPaginated } = require('../http/responses');
const { requireAuthentication, requireChamadoAccess, requireProfiles } = require('../auth/autorizacao');
const { parsePagination, validateRequiredString, validateUuid, validateEnum } = require('../http/validation');
const { parseMultipartRequest } = require('../http/multipart');

const STATES = ['aberto', 'em_atendimento', 'concluido'];

function invalidReference(field, message) {
  return new HttpError(422, 'REFERENCIA_INVALIDA', message, { field });
}

function invalidBodyError() {
  return new HttpError(422, 'CORPO_INVALIDO', 'Os dados do chamado são inválidos.');
}

function validateCreateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalidBodyError();
  if (Object.hasOwn(body, 'imagem')) {
    throw new HttpError(422, 'CAMPO_NAO_SUPORTADO', 'Imagens serão implementadas em uma etapa posterior.', { field: 'imagem' });
  }

  return {
    titulo: validateRequiredString(body.titulo, 'titulo', { maxLength: 150 }),
    descricao: validateRequiredString(body.descricao, 'descricao', { maxLength: 5000 }),
    local_id: validateUuid(body.local_id, 'local_id'),
    categoria_id: validateUuid(body.categoria_id, 'categoria_id'),
  };
}

function validateStateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados da mudança de estado são inválidos.');
  }

  const estado = validateEnum(body.estado, STATES, 'estado');
  let nota_conclusao = null;
  if (estado === 'concluido') {
    if (!Object.hasOwn(body, 'nota_conclusao')) {
      throw new HttpError(422, 'NOTA_CONCLUSAO_OBRIGATORIA', 'Informe a nota para concluir o chamado.', { field: 'nota_conclusao' });
    }
    nota_conclusao = validateRequiredString(body.nota_conclusao, 'nota_conclusao', { maxLength: 5000 });
  } else if (Object.hasOwn(body, 'nota_conclusao') && body.nota_conclusao !== null) {
    throw new HttpError(422, 'CAMPO_INVALIDO', 'O campo informado é inválido.', { field: 'nota_conclusao' });
  }

  return { estado, nota_conclusao };
}

function validateCommentInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados do comentário são inválidos.');
  }
  return {
    conteudo: validateRequiredString(body.conteudo, 'conteudo', { maxLength: 2000 }),
  };
}

function teamInputError(field) {
  return new HttpError(422, 'COMPOSICAO_EQUIPE_INVALIDA', 'A composição da equipe é inválida.', { field });
}

function validateTeamInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw teamInputError('corpo');
  if (!Number.isSafeInteger(body.equipe_versao) || body.equipe_versao < 0) throw teamInputError('equipe_versao');
  if (!(body.principal_id === null || typeof body.principal_id === 'string')) throw teamInputError('principal_id');
  const principal_id = body.principal_id === null ? null : validateUuid(body.principal_id, 'principal_id');
  if (!Array.isArray(body.colaborador_ids)) throw teamInputError('colaborador_ids');

  const colaborador_ids = body.colaborador_ids.map(id => validateUuid(id, 'colaborador_ids'));
  if (new Set(colaborador_ids).size !== colaborador_ids.length) throw teamInputError('colaborador_ids');
  if (principal_id && colaborador_ids.includes(principal_id)) throw teamInputError('colaborador_ids');
  if (!principal_id && colaborador_ids.length > 0) throw teamInputError('principal_id');

  return { equipe_versao: body.equipe_versao, principal_id, colaborador_ids };
}

function parseFilters(query) {
  const filters = {};
  if (query.estado !== undefined) {
    if (!STATES.includes(query.estado)) {
      throw new HttpError(422, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field: 'estado' });
    }
    filters.estado = query.estado;
  }
  if (query.local_id !== undefined) filters.local_id = validateUuid(query.local_id, 'local_id');
  if (query.categoria_id !== undefined) filters.categoria_id = validateUuid(query.categoria_id, 'categoria_id');
  return filters;
}

function publicAttachment(row, chamadoId) {
  return {
    id: row.id,
    finalidade: row.finalidade,
    tipo_midia: row.tipo_midia,
    url: `/api/v1/chamados/${chamadoId}/anexos/${row.id}`,
  };
}

function publicTeamMember(row) {
  return {
    tecnico: { id: row.tecnico_id, nome: row.tecnico_nome },
    papel: row.papel,
    atribuido_em: row.atribuido_em,
  };
}

async function queryChamadaDetails(database, chamadoId) {
  const result = await database.query(
    `SELECT c.id, c.titulo, c.descricao, c.estado, c.aberto_em,
            c.nota_conclusao, c.concluido_em,
            u.id AS solicitante_id, u.nome AS solicitante_nome,
            l.id AS local_id, l.nome AS local_nome, l.ativo AS local_ativo,
            cat.id AS categoria_id, cat.nome AS categoria_nome, cat.ativo AS categoria_ativo,
            (
              SELECT COUNT(*)::int
              FROM eventos_historico eh
              WHERE eh.chamado_id = c.id
                AND eh.tipo IN ('inclusao_tecnico', 'remocao_tecnico', 'troca_principal')
            ) AS equipe_versao,
            GREATEST(
              c.aberto_em,
              COALESCE((
                SELECT MAX(eh.ocorrido_em)
                FROM eventos_historico eh
                WHERE eh.chamado_id = c.id
              ), c.aberto_em)
            ) AS ultima_movimentacao_em
     FROM chamados c
     INNER JOIN usuarios u ON u.id = c.solicitante_id
     INNER JOIN locais l ON l.id = c.local_id
     INNER JOIN categorias cat ON cat.id = c.categoria_id
     WHERE c.id = $1`,
    [chamadoId],
  );
  if (result.rowCount !== 1) return null;

  const row = result.rows[0];
  const [team, attachments] = await Promise.all([
    database.query(
      `SELECT a.tecnico_id, tu.nome AS tecnico_nome, a.papel, a.atribuido_em
       FROM atribuicoes_vigentes a
       INNER JOIN tecnicos t ON t.usuario_id = a.tecnico_id
       INNER JOIN usuarios tu ON tu.id = t.usuario_id
       WHERE a.chamado_id = $1
       ORDER BY CASE WHEN a.papel = 'principal' THEN 0 ELSE 1 END, a.tecnico_id`,
      [chamadoId],
    ),
    database.query(
      `SELECT id, finalidade, tipo_midia
       FROM anexos
       WHERE chamado_id = $1
       ORDER BY finalidade, id`,
      [chamadoId],
    ),
  ]);

  return {
    id: row.id,
    titulo: row.titulo,
    descricao: row.descricao,
    estado: row.estado,
    solicitante: { id: row.solicitante_id, nome: row.solicitante_nome },
    local: { id: row.local_id, nome: row.local_nome, ativo: row.local_ativo },
    categoria: { id: row.categoria_id, nome: row.categoria_nome, ativo: row.categoria_ativo },
    equipe_versao: row.equipe_versao,
    equipe: team.rows.map(publicTeamMember),
    aberto_em: row.aberto_em,
    ultima_movimentacao_em: row.ultima_movimentacao_em,
    nota_conclusao: row.nota_conclusao,
    concluido_em: row.concluido_em,
    anexos: attachments.rows.map(attachment => publicAttachment(attachment, chamadoId)),
  };
}

async function queryCurrentTeam(database, chamadoId) {
  const result = await database.query(
    `SELECT a.tecnico_id, tu.nome AS tecnico_nome, a.papel, a.atribuido_em
     FROM atribuicoes_vigentes a
     INNER JOIN tecnicos t ON t.usuario_id = a.tecnico_id
     INNER JOIN usuarios tu ON tu.id = t.usuario_id
     WHERE a.chamado_id = $1
     ORDER BY CASE WHEN a.papel = 'principal' THEN 0 ELSE 1 END, a.tecnico_id`,
    [chamadoId],
  );
  return result.rows;
}

function sameTeamComposition(currentRows, desired) {
  const currentPrincipal = currentRows.find(row => row.papel === 'principal')?.tecnico_id || null;
  const currentCollaborators = currentRows
    .filter(row => row.papel === 'colaborador')
    .map(row => row.tecnico_id)
    .sort();
  return currentPrincipal === desired.principal_id
    && JSON.stringify(currentCollaborators) === JSON.stringify([...desired.colaborador_ids].sort());
}

async function currentTeamVersion(database, chamadoId) {
  const result = await database.query(
    `SELECT COUNT(*)::int AS equipe_versao
     FROM eventos_historico
     WHERE chamado_id = $1
       AND tipo IN ('inclusao_tecnico', 'remocao_tecnico', 'troca_principal')`,
    [chamadoId],
  );
  return result.rows[0].equipe_versao;
}

async function insertHistoryEvent(client, chamadoId, type, details = {}) {
  const {
    origin = 'humana',
    authorId = null,
    previousTechnicianId = null,
    newTechnicianId = null,
    previousState = null,
    newState = null,
  } = details;
  await client.query(
    `INSERT INTO eventos_historico
       (id, chamado_id, tipo, origem, autor_id, tecnico_anterior_id, tecnico_novo_id,
        estado_anterior, estado_novo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      crypto.randomUUID(), chamadoId, type, origin, authorId,
      previousTechnicianId, newTechnicianId, previousState, newState,
    ],
  );
}

async function updateChamadaTeam(input, chamadoId, user, options = {}) {
  const databasePool = options.pool || defaultPool;

  return withSerializableRetry(async client => {
    const chamadoResult = await client.query(
      `SELECT id, estado
       FROM chamados
       WHERE id = $1
       FOR UPDATE`,
      [chamadoId],
    );
    if (chamadoResult.rowCount !== 1) throw new HttpError(404, 'CHAMADO_NAO_ENCONTRADO', 'O chamado não foi encontrado.');

    const chamado = chamadoResult.rows[0];
    if (chamado.estado === 'concluido') {
      throw new HttpError(409, 'CHAMADO_NAO_EDITAVEL', 'A equipe não pode ser alterada neste estado.');
    }
    if (chamado.estado === 'em_atendimento' && input.principal_id === null) {
      throw new HttpError(409, 'EQUIPE_NAO_PODE_FICAR_VAZIA', 'Chamados em atendimento devem possuir equipe.');
    }

    const currentRows = await queryCurrentTeam(client, chamadoId);
    const currentVersion = await currentTeamVersion(client, chamadoId);
    if (sameTeamComposition(currentRows, input)) {
      return { equipe_versao: currentVersion, data: currentRows.map(publicTeamMember) };
    }
    if (input.equipe_versao !== currentVersion) {
      throw new HttpError(409, 'EQUIPE_DESATUALIZADA', 'A equipe do chamado foi alterada por outra operação.');
    }

    const desired = new Map();
    if (input.principal_id) desired.set(input.principal_id, 'principal');
    input.colaborador_ids.forEach(id => desired.set(id, 'colaborador'));

    if (desired.size > 0) {
      const technicians = await client.query(
        `SELECT id
         FROM usuarios
         WHERE perfil = 'tecnico'
           AND id = ANY($1::uuid[])`,
        [[...desired.keys()]],
      );
      if (technicians.rowCount !== desired.size) throw teamInputError('principal_id');
    }

    const current = new Map(currentRows.map(row => [row.tecnico_id, row.papel]));
    const currentPrincipal = currentRows.find(row => row.papel === 'principal')?.tecnico_id || null;
    const desiredPrincipal = input.principal_id;

    for (const technicianId of current.keys()) {
      if (!desired.has(technicianId)) {
        await client.query(
          'DELETE FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2',
          [chamadoId, technicianId],
        );
        await insertHistoryEvent(client, chamadoId, 'remocao_tecnico', {
          authorId: user.id,
          previousTechnicianId: technicianId,
        });
      }
    }

    if (currentPrincipal && currentPrincipal !== desiredPrincipal && desired.has(currentPrincipal)) {
      await client.query(
        `UPDATE atribuicoes_vigentes
         SET papel = 'colaborador'
         WHERE chamado_id = $1 AND tecnico_id = $2`,
        [chamadoId, currentPrincipal],
      );
    }

    if (currentPrincipal && currentPrincipal !== desiredPrincipal && desiredPrincipal) {
      await insertHistoryEvent(client, chamadoId, 'troca_principal', {
        authorId: user.id,
        previousTechnicianId: currentPrincipal,
        newTechnicianId: desiredPrincipal,
      });
    } else if (!currentPrincipal && desiredPrincipal) {
      // A primeira definição de principal é uma inclusão de técnico.
      // O registro de inclusão também incrementa equipe_versao.
    } else if (currentPrincipal && !desiredPrincipal) {
      await insertHistoryEvent(client, chamadoId, 'troca_principal', {
        authorId: user.id,
        previousTechnicianId: currentPrincipal,
      });
    }

    for (const [technicianId, role] of desired) {
      if (!current.has(technicianId)) {
        await client.query(
          `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
           VALUES ($1, $2, $3)`,
          [chamadoId, technicianId, role],
        );
        await insertHistoryEvent(client, chamadoId, 'inclusao_tecnico', {
          authorId: user.id,
          newTechnicianId: technicianId,
        });
      } else if (current.get(technicianId) !== role && technicianId === desiredPrincipal) {
        await client.query(
          `UPDATE atribuicoes_vigentes
           SET papel = 'principal'
           WHERE chamado_id = $1 AND tecnico_id = $2`,
          [chamadoId, technicianId],
        );
      }
    }

    const updatedRows = await queryCurrentTeam(client, chamadoId);
    return {
      equipe_versao: await currentTeamVersion(client, chamadoId),
      data: updatedRows.map(publicTeamMember),
    };
  }, { pool: databasePool, maxRetries: options.maxRetries });
}

async function updateChamadaState(input, chamadoId, user, options = {}) {
  const databasePool = options.pool || defaultPool;

  return withSerializableRetry(async client => {
    const chamadoResult = await client.query(
      `SELECT c.id, c.estado,
              EXISTS (
                SELECT 1 FROM atribuicoes_vigentes a
                WHERE a.chamado_id = c.id AND a.tecnico_id = $2
              ) AS tecnico_atribuido,
              EXISTS (
                SELECT 1 FROM atribuicoes_vigentes a
                WHERE a.chamado_id = c.id
                  AND a.tecnico_id = $2
                  AND a.papel = 'principal'
              ) AS principal_atual
       FROM chamados c
       WHERE c.id = $1
       FOR UPDATE` ,
      [chamadoId, user.id],
    );
    if (chamadoResult.rowCount !== 1) {
      throw new HttpError(404, 'CHAMADO_NAO_ENCONTRADO', 'O chamado não foi encontrado.');
    }

    const chamado = chamadoResult.rows[0];
    if (user.perfil !== 'tecnico') {
      throw new HttpError(403, 'PERFIL_SEM_PERMISSAO', 'O perfil não tem permissão para esta operação.');
    }
    if (!chamado.tecnico_atribuido) {
      throw new HttpError(404, 'CHAMADO_NAO_ENCONTRADO', 'O chamado não foi encontrado.');
    }
    if (!chamado.principal_atual) {
      throw new HttpError(403, 'PRINCIPAL_NECESSARIO', 'Somente o principal atual pode executar esta operação.');
    }

    const expectedState = chamado.estado === 'aberto' ? 'em_atendimento' : 'concluido';
    if (chamado.estado === 'concluido' || input.estado !== expectedState) {
      throw new HttpError(409, 'TRANSICAO_ESTADO_INVALIDA', 'A transição de estado solicitada não é permitida.');
    }

    if (input.estado === 'concluido') {
      await client.query(
        `UPDATE chamados
         SET estado = $2, nota_conclusao = $3, concluido_em = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [chamadoId, input.estado, input.nota_conclusao],
      );
    } else {
      await client.query(
        `UPDATE chamados
         SET estado = $2, nota_conclusao = NULL, concluido_em = NULL
         WHERE id = $1`,
        [chamadoId, input.estado],
      );
    }
    if (options.image) await insertAttachment(client, chamadoId, 'conclusao', options.image);
    await insertHistoryEvent(client, chamadoId, 'mudanca_estado', {
      authorId: user.id,
      previousState: chamado.estado,
      newState: input.estado,
    });

    return queryChamadaDetails(client, chamadoId);
  }, { pool: databasePool, maxRetries: options.maxRetries });
}

async function listChamadaHistory(databasePool, chamadoId, query = {}) {
  const { pagina, limite } = parsePagination(query);
  const count = await databasePool.query(
    'SELECT COUNT(*)::int AS total FROM eventos_historico WHERE chamado_id = $1',
    [chamadoId],
  );
  const result = await databasePool.query(
    `SELECT eh.id, eh.tipo, eh.origem, eh.autor_id, autor.nome AS autor_nome,
            eh.tecnico_anterior_id, anterior.nome AS tecnico_anterior_nome,
            eh.tecnico_novo_id, novo.nome AS tecnico_novo_nome,
            eh.estado_anterior, eh.estado_novo, eh.ocorrido_em
     FROM eventos_historico eh
     LEFT JOIN usuarios autor ON autor.id = eh.autor_id
     LEFT JOIN usuarios anterior ON anterior.id = eh.tecnico_anterior_id
     LEFT JOIN usuarios novo ON novo.id = eh.tecnico_novo_id
     WHERE eh.chamado_id = $1
     ORDER BY eh.ocorrido_em ASC, eh.id ASC
     LIMIT $2 OFFSET $3`,
    [chamadoId, limite, (pagina - 1) * limite],
  );

  const publicTechnician = (id, nome) => (id ? { id, nome } : null);
  const data = result.rows.map(row => ({
    id: row.id,
    tipo: row.tipo,
    origem: row.origem,
    autor: row.autor_id ? { id: row.autor_id, nome: row.autor_nome } : null,
    tecnico_anterior: publicTechnician(row.tecnico_anterior_id, row.tecnico_anterior_nome),
    tecnico_novo: publicTechnician(row.tecnico_novo_id, row.tecnico_novo_nome),
    estado_anterior: row.estado_anterior,
    estado_novo: row.estado_novo,
    ocorrido_em: row.ocorrido_em,
  }));

  return {
    data,
    paginacao: { pagina, limite, total: count.rows[0].total },
  };
}

async function createComentario(databasePool, chamadoId, user, input) {
  const result = await databasePool.query(
    `INSERT INTO comentarios (id, chamado_id, autor_id, conteudo)
     VALUES ($1, $2, $3, $4)
     RETURNING id, chamado_id, autor_id, conteudo, criado_em`,
    [crypto.randomUUID(), chamadoId, user.id, input.conteudo],
  );
  const row = result.rows[0];
  return {
    id: row.id,
    chamado_id: row.chamado_id,
    autor: { id: row.autor_id, nome: user.nome },
    conteudo: row.conteudo,
    criado_em: row.criado_em,
  };
}

async function insertAttachment(client, chamadoId, finalidade, image) {
  await client.query(
    `INSERT INTO anexos (id, chamado_id, finalidade, tipo_midia, conteudo)
     VALUES ($1, $2, $3, $4, $5)`,
    [crypto.randomUUID(), chamadoId, finalidade, image.tipo_midia, image.buffer],
  );
}

async function listComentarios(databasePool, chamadoId, query = {}) {
  const { pagina, limite } = parsePagination(query);
  const count = await databasePool.query(
    'SELECT COUNT(*)::int AS total FROM comentarios WHERE chamado_id = $1',
    [chamadoId],
  );
  const result = await databasePool.query(
    `SELECT c.id, c.chamado_id, c.autor_id, u.nome AS autor_nome, c.conteudo, c.criado_em
     FROM comentarios c
     INNER JOIN usuarios u ON u.id = c.autor_id
     WHERE c.chamado_id = $1
     ORDER BY c.criado_em ASC, c.id ASC
     LIMIT $2 OFFSET $3`,
    [chamadoId, limite, (pagina - 1) * limite],
  );
  return {
    data: result.rows.map(row => ({
      id: row.id,
      chamado_id: row.chamado_id,
      autor: { id: row.autor_id, nome: row.autor_nome },
      conteudo: row.conteudo,
      criado_em: row.criado_em,
    })),
    paginacao: { pagina, limite, total: count.rows[0].total },
  };
}

async function createChamada(input, user, options = {}) {
  const databasePool = options.pool || defaultPool;

  return withSerializableRetry(async client => {
    const chamadoId = crypto.randomUUID();
    const references = await client.query(
      `SELECT l.id AS local_id, l.nome AS local_nome, l.ativo AS local_ativo,
              cat.id AS categoria_id, cat.nome AS categoria_nome, cat.ativo AS categoria_ativo
       FROM locais l
       CROSS JOIN categorias cat
       WHERE l.id = $1 AND cat.id = $2`,
      [input.local_id, input.categoria_id],
    );
    if (references.rowCount !== 1) {
      const local = await client.query('SELECT ativo FROM locais WHERE id = $1', [input.local_id]);
      if (local.rowCount !== 1 || !local.rows[0].ativo) throw invalidReference('local_id', 'O local informado não existe ou está inativo.');
      throw invalidReference('categoria_id', 'A categoria informada não existe ou está inativa.');
    }
    const reference = references.rows[0];
    if (!reference.local_ativo) throw invalidReference('local_id', 'O local informado não existe ou está inativo.');
    if (!reference.categoria_ativo) throw invalidReference('categoria_id', 'A categoria informada não existe ou está inativa.');

    await client.query(
      `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao, estado)
       VALUES ($1, $2, $3, $4, $5, $6, 'aberto')`,
      [chamadoId, user.id, input.local_id, input.categoria_id, input.titulo, input.descricao],
    );
    if (options.image) await insertAttachment(client, chamadoId, 'abertura', options.image);

    // Serializa a distribuição por categoria para que aberturas concorrentes
    // recalcularem a carga sem escolherem o mesmo técnico indevidamente.
    await client.query('SELECT id FROM categorias WHERE id = $1 FOR UPDATE', [input.categoria_id]);
    const eligible = await client.query(
      `SELECT t.usuario_id AS tecnico_id,
              COUNT(DISTINCT CASE WHEN c.estado IN ('aberto', 'em_atendimento') THEN c.id END)::int AS carga,
              COUNT(DISTINCT av.chamado_id)::int AS atribuicoes_atuais,
              COUNT(DISTINCT eh.id)::int AS atribuicoes_historicas,
              MAX(COALESCE(av.atribuido_em, eh.ocorrido_em)) AS ultima_atribuicao
       FROM tecnicos t
       INNER JOIN tecnico_categorias tc ON tc.tecnico_id = t.usuario_id
       INNER JOIN categorias cat ON cat.id = tc.categoria_id AND cat.ativo = true
       LEFT JOIN atribuicoes_vigentes av ON av.tecnico_id = t.usuario_id
       LEFT JOIN chamados c ON c.id = av.chamado_id
       LEFT JOIN eventos_historico eh
         ON eh.tecnico_novo_id = t.usuario_id
        AND eh.tipo = 'inclusao_tecnico'
       WHERE t.disponivel = true
         AND tc.categoria_id = $1
       GROUP BY t.usuario_id
       ORDER BY carga ASC,
                CASE WHEN COUNT(DISTINCT av.chamado_id) + COUNT(DISTINCT eh.id) = 0 THEN 0 ELSE 1 END ASC,
                ultima_atribuicao ASC NULLS FIRST,
                t.usuario_id ASC
       LIMIT 1`,
      [input.categoria_id],
    );

    if (eligible.rowCount === 1) {
      const tecnicoId = eligible.rows[0].tecnico_id;
      await client.query(
        `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
         VALUES ($1, $2, 'principal')`,
        [chamadoId, tecnicoId],
      );
      await insertHistoryEvent(client, chamadoId, 'inclusao_tecnico', {
        origin: 'automatica',
        newTechnicianId: tecnicoId,
      });
    }

    return queryChamadaDetails(client, chamadoId);
  }, { pool: databasePool, maxRetries: options.maxRetries });
}

function accessibleWhere(user, filters, params) {
  const clauses = [];
  if (user.perfil === 'solicitante') {
    params.push(user.id);
    clauses.push(`c.solicitante_id = $${params.length}`);
  } else if (user.perfil === 'tecnico') {
    params.push(user.id);
    clauses.push(`EXISTS (
      SELECT 1 FROM atribuicoes_vigentes access_assignment
      WHERE access_assignment.chamado_id = c.id
        AND access_assignment.tecnico_id = $${params.length}
    )`);
  }
  if (filters.estado !== undefined) {
    params.push(filters.estado);
    clauses.push(`c.estado = $${params.length}`);
  }
  if (filters.local_id !== undefined) {
    params.push(filters.local_id);
    clauses.push(`c.local_id = $${params.length}`);
  }
  if (filters.categoria_id !== undefined) {
    params.push(filters.categoria_id);
    clauses.push(`c.categoria_id = $${params.length}`);
  }
  return clauses.length > 0 ? clauses.join(' AND ') : 'TRUE';
}

async function stateTotals(databasePool, filters) {
  const params = [];
  const where = accessibleWhere({ perfil: 'administrador' }, { ...filters, estado: undefined }, params);
  const result = await databasePool.query(
    `SELECT estado, COUNT(*)::int AS total
     FROM chamados c
     WHERE ${where}
     GROUP BY estado`,
    params,
  );
  const totals = { aberto: 0, em_atendimento: 0, concluido: 0 };
  result.rows.forEach(row => { totals[row.estado] = row.total; });
  return totals;
}

async function listChamados(req, options = {}) {
  const databasePool = options.pool || defaultPool;
  const filters = parseFilters(req.query);
  const { pagina, limite } = parsePagination(req.query);
  const params = [];
  const where = accessibleWhere(req.auth.user, filters, params);
  const count = await databasePool.query(`SELECT COUNT(*)::int AS total FROM chamados c WHERE ${where}`, params);
  const rows = await databasePool.query(
    `SELECT c.id
     FROM chamados c
     LEFT JOIN eventos_historico eh ON eh.chamado_id = c.id
     WHERE ${where}
     GROUP BY c.id, c.aberto_em
     ORDER BY GREATEST(c.aberto_em, COALESCE(MAX(eh.ocorrido_em), c.aberto_em)) DESC, c.id ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, (pagina - 1) * limite],
  );
  const data = await Promise.all(rows.rows.map(row => queryChamadaDetails(databasePool, row.id)));
  const response = {
    data,
    paginacao: { pagina, limite, total: count.rows[0].total },
  };
  if (req.auth.user.perfil === 'administrador') response.totais_por_estado = await stateTotals(databasePool, filters);
  return response;
}

function registerChamadaRoutes(router, options = {}) {
  const databasePool = options.pool || defaultPool;
  router.post('/chamados', requireProfiles('solicitante', { pool: databasePool }), async (req, res, next) => {
    try {
      const parsed = req.is('multipart/form-data')
        ? await parseMultipartRequest(req)
        : { fields: req.body, image: null };
      const chamada = await createChamada(validateCreateInput(parsed.fields), req.auth.user, {
        pool: databasePool,
        image: parsed.image,
      });
      sendData(res, chamada, 201, { Location: `/api/v1/chamados/${chamada.id}` });
    } catch (error) {
      next(error);
    }
  });

  router.get('/chamados', requireAuthentication({ pool: databasePool }), async (req, res, next) => {
    try {
      const response = await listChamados(req, { pool: databasePool });
      sendPaginated(res, response.data, response.paginacao, response.totais_por_estado ? { totais_por_estado: response.totais_por_estado } : {});
    } catch (error) {
      next(error);
    }
  });

  router.put('/chamados/:id/equipe', requireProfiles('administrador', { pool: databasePool }), async (req, res, next) => {
    try {
      const chamadoId = validateUuid(req.params.id, 'id');
      const result = await updateChamadaTeam(validateTeamInput(req.body), chamadoId, req.auth.user, { pool: databasePool });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.patch('/chamados/:id/estado', requireAuthentication({ pool: databasePool }), async (req, res, next) => {
    try {
      const chamadoId = validateUuid(req.params.id, 'id');
      const parsed = req.is('multipart/form-data')
        ? await parseMultipartRequest(req)
        : { fields: req.body, image: null };
      const chamada = await updateChamadaState(validateStateInput(parsed.fields), chamadoId, req.auth.user, {
        pool: databasePool,
        image: parsed.image,
      });
      sendData(res, chamada);
    } catch (error) {
      next(error);
    }
  });

  router.get('/chamados/:id/comentarios', requireChamadoAccess({ pool: databasePool }), async (req, res, next) => {
    try {
      const response = await listComentarios(databasePool, req.authorization.chamado.id, req.query);
      sendPaginated(res, response.data, response.paginacao);
    } catch (error) {
      next(error);
    }
  });

  router.post('/chamados/:id/comentarios', requireChamadoAccess({ pool: databasePool }), async (req, res, next) => {
    try {
      const comentario = await createComentario(
        databasePool,
        req.authorization.chamado.id,
        req.auth.user,
        validateCommentInput(req.body),
      );
      sendData(res, comentario, 201);
    } catch (error) {
      next(error);
    }
  });

  router.get('/chamados/:id/anexos/:anexo_id', requireChamadoAccess({ pool: databasePool }), async (req, res, next) => {
    try {
      const anexoId = validateUuid(req.params.anexo_id, 'anexo_id');
      const result = await databasePool.query(
        `SELECT tipo_midia, conteudo
         FROM anexos
         WHERE id = $1 AND chamado_id = $2`,
        [anexoId, req.authorization.chamado.id],
      );
      if (result.rowCount !== 1) throw new HttpError(404, 'ANEXO_NAO_ENCONTRADO', 'O anexo não foi encontrado.');
      res.set('Content-Type', result.rows[0].tipo_midia);
      res.status(200).send(result.rows[0].conteudo);
    } catch (error) {
      next(error);
    }
  });

  router.get('/chamados/:id/historico', requireChamadoAccess({ pool: databasePool }), async (req, res, next) => {
    try {
      const chamadoId = req.authorization.chamado.id;
      const response = await listChamadaHistory(databasePool, chamadoId, req.query);
      sendPaginated(res, response.data, response.paginacao);
    } catch (error) {
      next(error);
    }
  });

  router.get('/chamados/:id', requireChamadoAccess({ pool: databasePool }), async (req, res, next) => {
    try {
      const chamada = await queryChamadaDetails(databasePool, req.authorization.chamado.id);
      if (!chamada) throw new HttpError(404, 'CHAMADO_NAO_ENCONTRADO', 'O chamado não foi encontrado.');
      sendData(res, chamada);
    } catch (error) {
      next(error);
    }
  });
}

module.exports = {
  createChamada,
  createComentario,
  insertAttachment,
  listChamados,
  listComentarios,
  parseMultipartRequest,
  parseFilters,
  queryChamadaDetails,
  insertHistoryEvent,
  listChamadaHistory,
  registerChamadaRoutes,
  sameTeamComposition,
  updateChamadaState,
  updateChamadaTeam,
  validateTeamInput,
  validateCreateInput,
  validateCommentInput,
  validateStateInput,
};
