---
aliases:
  - "Banco de Dados e API"
tags:
  - zela
  - documento-original
---

> [!info] Documento-fonte
> Transcrição em Markdown do documento enviado. Imagens foram extraídas para `anexos/`. As notas de trabalho em `02-Sistema/` e `03-Backend/` são derivadas e não alteram esta fonte.



| ![[fonte-2-figura-1.png]] | Poder Executivo Ministério da Educação Universidade Federal do Amazonas Instituto de Ciências Exatas e Tecnologia Curso de Engenharia de Software | ![[fonte-2-figura-2.png]] |
| :---: | :---: | :---: |

**Zela**

Sistema Web de Gestão de Chamados de Manutenção 

 

 

 

**Documentação técnica**

**MODELAGEM DO BANCO DE DADOS E ESPECIFICAÇÃO DA API**

Versão 1.1

  

 

 

**Data de Entrega:**

01/12/2026

 

**Integrantes:**

Alejjandro Martins

Dieglison Varejão

Itacoatiara – AM

# **SUMÁRIO**

**1\. INTRODUÇÃO**  
1.1 Contextualização do Projeto  
1.2 Objetivo do Documento  
1.3 Tecnologias Utilizadas

**2\. MODELAGEM CONCEITUAL DO BANCO DE DADOS**  
2.1 Identificação das Entidades  
2.2 Atributos das Entidades  
2.3 Relacionamentos e Cardinalidades  
2.4 Diagrama Entidade-Relacionamento (DER)

**3\. MODELAGEM LÓGICA DO BANCO DE DADOS**  
3.1 Modelo Relacional  
3.2 Definição das Tabelas e Colunas  
3.3 Chaves Primárias e Estrangeiras  
3.4 Restrições de Integridade  
3.5 Dicionário de Dados

**4\. ESPECIFICAÇÃO DA API REST**  
4.1 Visão Geral da API  
4.2 Padrões de Comunicação e Autenticação  
4.3 Mapa de Rotas da API  
4.4 Especificação dos Endpoints  
4.5 Estrutura das Requisições e Respostas  
4.6 Códigos de Status HTTP  
4.7 Controle de Acesso e Permissões

**5\. REGRAS DE INTEGRAÇÃO E CONSISTÊNCIA**  
5.1 Atribuição Automática de Chamados  
5.2 Gerenciamento dos Estados dos Chamados  
5.3 Armazenamento de Imagens e Anexos  
5.4 Registro de Histórico e Comentários

**6\. VALIDAÇÃO DA MODELAGEM E DA API**  
6.1 Verificação da Integridade dos Dados  
6.2 Testes dos Endpoints  
6.3 Rastreabilidade dos Requisitos

# **1\. INTRODUÇÃO**

## **1.1 Contextualização do Projeto**

O Zela é um sistema web para registrar, encaminhar e acompanhar chamados de manutenção da infraestrutura do campus. O solicitante informa a ocorrência. O sistema procura um técnico para assumir como responsável principal, e o administrador pode montar uma equipe de atendimento. A resolução fica registrada com nota de conclusão, histórico e, quando enviada, uma foto.

## **1.2 Objetivo do Documento**

Definir o modelo conceitual e lógico do banco, o contrato da API REST e os critérios para verificar a integridade e a rastreabilidade dos requisitos. A referência é o Plano de Gerenciamento do Escopo do Zela, versão 1.3. 

## **1.3 Tecnologias Utilizadas**

O frontend usa HTML5, CSS3 e JavaScript. O backend usa Node.js com Express e o PostgreSQL armazena os dados, as imagens e o histórico. A comunicação usa HTTP com JSON e, no envio de imagens, multipart/form-data. HTTPS é utilizado no ambiente publicado.

# **2\. MODELAGEM CONCEITUAL DO BANCO DE DADOS**

## **2.1 Identificação das Entidades**

| Entidade | Finalidade |
| :---- | :---- |
| Usuário | Conta do solicitante, técnico ou administrador. |
| Técnico | Especialização de Usuário com disponibilidade e categorias atendidas. |
| Local | Espaço do campus onde ocorreu o problema. |
| Categoria | Classificação da ocorrência e área de atendimento. |
| Chamado | Ocorrência e andamento do atendimento. |
| Atribuição Vigente | Participação de um técnico na equipe atual do chamado. |
| Comentário | Mensagem publicada em um chamado por usuário autorizado. |
| Anexo | Imagem da abertura ou da conclusão. |
| Evento de Histórico | Registro das alterações de equipe e de estado. |

## **2.2 Atributos das Entidades**

| Entidade | Atributos conceituais |
| :---- | :---- |
| Usuário | Identificador, nome, e-mail, hash da senha e perfil. |
| Técnico | Identidade herdada de Usuário e disponibilidade. |
| Local e Categoria | Identificador, nome e indicador de atividade. |
| Chamado | Identificador, título, descrição, estado, data de abertura, nota e data de conclusão. |
| Atribuição Vigente | Papel de principal ou colaborador e data de início do vínculo. |
| Comentário | Identificador, conteúdo e data de publicação. |
| Anexo | Identificador, finalidade, formato, imagem e data de criação. |
| Evento de Histórico | Identificador, tipo, origem e data. Conforme o tipo, registra técnicos envolvidos ou estados anterior e novo. |

## **2.3 Relacionamentos e Cardinalidades**

