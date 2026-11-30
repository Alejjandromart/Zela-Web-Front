---
aliases:
  - "Escopo e Requisitos"
tags:
  - zela
  - documento-original
---

> [!info] Documento-fonte
> Transcrição em Markdown do documento enviado. Imagens foram extraídas para `anexos/`. As notas de trabalho em `02-Sistema/` e `03-Backend/` são derivadas e não alteram esta fonte.



| ![[fonte-1-figura-1.png]] | ‘Poder Executivo Ministério da Educação Universidade Federal do Amazonas Instituto de Ciências Exatas e Tecnologia Curso de Engenharia de Software | ![[fonte-1-figura-2.png]] |
| :---: | :---: | :---: |

**Zela:** 

Sistema Web de Gestão de Chamados de Manutenção 

 

 

 

** **

**Gerenciamento de Escopo:** 

**PLANO DE GERENCIAMENTO DO ESCOPO**

Versão 1.3

  

 

 

**Data de Entrega:**

01/12/2026

 

**Integrantes:**

Alejjandro Martins

Dieglison Varejão

Itacoatiara – AM

# **SUMÁRIO**

**1 INTRODUÇÃO**  
1.1 Contextualização do Projeto  
1.2 Finalidade do Documento

**2 OBJETIVOS DO PROJETO**  
2.1 Objetivo Geral  
2.2 Objetivos Específicos

**3 DESCRIÇÃO DO ESCOPO**  
3.1 Visão Geral do Sistema  
3.2 Funcionalidades Incluídas  
3.3 Atores e Perfis de Usuários

**4 LEVANTAMENTO DE REQUISITOS**  
4.1 Metodologia de Coleta de Dados  
4.2 Requisitos Funcionais (RF)  
4.3 Requisitos Não Funcionais (RNF)  
4.4 Regras de Negócio  
4.5 Diagrama de Contexto  
4.6 Diagrama de Casos de Uso  
4.7 Descrição dos Casos de Uso

**5 ENTREGAS DO PROJETO**  
5.1 Entregas de Software  
5.2 Entregas de Documentação

**6 EXCLUSÕES DO ESCOPO**

**7 PREMISSAS E RESTRIÇÕES**  
7.1 Premissas  
7.2 Restrições

**8 VALIDAÇÃO DO ESCOPO**  
8.1 Critérios de Aceitação  
8.2 Procedimentos de Validação  
8.3 Controle de Alterações

**9 RESPONSABILIDADES**  
9.1 Distribuição das Atividades  
9.2 Responsabilidades dos Integrantes

# **1 INTRODUÇÃO**

## **1.1 Contextualização do Projeto**

A comunicação informal de falhas na infraestrutura do campus pode dificultar a localização do equipamento, o encaminhamento ao responsável e o retorno ao solicitante. O Zela centraliza o registro dessas ocorrências, desde a descrição do defeito até a informação sobre o serviço realizado.

## **1.2 Finalidade do Documento**

Este documento define os limites do Zela, seus requisitos funcionais e não funcionais, as entregas previstas e os critérios para aceitá-las.

# **2 OBJETIVOS DO PROJETO**

## **2.1 Objetivo Geral**

Desenvolver uma aplicação web para registrar, encaminhar e acompanhar chamados de manutenção na infraestrutura do campus.

## **2.2 Objetivos Específicos**

* Padronizar o registro de defeitos por local e categoria.  
* Selecionar automaticamente um responsável principal conforme a especialidade, a disponibilidade e a carga dos técnicos. Permitir que o administrador organize a equipe de atendimento.  
* Permitir o acompanhamento do atendimento por estado, comentários e histórico.  
* Registrar o resultado do reparo e permitir imagens na abertura e na conclusão.

# **3 DESCRIÇÃO DO ESCOPO**

## **3.1 Visão Geral do Sistema**

O Zela reúne a abertura de ocorrências, a distribuição do atendimento e o registro da resolução em um único chamado. A fila de triagem permite consultar e filtrar as ocorrências por estado, local e categoria.

