-- Active: 1792095639097@@127.0.0.1@5432@postgres
-- Zela — modelo relacional da TASK-03.
-- UUIDs são fornecidos pelo servidor da aplicação; não usar serial/identity.

CREATE TABLE usuarios (
  id uuid PRIMARY KEY,
  nome varchar(120) NOT NULL,
  email varchar(254) NOT NULL UNIQUE,
  senha_hash text NOT NULL,
  perfil varchar(16) NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT usuarios_nome_ck CHECK (char_length(btrim(nome)) BETWEEN 1 AND 120),
  CONSTRAINT usuarios_email_normalizado_ck CHECK (
    char_length(email) BETWEEN 1 AND 254
    AND email = lower(btrim(email))
  ),
  CONSTRAINT usuarios_senha_hash_ck CHECK (char_length(senha_hash) > 0),
  CONSTRAINT usuarios_perfil_ck CHECK (perfil IN ('solicitante', 'tecnico', 'administrador'))
);

CREATE TABLE tecnicos (
  usuario_id uuid PRIMARY KEY,
  disponivel boolean NOT NULL DEFAULT false,
  CONSTRAINT tecnicos_usuario_fk
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT
);

CREATE TABLE locais (
  id uuid PRIMARY KEY,
  nome varchar(120) NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  CONSTRAINT locais_nome_ck CHECK (char_length(btrim(nome)) BETWEEN 1 AND 120)
);

CREATE TABLE categorias (
  id uuid PRIMARY KEY,
  nome varchar(120) NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  CONSTRAINT categorias_nome_ck CHECK (char_length(btrim(nome)) BETWEEN 1 AND 120)
);

CREATE TABLE tecnico_categorias (
  tecnico_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  PRIMARY KEY (tecnico_id, categoria_id),
  CONSTRAINT tecnico_categorias_tecnico_fk
    FOREIGN KEY (tecnico_id) REFERENCES tecnicos (usuario_id) ON DELETE RESTRICT,
  CONSTRAINT tecnico_categorias_categoria_fk
    FOREIGN KEY (categoria_id) REFERENCES categorias (id) ON DELETE RESTRICT
);