| Associação | Multiplicidade e regra |
| :---- | :---- |
| Usuário e Técnico | Cada técnico especializa um usuário. Apenas contas de perfil técnico possuem essa especialização. |
| Solicitante, Local e Categoria com Chamado | Cada chamado tem um solicitante, um local e uma categoria. Cada um deles pode estar associado a zero ou mais chamados. |
| Técnico e Categoria | Muitos para muitos. Um técnico pode atender zero ou mais categorias, e uma categoria pode ter zero ou mais técnicos. |
| Técnico e Chamado | Muitos para muitos via Atribuição Vigente. Cada vínculo une um técnico e um chamado. Uma equipe preenchida tem exatamente um principal e zero ou mais colaboradores. |
| Chamado e Comentário | Cada comentário pertence a um chamado e tem um usuário autor. Chamados e autores podem ter zero ou mais comentários. |
| Chamado e Anexo | Cada anexo pertence a um chamado. Um chamado tem até dois anexos, um por finalidade. |
| Chamado e Evento de Histórico | Cada evento pertence a um chamado. Um chamado pode ter zero ou mais eventos. |
| Usuário e Evento de Histórico | Cada evento tem um autor quando humano. Eventos automáticos têm autoria humana ausente. |
| Técnico e Evento de Histórico | Cada evento pode apontar um técnico anterior e um novo, conforme o tipo. Esses papéis permitem distinguir entradas, saídas e trocas de principal. |

## **2.4 Diagrama Entidade-Relacionamento (DER)**

O DER usa a notação de classes UML. As multiplicidades indicam a quantidade de instâncias no extremo de cada associação. A seta de generalização parte de Técnico e termina no triângulo vazio junto a Usuário. Todo Técnico é um Usuário e herda seus atributos. A distinção entre principal e colaborador pertence à atribuição.

Figura 1 – DER conceitual do Zela em UML

![Figura 1 – DER conceitual do Zela em UML. As associações e restrições estão descritas nas seções do documento.]image3

Fonte: elaboração própria (2026).

# **3\. MODELAGEM LÓGICA DO BANCO DE DADOS**

## **3.1 Modelo Relacional**

O modelo relacional converte a especialização de Técnico em uma chave compartilhada e as associações muitos para muitos em tabelas de vínculo. A tabela sessoes sustenta a autenticação revogável. Atributos de autorização ligados ao chamado são avaliados a partir da equipe vigente.

Figura 2 – Modelo relacional do banco do Zela

![Figura 2 – Modelo relacional do banco do Zela. As associações e restrições estão descritas nas seções do documento.]image4

Fonte: elaboração própria (2026). Cada chave estrangeira identifica sua tabela de destino.

## **3.2 Definição das Tabelas e Colunas**

Os identificadores próprios são UUID v4 gerados pelo servidor. O símbolo ? indica que a coluna aceita nulo. As demais colunas são obrigatórias. O tipo tstz na tabela corresponde a timestamptz.

| Tabela | Colunas e tipos PostgreSQL |
| :---- | :---- |
| usuarios | id uuid, nome varchar(120), email varchar(254), senha\_hash text, perfil varchar(16), criado\_em tstz |
| tecnicos | usuario\_id uuid, disponivel boolean |
| tecnico\_categorias | tecnico\_id uuid, categoria\_id uuid |
| locais | id uuid, nome varchar(120), ativo boolean |
| categorias | id uuid, nome varchar(120), ativo boolean |
| chamados | id uuid, solicitante\_id uuid, local\_id uuid, categoria\_id uuid, titulo varchar(150), descricao text, estado varchar(16), aberto\_em tstz, nota\_conclusao text?, concluido\_em tstz? |
| atribuicoes\_vigentes | chamado\_id uuid, tecnico\_id uuid, papel varchar(12), atribuido\_em tstz |
| comentarios | id uuid, chamado\_id uuid, autor\_id uuid, conteudo text, criado\_em tstz |
| anexos | id uuid, chamado\_id uuid, finalidade varchar(12), tipo\_midia varchar(16), conteudo bytea, criado\_em tstz |
| eventos\_historico | id uuid, chamado\_id uuid, tipo varchar(20), origem varchar(10), autor\_id uuid?, tecnico\_anterior\_id uuid?, tecnico\_novo\_id uuid?, estado\_anterior varchar(16)?, estado\_novo varchar(16)?, ocorrido\_em tstz |
| sessoes | id uuid, usuario\_id uuid, token\_hash bytea, criada\_em tstz, expira\_em tstz, revogada\_em tstz? |

## **3.3 Chaves Primárias e Estrangeiras**

| Tabela | Chave primária | Chaves estrangeiras |
| :---- | :---- | :---- |
| usuarios, locais e categorias | id | — |
| tecnicos | usuario\_id | usuario\_id → usuarios.id |
| tecnico\_categorias | tecnico\_id, categoria\_id | tecnico\_id → tecnicos.usuario\_id e categoria\_id → categorias.id |
| chamados | id | solicitante\_id → usuarios.id, local\_id → locais.id e categoria\_id → categorias.id |
| atribuicoes\_vigentes | chamado\_id, tecnico\_id | chamado\_id → chamados.id e tecnico\_id → tecnicos.usuario\_id |
| comentarios | id | chamado\_id → chamados.id e autor\_id → usuarios.id |
| anexos | id | chamado\_id → chamados.id |
| eventos\_historico | id | chamado\_id → chamados.id, autor\_id → usuarios.id e técnico anterior e novo → tecnicos.usuario\_id |
| sessoes | id | usuario\_id → usuarios.id |

## **3.4 Restrições de Integridade**

• **Identidade:** O e-mail normalizado e o token\_hash de sessão são únicos. A API cria usuário e registro técnico na mesma transação e valida o perfil de solicitante na abertura.  
• **Cadastros de referência:** A abertura exige local e categoria ativos. Chaves estrangeiras preservam os vínculos existentes e impedem a exclusão de cadastros vinculados. Uma categoria vinculada somente a especialidades pode ser excluída após a remoção desses vínculos.  
• **Equipe:** A chave composta impede vínculos duplicados. Um índice único parcial por chamado\_id onde papel \= 'principal' limita a equipe a um principal. A validação no serviço, sob bloqueio do chamado, exige um principal para equipes preenchidas e exige equipe em chamados em atendimento.  
• **Estado:** O banco verifica o domínio de estados e a presença de nota e data na conclusão. Ao iniciar ou concluir, o serviço valida o estado anterior e a autoria dentro da mesma transação. A nota e a data ficam nulas antes da conclusão.  
• **Anexos:** A combinação chamado\_id e finalidade é única. O serviço valida a imagem e associa sua finalidade à operação de abertura ou conclusão.  
• **Histórico:** O tipo determina os campos obrigatórios. Origem humana exige autor e origem automática exige autor nulo. Toda alteração de equipe ou estado é confirmada junto com os eventos correspondentes.