## **3.2 Funcionalidades Incluídas**

O solicitante registra ocorrências e acompanha o atendimento em sua conta. O sistema atribui um responsável principal quando há técnico elegível. O administrador acompanha a fila e pode incluir ou remover colaboradores e trocar o principal. Os comentários permitem solicitar detalhes durante o atendimento. O histórico registra as mudanças na equipe e no estado do chamado.

## **3.3 Atores e Perfis de Usuários**

| Perfil | Funcionalidades previstas |
| :---- | :---- |
| Solicitante | Criar conta, entrar e sair do sistema, abrir chamado com título, descrição, local, categoria e uma imagem opcional, acompanhar os próprios chamados e comentar. |
| Técnico | Consultar e comentar os chamados em cuja equipe está atribuído. Como responsável principal, pode iniciar o atendimento e registrar a conclusão com nota obrigatória e foto opcional. |
| Administrador | Criar contas de técnicos, configurar categorias atendidas e disponibilidade, gerenciar locais e categorias, consultar a fila e gerenciar a equipe dos chamados. |

# **4 LEVANTAMENTO DE REQUISITOS**

## **4.1 Metodologia de Coleta de Dados**

Os requisitos foram identificados por meio de entrevistas simuladas com três perfis representativos do campus: solicitante, técnico e administrador. As necessidades desses perfis foram consolidadas em funcionalidades, regras de negócio e critérios de aceitação. Como não houve entrevistas com usuários reais, o levantamento constitui uma base inicial para o desenvolvimento e poderá ser revisado após validação acadêmica.

## **4.2 Requisitos Funcionais (RF)**

Os requisitos funcionais descrevem os comportamentos que a aplicação deve oferecer. Os identificadores RF permitem relacionar implementação, casos de uso e testes.

| ID | Descrição do requisito funcional |
| :---- | :---- |
| RF01 | Permitir que o solicitante crie sua própria conta com e-mail e senha de 4 a 8 caracteres. |
| RF02 | Permitir autenticação por e-mail e senha e encerramento de sessão conforme o perfil de usuário. |
| RF03 | Permitir que o administrador crie contas de técnicos com e-mail e senha de 4 a 8 caracteres e configure suas categorias atendidas e disponibilidade. |
| RF04 | Permitir ao administrador cadastrar, consultar e editar locais e categorias; excluir registros sem vínculos e desativar aqueles associados a chamados, preservando o histórico. |
| RF05 | Permitir que o solicitante abra um chamado com título, descrição, local e categoria ativos e imagem opcional. |
| RF06 | Registrar cada novo chamado no estado “aberto”. |
| RF07 | Atribuir automaticamente como principal o técnico disponível que atende à categoria e participa de menos chamados abertos ou em atendimento. Cada chamado conta uma vez para cada técnico atribuído, seja principal ou colaborador. Em caso de empate, priorizar quem nunca recebeu uma atribuição e, entre os demais, quem está há mais tempo sem receber uma. |
| RF08 | Manter o chamado aberto e sem responsável quando não houver técnico elegível, permitindo atribuição manual posterior. |
| RF09 | Permitir que o administrador gerencie a equipe de chamados abertos ou em atendimento, incluindo ou removendo técnicos e trocando o principal, sem alterar o estado do chamado. A atribuição manual pode selecionar qualquer técnico cadastrado. |
| RF10 | Permitir que o solicitante consulte seus próprios chamados, estados, comentários, histórico e anexos autorizados. |
| RF11 | Permitir que o técnico consulte os chamados em cuja equipe está atribuído como principal ou colaborador. |
| RF12 | Permitir o registro de comentários nos chamados pelos perfis autorizados. |
| RF13 | Permitir somente ao responsável principal atual alterar o estado de “aberto” para “em atendimento” e depois para “concluído”. |
| RF14 | Exigir nota de conclusão e permitir foto opcional ao encerrar o chamado. |
| RF15 | Registrar no histórico inclusões e remoções de técnicos, trocas de responsável principal e mudanças de estado, com data e autoria ou indicação de origem automática. |
| RF16 | Permitir que o administrador consulte e filtre a fila de chamados por estado, local e categoria, visualizando a última movimentação e totais por estado. A última movimentação considera a abertura e os eventos de equipe e de estado. |
| RF17 | Permitir que usuários autorizados visualizem os anexos dos chamados aos quais têm acesso. |
| RF18 | Em caso de falha no envio de imagem opcional, preservar os dados já preenchidos e permitir nova tentativa ou prosseguimento sem imagem. |