CREATE TABLE chamados (
  id uuid PRIMARY KEY,
  solicitante_id uuid NOT NULL,
  local_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  titulo varchar(150) NOT NULL,
  descricao text NOT NULL,
  estado varchar(16) NOT NULL DEFAULT 'aberto',
  aberto_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  nota_conclusao text,
  concluido_em timestamptz,
  CONSTRAINT chamados_solicitante_fk
    FOREIGN KEY (solicitante_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT chamados_local_fk
    FOREIGN KEY (local_id) REFERENCES locais (id) ON DELETE RESTRICT,
  CONSTRAINT chamados_categoria_fk
    FOREIGN KEY (categoria_id) REFERENCES categorias (id) ON DELETE RESTRICT,
  CONSTRAINT chamados_titulo_ck CHECK (char_length(btrim(titulo)) BETWEEN 1 AND 150),
  CONSTRAINT chamados_descricao_ck CHECK (char_length(btrim(descricao)) BETWEEN 1 AND 5000),
  CONSTRAINT chamados_estado_ck CHECK (estado IN ('aberto', 'em_atendimento', 'concluido')),
  CONSTRAINT chamados_conclusao_ck CHECK (
    (estado = 'concluido' AND nota_conclusao IS NOT NULL AND concluido_em IS NOT NULL)
    OR
    (estado <> 'concluido' AND nota_conclusao IS NULL AND concluido_em IS NULL)
  ),
  CONSTRAINT chamados_nota_conclusao_ck CHECK (
    nota_conclusao IS NULL
    OR char_length(btrim(nota_conclusao)) BETWEEN 1 AND 5000
  )
);

CREATE TABLE atribuicoes_vigentes (
  chamado_id uuid NOT NULL,
  tecnico_id uuid NOT NULL,
  papel varchar(12) NOT NULL,
  atribuido_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (chamado_id, tecnico_id),
  CONSTRAINT atribuicoes_chamado_fk
    FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE RESTRICT,
  CONSTRAINT atribuicoes_tecnico_fk
    FOREIGN KEY (tecnico_id) REFERENCES tecnicos (usuario_id) ON DELETE RESTRICT,
  CONSTRAINT atribuicoes_papel_ck CHECK (papel IN ('principal', 'colaborador'))
);

CREATE UNIQUE INDEX uq_atribuicoes_principal_por_chamado
  ON atribuicoes_vigentes (chamado_id)
  WHERE papel = 'principal';

CREATE TABLE comentarios (
  id uuid PRIMARY KEY,
  chamado_id uuid NOT NULL,
  autor_id uuid NOT NULL,
  conteudo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT comentarios_chamado_fk
    FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE RESTRICT,
  CONSTRAINT comentarios_autor_fk
    FOREIGN KEY (autor_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT comentarios_conteudo_ck CHECK (char_length(btrim(conteudo)) BETWEEN 1 AND 2000)
);

CREATE TABLE anexos (
  id uuid PRIMARY KEY,
  chamado_id uuid NOT NULL,
  finalidade varchar(12) NOT NULL,
  tipo_midia varchar(16) NOT NULL,
  conteudo bytea NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT anexos_chamado_fk
    FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE RESTRICT,
  CONSTRAINT anexos_finalidade_uq UNIQUE (chamado_id, finalidade),
  CONSTRAINT anexos_finalidade_ck CHECK (finalidade IN ('abertura', 'conclusao')),
  CONSTRAINT anexos_tipo_midia_ck CHECK (tipo_midia IN ('image/jpeg', 'image/png')),
  CONSTRAINT anexos_tamanho_ck CHECK (octet_length(conteudo) BETWEEN 1 AND 5242880)
);

CREATE TABLE eventos_historico (
  id uuid PRIMARY KEY,
  chamado_id uuid NOT NULL,
  tipo varchar(20) NOT NULL,
  origem varchar(10) NOT NULL,
  autor_id uuid,
  tecnico_anterior_id uuid,
  tecnico_novo_id uuid,
  estado_anterior varchar(16),
  estado_novo varchar(16),
  ocorrido_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT eventos_chamado_fk
    FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE RESTRICT,
  CONSTRAINT eventos_autor_fk
    FOREIGN KEY (autor_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT eventos_tecnico_anterior_fk
    FOREIGN KEY (tecnico_anterior_id) REFERENCES tecnicos (usuario_id) ON DELETE RESTRICT,
  CONSTRAINT eventos_tecnico_novo_fk
    FOREIGN KEY (tecnico_novo_id) REFERENCES tecnicos (usuario_id) ON DELETE RESTRICT,
  CONSTRAINT eventos_tipo_ck CHECK (
    tipo IN ('inclusao_tecnico', 'remocao_tecnico', 'troca_principal', 'mudanca_estado')
  ),
  CONSTRAINT eventos_origem_ck CHECK (origem IN ('humana', 'automatica')),
  CONSTRAINT eventos_autoria_ck CHECK (
    (origem = 'humana' AND autor_id IS NOT NULL)
    OR
    (origem = 'automatica' AND autor_id IS NULL)
  ),
  CONSTRAINT eventos_estados_ck CHECK (
    (estado_anterior IS NULL OR estado_anterior IN ('aberto', 'em_atendimento', 'concluido'))
    AND
    (estado_novo IS NULL OR estado_novo IN ('aberto', 'em_atendimento', 'concluido'))
  ),
  CONSTRAINT eventos_detalhes_ck CHECK (
    (tipo = 'inclusao_tecnico'
      AND tecnico_novo_id IS NOT NULL
      AND tecnico_anterior_id IS NULL
      AND estado_anterior IS NULL
      AND estado_novo IS NULL)
    OR
    (tipo = 'remocao_tecnico'
      AND tecnico_anterior_id IS NOT NULL
      AND tecnico_novo_id IS NULL
      AND estado_anterior IS NULL
      AND estado_novo IS NULL)
    OR
    (tipo = 'troca_principal'
      AND (tecnico_anterior_id IS NOT NULL OR tecnico_novo_id IS NOT NULL)
      AND estado_anterior IS NULL
      AND estado_novo IS NULL)
    OR
    (tipo = 'mudanca_estado'
      AND tecnico_anterior_id IS NULL
      AND tecnico_novo_id IS NULL
      AND estado_anterior IS NOT NULL
      AND estado_novo IS NOT NULL
      AND estado_anterior <> estado_novo)
  )
);

CREATE TABLE sessoes (
  id uuid PRIMARY KEY,
  usuario_id uuid NOT NULL,
  token_hash bytea NOT NULL UNIQUE,
  criada_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_em timestamptz NOT NULL,
  revogada_em timestamptz,
  CONSTRAINT sessoes_usuario_fk
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT sessoes_token_hash_ck CHECK (octet_length(token_hash) > 0),
  CONSTRAINT sessoes_expiracao_ck CHECK (expira_em > criada_em),
  CONSTRAINT sessoes_revogacao_ck CHECK (revogada_em IS NULL OR revogada_em >= criada_em)
);

CREATE INDEX idx_tecnico_categorias_categoria ON tecnico_categorias (categoria_id);
CREATE INDEX idx_chamados_solicitante ON chamados (solicitante_id);
CREATE INDEX idx_chamados_local ON chamados (local_id);
CREATE INDEX idx_chamados_categoria ON chamados (categoria_id);
CREATE INDEX idx_chamados_estado ON chamados (estado);
CREATE INDEX idx_atribuicoes_tecnico ON atribuicoes_vigentes (tecnico_id);
CREATE INDEX idx_comentarios_chamado_criado ON comentarios (chamado_id, criado_em, id);
CREATE INDEX idx_anexos_chamado ON anexos (chamado_id);
CREATE INDEX idx_eventos_chamado_ocorrido ON eventos_historico (chamado_id, ocorrido_em, id);
CREATE INDEX idx_sessoes_usuario ON sessoes (usuario_id);