## **3.5 Dicionário de Dados**

| Campo ou domínio | Definição |
| :---- | :---- |
| usuarios.nome, locais.nome, categorias.nome | De 1 a 120 caracteres após remover espaços nas extremidades. |
| usuarios.email | Login de até 254 caracteres, armazenado em minúsculas e sem espaços nas extremidades. |
| usuarios.senha\_hash e perfil | Hash Argon2id da senha. Perfis solicitante, tecnico e administrador. |
| tecnicos.disponivel | Elegibilidade por disponibilidade para atribuição automática. Padrão false. |
| locais.ativo e categorias.ativo | Permissão de uso em novas aberturas. Padrão true. |
| chamados.titulo, descricao, nota\_conclusao | Título de 1 a 150 caracteres. Descrição e nota de 1 a 5.000 caracteres quando preenchidas. |
| chamados.estado | aberto, em\_atendimento ou concluido. Padrão aberto. |
| aberto\_em e concluido\_em | Instantes da abertura e da conclusão. |
| atribuicoes\_vigentes.papel e atribuido\_em | principal ou colaborador. A data é a do início do vínculo e permanece na troca de papel. |
| comentarios.conteudo | Mensagem de 1 a 2.000 caracteres após remover espaços nas extremidades. |
| anexos.finalidade, tipo\_midia e conteudo | abertura ou conclusao. Bytes de imagem JPEG ou PNG de até 5 MiB. |
| eventos\_historico.tipo e origem | inclusao\_tecnico, remocao\_tecnico, troca\_principal ou mudanca\_estado. Origem humana ou automatica. |
| eventos\_historico.autor\_id | Autor da ação humana. Nulo para ação automática. |
| tecnico\_anterior\_id e tecnico\_novo\_id | Técnico removido ou incluído, ou principal anterior e novo. Uma ponta pode ser nula na definição inicial ou remoção do principal. |
| estado\_anterior e estado\_novo | Estados registrados nos eventos de mudança de estado. |
| sessoes.token\_hash, expira\_em, revogada\_em | Hash do token, prazo de validade e instante de revogação. |
| ultima\_movimentacao\_em | Campo calculado. Usa a data mais recente entre a abertura e os eventos de histórico. |

# **4\. ESPECIFICAÇÃO DA API REST**

## **4.1 Visão Geral da API**

A API usa o prefixo /api/v1 e atende autenticação, cadastros, chamados, equipes, comentários, histórico e imagens. O servidor obtém perfil e identidade da sessão e verifica o vínculo com o chamado em cada requisição.

## **4.2 Padrões de Comunicação e Autenticação**

• **Transporte:** JSON em UTF-8 para dados. Abertura e conclusão também aceitam multipart/form-data. Downloads retornam bytes com o tipo de mídia da imagem.  
• **Sessão:** O login recebe e-mail e senha e devolve token opaco com validade de 8 horas. O cliente envia Authorization: Bearer \<token\>. O servidor consulta o hash do token e verifica validade e revogação. O logout revoga a sessão atual.  
• **Convenções:** UUIDs são transmitidos como texto. Datas usam ISO 8601 em UTC. Campos usam snake\_case. O {id} das rotas de chamado é o UUID do chamado, devolvido pela API ao abrir ou consultar a ocorrência.  
• **Paginação:** Página e limite têm padrões 1 e 20, com máximo de 100 itens por página. Chamados são ordenados por última movimentação decrescente. Comentários e histórico vão do mais antigo ao mais recente. O ID desempata.

## **4.3 Mapa de Rotas da API**

Todas as rotas são relativas a /api/v1. Os exemplos de integração estão na seção 4.5 e a autorização por endpoint está na seção 4.7.

| Recurso | Rotas |
| :---- | :---- |
| Conta e sessão | POST /auth/cadastro, POST /auth/login, GET /auth/me, POST /auth/logout |
| Técnicos | GET e POST /tecnicos, PATCH /tecnicos/{id} |
| Locais e categorias | GET e POST /locais e /categorias, PATCH e DELETE /locais/{id} e /categorias/{id} |
| Chamados | GET e POST /chamados, GET /chamados/{id} |
| Equipe e estado | PUT /chamados/{id}/equipe, PATCH /chamados/{id}/estado |
| Discussão e histórico | GET e POST /chamados/{id}/comentarios, GET /chamados/{id}/historico |
| Download | GET /chamados/{id}/anexos/{anexo\_id} |

## **4.4 Especificação dos Endpoints**