## **4.3 Requisitos Não Funcionais (RNF)**

Os requisitos não funcionais estabelecem condições de qualidade, segurança e operação que devem ser observadas durante a implementação e a validação do Zela.

| ID | Descrição do requisito não funcional |
| :---- | :---- |
| RNF01 | Segurança: exigir autenticação nas rotas protegidas e aplicar permissões por perfil, impedindo acesso indevido a chamados e anexos. |
| RNF02 | Persistência: armazenar dados e histórico no PostgreSQL, mantendo-os após reinicialização da aplicação. |
| RNF03 | Integridade: preservar a consistência dos registros com relacionamentos e restrições no banco de dados. Gravar cada alteração de equipe ou de estado e os eventos correspondentes na mesma transação. Se uma gravação falhar, desfazer ambas. |
| RNF04 | Responsividade: disponibilizar os fluxos de abertura, consulta e comentário de chamados em larguras de tela de 360 px e 1280 px. |
| RNF05 | Acessibilidade básica: permitir operação dos formulários por teclado e apresentar rótulos textuais para os estados dos chamados. |
| RNF06 | Tolerância a falhas de anexo: não perder informações preenchidas quando o envio de uma imagem opcional falhar. |
| RNF07 | Manutenibilidade e instalação: manter código e dependências versionados e documentar a configuração, a instalação e a execução da aplicação. |
| RNF08 | Proteção de credenciais: armazenar senhas como hashes produzidos por um algoritmo próprio para senhas. |

## **4.4 Regras de Negócio**

Todo chamado nasce aberto. Na abertura, o Zela seleciona um principal entre os técnicos disponíveis que atendem à categoria, seguindo os critérios de carga e desempate do RF07. Em caso de empate, prioriza quem nunca recebeu uma atribuição ou quem está há mais tempo sem receber uma. Na ausência de técnico elegível, o chamado fica aberto na fila para atribuição manual.  
O administrador pode gerenciar a equipe de chamados abertos ou em atendimento. Um chamado aberto pode ficar sem equipe. Toda equipe tem exatamente um responsável principal, com zero ou mais colaboradores. Um chamado em atendimento deve manter a equipe. Somente o responsável principal atual conduz as transições de aberto para em atendimento e, depois, para concluído. A equipe do chamado concluído permanece disponível para consulta. Pendências podem ser registradas em comentários. O histórico guarda inclusões e remoções de técnicos, trocas de principal e mudanças de estado com data e autoria ou origem automática. Os anexos ficam disponíveis aos perfis autorizados a consultar o chamado.  
A fila administrativa prevê filtros por estado, local e categoria, indicação da última movimentação e totais por estado. Comentários têm data própria e não atualizam a última movimentação. A abertura usa locais e categorias ativos. Registros vinculados a chamados podem ser desativados, preservando as consultas históricas.

**4.5 Diagrama de Contexto**  
O diagrama de contexto delimita o Zela e identifica as informações trocadas com os três perfis.  
Figura 1 – Diagrama de contexto do Zela

![[fonte-1-figura-3.png]]  
Fonte: elaboração própria (2026).

## **4.6 Diagrama de Casos de Uso**

Figura 2 – Casos de uso do perfil solicitante

![[fonte-1-figura-4.png]]  
Fonte: elaboração própria (2026).