| Método e rota | Entrada e comportamento | Sucesso |
| :---- | :---- | :---- |
| POST /auth/cadastro | nome, email e senha. Cria solicitante. | 201, usuário |
| POST /auth/login | email e senha. Cria sessão após validar as credenciais. | 200, token, expira\_em e usuário |
| GET /auth/me | Usa a identidade da sessão. | 200, usuário |
| POST /auth/logout | Revoga a sessão apresentada. | 204 |
| GET /tecnicos | Filtros opcionais disponivel e categoria\_id. | 200, técnicos paginados |
| POST /tecnicos | nome, email, senha, disponivel e categoria\_ids. Aceita lista vazia. Novas especialidades exigem categorias ativas. | 201, técnico |
| PATCH /tecnicos/{id} | disponivel, categoria\_ids ou ambos. A lista enviada substitui a anterior. A configuração afeta atribuições automáticas futuras. | 200, técnico |
| GET /locais e /categorias | Lista ativos por padrão. Administrador pode usar ativo=false ou ativo=todos. | 200, cadastros paginados |
| POST /locais e /categorias | nome. Cria cadastro ativo. | 201, cadastro |
| PATCH /locais/{id} e /categorias/{id} | nome, ativo ou ambos. Permite reativar. | 200, cadastro |
| DELETE /locais/{id} e /categorias/{id} | Exclui cadastro sem vínculos. Vínculo existente gera 409\. | 204 |
| POST /chamados | titulo, descricao, local\_id, categoria\_id e imagem opcional. Cria aberto e tenta atribuir um principal. | 201, chamado |
| GET /chamados | Filtros estado, local\_id e categoria\_id. Para o administrador, os totais por estado consideram local e categoria antes do filtro de estado. Inclui equipe\_versao por chamado. | 200, chamados paginados |
| GET /chamados/{id} | Retorna ocorrência, equipe, conclusão e metadados das imagens. Inclui equipe\_versao. | 200, chamado |
| PUT /chamados/{id}/equipe | equipe\_versao, principal\_id e colaborador\_ids. Substitui a equipe conforme a seção 5.1. null e \[\] representam equipe vazia. | 200, equipe e equipe\_versao |
| PATCH /chamados/{id}/estado | estado. Para concluir, exige nota\_conclusao e aceita imagem. | 200, chamado |
| GET /chamados/{id}/comentarios | Lista comentários do chamado. | 200, comentários paginados |
| POST /chamados/{id}/comentarios | conteudo. O autor vem da sessão. | 201, comentário |
| GET /chamados/{id}/historico | Lista eventos com origem, autoria e detalhes da alteração. | 200, eventos paginados |
| GET /chamados/{id}/anexos/{anexo\_id} | Confere acesso ao chamado e vínculo do anexo. | 200, imagem |

## **4.5 Estrutura das Requisições e Respostas**

Os cadastros de solicitante e técnico aceitam senhas de 4 a 8 caracteres. Os limites dos demais campos constam no dicionário de dados. Em multipart/form-data, os campos de texto mantêm os nomes da versão JSON e o arquivo é recebido como imagem.  
Caso a conexão falhe e a confirmação seja desconhecida, a interface preserva os campos e permite consultar o chamado ou a lista de ocorrências antes de repetir o envio.  
Na tela de equipe, carregar os dados de GET /chamados/{id}, guardar equipe\_versao e exibir os papéis como Principal e Colaborador. Ao salvar, enviar a versão carregada junto com a composição completa. Em caso de EQUIPE\_DESATUALIZADA, manter o rascunho, buscar a equipe atual e exibir as diferenças para revisão. O administrador confirma a composição revisada antes de reenviar com a nova versão.  
Os pares abaixo usam UUIDs e tokens ilustrativos. Os exemplos acompanham o mesmo chamado, exceto a tentativa de conclusão sem nota, que pressupõe um chamado ainda em atendimento. Os trechos entre colchetes nos exemplos binários indicam onde entram os bytes do arquivo.  
**Autocadastro de solicitante**  
POST /api/v1/auth/cadastro HTTP/1.1  
Host: zela.example.com  
Content-Type: application/json

{  
  "nome": "Ana Souza",  
  "email": "ana@example.com",  
  "senha": "Zela42"  
}

HTTP/1.1 201 Created  
Content-Type: application/json

{  
  "data": {  
    "id": "00000000-0000-4000-8000-000000000001",  
    "nome": "Ana Souza",  
    "email": "ana@example.com",  
    "perfil": "solicitante"  
  }  
}

**Login do solicitante**  
POST /api/v1/auth/login HTTP/1.1  
Host: zela.example.com  
Content-Type: application/json

{  
  "email": "ana@example.com",  
  "senha": "Zela42"  
}

HTTP/1.1 200 OK  
Content-Type: application/json

{  
  "data": {  
    "token": "token-exemplo-solicitante",  
    "expira\_em": "2026-11-14T22:00:00Z",  
    "usuario": {  
      "id": "00000000-0000-4000-8000-000000000001",  
      "nome": "Ana Souza",  
      "email": "ana@example.com",  
      "perfil": "solicitante"  
    }  
  }  
}

**Abertura sem imagem, com atribuição automática**  
POST /api/v1/chamados HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-solicitante  
Content-Type: application/json

{  
  "titulo": "Luminária apagada",  
  "descricao": "A luminária próxima à porta não acende.",  
  "local\_id": "00000000-0000-4000-8000-000000000004",  
  "categoria\_id": "00000000-0000-4000-8000-000000000005"  
}

HTTP/1.1 201 Created  
Content-Type: application/json  
Location: /api/v1/chamados/00000000-0000-4000-8000-000000000006

{  
  "data": {  
    "id": "00000000-0000-4000-8000-000000000006",  
    "titulo": "Luminária apagada",  
    "descricao": "A luminária próxima à porta não acende.",  
    "estado": "aberto",  
    "solicitante": {  
      "id": "00000000-0000-4000-8000-000000000001",  
      "nome": "Ana Souza"  
    },  
    "local": {  
      "id": "00000000-0000-4000-8000-000000000004",  
      "nome": "Sala 309",  
      "ativo": true  
    },  
    "categoria": {  
      "id": "00000000-0000-4000-8000-000000000005",  
      "nome": "Elétrica",  
      "ativo": true  
    },  
    "equipe\_versao": 1,  
    "equipe": \[  
      {  
        "tecnico": {  
          "id": "00000000-0000-4000-8000-000000000002",  
          "nome": "João Lima"  
        },  
        "papel": "principal",  
        "atribuido\_em": "2026-11-14T14:00:00Z"  
      }  
    \],  
    "aberto\_em": "2026-11-14T14:00:00Z",  
    "ultima\_movimentacao\_em": "2026-11-14T14:00:00Z",  
    "nota\_conclusao": null,  
    "concluido\_em": null,  
    "anexos": \\  
  }  
}

**Consulta da fila pelo administrador**  
GET /api/v1/chamados?estado=aberto\&pagina=1\&limite=20 HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-admin

HTTP/1.1 200 OK  
Content-Type: application/json

{  
  "data": \[  
    {  
      "id": "00000000-0000-4000-8000-000000000006",  
      "titulo": "Luminária apagada",  
      "descricao": "A luminária próxima à porta não acende.",  
      "estado": "aberto",  
      "solicitante": {  
        "id": "00000000-0000-4000-8000-000000000001",  
        "nome": "Ana Souza"  
      },  
      "local": {  
        "id": "00000000-0000-4000-8000-000000000004",  
        "nome": "Sala 309",  
        "ativo": true  
      },  
      "categoria": {  
        "id": "00000000-0000-4000-8000-000000000005",  
        "nome": "Elétrica",  
        "ativo": true  
      },  
      "equipe\_versao": 1,  
      "equipe": \[  
        {  
          "tecnico": {  
            "id": "00000000-0000-4000-8000-000000000002",  
            "nome": "João Lima"  
          },  
          "papel": "principal",  
          "atribuido\_em": "2026-11-14T14:00:00Z"  
        }  
      \],  
      "aberto\_em": "2026-11-14T14:00:00Z",  
      "ultima\_movimentacao\_em": "2026-11-14T14:00:00Z",  
      "nota\_conclusao": null,  
      "concluido\_em": null,  
      "anexos": \\  
    }  
  \],  
  "paginacao": {  
    "pagina": 1,  
    "limite": 20,  
    "total": 1  
  },  
  "totais\_por\_estado": {  
    "aberto": 1,  
    "em\_atendimento": 0,  
    "concluido": 0  
  }  
}

**Inclusão de colaborador pelo administrador**  
PUT /api/v1/chamados/00000000-0000-4000-8000-000000000006/equipe HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-admin  
Content-Type: application/json

{  
  "equipe\_versao": 1,  
  "principal\_id": "00000000-0000-4000-8000-000000000002",  
  "colaborador\_ids": \  
    "00000000-0000-4000-8000-000000000003"  
  \  
}

HTTP/1.1 200 OK  
Content-Type: application/json

{  
  "equipe\_versao": 2,  
  "data": \  
    {  
      "tecnico": {  
        "id": "00000000-0000-4000-8000-000000000002",  
        "nome": "João Lima"  
      },  
      "papel": "principal",  
      "atribuido\_em": "2026-11-14T14:00:00Z"  
    },  
    {  
      "tecnico": {  
        "id": "00000000-0000-4000-8000-000000000003",  
        "nome": "Lia Costa"  
      },  
      "papel": "colaborador",  
      "atribuido\_em": "2026-11-14T15:00:00Z"  
    }  
  \  
}

**Início do atendimento pelo principal**  
PATCH /api/v1/chamados/00000000-0000-4000-8000-000000000006/estado HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-principal  
Content-Type: application/json

{  
  "estado": "em\_atendimento"  
}

HTTP/1.1 200 OK  
Content-Type: application/json

{  
  "data": {  
    "id": "00000000-0000-4000-8000-000000000006",  
    "titulo": "Luminária apagada",  
    "descricao": "A luminária próxima à porta não acende.",  
    "estado": "em\_atendimento",  
    "solicitante": {  
      "id": "00000000-0000-4000-8000-000000000001",  
      "nome": "Ana Souza"  
    },  
    "local": {  
      "id": "00000000-0000-4000-8000-000000000004",  
      "nome": "Sala 309",  
      "ativo": true  
    },  
    "categoria": {  
      "id": "00000000-0000-4000-8000-000000000005",  
      "nome": "Elétrica",  
      "ativo": true  
    },  
    "equipe\_versao": 2,  
    "equipe": \[  
      {  
        "tecnico": {  
          "id": "00000000-0000-4000-8000-000000000002",  
          "nome": "João Lima"  
        },  
        "papel": "principal",  
        "atribuido\_em": "2026-11-14T14:00:00Z"  
      },  
      {  
        "tecnico": {  
          "id": "00000000-0000-4000-8000-000000000003",  
          "nome": "Lia Costa"  
        },  
        "papel": "colaborador",  
        "atribuido\_em": "2026-11-14T15:00:00Z"  
      }  
    \],  
    "aberto\_em": "2026-11-14T14:00:00Z",  
    "ultima\_movimentacao\_em": "2026-11-14T15:00:00Z",  
    "nota\_conclusao": null,  
    "concluido\_em": null,  
    "anexos": \\  
  }  
}

**Conclusão com foto pelo principal**  
PATCH /api/v1/chamados/00000000-0000-4000-8000-000000000006/estado HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-principal  
Content-Type: multipart/form-data; boundary=zela-exemplo

\--zela-exemplo  
Content-Disposition: form-data; name="estado"

concluido  
\--zela-exemplo  
Content-Disposition: form-data; name="nota\_conclusao"

A luminária foi substituída e testada.  
\--zela-exemplo  
Content-Disposition: form-data; name="imagem"; filename="reparo.jpg"  
Content-Type: image/jpeg

\bytes JPEG de reparo.jpg\  
\--zela-exemplo--

HTTP/1.1 200 OK  
Content-Type: application/json