Figura 3 – Casos de uso do perfil técnico

![[fonte-1-figura-5.png]]  
Fonte: elaboração própria (2026).

Figura 4 – Casos de uso do perfil administrador

![[fonte-1-figura-6.png]]  
Fonte: elaboração própria (2026).

**4.7 Descrição dos Casos de Uso**

| Caso de uso e ator | Fluxo principal e alternativas |
| :---- | :---- |
| UC01 — Abrir chamado Solicitante | Após login, informa título, descrição, local e categoria e pode anexar uma imagem. O sistema cria o chamado aberto e tenta atribuí-lo. Sem técnico elegível, mantém o chamado na fila. Se o anexo falhar, preserva os dados para tentar novamente ou enviar sem imagem. **RF05 a RF08, RF18** |
| UC02 — Acompanhar chamado Solicitante | Abre um chamado próprio para consultar estado, comentários e histórico. Pode complementar o relato no mesmo chamado. **RF10, RF12, RF17** |
| UC03 — Gerenciar equipe do chamado Administrador | Seleciona um chamado aberto ou em atendimento e define o principal e os colaboradores. O sistema mantém o estado, atualiza as permissões e registra as alterações da equipe. Somente chamados abertos podem ficar sem equipe. Chamados concluídos ficam indisponíveis para alterações de equipe. **RF09, RF15** |
| UC04 — Atender e concluir Técnico atribuído | O responsável principal inicia o atendimento e conclui com nota obrigatória e foto opcional. O principal e os colaboradores podem registrar pendências por comentário. Se a foto falhar, preserva a nota e oferece nova tentativa ou conclusão sem foto. **RF11 a RF15, RF17, RF18** |
| UC05 — Gerenciar locais e categorias Administrador | Cadastra, consulta, edita e exclui registros. Se houver chamados vinculados, o registro pode ser desativado. **RF04** |
| UC06 — Criar conta técnica Administrador | Cria a conta do técnico e configura categorias de atendimento e disponibilidade. **RF03** |
| UC07 — Consultar fila Administrador | Consulta chamados e usa filtros para localizar ocorrências por estado, local ou categoria. **RF16** |

# **5 ENTREGAS DO PROJETO**

## **5.1 Entregas de Software**

| Entrega | Conteúdo |
| :---- | :---- |
| Aplicação web | Cadastro, autenticação, gerenciamento de locais e categorias, abertura, atribuição, atendimento, histórico e consulta de chamados. |
| Banco de dados | PostgreSQL com tabelas, restrições, relacionamentos e script schema.sql. |
| Código-fonte | Repositório GitHub com frontend, API, dependências, README e histórico de contribuição da dupla. |
| Demonstração | Apresentação ao vivo no Laboratório 309 do ICET, com execução do fluxo principal e arguição individual. |

## **5.2 Entregas de Documentação**

Relatório técnico com requisitos, casos de uso, DER, modelo relacional, especificação das rotas, manual de instalação e execução e descrição dos módulos do código.

# **6 EXCLUSÕES DO ESCOPO**

Ficam fora desta versão o aplicativo móvel nativo, as integrações com sistemas institucionais, as notificações por e-mail ou WhatsApp, a identificação automática de chamados duplicados e a gestão de estoque de peças.

# **7 PREMISSAS E RESTRIÇÕES**

## **7.1 Premissas**

A demonstração pressupõe contas de teste, um administrador configurado e locais, categorias e técnicos cadastrados. A disponibilidade dos técnicos é informada no sistema. Formatos e tamanho máximo dos anexos serão definidos na especificação técnica.

## **7.2 Restrições**

A equipe tem dois integrantes e a entrega está prevista para 1º de dezembro de 2026\. A proposta depende de aprovação expressa do professor antes da codificação e da documentação final. O trabalho usa HTML5, CSS3 e JavaScript no frontend, Node.js com Express no backend e PostgreSQL para persistência.

# **8 VALIDAÇÃO DO ESCOPO**