{  
  "data": {  
    "id": "00000000-0000-4000-8000-000000000006",  
    "titulo": "Luminária apagada",  
    "descricao": "A luminária próxima à porta não acende.",  
    "estado": "concluido",  
    "solicitante": {  
      "id": "00000000-0000-4000-8000-000000000001",  
      "nome": "Ana Souza"  
    },  
    "local": {  
      "id": "00000000-0000-4000-8000-000000000004",  
      "nome": "Sala 309",  
      "ativo": true  
    },  
    "categoria": {  
      "id": "00000000-0000-4000-8000-000000000005",  
      "nome": "Elétrica",  
      "ativo": true  
    },  
    "equipe\_versao": 2,  
    "equipe": \[  
      {  
        "tecnico": {  
          "id": "00000000-0000-4000-8000-000000000002",  
          "nome": "João Lima"  
        },  
        "papel": "principal",  
        "atribuido\_em": "2026-11-14T14:00:00Z"  
      },  
      {  
        "tecnico": {  
          "id": "00000000-0000-4000-8000-000000000003",  
          "nome": "Lia Costa"  
        },  
        "papel": "colaborador",  
        "atribuido\_em": "2026-11-14T15:00:00Z"  
      }  
    \],  
    "aberto\_em": "2026-11-14T14:00:00Z",  
    "ultima\_movimentacao\_em": "2026-11-14T16:00:00Z",  
    "nota\_conclusao": "A luminária foi substituída e testada.",  
    "concluido\_em": "2026-11-14T16:00:00Z",  
    "anexos": \  
      {  
        "id": "00000000-0000-4000-8000-000000000007",  
        "finalidade": "conclusao",  
        "tipo\_midia": "image/jpeg",  
        "url": "/api/v1/chamados/00000000-0000-4000-8000-000000000006/anexos/00000000-0000-4000-8000-000000000007"  
      }  
    \  
  }  
}

**Registro de comentário pelo solicitante**  
POST /api/v1/chamados/00000000-0000-4000-8000-000000000006/comentarios HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-solicitante  
Content-Type: application/json

{  
  "conteudo": "A iluminação voltou a funcionar."  
}

HTTP/1.1 201 Created  
Content-Type: application/json

{  
  "data": {  
    "id": "00000000-0000-4000-8000-000000000008",  
    "chamado\_id": "00000000-0000-4000-8000-000000000006",  
    "autor": {  
      "id": "00000000-0000-4000-8000-000000000001",  
      "nome": "Ana Souza"  
    },  
    "conteudo": "A iluminação voltou a funcionar.",  
    "criado\_em": "2026-11-14T16:10:00Z"  
  }  
}

**Download da imagem pelo solicitante**  
GET /api/v1/chamados/00000000-0000-4000-8000-000000000006/anexos/00000000-0000-4000-8000-000000000007 HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-solicitante

HTTP/1.1 200 OK  
Content-Type: image/jpeg

\bytes JPEG de reparo.jpg\

**Tentativa de conclusão sem nota**  
PATCH /api/v1/chamados/00000000-0000-4000-8000-000000000006/estado HTTP/1.1  
Host: zela.example.com  
Authorization: Bearer token-exemplo-principal  
Content-Type: application/json

{  
  "estado": "concluido"  
}

HTTP/1.1 422 Unprocessable Content  
Content-Type: application/json

{  
  "erro": {  
    "codigo": "NOTA\_CONCLUSAO\_OBRIGATORIA",  
    "mensagem": "Informe a nota para concluir o chamado.",  
    "campo": "nota\_conclusao"  
  }  
}

## 

## **4.6 Códigos de Status HTTP**

| Código | Aplicação |
| :---- | :---- |
| 200 OK | Consulta, login, atualização ou download concluído. |
| 201 Created | Recurso criado. Inclui Location quando há rota individual de consulta. |
| 204 No Content | Logout ou exclusão concluídos, com corpo vazio. |
| 400 Bad Request | Corpo, UUID ou parâmetros de consulta malformados. |
| 401 Unauthorized | Credenciais inválidas ou sessão ausente, inválida, expirada ou revogada. Rotas protegidas devolvem WWW-Authenticate: Bearer. |
| 403 Forbidden | Perfil sem permissão ou colaborador tentando mudar o estado de chamado acessível. |
| 404 Not Found | Recurso inexistente ou chamado ou anexo fora do conjunto acessível à conta. |
| 409 Conflict | E-mail em uso, exclusão de cadastro vinculado, transição incompatível, alteração de equipe concluída ou tentativa de esvaziar uma equipe em atendimento. Também indica equipe desatualizada com composição divergente (EQUIPE\_DESATUALIZADA). |
| 413 Content Too Large | Imagem acima de 5 MiB. |
| 415 Unsupported Media Type | Tipo de mídia da requisição ou da imagem incompatível. |
| 422 Unprocessable Content | Campos inválidos, nota ausente, referência não elegível na abertura ou composição inválida de equipe. |
| 500 Internal Server Error | Falha interna, devolvida com mensagem genérica. |

## **4.7 Controle de Acesso e Permissões**

| Operação | Solicitante | Colaborador | Principal | Administrador |
| :---- | :---- | :---- | :---- | :---- |
| Consultar locais e categorias ativos | Sim | Sim | Sim | Sim |
| Gerenciar locais, categorias e técnicos | — | — | — | Sim |
| Abrir chamado | Sim | — | — | — |
| Consultar e comentar chamados, ler histórico e imagens | Próprios | Atribuídos | Atribuídos | Todos |
| Gerenciar equipe | — | — | — | Abertos ou em atendimento |
| Iniciar e concluir atendimento | — | — | Chamado sob sua responsabilidade atual | — |

O acesso público limita-se a cadastro e login. A remoção de um técnico da equipe encerra seu acesso ao chamado e aos anexos nas requisições seguintes.  
A matriz abaixo associa cada rota ao perfil e às condições aplicáveis. Uma sessão válida é obrigatória em todas as rotas protegidas.