## **8.1 Critérios de Aceitação**

| Cenário | Resultado esperado |
| :---- | :---- |
| Cadastro e acesso | O autocadastro cria um solicitante e o administrador cria técnicos. Ambos os cadastros aceitam senhas de 4 a 8 caracteres. O login usa e-mail e senha. O logout invalida a sessão. **RF01 a RF03, RNF01** |
| Locais e categorias | O administrador executa o CRUD. Um registro vinculado pode ser desativado e permanece nos chamados existentes. **RF04, RNF03** |
| Abertura e anexos | O solicitante abre com ou sem imagem. Se o envio falhar, os dados são preservados para tentar novamente ou seguir sem a imagem. **RF05, RF06, RF17, RF18, RNF06** |
| Atribuição | A categoria, a disponibilidade e a carga definem o principal automático. Sem elegíveis, o chamado aparece sem equipe. O administrador pode montar uma equipe com vários técnicos. O sistema mantém um único principal, preserva o estado do chamado e registra as alterações no histórico. **RF07 a RF09, RF15, RF16** |
| Atendimento e conclusão | Somente o responsável principal atual muda o estado. Colaboradores podem consultar e comentar. A conclusão exige nota e aceita foto opcional. Se o envio falhar, a nota permanece disponível para nova tentativa ou conclusão sem foto. **RF12 a RF15, RF17, RF18, RNF06** |
| Acesso e persistência | A API recusa acesso indevido ao chamado e aos anexos. O PostgreSQL conserva os dados após reiniciar a aplicação e registra o histórico junto com as alterações. **RF10, RF11, RF15, RF17, RNF01 a RNF03** |
| Interface | Os fluxos de abertura, consulta e comentário funcionam em 360 px e 1280 px. Os formulários podem ser operados por teclado e os estados têm rótulos textuais. **RF05, RF10, RF12, RNF04, RNF05** |
| Desempate na atribuição | Com dois técnicos elegíveis de mesma carga, o sistema prioriza quem nunca recebeu atribuição. Se ambos já receberam, escolhe quem está há mais tempo sem receber uma. **RF07** |
| Gravação do histórico | Simular uma falha ao gravar o histórico de uma atribuição e de uma mudança de estado. Em ambos os casos, verificar que a alteração foi desfeita. **RF15, RNF03** |
| Proteção de senhas | Verificar no banco de testes que a conta guarda um hash da senha e confirmar que a senha original permite o login. **RF02, RNF08** |
| Instalação local | Em um ambiente limpo, seguir o README e confirmar que as dependências são instaladas, o banco é inicializado e a aplicação executa. **RF02, RNF08** **RNF07** |

## 

## 

## **8.2 Procedimentos de Validação**

A dupla executará os cenários, registrará as evidências e repetirá os testes após correções. O professor avaliará as entregas acadêmicas e a demonstração.

## **8.3 Controle de Alterações**

A dupla documentará cada solicitação de mudança e avaliará seu impacto no prazo, nos requisitos e nos testes. Após acordo entre os integrantes, a decisão será registrada e os documentos afetados serão atualizados.

# **9 RESPONSABILIDADES**

## **9.1 Distribuição das Atividades**

| Responsável | Atividades |
| :---- | :---- |
| Alejjandro Martins | Levantamento simulado, requisitos, casos de uso, arquitetura, DER e modelo lógico, contrato da API, wireframes, frontend e integração das telas. |
| Dieglison Varejão | Backend Express, API, PostgreSQL e schema.sql, autenticação, permissões, atribuição automática, anexos e testes de endpoints. |
| Ambos | Revisão do contrato e do modelo de dados, versionamento, relatório, README, testes integrados e preparação da demonstração e da defesa. |

## **9.2 Responsabilidades dos Integrantes**

Alejjandro responde pela especificação e pela interface. Dieglison responde pela implementação da API e pela persistência. Os dois conferem o contrato da API e validam os fluxos integrados antes da apresentação.