| Método e rota | Permissão e condição |
| :---- | :---- |
| POST /auth/cadastro e POST /auth/login | Acesso público. O autocadastro cria solicitantes. |
| GET /auth/me e POST /auth/logout | Qualquer perfil autenticado, limitado à própria sessão. |
| GET /tecnicos | Somente administrador. Lista técnicos e aceita filtros de disponibilidade e categoria. Solicitantes e técnicos recebem 403, inclusive ao tentar filtrar pelo próprio vínculo. |
| POST /tecnicos e PATCH /tecnicos/{id} | Somente administrador. |
| GET /locais e GET /categorias | Qualquer perfil autenticado pode listar ativos. Apenas administrador pode consultar inativos ou todos. |
| POST /locais, POST /categorias | Somente administrador. |
| PATCH e DELETE /locais/{id} e /categorias/{id} | Somente administrador. A exclusão exige ausência de vínculos. |
| POST /chamados | Somente solicitante. A sessão determina o autor. |
| GET /chamados | Solicitante vê os próprios chamados. Técnico vê os chamados em que está na equipe. Administrador vê todos e recebe os totais por estado. |
| GET /chamados/{id} | Solicitante autor, técnico atualmente atribuído ou administrador. |
| PUT /chamados/{id}/equipe | Somente administrador. Pode alterar equipes de chamados abertos ou em atendimento. |
| PATCH /chamados/{id}/estado | Somente o responsável principal atual, sujeito às transições da seção 5.2. Colaborador com acesso recebe 403\. Técnico sem vínculo recebe 404\. |
| GET e POST /chamados/{id}/comentarios | Solicitante autor, técnico atualmente atribuído ou administrador. A sessão determina o autor do comentário. |
| GET /chamados/{id}/historico | Solicitante autor, técnico atualmente atribuído ou administrador. |
| GET /chamados/{id}/anexos/{anexo\_id} | Solicitante autor, técnico atualmente atribuído ou administrador. O anexo deve pertencer ao chamado. |

# **5\. REGRAS DE INTEGRAÇÃO E CONSISTÊNCIA**

## **5.1 Atribuição Automática de Chamados**

A API valida local e categoria ativos, cria o chamado em aberto e busca os técnicos disponíveis que atendem à categoria. A seleção segue a menor carga de chamados abertos ou em atendimento, com uma contagem por chamado para cada técnico vinculado. Em empate, prioriza quem nunca recebeu atribuição e, em seguida, quem recebeu a última há mais tempo. A inclusão como colaborador conta como atribuição. O menor UUID desempata se a igualdade persistir.  
O técnico escolhido entra como principal. Sem elegíveis, a abertura retorna 201 com equipe vazia. A abertura, a imagem opcional, a atribuição e o histórico são gravados de forma atômica. A transação de distribuição usa isolamento serializável. Em conflito de serialização, o servidor repete a operação inteira e recalcula a seleção.  
O administrador pode selecionar qualquer técnico cadastrado para a equipe. Uma equipe preenchida tem um principal e técnicos distintos. Apenas chamados abertos podem ficar sem equipe. Reenviar a mesma composição preserva a equipe e o histórico existentes. A API calcula equipe\_versao pela quantidade de eventos de inclusão, remoção e troca de principal do chamado. O valor começa em zero e aumenta a cada alteração efetiva da equipe.  
Sob o bloqueio do chamado, a API compara a equipe\_versao enviada com a versão atual antes de substituir a equipe. Se a versão estiver desatualizada e a composição solicitada diferir da atual, devolve 409 com código EQUIPE\_DESATUALIZADA e preserva a equipe e o histórico. O reenvio de uma composição já vigente devolve 200 com a versão atual e preserva o histórico, inclusive quando a versão enviada ficou desatualizada após a primeira gravação.

## **5.2 Gerenciamento dos Estados dos Chamados**

| Estado atual | Destino | Condição |
| :---- | :---- | :---- |
| aberto | em\_atendimento | O principal atual solicita o início. |
| em\_atendimento | concluido | O principal atual informa nota obrigatória e pode enviar foto. |
| concluido | — | Estado final, com equipe disponível para consulta. |

A transição e a atualização de equipe usam o mesmo bloqueio do chamado durante a transação. O servidor verifica o papel vigente antes de aceitar a solicitação. Na conclusão, estado, data, nota, imagem opcional e histórico são confirmados juntos. Falha de gravação desfaz toda a operação.

## **5.3 Armazenamento de Imagens e Anexos**

A abertura aceita um JPEG ou PNG e a conclusão aceita outro. Cada arquivo tem até 5 MiB e seu formato é verificado pelo conteúdo. Os bytes ficam no PostgreSQL. A unicidade por chamado e finalidade impede duplicidade.  
Se a imagem falhar na validação ou na gravação, a operação é interrompida. A interface preserva os campos para nova tentativa ou envio sem imagem. Limite excedido retorna 413\. Formato incompatível retorna 415\. O download só devolve os bytes após verificar o vínculo do anexo e o acesso da sessão ao chamado.

## **5.4 Registro de Histórico e Comentários**

| Evento | Campos específicos |
| :---- | :---- |
| inclusao\_tecnico | Técnico novo. |
| remocao\_tecnico | Técnico anterior. |
| troca\_principal | Principal anterior e novo. Uma ponta é nula na primeira definição ou na retirada do principal. |
| mudanca\_estado | Estado anterior e novo. |

Uma atualização de equipe pode gerar vários eventos na mesma transação. Por exemplo, trocar o principal e remover o antigo responsável gera o registro da troca e o da remoção. A atribuição automática é registrada com origem automática. Ações humanas mantêm a referência ao autor.  
Comentários guardam conteúdo, data e autor. A autoria permanece após a remoção do técnico da equipe. Para a fila, a última movimentação considera a abertura ou o evento de histórico mais recente. Comentários têm data própria. Publicar um comentário altera apenas a data própria do comentário e mantém ultima\_movimentacao\_em do chamado.

# **6\. VALIDAÇÃO DA MODELAGEM E DA API**

Os cenários a seguir são planejados. A execução deve registrar os dados iniciais, a ação, o resultado esperado, o resultado observado e a evidência.

## **6.1 Verificação da Integridade dos Dados**

O banco de testes deve ter dois solicitantes, um administrador, técnicos com categorias, disponibilidades e cargas distintas, além de cadastros ativos e inativos. Restrições declarativas são verificadas no PostgreSQL. Regras de autorização e transação são verificadas pela API, com conferência posterior dos registros.

| Caso | Cenário | Resultado esperado |
| :---- | :---- | :---- |
| BD-01 | Duplicar e-mail normalizado, violar referência ou repetir especialidade. | Banco rejeita as gravações. |
| BD-02 | Repetir técnico, inserir dois principais ou deixar equipe preenchida sem principal. | Chaves e índice impedem duplicidade e dois principais. O serviço rejeita equipe sem principal. |
| BD-03 | Remover equipe de chamado em atendimento. | Operação rejeitada. Equipe anterior preservada. |
| BD-04 | Concluir sem nota ou data, ou repetir finalidade de imagem. | Banco rejeita a gravação inválida. |
| BD-05 | Excluir e depois desativar cadastro vinculado. | Exclusão impedida. Desativação preserva vínculos e impede nova abertura com o cadastro. |
| BD-06 | Induzir falha na gravação do histórico na alteração da equipe e na conclusão com foto. | Equipe, transição e anexo da conclusão são revertidos nas respectivas operações. |
| BD-07 | Abrir chamados simultaneamente quando uma primeira atribuição mudar a ordem de seleção. | O resultado equivale a uma ordem serial válida e corresponde aos eventos confirmados. |
| BD-08 | Verificar hash da senha e reiniciar a aplicação após gravar um chamado, comentário e imagens. | Login com senha original funciona e dados persistem após reiniciar. |

## **6.2 Testes dos Endpoints**

Em operações de escrita, verificar também o estado persistido após a resposta. Rotas relativas a /api/v1.

| Caso | Cenário | Resultado esperado |
| :---- | :---- | :---- |
| API-01 | POST /auth/cadastro e /tecnicos com senhas de 3, 4, 8 e 9 caracteres. | 201 para 4 e 8\. 422 para 3 e 9\. Autocadastro cria solicitante. |
| API-02 | Login, consulta da sessão, logout e reuso do token. Testar senha inválida. | 200 nas consultas válidas, 204 no logout e 401 para credencial inválida ou token revogado. |
| API-03 | GET, POST e PATCH de técnicos como administrador e como solicitante. | 200 ou 201 para administração válida. 403 para solicitante. |
| API-04 | Executar CRUD de locais e categorias, com vínculo e sem vínculo. Tentar abrir com cadastro inativo. | 200, 201 e 204 nas operações permitidas. 409 na exclusão vinculada e 422 na abertura inválida. |
| API-05 | Abrir com candidatos de cargas diferentes, empatados e sem elegíveis. | 201 com principal conforme RF07 ou equipe vazia. |
| API-06 | Alterar a equipe com técnico indisponível ou de outra categoria. Reenviar a composição, trocar principal, remover colaborador e tentar editar após conclusão. | 200 nas atribuições manuais válidas, inclusive com técnico inelegível para atribuição automática. Reenvio sem novo evento. Técnico removido perde acesso. 409 após conclusão. |
| API-07 | Testar transições pelo principal e colaborador, salto de estado e conclusão sem nota. | 200 no fluxo válido, 403 para colaborador, 409 no salto e 422 sem nota. |
| API-08 | Consultar fila e detalhe com perfis e vínculos diferentes. Combinar filtros pelos três campos. | Visibilidade respeitada. 404 fora do conjunto acessível. Totais aplicam local e categoria antes do estado. |
| API-09 | Consultar ultima\_movimentacao\_em, publicar comentário, consultar novamente e repetir a consulta após mudança de equipe e de estado. | 201 no comentário e 200 nas consultas. A data da fila permanece após o comentário e avança após as mudanças de equipe e estado. O histórico registra tipo, hora e origem. |
| API-10 | Enviar imagem válida na abertura ou conclusão. Tentar download autorizado, sem acesso ou com chamado divergente. | 201 ou 200 na gravação, 200 no download autorizado e 404 nos demais. |
| API-11 | Tentar enviar arquivo acima do limite e com formato incompatível. Repetir sem imagem pela interface. | 413 ou 415 sem alteração da ocorrência. Interface mantém os dados e permite prosseguir. |
| API-12 | Enviar JSON ou UUID malformado e consultar UUID válido inexistente. | 400 para entrada malformada e 404 para recurso inexistente. |
| API-13 | Dois administradores carregam a mesma versão. O primeiro salva. O segundo tenta salvar composição diferente com a versão antiga e revisa a equipe após o conflito. | Primeira operação retorna 200\. A segunda retorna 409 EQUIPE\_DESATUALIZADA e preserva equipe e histórico. A tela mantém o rascunho e exige confirmação após recarregar. |

## **6.3 Rastreabilidade dos Requisitos**

| Requisito | Cobertura | Casos planejados |
| :---- | :---- | :---- |
| RF01–RF03 | Contas, autenticação e configuração de técnicos. | BD-01, BD-08, API-01 a API-03 |
| RF04 | Cadastros de locais e categorias. | BD-05, API-04 |
| RF05–RF06 | Abertura, estado inicial e imagem opcional. | API-04, API-05, API-10, API-11 |
| RF07–RF08 | Seleção e desempate. Abertura sem elegíveis. | BD-07, API-05 |
| RF09 | Equipe e responsável principal. | BD-02, BD-03, API-06, API-13 |
| RF10–RF12 | Consultas e comentários autorizados. | API-06, API-08, API-09 |
| RF13–RF14 | Transições, nota obrigatória e foto opcional. | BD-04, API-07, API-10, API-11 |
| RF15 | Histórico de equipe e estado. | BD-06, API-05, API-06, API-09 |
| RF16 | Fila, filtros, totais e última movimentação. | API-08, API-09 |
| RF17–RF18 | Anexos autorizados e recuperação após falha. | API-10, API-11 |
| RNF01–RNF03 | Acesso, persistência e integridade. | BD-01 a BD-08, API-02, API-06 a API-10 |
| RNF04–RNF05 | Responsividade, navegação por teclado e estados textuais. | Interface em 360 e 1280 px, conforme critérios do escopo. |
| RNF06 | Preservação dos campos após erro de imagem. | API-11, com verificação na interface. |
| RNF07 | Instalação e execução documentadas. | Instalação em ambiente limpo seguindo o README. |
| RNF08 | Proteção das senhas armazenadas. | BD-08 |




