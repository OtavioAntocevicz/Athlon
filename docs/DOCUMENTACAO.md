# ATHLON - Documentação Completa do Projeto

> Versão do projeto: **1.7.1**  
> Última atualização deste documento: dezembro/2026  
> Software proprietário - ver `LICENSE`

> **Infraestrutura atual (pós-migração):** Frontend na Vercel, API + PostgreSQL + crons no Railway, storage no Cloudflare R2, e-mail via Resend. Guia de deploy: [DEPLOY.md](./DEPLOY.md).

Este documento descreve o sistema por completo para facilitar onboarding em outro computador, manutenção e deploy. Use junto com `README.md` (início rápido) e `.env.example` (variáveis).

Pendências operacionais do dono (Play Store, testers, Expo): [WHITELIST.md](./WHITELIST.md).

---

## Índice

1. [O que é o ATHLON](#1-o-que-é-o-athlon)
2. [Para quem é](#2-para-quem-é)
3. [Stack tecnológica](#3-stack-tecnológica)
4. [Estrutura do monorepo](#4-estrutura-do-monorepo)
5. [Tipos de usuário e permissões](#5-tipos-de-usuário-e-permissões)
6. [Jornadas de usuário](#6-jornadas-de-usuário)
7. [Frontend - rotas e telas](#7-frontend---rotas-e-telas)
8. [API REST - endpoints](#8-api-rest---endpoints)
9. [Banco de dados (PostgreSQL)](#9-banco-de-dados-postgresql)
10. [Regras de negócio](#10-regras-de-negócio)
11. [Notificações e cron jobs](#11-notificações-e-cron-jobs)
12. [Autenticação e segurança](#12-autenticação-e-segurança)
13. [PWA, app Play Store e Web Push](#13-pwa-app-play-store-e-web-push)
14. [Variáveis de ambiente](#14-variáveis-de-ambiente)
15. [Desenvolvimento local](#15-desenvolvimento-local)
16. [Deploy em produção (Vercel + Railway)](#16-deploy-em-produção-vercel--railway)
17. [Scripts disponíveis](#17-scripts-disponíveis)
18. [Arquivos-chave](#18-arquivos-chave)
19. [Decisões arquiteturais](#19-decisões-arquiteturais)
20. [Checklist para clonar em outro PC](#20-checklist-para-clonar-em-outro-pc)
21. [Funcionalidades futuras](#21-funcionalidades-futuras)
22. [Testes automatizados](#22-testes-automatizados)

---

## 1. O que é o ATHLON

O **ATHLON** é uma plataforma **mobile-first** de gestão esportiva voltada principalmente para **treinadores** que administram turmas/equipes e **alunos** que participam dessas turmas. Disponível na **web**, como **PWA** instalável e no **app da Play Store** (WebView do mesmo frontend).

O núcleo do MVP é o **fluxo financeiro de mensalidades**:

1. Administrador (ADM) cria a conta do treinador; o treinador cadastra turmas com valor de mensalidade e chave PIX.
2. Aluno se cadastra (sem código da turma), confirma o e-mail com código de 6 dígitos e depois entra na turma com o código de convite.
3. Aluno visualiza mensalidades, copia o PIX e envia comprovante de pagamento.
4. Treinador valida comprovantes na fila (aprovar ou recusar).
5. O sistema controla atrasos, bloqueios por inadimplência e notificações.

Além disso, o professor pode enviar **avisos** para a turma (imediato ou agendado), cadastrar **eventos** (amistoso/campeonato, com confirmação "vou / não vou" dos alunos), fazer a **chamada** dos treinos, avaliar cada aluno na **carta estilo FUT** e acompanhar métricas e o relatório financeiro no **dashboard**. O próprio professor é cliente da plataforma e paga uma **assinatura** ao ATHLON.

---

## 2. Para quem é

| Público | Perfil no sistema | Necessidade atendida |
|---------|-------------------|---------------------|
| Operador da plataforma | `ADM` | Criar professores, consultar alunos/turmas, matricular/afastar, desbloquear, ativar/desativar contas |
| Treinador / professor | `PROFESSOR` | Criar turmas, gerenciar alunos, validar pagamentos, comunicar turma, chamada, eventos e cartas dos alunos |
| Atleta / aluno | `ALUNO` | Pagar mensalidade, enviar comprovante, acompanhar situação financeira, confirmar presença em jogos, ver a própria carta e votar nos colegas |
| Dono do produto | - | Gestão esportiva simplificada sem planilhas |

**Já implementado:** eventos de turma com confirmação de presença (RSVP, tabela `Presenca`), chamada dos treinos (`ChamadaTreino` / `ChamadaPresenca`) e carta do aluno (ver §10).

---

## 3. Stack tecnológica

| Camada | Tecnologias |
|--------|-------------|
| **Frontend** | React 19, Vite 6, React Router 7, TanStack Query, Tailwind CSS, React Hook Form, Zod, PWA (`vite-plugin-pwa`) |
| **Backend** | Node.js, Express 4, TypeScript, JWT, bcryptjs, Zod, `pg` |
| **Banco** | PostgreSQL (Railway) |
| **Arquivos** | Cloudflare R2 (`comprovantes/`, `turmas-fotos/`) |
| **E-mail** | Resend |
| **Push** | Web Push (VAPID) |
| **Instalação** | Web, PWA (Android/iOS) e app Play Store (`apps/mobile` — WebView) |
| **Testes** | Vitest (shared-types e frontend), `node:test` (backend), CI no GitHub Actions |
| **Monorepo** | pnpm workspaces |
| **Tipos compartilhados** | `@athlon/shared-types` (Zod schemas + enums) |
| **Produção** | Vercel (frontend) + Railway (API + PostgreSQL + crons) |

---

## 4. Estrutura do monorepo

```
Athlon/
├── package.json                 # Scripts raiz (dev, build, db:migrate)
├── pnpm-workspace.yaml          # apps/* e packages/*
├── vercel.json                  # Deploy do frontend (SPA)
├── railway.toml                 # Deploy do backend (Railway)
├── tsconfig.base.json           # Config TypeScript compartilhada
├── .npmrc
├── .env.example                 # Template geral de variáveis
├── api/v1/[...path].js          # Função Vercel: proxy de /api/v1 para a API no Railway
├── scripts/                     # configure-railway-production-security.sh
├── LICENSE
├── README.md
│
├── apps/
│   ├── frontend/                # PWA React (@athlon/frontend)
│   │   ├── src/
│   │   │   ├── app/             # App.tsx, router.tsx, guards.tsx
│   │   │   ├── features/        # Páginas por domínio (auth, turmas, etc.)
│   │   │   ├── components/      # Layout, UI, componentes de domínio
│   │   │   └── lib/             # api.ts, auth-context, use-pwa-install, analytics
│   │   ├── public/              # Ícones PWA, push-handler.js
│   │   └── vite.config.ts
│   │
│   └── backend/                 # API REST (@athlon/backend)
│       ├── src/
│       │   ├── app.ts           # Montagem Express
│       │   ├── server.ts        # Listen + node-cron
│       │   ├── config/          # env.ts, database.ts
│       │   ├── middleware/      # auth, validate, validate-origin, rate-limit, inadimplencia-guard, error-handler, cron-auth
│       │   ├── modules/         # Rotas por domínio (auth, admin, turmas, etc.)
│       │   ├── lib/             # db, jwt, email, storage (R2), notificacoes, push
│       │   └── jobs/cron.ts     # Lógica dos jobs agendados
│       ├── migrations/          # Schema SQL (PostgreSQL)
│       └── scripts/             # migrate, test-db, seed-admin, generate-vapid-keys
│
│   └── mobile/                  # App Play Store (@athlon/mobile — Expo + WebView)
│       ├── App.tsx              # WebView → athlonsport.app.br
│       ├── app.json             # package Android, ícones, permissões
│       └── assets/              # ícones
│
├── packages/
│   └── shared-types/            # Contratos Zod + enums compartilhados
│
└── docs/
    ├── DOCUMENTACAO.md          # Este arquivo
    ├── DEPLOY.md                # Guia de deploy (Vercel + Railway)
    ├── DESIGN.md                # Guia visual e padrões de UI
    ├── WHITELIST.md             # Pendências do dono (Play Store, testers, Expo)
    ├── Melhoria.md              # Pendências e melhorias
    ├── config-resend-web-push.md
    ├── play-store-mobile.md     # App Android (Play Store)
    ├── play-store-ficha.md      # Textos para colar na Play Console
    └── web-push-producao.md     # Guia de push em produção
```

### Fluxo de requisição em produção

```
Navegador (athlonsport.app.br)
    │
    ├── /, /login, /turmas...  →  Vercel (apps/frontend/dist — SPA)
    │
    └── /api/v1/*              →  proxy na Vercel (api/v1/[...path].js)
                                  →  api.athlonsport.app.br (Railway Express; /health direto)
                                      ├── PostgreSQL (Railway)
                                      └── Cloudflare R2 (comprovantes, turmas-fotos)
```

---

## 5. Tipos de usuário e permissões

### Perfis (`PerfilUsuario`)

| Valor | Descrição |
|-------|-----------|
| `ADM` | Operador da plataforma. Há um **dono** (`Usuario.admin_dono`: acesso total, único que gerencia admins, conta protegida contra exclusão) e admins com **permissões** escolhidas pelo dono (`Usuario.admin_permissoes`) |
| `PROFESSOR` | Treinador com turmas, alunos e validação de comprovantes |
| `ALUNO` | Atleta matriculado em uma ou mais turmas |

### Status de mensalidade (`StatusMensalidade`)

| Status | Significado |
|--------|-------------|
| `PENDENTE` | Aguardando pagamento |
| `EM_ANALISE` | Comprovante enviado, aguardando professor |
| `PAGO` | Confirmado (comprovante aprovado ou baixa manual) |
| `RECUSADO` | Comprovante recusado; aluno pode reenviar |
| `ATRASADO` | Vencimento passou sem pagamento |

### JWT (payload)

```typescript
{
  sub: string;          // usuario.id
  email: string;
  nome: string;
  perfil: "ADM" | "PROFESSOR" | "ALUNO";
  professorId?: string;
  alunoId?: string;
}
```

- **Access token:** 15 minutos (cookie httpOnly `athlon_access`)
- **Refresh token:** 7 dias (cookie httpOnly `athlon_refresh`)
- `Authorization: Bearer <token>` continua aceito como alternativa

### Middlewares no backend

| Middleware | Arquivo | Função |
|------------|---------|--------|
| `authenticate` | `middleware/auth.ts` | Exige sessão: cookie `athlon_access` ou `Authorization: Bearer <token>` |
| `requireProfessorBase` | `middleware/auth.ts` | Perfil professor, sem checar assinatura (usado em `/assinatura`) |
| `requireProfessor` | `middleware/auth.ts` | Professor com assinatura em dia (senão 403 `ASSINATURA_BLOQUEADA`) |
| `requireAluno` | `middleware/auth.ts` | Apenas perfil aluno |
| `requireProfessorOuAluno` | `middleware/auth.ts` | Professor ou aluno (ex.: `/mensalidades`) |
| `requireAdmin` | `middleware/auth.ts` | Apenas perfil ADM |
| `requireAdminMfa` | `middleware/auth.ts` | ADM com MFA confirmado |
| `requireAlunoSemBloqueio` | `middleware/inadimplencia-guard.ts` | Bloqueia aluno inadimplente (403) |
| `validateOrigin` | `middleware/validate-origin.ts` | Rejeita escrita de origens fora de `CORS_ORIGIN` (CSRF) |
| `globalApiLimiter` / `refreshTokenLimiter` / `inviteCodeLimiter` | `middleware/rate-limit.ts` | Limite de requisições |
| `requireCronAuth` | `middleware/cron-auth.ts` | Protege `/api/cron/*` com `CRON_SECRET` |
| `validate(schema)` / `validateQuery(schema)` | `middleware/validate.ts` | Valida body / query com Zod |

### Guards no frontend (`apps/frontend/src/app/guards.tsx`)

| Guard | Uso |
|-------|-----|
| `GuestRoute` | Login/cadastro — redireciona logados (aluno não verificado → `/verificar-email`; ADM → `/admin`) |
| `ProtectedRoute` | Exige usuário autenticado |
| `AlunoEmailGate` | Aluno sem e-mail verificado só acessa `/verificar-email`, `/perfil` e `/chamados` |
| `AlunoVerificacaoRoute` | Tela de verificação — apenas aluno com e-mail pendente |
| `ProfessorRoute` | Apenas professor (com assinatura bloqueada, redireciona para `/assinatura`) |
| `ProfessorAssinaturaRoute` | Professor, mesmo com assinatura bloqueada (tela `/assinatura`) |
| `AdminRoute` | Apenas ADM; sem login redireciona para `/login/professor`. Sem MFA ativo, o painel fica limitado ao perfil para configurar o autenticador |
| `AlunoRoute` | Apenas aluno |
| `AlunoTurmasRoute` | Aluno sem bloqueio por inadimplência |

| Perfil | Início | Mensalidades | Alunos | Turmas | Admin |
|--------|--------|--------------|--------|--------|-------|
| Professor | Sim | Sim | Sim | Sim | Não |
| Aluno | Sim | Próprias | Não | Minhas turmas* | Não |
| ADM | `/admin` | Não | Não | Não | Sim |

\* Aluno bloqueado: sem acesso a minhas turmas.

### Matriz de acesso resumida (professor e aluno)

| Recurso | Professor | Aluno | Aluno bloqueado |
|---------|-----------|-------|-----------------|
| Home / dashboard | Sim | Sim | Sim |
| Mensalidades | Todas das suas turmas | Próprias | Sim |
| Fila de comprovantes | Sim | Não | Não |
| Gestão de turmas | Sim | Não | Não |
| Minhas turmas | Não | Sim | **Não** |
| Entrar em nova turma | Não | Sim | **Não** |
| Lista de alunos | Sim | Não | Não |
| Avisos (criar) | Sim | Não | Não |
| Eventos de turma (criar) | Sim | Não | Não |
| Confirmar presença em jogo | Não | Sim | **Não** |
| Avisos (ler, `/meus-avisos`) | Não | Sim | Sim |
| Carta (avaliar / ver a própria) | Avalia | Vê e vota | **Não** |
| Perfil | Sim | Sim | Sim |

---

## 6. Jornadas de usuário

### 6.1 Jornada do Professor (Treinador)

```
1. Acessa /login → escolhe "Treinador"
2. Login (/login/professor) - conta criada pelo ADM
3. Dashboard professor
   - Métricas: turmas ativas, alunos, comprovantes aguardando, inadimplentes
4. Cria turma (/turmas/nova)
   - Nome, modalidade, nível, dias/horário, local
   - Valor mensalidade, dia vencimento, chave PIX da turma
   - Sistema gera código de convite e mensalidades iniciais
5. No detalhe da turma (/turmas/:id)
   - Pode enviar/alterar foto da turma
   - Visualiza dados em hero + chips + treino + financeiro
6. Compartilha código de convite com alunos
7. Gerencia alunos (/alunos, /turmas/:id)
   - Filtros por status financeiro e turma; busca por nome
   - Pode adicionar aluno manualmente (com ou sem conta)
   - Pode afastar aluno da turma
   - Pode desbloquear inadimplência manualmente
8. Recebe comprovantes na fila (/comprovantes)
   - Aprova → mensalidade PAGO + notificação ao aluno
   - Recusa → mensalidade RECUSADO + motivo + notificação
9. Pode marcar mensalidade como paga manualmente (sem comprovante)
10. Envia avisos (/avisos) - formulário sob demanda
11. Lista eventos agregados (/eventos) e cadastra no detalhe da turma
    - Amistoso ou campeonato (data, adversário, local, descrição)
    - Notificação automática aos alunos matriculados
12. BottomNav: Início | Turmas | Alunos | Financeiro (badge da fila de comprovantes) | Eventos
13. Edita perfil, altera senha, gerencia/exclui turmas
14. Chamada do treino (aba "Chamada" na turma): presente/falta por aluno, por dia,
    histórico das últimas chamadas e % de presença (últimos 90 dias)
15. Jogos: vê quem confirmou "vou" / "não vou" em cada amistoso ou campeonato ("Quem vai")
16. Valor por aluno (ficha do aluno): valor da turma, valor próprio (desconto/bolsa) ou isento
17. Cobrança: botão "Cobrar no WhatsApp" na mensalidade em aberto, com valor, mês e chave Pix
18. Financeiro: barras dos últimos 6 meses e exportação CSV (separador ";", abre no Excel)
19. Gerir turmas: arquivar (sai das listas e da cobrança, mantém histórico) ou reativar;
    excluir de vez continua disponível com confirmação
20. Recebe notificação a cada comprovante enviado por aluno
21. Carta do aluno (aba "Cartas" na turma): avalia os atributos de cada aluno, escolhe a posição,
    liga/desliga o ranking e o número da carta para os alunos, acompanha as votações dos colegas.
    Na aba "Chamada", depois de salvar, abre a votação do treino (precisa de 4+ presentes)
22. Assinatura do ATHLON (/assinatura) - o professor é cliente da plataforma
    - Vê a mensalidade combinada com o dono, a chave Pix e o histórico
    - Envia o comprovante pelo app (mesmo fluxo do aluno)
    - Lembrete diário a partir de 3 dias antes do vencimento até pagar
    - Com 2 mensalidades em atraso: acesso bloqueado (só a tela de assinatura e o perfil);
      os alunos dele continuam usando o app normalmente
```

### 6.2 Jornada do Aluno

```
1. Acessa /login → escolhe "Aluno"
2. Cadastro (/cadastro/aluno)
   - Dados pessoais (sem código da turma)
   - E-mail de verificação com código de 6 dígitos
3. Verificação (/verificar-email)
   - Até confirmar: acesso limitado (verificar e-mail, perfil, chamados, sair)
4. Após verificar → Dashboard aluno
   - Se ainda sem turma: CTA "Entrar com código" em Minhas turmas
5. Mensalidades (/mensalidades)
   - Lista com filtros por status
   - Detalhe: copiar PIX, enviar comprovante
5b. Pix copia e cola já com o valor (BR Code) e QR Code, além da chave pura
6. Minhas turmas (/minhas-turmas)
   - Entrar em turma com código de convite
   - Ver colegas, camisa, posição
   - Ver próximos eventos da turma (amistoso/campeonato)
7. Se inadimplente (2+ meses atrasados na mesma turma):
   - Bloqueado em "Minhas turmas" e entrar turma
   - Ainda acessa home, mensalidades e perfil para regularizar
8. Upload de comprovante (fluxo em 2 passos)
   a) POST upload-url → recebe URL assinada do Cloudflare R2
   b) PUT arquivo direto no R2
   c) POST confirmar comprovante → status EM_ANALISE
9. Recebe notificações in-app e push (se habilitado)
10. Chamados de suporte: abre em Perfil; recebe e-mail quando o ADM responde
11. Avisos da turma (/meus-avisos)
12. Jogos (/eventos e detalhe da turma): confirma "vou" / "não vou" até o início do evento
13. Minha carta (/minha-carta): carta estilo FUT por turma (nível Pedra → Lenda), toque abre
    em tela cheia; dá para girar arrastando e ver o verso (de onde vem o número, presença,
    evolução e ranking). Fecha no X ou no Esc
14. Votação do treino (/votacao/:id): dá de 1 a 5 estrelas para os colegas presentes (anônimo)
15. BottomNav: Início | Turmas | Financeiro | Eventos | Avisos
    (e-mail pendente: Verificar | Chamados | Perfil)
```

### 6.3 Jornada do Administrador (ADM)

```
1. Acessa /login → escolhe "Treinador" (ou vai direto a /login/professor)
2. Login com e-mail e senha de ADM (mesma tela do treinador)
   - Backend aceita perfil ADM quando o login é feito como PROFESSOR
   - Após login, redireciona automaticamente para /admin
3. Dashboard (/admin) - métricas globais + ações rápidas (sem lista duplicada)
4. Professores (/admin/professores)
   - Lista, busca, filtro ativos/inativos, criar professor
5. Detalhe do professor (/admin/professores/:id)
   - Dados, PIX, **editar dados** (nome, e-mail de login, chave Pix), ativar/desativar, **nova senha**, **excluir conta** (definitivo)
   - Turmas clicáveis → /admin/turmas/:id
   - Alunos clicáveis → /admin/alunos/:id
6. Jornada de leitura:
   Professor → turma → dados da turma → aluno → perfil do aluno
7. Alunos (/admin/alunos)
   - Busca por nome, e-mail, CPF ou RG
   - Filtro "Sem turma" + atalho para matricular
8. Perfil do aluno (/admin/alunos/:id)
   - Dados, data de criação da conta, data de entrada em cada turma
   - Atalhos de edição (matricular, remover, trocar, desbloquear), **editar dados** e **nova senha**
   - Mensalidades: tocar numa delas para marcar como paga, isentar, desfazer ou corrigir valor e vencimento
   - Excluir conta do aluno (definitivo)
9. Edição (/admin/edicao)
   - Matricular aluno em turma
   - Remover aluno da turma
   - Trocar aluno de turma
   - Desbloquear inadimplência
   - Professores: ativar, desativar **ou excluir** a conta
   - **Log de auditoria** (`/admin/auditoria`) — ações registradas em `AuditoriaAdmin`
   - Atalho para alunos sem turma
10. Perfil (/admin/perfil) - MFA obrigatório (o navegador fica lembrado por 7 dias após digitar o código; a senha continua sendo pedida), alterar senha, logout,
    **chave Pix de recebimento das assinaturas** (exibida para os professores)
10b. Assinaturas dos professores (clientes pagantes, acesso só por convite)
    - Início: recebido × previsto no mês e quem precisa de atenção
    - Detalhe do professor: valor mensal e vencimento combinados caso a caso,
      início da cobrança, observações internas, histórico
    - Aprovar/recusar comprovante, registrar pagamento recebido por fora (Pix,
      transferência, dinheiro), liberar acesso por 7 dias
10d. Uso do sistema (/admin/uso, também no Início e em Edição): espaço do banco (Railway, volume
     de 5 GB) e dos arquivos (Cloudflare R2, 10 GB grátis), com o que mais ocupa e alerta em 70% e 90%
     - **Saúde do sistema**: última execução das tarefas automáticas, e-mails, push e Sentry, com o último erro.
       Registro em `ConfiguracaoPlataforma` (chaves `saude:*`), gravado por `lib/saude.ts`
10c. Cartas (/admin/cartas): edita atributos, pesos e posições da carta por modalidade,
     com prévia de cada nível
10e. Administradores (/admin/administradores, só o dono; atalho em Edição)
    - O dono cria admins (nome, e-mail, senha inicial) e marca o que cada um pode fazer:
      Treinadores, Alunos, Assinaturas, Chamados, Cartas, Auditoria, Uso do sistema
    - Sem permissão marcada o admin só visualiza painel, treinadores, turmas e alunos;
      telas e botões fora do acesso dele ficam escondidos e a API responde `SEM_PERMISSAO`
    - Por admin: editar nome e permissões, desativar/reativar (bloqueia na hora), definir nova senha,
      zerar autenticador (perdeu o celular) e excluir (a auditoria guarda nome e e-mail)
    - O novo admin entra pela tela do treinador e configura o MFA no primeiro acesso
    - A conta do dono não pode ser excluída, desativada nem perder o acesso: a API recusa e um
      trigger no banco (`proteger_admin_dono`) bloqueia até SQL direto
11. BottomNav: Início | Treinadores | Alunos | Edição | Perfil
```

> `/login/admin` redireciona para `/login/professor` (compatibilidade com links antigos).

Seed: `pnpm seed:admin` (variáveis `ADMIN_EMAIL`, `ADMIN_PASSWORD` em `apps/backend/.env`). O primeiro admin criado vira o dono; num banco que já tinha admin, a migração `011` marca o mais antigo como dono. Os demais admins são criados pelo dono em `/admin/administradores`.

### 6.4 Fluxo de comprovante (detalhado)

```
Aluno                          Storage (R2)                    Professor
  │                                   │                            │
  ├─ Solicita upload-url ────────────►│                            │
  │◄─ URL assinada + arquivoUrl ──────┤                            │
  ├─ PUT arquivo ────────────────────►│                            │
  ├─ Confirma comprovante ────────────┼──► DB: EM_ANALISE          │
  │                                   │                            │
  │                                   │         ◄── Vê na fila ────┤
  │                                   │         ── Aprova/Recusa ─►│
  │◄── Notificação ───────────────────┼────────────────────────────┤
```

---

## 7. Frontend - rotas e telas

Arquivo: `apps/frontend/src/app/router.tsx`

### Rotas públicas

| Rota | Tela | Descrição |
|------|------|-----------|
| `/login` | ProfileSelectPage | Escolha professor ou aluno |
| `/login/professor` | LoginFormPage | Login treinador **e administrador (ADM)** |
| `/login/aluno` | LoginFormPage | Login aluno |
| `/login/admin` | Redirect | Redireciona para `/login/professor` |
| `/login/professor/esqueci-senha` | EsqueciSenhaPage | Recuperar senha (treinador e ADM) |
| `/login/aluno/esqueci-senha` | EsqueciSenhaPage | Recuperar senha (aluno) |
| `/login/professor/redefinir-senha/:token` | RedefinirSenhaTokenPage | Nova senha via link do e-mail (treinador/ADM) |
| `/login/aluno/redefinir-senha/:token` | RedefinirSenhaTokenPage | Nova senha via link do e-mail (aluno) |
| `/cadastro/aluno` | RegisterAlunoPage | Cadastro aluno (sem matrícula; envia código por e-mail) |
| `/termos` | TermosDeUsoPage | Termos de uso |
| `/privacidade` | PoliticaPrivacidadePage | Política de privacidade |

### Rotas autenticadas

| Rota | Guard | Tela | Descrição |
|------|-------|------|-----------|
| `/verificar-email` | Protected + AlunoVerificacao | VerificarEmailPage | Confirma e-mail com código de 6 dígitos (aluno) |
| `/` | Protected | DashboardProfessor ou DashboardAluno | Home por perfil |
| `/assinatura` | ProfessorAssinatura | AssinaturaPage | Assinatura do professor (Pix, comprovante, histórico) |
| `/mensalidades` | Protected | MensalidadesPage | Lista de mensalidades |
| `/mensalidades/:id` | Protected | MensalidadeDetailPage | Detalhe, PIX, comprovante |
| `/comprovantes` | Professor | ComprovantesFilaPage | Fila de validação |
| `/comprovantes/:id` | Professor | ComprovanteValidacaoPage | Aprovar/recusar |
| `/turmas` | Professor | TurmasPage | Lista de turmas |
| `/turmas/nova` | Professor | NovaTurmaPage | Criar turma |
| `/turmas/:id` | Professor | TurmaDetailPage | Detalhe, alunos e eventos |
| `/alunos` | Professor | AlunosPage | Lista de alunos |
| `/alunos/:id` | Professor | AlunoDetailPage | Perfil do aluno |
| `/avisos` | Professor | AvisosProfessorPage | Criar/listar avisos |
| `/eventos` | Protected | EventosAlunoPage ou EventosProfessorPage | Eventos agregados por perfil |
| `/minhas-turmas` | AlunoTurmas | TurmasAlunoPage | Turmas do aluno |
| `/minhas-turmas/:id` | AlunoTurmas | TurmaAlunoDetailPage | Detalhe da turma e próximos eventos |
| `/meus-avisos` | Aluno | AvisosAlunoPage | Avisos das turmas do aluno |
| `/minha-carta` | AlunoTurmas | MinhaCartaPage | Carta do aluno (tela cheia, giro, verso) |
| `/votacao/:id` | AlunoTurmas | VotacaoPage | Votação dos colegas após o treino |
| `/chamados` | Protected | AlunoChamadosPage | Lista de chamados (aluno/professor) |
| `/chamados/:id` | Protected | AlunoChamadoDetailPage | Detalhe do chamado |
| `/gerir-turmas` | Professor | GerirTurmasPage | Arquivar, reativar ou excluir turmas |
| `/perfil` | Protected | PerfilPage | Dados, senha, logout |
| `/perfil/gerir-turmas` | Professor | GerirTurmasPage | Gestão via perfil |

### Rotas ADM (`AdminRoute`)

| Rota | Tela | Descrição |
|------|------|-----------|
| `/admin` | AdminDashboardPage | Dashboard (métricas + atalhos) |
| `/admin/professores` | AdminProfessoresPage | Lista de professores |
| `/admin/professores/novo` | AdminNovoProfessorPage | Criar professor |
| `/admin/professores/:id` | AdminProfessorDetailPage | Detalhe do professor |
| `/admin/alunos` | AdminAlunosPage | Lista global de alunos |
| `/admin/alunos/:id` | AdminAlunoDetailPage | Perfil do aluno (dados, edição, mensalidades e atalhos) |
| `/admin/turmas/:id` | AdminTurmaDetailPage | Detalhe da turma (leitura) |
| `/admin/cartas` | AdminCartasPage | Configuração das cartas por modalidade |
| `/admin/uso` | AdminUsoPage | Uso do banco (Railway) e dos arquivos (Cloudflare R2) |
| `/admin/edicao` | AdminEdicaoPage | Hub de ações administrativas |
| `/admin/edicao/matricular` | AdminEdicaoMatricularPage | Matricular aluno |
| `/admin/edicao/remover` | AdminEdicaoRemoverPage | Remover aluno da turma |
| `/admin/edicao/trocar` | AdminEdicaoTrocarPage | Trocar aluno de turma |
| `/admin/edicao/desbloquear` | AdminEdicaoDesbloquearPage | Desbloquear inadimplência |
| `/admin/edicao/professores` | AdminEdicaoProfessoresPage | Ativar, desativar ou excluir professor |
| `/admin/chamados` | AdminChamadosPage | Lista de chamados (ADM) |
| `/admin/chamados/:id` | AdminChamadoDetailPage | Responder chamado |
| `/admin/auditoria` | AdminAuditoriaPage | Log de auditoria (filtro por ação, paginado) |
| `/admin/perfil` | AdminPerfilPage | Perfil do ADM |
| `/admin/administradores` | AdminAdminsPage | Lista de admins (só o dono) |
| `/admin/administradores/novo` | AdminNovoAdminPage | Criar admin com permissões (só o dono) |
| `/admin/administradores/:id` | AdminAdminDetailPage | Permissões, desativar, nova senha, zerar MFA, excluir (só o dono) |

### Navegação inferior (`BottomNav.tsx` / `AdminBottomNav.tsx`)

**Professor:** Início | Turmas | Alunos | Financeiro (badge da fila) | Eventos  
**Aluno (e-mail verificado):** Início | Turmas | Financeiro | Eventos | Avisos  
**Aluno (e-mail pendente):** Verificar | Chamados | Perfil  
**ADM:** Início | Treinadores | Alunos | Edição | Perfil

---

## 8. API REST - endpoints

**Base URL local:** `http://localhost:<PORT>/api/v1` (default porta 3001)  
**Base URL produção:** `https://api.athlonsport.app.br/api/v1`  
**Health check:** `GET /health` (em `https://api.athlonsport.app.br/health`)

Montagem: `apps/backend/src/app.ts`

### Auth - `/api/v1/auth`

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| POST | `/register/aluno` | Público | Cadastro aluno (conta + envio de código de verificação por e-mail) |
| POST | `/login` | Público | Login (e-mail + senha + perfil). ADM pode entrar com `perfil: "PROFESSOR"` na tela de treinador. Se o ADM tem MFA, a resposta traz `requiresMfa: true` |
| POST | `/login/mfa` | Cookie MFA pendente | Confirma login do ADM com código TOTP (6 dígitos) ou código de backup |
| GET | `/mfa/status` | JWT ADM | `{ habilitado, setupPendente, backupCodesRestantes }` |
| POST | `/mfa/setup` | JWT ADM | Gera ou **reutiliza** o secret pendente e devolve QR (`otpauthUrl`, `qrCodeDataUrl`) |
| POST | `/mfa/confirm` | JWT ADM | Ativa MFA com código de 6 dígitos; devolve 8 códigos de backup |
| POST | `/mfa/backup-codes` | JWT ADM | Regenera 8 códigos (invalida os antigos). Corpo: `{ codigo }` TOTP de 6 dígitos |
| POST | `/verificar-email/confirmar` | JWT (aluno) | Confirma e-mail com código de 6 dígitos |
| POST | `/verificar-email/reenviar` | JWT (aluno) | Reenvia código de verificação por e-mail |
| POST | `/recuperar-senha/solicitar` | Público | Envia código de 6 dígitos + link por e-mail |
| POST | `/recuperar-senha/confirmar` | Público | Redefine senha com código ou token do link |
| GET | `/me` | JWT | Perfil atual |
| PATCH | `/me` | JWT | Atualizar perfil |
| POST | `/me/senha` | JWT | Alterar senha (logado; exige senha atual) |
| POST | `/refresh` | Cookie `athlon_refresh` | Renovar tokens (rate limit próprio) |
| POST | `/logout` | JWT | Encerra a sessão e limpa os cookies |

Rate limit: 20 tentativas / 15 min em login, cadastro e recuperação de senha.

### Admin - `/api/v1/admin` (ADM com MFA)

**Permissões:** leituras liberadas para qualquer admin. Escritas em `/professores*` exigem `TREINADORES`; em `/alunos*`, `ALUNOS`. `/uso` exige `USO`, `/auditoria` exige `AUDITORIA`, `/admin/chamados*` exige `CHAMADOS`, `/admin/assinaturas*` exige `ASSINATURAS` e escritas em `/admin/carta-config` exigem `CARTAS`. O dono tem todas. Sem a permissão: `403 SEM_PERMISSAO`. `/auth/me` devolve `admin: { dono, permissoes }`.

### Administradores - `/api/v1/admin/admins` (só o dono, com MFA)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/` | Lista os admins (dono primeiro) |
| POST | `/` | `{ nome, email, senha, permissoes[] }` cria admin |
| PATCH | `/:id` | `{ nome?, permissoes?, ativo? }`; desativar encerra as sessões |
| POST | `/:id/senha` | `{ senha }` nova senha; encerra as sessões |
| POST | `/:id/resetar-mfa` | Zera autenticador e códigos de backup |
| DELETE | `/:id` | Exclui o admin; a auditoria guarda nome e e-mail |

Nenhuma rota altera a conta do dono (`403`). Tudo entra na auditoria (`criar_admin`, `editar_admin`, `senha_admin`, `resetar_mfa_admin`, `excluir_admin`).

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/dashboard` | Métricas globais (+ lista de professores no payload) |
| GET | `/professores` | Lista de professores com contagens (`?busca`, `?ativo`) |
| POST | `/professores` | Criar professor |
| POST | `/professores/:id/reenviar-convite` | Reenvia o e-mail de convite do professor |
| GET | `/professores/:id` | Detalhe + turmas + alunos |
| PATCH | `/professores/:id/status` | `{ ativo: boolean }` desativar/reativar |
| DELETE | `/professores/:id` | Exclusão definitiva (login + turmas; alunos do sistema são preservados) |
| GET | `/professores/:id/turmas` | Turmas do professor |
| GET | `/professores/:id/alunos` | Alunos do professor (`?turmaId`) |
| GET | `/turmas` | Lista turmas da plataforma (`?busca`) |
| GET | `/turmas/:id` | Detalhe da turma (dados + alunos) |
| GET | `/alunos` | Lista alunos (`?busca`, `?semTurma=true`) |
| GET | `/alunos/:id` | Perfil admin (conta, matrículas com datas, mensalidades) |
| DELETE | `/alunos/:id` | Exclusão definitiva do cadastro do aluno |
| POST | `/professores/:id/senha` | `{ senha }` nova senha do treinador (permissão `TREINADORES`); encerra as sessões |
| POST | `/alunos/:id/senha` | `{ senha }` nova senha do aluno (permissão `ALUNOS`); encerra as sessões e confirma o e-mail |
| PATCH | `/professores/:id` | `{ nome, email, chavePix }` corrige o cadastro (permissão `TREINADORES`); e-mail trocado já fica confirmado |
| PATCH | `/alunos/:id` | `{ nome, sobrenome, email, telefone, rg, cpf }` corrige o cadastro (permissão `ALUNOS`). Envie todos os campos: vazio apaga. Com conta no app, o e-mail é obrigatório |
| POST | `/mensalidades/:id/acao` | `{ acao }`: `marcar_paga`, `isentar` ou `desfazer` (permissão `ALUNOS`); recalcula o bloqueio do aluno |
| PATCH | `/mensalidades/:id` | `{ valorCentavos?, vencimento? }` (permissão `ALUNOS`); o vencimento corrigido não muda quando a turma é editada |
| GET | `/bloqueios` | Alunos bloqueados por inadimplência |
| POST | `/alunos/:id/matricular` | `{ turmaId }` matricular e gerar mensalidades |
| POST | `/alunos/:id/afastar` | `{ turmaId }` remover da turma |
| POST | `/alunos/:id/trocar-turma` | `{ turmaOrigemId, turmaDestinoId }` |
| POST | `/alunos/:id/desbloquear` | `{ turmaId }` liberar bloqueio de inadimplência |
| GET | `/auditoria` | Lista eventos de auditoria (`?acao`, `?page`, `?limit`) |
| GET | `/uso` | Tamanho do banco e das tabelas, conexões, e uso do R2 por pasta. Cache de 10 min; `?atualizar=1` ignora o cache (no máximo 1x/min) |

### Turmas - `/api/v1/turmas` (Professor)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/` | Listar turmas |
| POST | `/` | Criar turma |
| GET | `/:id` | Detalhe |
| PATCH | `/:id` | Atualização parcial |
| PATCH | `/:id/basico` | Edição completa dos campos básicos |
| POST | `/:id/foto/upload-url` | URL assinada para upload da foto |
| POST | `/:id/foto/upload` | Upload da foto pela API (alternativa à URL assinada) |
| PATCH | `/:id/foto` | `{ fotoUrl }` grava foto (apaga antiga só após sucesso) |
| GET | `/:id/alunos` | Alunos + status financeiro |
| POST | `/:id/alunos` | Adicionar aluno |
| DELETE | `/:id` | Excluir turma |
| POST | `/:id/arquivar` | Arquivar turma (sai das listas e da cobrança) |
| POST | `/:id/desarquivar` | Reativar turma arquivada |
| PATCH | `/:id/alunos/:alunoId/valor` | Valor próprio do aluno (desconto/bolsa) ou isenção |
| GET | `/:id/chamada` | Chamada de um dia (`?data`, padrão hoje) |
| PUT | `/:id/chamada` | Salvar chamada (presente/falta por aluno) |
| GET | `/:id/frequencia` | % de presença por aluno (últimos 90 dias) |
| GET | `/:id/mensalidades` | Mensalidades da turma |
| GET | `/:id/eventos` | Listar eventos da turma (futuros e passados) |
| POST | `/:id/eventos` | Criar evento (amistoso/campeonato) |
| PATCH | `/:id/eventos/:eventoId` | Editar evento |
| DELETE | `/:id/eventos/:eventoId` | Excluir evento (soft delete) |

Carta do aluno (mesmo prefixo `/api/v1/turmas`, professor):

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/:id/cartas` | Cartas dos alunos da turma |
| PATCH | `/:id/cartas/opcoes` | Liga/desliga ranking e número da carta para os alunos |
| GET | `/:id/cartas/:alunoId` | Carta de um aluno (avaliação atual + histórico) |
| PUT | `/:id/cartas/:alunoId/avaliacao` | Avaliar atributos e posição |
| GET | `/:id/votacoes` | Votações dos colegas da turma |
| POST | `/:id/votacoes` | Abrir votação a partir de uma chamada (4+ presentes) |
| POST | `/:id/votacoes/:votacaoId/encerrar` | Encerrar votação antes do prazo |

### Alunos - `/api/v1/alunos`

| Método | Rota | Auth extra | Descrição |
|--------|------|------------|-----------|
| GET | `/` | JWT | Lista (professor: todos; aluno: próprio) |
| GET | `/me/bloqueio` | Aluno | Status de bloqueio |
| GET | `/minhas-turmas` | Aluno sem bloqueio | Turmas do aluno |
| GET | `/minhas-turmas/:turmaId` | Aluno sem bloqueio | Detalhe |
| GET | `/minhas-turmas/:turmaId/eventos` | Aluno sem bloqueio | Próximos eventos da turma |
| PATCH | `/minhas-turmas/:turmaId` | Aluno sem bloqueio | Camisa/posição |
| GET | `/:id` | Ownership | Detalhe |
| PATCH | `/:id` | Ownership | Atualizar |
| POST | `/preview-turma` | Aluno sem bloqueio | Preview por código |
| GET | `/meus-avisos` | Aluno verificado | Avisos enviados às turmas do aluno (`?turmaId` opcional) |
| GET | `/minhas-turmas/:turmaId/avisos` | Aluno verificado | Avisos de uma turma |
| POST | `/entrar-turma` | Aluno sem bloqueio | Matricular em turma |
| POST | `/:id/desbloquear-inadimplencia` | Professor | Desbloqueio manual |
| POST | `/:id/afastar-turma` | Professor | Afastar da turma |

### Mensalidades - `/api/v1/mensalidades`

| Método | Rota | Auth extra | Descrição |
|--------|------|------------|-----------|
| GET | `/` | JWT | Lista (`?status`, `?turmaId`) |
| GET | `/relatorio` | Professor | Recebido × previsto por mês (`?meses`, padrão 6) |
| GET | `/exportar.csv` | Professor | Exportação CSV (separador `;`) |
| GET | `/:id` | Ownership | Detalhe |
| POST | `/:id/marcar-pago` | Professor | Baixa manual |
| POST | `/gerar` | Professor | Gerar mensalidades |

### Comprovantes

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/v1/comprovantes/fila` | Professor | Fila EM_ANALISE |
| GET | `/api/v1/comprovantes/:id` | Professor | Detalhe + URL assinada |
| POST | `/api/v1/comprovantes/:id/aprovar` | Professor | Aprovar |
| POST | `/api/v1/comprovantes/:id/recusar` | Professor | Recusar |
| POST | `/api/v1/mensalidades/:id/comprovante/upload-url` | Aluno | URL de upload |
| POST | `/api/v1/mensalidades/:id/comprovante/upload` | Aluno | Upload pela API (alternativa à URL assinada) |
| POST | `/api/v1/mensalidades/:id/comprovante` | Aluno | Confirmar envio |

### Dashboard - `/api/v1/dashboard`

| Método | Rota | Auth |
|--------|------|------|
| GET | `/professor` | Professor |
| GET | `/aluno` | Aluno |

### Eventos - `/api/v1/eventos`

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/` | Professor ou aluno verificado | Lista agregada dos eventos das turmas do usuário |
| POST | `/:id/presenca` | Aluno verificado | Confirma "vou" / "não vou" (até o início do evento) |
| GET | `/:id/confirmacoes` | Professor | Quem vai / não vai / sem resposta |

CRUD por turma continua em `/api/v1/turmas/:id/eventos`.

### Notificações - `/api/v1/notificacoes`

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/vapid-public-key` | Chave pública VAPID |
| GET | `/` | Últimas 50 notificações |
| GET | `/contagem` | Contagem não lidas |
| PATCH | `/:id/lida` | Marcar como lida |
| POST | `/marcar-todas-lidas` | Marcar todas |
| POST | `/push-token` | Registrar subscription push (alias → DeviceService) |

### Dispositivos - `/api/v1/dispositivos`

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/` | Registrar/atualizar dispositivo (web ou mobile) |

### Avisos - `/api/v1/avisos` (Professor)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/` | Listar avisos |
| POST | `/` | Criar (imediato ou agendado) |

### Carta do aluno - `/api/v1/carta` (aluno verificado, sem bloqueio)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/` | Minhas cartas (uma por turma) |
| GET | `/turmas/:turmaId/ranking` | Ranking da turma (se o professor liberou) |
| GET | `/votacoes/:id` | Votação aberta: colegas a avaliar |
| PUT | `/votacoes/:id` | Enviar notas (1 a 5 estrelas, anônimo) |

### Chamados (suporte)

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/v1/chamados` | Aluno ou professor | Meus chamados |
| POST | `/api/v1/chamados` | Aluno ou professor | Abrir chamado |
| GET | `/api/v1/chamados/:id` | Aluno ou professor | Detalhe |
| GET | `/api/v1/admin/chamados` | ADM (MFA) | Lista |
| GET | `/api/v1/admin/chamados/:id` | ADM (MFA) | Detalhe |
| PATCH | `/api/v1/admin/chamados/:id` | ADM (MFA) | Responder / mudar status |

### Assinatura do professor

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/v1/assinatura` | Professor (mesmo bloqueado) | Minha assinatura, chave Pix e histórico |
| POST | `/api/v1/assinatura/pagamentos/:id/upload-url` | Professor | URL de upload do comprovante |
| POST | `/api/v1/assinatura/pagamentos/:id/comprovante` | Professor | Confirmar envio |
| GET | `/api/v1/admin/assinaturas` | ADM (MFA) | Professores e situação da assinatura |
| GET | `/api/v1/admin/assinaturas/resumo` | ADM (MFA) | Recebido × previsto no mês |
| GET / PUT | `/api/v1/admin/assinaturas/config` | ADM (MFA) | Chave Pix de recebimento |
| GET / PUT | `/api/v1/admin/assinaturas/professores/:id` | ADM (MFA) | Detalhe e acordo (valor, vencimento, início, observações) |
| POST | `/api/v1/admin/assinaturas/professores/:id/desbloquear` | ADM (MFA) | Libera acesso por 7 dias |
| POST | `/api/v1/admin/assinaturas/pagamentos/:id/marcar-pago` | ADM (MFA) | Pagamento recebido por fora |
| POST | `/api/v1/admin/assinaturas/pagamentos/:id/recusar` | ADM (MFA) | Recusar comprovante |

### Configuração das cartas - `/api/v1/admin/carta-config` (ADM com MFA)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/` | Configuração de todas as modalidades |
| PUT | `/:modalidade` | Salvar atributos, pesos e posições |
| DELETE | `/:modalidade` | Restaurar o padrão |

### Cron - `/api/cron` (protegido por CRON_SECRET)

| Método | Rota | Job |
|--------|------|-----|
| GET | `/avisos` | Processar avisos agendados e fechar votações vencidas |
| GET | `/diario` | Atrasos, bloqueios, notificações |
| GET | `/mensal` | Gerar mensalidades do mês |

### Formato de resposta padrão

**Sucesso:**
```json
{ "data": { ... } }
```

**Erro:**
```json
{ "error": { "code": "CODIGO", "message": "Mensagem legível" } }
```

---

## 9. Banco de dados (PostgreSQL)

**Migrations:** `apps/backend/migrations/` — aplicadas via `pnpm db:migrate`.

Para banco novo, o schema completo está em `apps/backend/migrations/001_schema.sql` (inclui tabelas, índices, enums e dados iniciais).

| Arquivo | Conteúdo |
|---------|----------|
| `001_schema.sql` | Schema base |
| `002_fix_vencimento_pagamentos.sql` | Correção de vencimento |
| `003_email_verificacao.sql` | `Usuario.email_verificado_em` (aluno) |
| `004_sessao_refresh_token.sql` | Tabela `Sessao` (refresh opaco + rotação) |
| `005_mfa_auditoria.sql` | MFA ADM (`MfaBackupCode`, `AuditoriaAdmin`) |
| `006_mfa_backup_codigo.sql` | Coluna `codigo` em `MfaBackupCode` (consulta backup) |
| `007_assinatura_professor.sql` | `AssinaturaPagamento`, `AssinaturaComprovante`, `ConfiguracaoPlataforma`; colunas `Professor.assinatura_*` |
| `008_melhorias_professor.sql` | `ChamadaTreino`, `ChamadaPresenca`; `MatriculaTurma.valor_centavos/isento/valor_motivo`; `Turma.arquivada_em`; índice único `Presenca (evento_id, aluno_id)` |
| `009_carta_aluno.sql` | `CartaAvaliacao`, `CartaVotacao`, `CartaVoto`, `CartaColegas`, `CartaHistorico`; `Turma.carta_ranking/carta_geral_visivel` |
| `010_carta_config.sql` | `CartaConfig` (configuração das cartas por modalidade, editável no admin) |
| `011_admin_hierarquia.sql` | `Usuario.admin_dono` (um só) e `admin_permissoes`; trigger `proteger_admin_dono`; `AuditoriaAdmin.admin_nome/admin_email` e vínculo `ON DELETE SET NULL` |
| `012_recuperacao_tentativas.sql` | `RecuperacaoSenha.tentativas`: bloqueia o código depois de 5 erros |
| `013_admin_mensalidades.sql` | `Pagamento.valor_original_centavos` (isenção pelo admin) e `vencimento_ajustado` |

### Diagrama de relacionamentos

```
Usuario (1) ── (0..1) Professor ── (N) Turma
Usuario (1) ── (0..1) Aluno
Aluno (N) ── MatriculaTurma ── (N) Turma
Aluno + Turma ── (N) Pagamento
Pagamento (1) ── (N) Comprovante
Turma (1) ── (N) Evento ── (N) Presenca   [RSVP: vou / não vou]
Turma (1) ── (N) ChamadaTreino ── (N) ChamadaPresenca
Aluno + Turma ── CartaAvaliacao / CartaColegas / CartaHistorico
ChamadaTreino (1) ── (0..1) CartaVotacao ── (N) CartaVoto
Professor (1) ── (N) AssinaturaPagamento ── (N) AssinaturaComprovante
Usuario (1) ── (N) Notificacao
Usuario (1) ── (N) RecuperacaoSenha
Usuario (1) ── (N) Dispositivo
Usuario (1) ── (N) TokenPushFcm   [legado - migrado para Dispositivo]
Professor + Turma ── (N) AvisoProfessor
Usuario (1) ── (N) Chamado
```

### Tabelas principais

| Tabela | Descrição |
|--------|-----------|
| `Usuario` | Conta de acesso (e-mail, senha_hash, perfil, `email_verificado_em`) |
| `Professor` | Extensão do usuário treinador (chave_pix, `assinatura_*`) |
| `Aluno` | Dados do atleta (usuario_id opcional) |
| `Turma` | Turma/equipe com mensalidade, PIX, convite, foto, `arquivada_em`, opções da carta |
| `MatriculaTurma` | Vínculo aluno-turma (afastado, bloqueio, camisa, valor próprio/isenção) |
| `Pagamento` | Mensalidade de um mês (status, vencimento, valor) |
| `Comprovante` | Arquivo enviado pelo aluno |
| `Notificacao` | Notificação in-app |
| `RecuperacaoSenha` | Código e link mágico para redefinir senha (expira em 15 min) |
| `Dispositivo` | Dispositivo registrado (web/mobile) para push e metadados |
| `TokenPushFcm` | Subscription Web Push (legado; migrado para `Dispositivo`) |
| `AvisoProfessor` | Avisos do professor para turma |
| `Evento` | Amistosos e campeonatos por turma |
| `Chamado` | Suporte aluno/professor → ADM |
| `Sessao` | Refresh token opaco (rotação, revogação) |
| `MfaBackupCode` | Códigos de backup do MFA ADM (`codigo` consultável no banco) |
| `AuditoriaAdmin` | Log de ações administrativas sensíveis |
| `VerificacaoEmail` | Códigos de verificação de e-mail do aluno |
| `Presenca` | Confirmação em jogos (`CONFIRMADA` = vou, `AUSENTE` = não vou) |
| `ChamadaTreino` / `ChamadaPresenca` | Chamada do treino por dia e presença por aluno |
| `AssinaturaPagamento` / `AssinaturaComprovante` | Cobrança mensal do professor e comprovantes |
| `ConfiguracaoPlataforma` | Chave/valor: Pix do dono, última execução dos jobs |
| `CartaAvaliacao` / `CartaColegas` / `CartaHistorico` | Avaliação do treinador, nota dos colegas e evolução da carta |
| `CartaVotacao` / `CartaVoto` | Votação dos colegas após o treino |
| `CartaConfig` | Atributos e posições da carta por modalidade (admin) |

### Segurança do banco

- Acesso **somente via backend** (conexão `DATABASE_URL` no Railway).
- **Não usa auth externo** — autenticação própria com JWT.
- Em produção, o PostgreSQL fica na rede interna do Railway (não exposto publicamente).

---

## 10. Regras de negócio

### Mensalidades

- Geradas ao: criar turma, matricular aluno, cron mensal (dia 1).
- **Aluno novo:** se o vencimento do mês já passou na data de entrada, a 1ª mensalidade é do mês seguinte (não nasce atrasado).
- **Valor por aluno:** `MatriculaTurma.valor_centavos` (desconto/bolsa) e `isento`; sem valor próprio vale o da turma. Mudanças valem da mensalidade em aberto em diante.
- Turma arquivada (`Turma.arquivada_em`) não gera mensalidades e não aceita novos alunos pelo código.
- Unique: `(aluno_id, turma_id, mes_referencia)` - não duplica mês.
- Dia de vencimento limitado a **28** (evita problemas em fevereiro).
- Meses futuros não aparecem na listagem.
- **Status efetivo:** `PENDENTE`/`RECUSADO` com vencimento passado exibido como `ATRASADO` antes do cron persistir.
- Cron diário persiste `ATRASADO` no banco.

### Inadimplência

- **Regra:** `MESES_PARA_BLOQUEIO = 2` mensalidades atrasadas **na mesma turma**.
- Flag: `MatriculaTurma.bloqueado_inadimplencia` (por turma).
- Efeito: bloqueia acesso a minhas turmas e entrar em turma.
- Desbloqueio: automático ao regularizar OU manual pelo professor.
- Sincronizado após pagamentos, dashboard e crons.

### Comprovantes

- Upload direto ao **Cloudflare R2** (URL assinada), prefixo `comprovantes/` (privado).
- Tipos aceitos: JPEG, PNG, WebP, PDF.
- Status que permitem envio: `PENDENTE`, `RECUSADO`, `ATRASADO`.
- Envio → `EM_ANALISE`; aprovação → `PAGO`; recusa → `RECUSADO`.
- Sem R2 configurado, uploads retornam erro 503 (`STORAGE_UNAVAILABLE`).
- Após **aprovar** ou **recusar**, o arquivo é removido do R2 e `arquivo_url` fica `null`.
- URL assinada de leitura no **detalhe** do comprovante; na **fila** (`GET /comprovantes/fila`) o campo `previewUrl` traz thumbnail assinada para imagens (PDF não gera preview).
- **Aluno (UI):** envio preferencial em 3 passos — copiar PIX → escolher arquivo → `POST .../upload-url`, PUT no R2, `POST .../comprovante` com `arquivoUrl` (`StepIndicator` na tela da mensalidade).
- **Professor (UI):** fila com preview, aprovação rápida e atalho para revisar no detalhe.

### Turmas

- Código convite: 8 caracteres alfanuméricos únicos.
- PIX obrigatório na criação.
- Professor pode adicionar aluno sem conta (só nome/telefone).
- Arquivar (`POST /turmas/:id/arquivar`) tira a turma das listas e da cobrança e mantém o histórico; `POST /turmas/:id/desarquivar` reativa.
- Excluir turma remove dados relacionados (pagamentos, comprovantes, matrículas).

### Assinatura do professor (cobrança da plataforma)

- Professor só entra por convite do ADM (sem cadastro aberto); o valor é combinado caso a caso.
- Ficha no `Professor`: `assinatura_valor_centavos`, `assinatura_dia_vencimento` (1 a 28), `assinatura_inicio`, `assinatura_observacoes`.
- Cobranças em `AssinaturaPagamento` (uma por mês, única por professor e mês), comprovantes em `AssinaturaComprovante` (R2, mesmo prefixo `comprovantes/`).
- Primeira cobrança: mês do início, ou o seguinte se o vencimento daquele mês já passou na data de início.
- Bloqueio: `MESES_PARA_BLOQUEIO_PROFESSOR = 2` cobranças atrasadas → `assinatura_bloqueada`; a API responde `403 ASSINATURA_BLOQUEADA` nas rotas de professor (exceto `/assinatura`). Desbloqueia sozinho ao regularizar ou por 7 dias via ADM (`assinatura_liberada_ate`).
- Chave Pix do dono em `ConfiguracaoPlataforma` (`pix_chave`, `pix_recebedor`).
- API: `GET /assinatura`, `POST /assinatura/pagamentos/:id/upload-url`, `POST /assinatura/pagamentos/:id/comprovante`; ADM em `/admin/assinaturas/*` (`resumo`, `config`, `professores/:id`, `pagamentos/:id/marcar-pago`, `pagamentos/:id/recusar`, `professores/:id/desbloquear`).

### Avisos

- Enviados para todos alunos **ativos** (não afastados) da turma.
- Imediato ou agendado (`agendado_para`).
- Agendados processados pelo cron horário.

### Chamada e confirmação em jogos

- `ChamadaTreino` (uma por turma e dia) + `ChamadaPresenca` (presente sim/não por aluno). API: `GET/PUT /turmas/:id/chamada?data=YYYY-MM-DD`, `GET /turmas/:id/frequencia`. Não aceita dia futuro.
- Jogos usam a tabela `Presenca` (`CONFIRMADA` = vou, `AUSENTE` = não vou). Aluno: `POST /eventos/:id/presenca`; professor: `GET /eventos/:id/confirmacoes`. Só para eventos futuros.

### Carta do aluno (estilo FUT)

Ideia inspirada no app Manchete (cartas de vôlei da galera), refeita para o Athlon.

- **Conta** (em `packages/shared-types/src/carta.ts`, a mesma no servidor e no app):
  geral = 60% avaliação do treinador + 40% nota dos colegas + ajuste de presença.
  - Treinador: atributos de 40 a 99; o geral técnico usa os pesos da posição (ex.: levantador pesa 45% levantamento). Vôlei: SAQ, REC, LEV, ATA, BLO e DED (Dedicação: esforço, pontualidade e atenção nos treinos; substituiu Defesa, e avaliações antigas com `def` continuam valendo).
  - Colegas: depois do treino, quem esteve presente dá 1 a 5 estrelas aos outros (anônimo, ninguém vota em si).
    A rodada só conta com 3+ votos; com 5+ descarta a maior e a menor nota. Cada rodada mexe no máximo 2 pontos no geral.
    Sem votação ainda, vale só o treinador.
  - Presença (últimos 30 dias, mínimo 2 chamadas): 100% dá +2, 75% dá 0, 50% dá -2, abaixo disso até -3.
  - Níveis (cor da carta): Pedra (até 69), Bronze (70 a 79), Prata (80 a 89), Ouro (90 a 98), Lenda (99, o máximo).
    O formato e os detalhes crescem com o nível: Pedra é um escudo simples; Bronze ganha ombros curvos, textura e rebites;
    Prata, bico no topo, borda dupla e losangos; Ouro, coroa, cintura, raios e brilhos. A Lenda tem pontas, borda luminosa
    animada e luz de fogo oscilando, em preto, vermelho, laranja e amarelo.
- **Modalidades**: vôlei, futebol, futsal, basquete, handebol e genérico. A carta usa a modalidade da turma.
  O padrão de cada uma fica no código; o admin pode trocar atributos (3 a 6) e posições com pesos (1 a 8, somando 100%)
  em `/admin/cartas` (Edição > Cartas dos alunos), com prévia por nível e tela cheia. "Restaurar padrão" volta ao código.
  Atributo novo vale 60 até o treinador avaliar de novo; renomear não perde as notas (a chave fica a mesma).
- **Tabelas** (migration 009): `CartaAvaliacao`, `CartaVotacao` (uma por chamada, aberta 48 h), `CartaVoto`,
  `CartaColegas` (valor atual dos colegas), `CartaHistorico` (seta e gráfico de evolução);
  `Turma.carta_ranking` e `Turma.carta_geral_visivel`. Migration 010: `CartaConfig` (config JSON por modalidade,
  cache de 60 s no servidor).
- **API treinador**: `GET /turmas/:id/cartas`, `PATCH /turmas/:id/cartas/opcoes`, `GET /turmas/:id/cartas/:alunoId`,
  `PUT /turmas/:id/cartas/:alunoId/avaliacao`, `GET|POST /turmas/:id/votacoes`, `POST /turmas/:id/votacoes/:vid/encerrar`.
- **API aluno**: `GET /carta`, `GET /carta/turmas/:turmaId/ranking`, `GET|PUT /carta/votacoes/:id`.
- **API admin** (MFA): `GET /admin/carta-config`, `PUT /admin/carta-config/:modalidade`,
  `DELETE /admin/carta-config/:modalidade` (restaura o padrão). Ambas ficam na auditoria.
- Votações vencidas fecham nas leituras e no cron horário (a API dorme no plano gratuito).
- **Telas do aluno**: resumo da carta no Início, `/minha-carta` (carta, como é calculada, evolução, ranking com pódio)
  e `/votacao/:id`. Tocar na carta abre a tela cheia com animação. Lá a carta balança de leve, gira em 3D ao arrastar e vira ao tocar (ou no botão "Ver o verso", Enter/Espaço e setas). O verso mostra o nome, posição e turma, a conta (treinador, colegas, presença), a evolução, o ranking e a data da avaliação; se o treinador oculta o número, mostra só o nível. Fecha no X ou no Esc. Notificações: carta chegou/atualizada, votação aberta, destaque do treino.

### Relatório e exportação

- `GET /mensalidades/relatorio?meses=6`: previsto, recebido, em análise, a vencer e atrasado por mês.
- `GET /mensalidades/exportar.csv[?mes=YYYY-MM]`: CSV com BOM e `;` (Excel pt-BR), sem meses futuros.

### Eventos de turma

- Tipos expostos na UI: **AMISTOSO** e **CAMPEONATO** (treino não é cadastrado pelo app).
- Professor cadastra na tela da turma (`/turmas/:id`): tipo, adversário, data/hora, local e descrição opcional.
- Título gerado automaticamente quando omitido (ex.: "Amistoso vs Time X").
- Novos eventos nascem com `permite_confirmacao_aluno = true`: o aluno confirma "vou" / "não vou" até o início (ver "Chamada e confirmação em jogos").
- Exclusão é soft delete (`ativo = false`).
- Ao criar, notificação `EVENTO_TURMA` para todos alunos ativos da turma (in-app + push).
- Ao editar um evento futuro, se mudar data/hora ou local, os alunos recebem "Amistoso/Campeonato mudou de horário" ou "mudou de local"; ao excluir um evento futuro, recebem "... cancelado" (mesmo tipo `EVENTO_TURMA`). Horários nas notificações em horário de Brasília.
- **Aluno:** card "Próximo evento" no dashboard (o mais próximo entre todas as turmas); lista "Próximos eventos" na tela da turma; página `/eventos` com filtros **Próximos**, **Passados** e **Todos** (`passado` na API agregada `GET /eventos`).
- **Professor:** lista agregada em `/eventos` e passados permanecem no detalhe da turma para editar/excluir.
- Implementação: `apps/backend/src/modules/eventos/eventos.service.ts`; tabela `Evento` em `001_schema.sql`.

---

## 11. Notificações e cron jobs

### Notificações automáticas

| Evento | Destinatário | Tipo | Quando |
|--------|--------------|------|--------|
| Nova mensalidade | Aluno | `MENSALIDADE_NOVA` | Cron mensal (dia 1): só mensalidades do mês em aberto (isentos não recebem), uma vez por mensalidade |
| Mensalidade atrasada | Aluno | `MENSALIDADE_ATRASADA:{turmaId}` | Cron diário (máx. 1x/semana) |
| Aviso do professor | Aluno | `AVISO_PROFESSOR` | Imediato ou cron horário |
| Evento da turma | Aluno | `EVENTO_TURMA` | Treinador cria, muda horário/local ou cancela amistoso/campeonato |
| Comprovante aprovado | Aluno | `COMPROVANTE_APROVADO` | Ação do professor |
| Comprovante recusado | Aluno | `COMPROVANTE_RECUSADO` | Ação do professor |
| Pagamento confirmado | Aluno | `PAGAMENTO_CONFIRMADO` | Marcar pago manual |
| Comprovante para validar | Professor | `COMPROVANTE_RECEBIDO` | Aluno envia comprovante |
| Cobrança da assinatura | Professor | `ASSINATURA_COBRANCA` | Cron diário (1x/dia, de 3 dias antes do vencimento até pagar) |
| Assinatura paga / recusada | Professor | `ASSINATURA_PAGA` / `ASSINATURA_RECUSADA` | Ação do ADM |
| Comprovante de assinatura | ADM | `ASSINATURA_COMPROVANTE` | Professor envia comprovante |
| Carta chegou / atualizada | Aluno | `CARTA_AVALIACAO` | Treinador avalia o aluno |
| Votação aberta | Aluno (presentes) | `CARTA_VOTACAO` | Treinador abre a votação do treino |
| Destaque do treino | Aluno | `CARTA_DESTAQUE` | Votação fecha (maior nota dos colegas) |

Toda notificação in-app também dispara **Web Push** (barra do sistema / PWA), se o usuário tiver um dispositivo `WEB` registrado.

Em produção as chaves **VAPID já estão no Railway**. O frontend pede permissão e grava a subscription **no login** (aluno e professor), não só ao abrir o sino.

### Arquitetura de notificações

```
Evento de negócio
       ↓
NotificationService.send()
       ↓
├── InAppProvider      → tabela Notificacao (+ url deep link)
└── WebPushProvider    → dispositivos push_provider = WEB
```

Registro de dispositivos via `DeviceService` (`POST /api/v1/dispositivos`):

| Campo | Descrição |
|-------|-----------|
| `platform` | `WEB`, `ANDROID`, `IOS` |
| `pushProvider` | `WEB` (subscription VAPID) ou `EXPO` (legado, dispositivos antigos) |
| `pushToken` | Token do canal |
| `notificationPermission` | `granted`, `denied`, `default` |

O endpoint legado `POST /notificacoes/push-token` delega ao `DeviceService` (compatibilidade PWA).

### Agendadores

| Ambiente | Job | Horário | Onde |
|----------|-----|---------|------|
| Local (dev) | Avisos | A cada hora | `node-cron` em `server.ts` |
| Local (dev) | Diário | 06:00 | `node-cron` |
| Local (dev) | Mensal | 07:00 dia 1 | `node-cron` |
| Produção | Avisos | A cada hora | `node-cron` no Railway |
| Produção | Diário | 06:00 | `node-cron` no Railway |
| Produção | Mensal | 07:00 dia 1 | `node-cron` no Railway |

O job horário processa avisos agendados e fecha votações da carta vencidas. O diário também roda a cobrança das assinaturas (`runAssinaturasDiario`); o mensal gera as mensalidades e as cobranças de assinatura do mês.

Endpoints manuais (opcional, com `CRON_SECRET`): `GET /api/cron/avisos`, `/diario`, `/mensal`.

> Todos os crons rodam no processo Express do Railway (`CRON_ENABLED=true` por padrão).
> Como a API pode "dormir" no Railway (`sleepApplication`), há **recuperação automática** (`jobs/catch-up.ts`): a última execução do diário e do mensal fica em `ConfiguracaoPlataforma` (`job_diario_ultimo`, `job_mensal_ultimo`), e ao subir ou receber tráfego (no máximo a cada 10 min) a API roda o que ficou pendente. Os jobs são idempotentes. O `railway.toml` também executa migrations e seed do ADM na subida do serviço.

---

## 12. Autenticação e segurança

- Senhas com **bcrypt** (12 rounds).
- Tokens JWT com secrets separados (access e refresh). O access token vai no cookie httpOnly `athlon_access` (15 min); `Authorization: Bearer` continua aceito.
- **Sessão httpOnly:** refresh opaco em cookie (`COOKIE_DOMAIN`, ex. `.athlonsport.app.br`), rotação em `POST /auth/refresh` e revogação na tabela `Sessao` (migration `004_sessao_refresh_token.sql`). Um token recém-rotacionado ainda é aceito por **60 s** (resposta perdida por F5, duas abas ou API acordando); reuso depois disso derruba todas as sessões do usuário.
- Refresh automático no frontend (`apps/frontend/src/lib/api.ts`).
- Rate limit global na API, em login/cadastro/recuperação, no refresh e no código de convite (`middleware/rate-limit.ts`).
- `validateOrigin`: requisições de escrita precisam vir de uma origem permitida (`CORS_ORIGIN`), proteção contra CSRF com cookies.
- `CRON_SECRET` protege endpoints de cron manuais.
- **Nunca** commitar `.env` (está no `.gitignore`).
- Secrets (`JWT_*`, `DATABASE_URL`, `R2_*`, `VAPID_PRIVATE_KEY`) **somente** no Railway.
- **MFA TOTP obrigatório para ADM** (`/admin/perfil`). O secret pendente é reutilizado (não gera conta nova no autenticador a cada clique). Login: `POST /auth/login` + `POST /auth/login/mfa`. Após o código, o cookie httpOnly `athlon_mfa_device` (7 dias) **lembra o navegador**: nos logins seguintes basta a senha. Ele é ligado à data de ativação do MFA, então reconfigurar o MFA invalida os aparelhos lembrados; o logout não o apaga.
- **Auditoria ADM:** ações sensíveis (login MFA, CRUD admin, etc.) registradas em `AuditoriaAdmin`; consulta em `GET /admin/auditoria` e tela `/admin/auditoria`.

### Recuperação de senha ("Esqueci minha senha")

Fluxo em duas etapas, disponível nas telas de login de **treinador** (inclui ADM), **aluno**:

1. Usuário informa o e-mail → `POST /auth/recuperar-senha/solicitar`
2. Sistema gera **código de 6 dígitos** + **link mágico** (válidos por 15 minutos) e tenta enviar por e-mail
3. Usuário confirma identidade de uma das formas:
   - **Código:** digita o código + nova senha em `/login/{professor|aluno}/esqueci-senha`
   - **Link:** abre o link do e-mail em `/login/{professor|aluno}/redefinir-senha/:token`
4. `POST /auth/recuperar-senha/confirmar` atualiza a senha e invalida tokens pendentes

A resposta do passo 1 é sempre genérica (*"Se o e-mail estiver cadastrado, você receberá um código"*) para não revelar se o e-mail existe.

**Alterar senha no perfil** (`POST /auth/me/senha`) continua separado: exige estar logado e informar a senha atual.

### Verificação de e-mail (aluno)

Fluxo obrigatório após o cadastro (`POST /auth/register/aluno`):

1. Sistema envia **código de 6 dígitos** por e-mail (válido por 30 minutos)
2. Aluno informa o código em `/verificar-email` → `POST /auth/verificar-email/confirmar`
3. Até confirmar, o app restringe navegação (`AlunoEmailGate`): apenas `/verificar-email`, `/perfil`, `/chamados` e logout
4. Após verificar, o aluno entra na turma em **Minhas turmas** com o código de convite (`POST /alunos/entrar-turma`)

Reenvio: `POST /auth/verificar-email/reenviar` (rate limit igual ao login).

Migration: `apps/backend/migrations/003_email_verificacao.sql` (`Usuario.email_verificado_em`).

#### Envio de e-mail (Resend)

O backend envia e-mails via [Resend](https://resend.com) (`apps/backend/src/lib/email.ts`).

| Tipo | Quando |
|------|--------|
| Recuperação de senha | Usuário solicita "Esqueci minha senha" |
| Verificação de e-mail | Aluno se cadastra (código 6 dígitos) |
| Chamado respondido | ADM responde chamado de aluno ou professor |

| Variável | Descrição |
|----------|-----------|
| `RESEND_API_KEY` | Chave da API Resend |
| `EMAIL_FROM` | Remetente (ex.: `ATHLON <noreply@athlonsport.app.br>`) |
| `APP_URL` | URL do frontend para montar links (ex.: chamado, redefinição de senha) |

> **Status:** Resend **configurado e funcionando em produção**. Guia de setup: [config-resend-web-push.md](./config-resend-web-push.md).
**Desenvolvimento local sem Resend:** se `RESEND_API_KEY` estiver vazio, o backend **não envia e-mail** e imprime no terminal do `pnpm dev:backend`:

```
[email:dev] Recuperação de senha para usuario@email.com
  Código: 123456
  Link: http://localhost:5173/login/professor/redefinir-senha/...
```

Use esse log para testar o fluxo localmente.

---

## 13. PWA, app Play Store e Web Push

Web, PWA e app da Play Store usam **o mesmo frontend** (`apps/frontend`). O app da loja é um shell nativo (`apps/mobile`) com WebView apontando para o site em produção.

### Canais de instalação

| Canal | Como acessa |
|-------|-------------|
| **Web** | Navegador → https://athlonsport.app.br |
| **PWA** | Instalar pelo Chrome (Android) ou Safari (iOS) |
| **Play Store** | App `apps/mobile` (Expo + WebView) |

Guia Play Store: [play-store-mobile.md](./play-store-mobile.md)

### PWA e instalação

- Manifest: nome ATHLON, `start_url: /`, tema `#F3F2EF`, display `standalone`, ícones 192×192 e 512×512.
- Service Worker com auto-update (`vite-plugin-pwa`); ícone maskable no manifest.
- **Android / Chromium:** banner com botão "Instalar app" aciona o prompt nativo (`beforeinstallprompt`).
- **iOS / Safari:** tutorial (Safari → Compartilhar → Adicionar à Tela de Início). Dispensa por 7 dias no `localStorage`.
- Nenhum convite é exibido se o app já estiver em modo standalone (instalado) **ou** dentro do shell Play Store (`isAthlonMobileApp()`).

**Arquivos:**

| Arquivo | Papel |
|---------|-------|
| `apps/frontend/src/lib/is-athlon-app.ts` | Detecta WebView do app Play Store |
| `apps/frontend/src/lib/use-pwa-install.ts` | Hook: detecção iOS/standalone/app nativo, eventos de instalação |
| `apps/frontend/src/lib/pwa-install-storage.ts` | Persistência da dispensa do tutorial iOS |
| `apps/frontend/src/components/pwa/PwaInstallPrompt.tsx` | Banner de convite (Android e iOS) |
| `apps/frontend/src/components/pwa/TutorialInstalacaoIOS.tsx` | Modal passo a passo para iOS |
| `apps/mobile/App.tsx` | WebView + injeção `window.__ATHLON_APP__` |

### Web Push (PWA no browser)

**Status produção (ago/2026):** VAPID configurado no Railway. Push da barra do sistema ativo para quem concedeu permissão.

1. Após login de **aluno** ou **professor**, o app solicita permissão de notificação (`registrarPushNotifications` no `AuthProvider`).
2. Frontend obtém a chave VAPID pública (`GET /notificacoes/vapid-public-key`). Sem essa chave a subscription não é criada.
3. Cria/atualiza a subscription no Service Worker e envia para `POST /api/v1/dispositivos` (`pushProvider: WEB`, `pushToken` = JSON da subscription).
4. `public/push-handler.js` (importado pelo SW do `vite-plugin-pwa`) chama `showNotification` na barra do sistema, mesmo com o app fechado.
5. `WebPushProvider` envia com TTL 24h e `urgency: high`. Subscriptions 404/410/403 são removidas.

**Requisitos no aparelho:** HTTPS; permissão concedida; no **iOS**, PWA instalado na Tela de Início (16.4+). Dentro do WebView da Play Store o push web é limitado.

O endpoint legado `POST /notificacoes/push-token` ainda funciona (delega ao `DeviceService`).

**Guia:** [config-resend-web-push.md](./config-resend-web-push.md) (Parte B) e [web-push-producao.md](./web-push-producao.md)

Chaves já estão no Railway de produção. Só regenere com `pnpm --filter @athlon/backend generate-vapid-keys` se houver comprometimento — todos os aparelhos precisarão se inscrever de novo.

---

## 14. Variáveis de ambiente

### Backend - `apps/backend/.env`

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `DATABASE_URL` | Sim | PostgreSQL (local ou Railway) |
| `DATABASE_SSL` | Não | `true` em produção Railway |
| `JWT_SECRET` | Sim | Secret do access token |
| `JWT_REFRESH_SECRET` | Sim | Secret do refresh token |
| `PORT` | Não | Porta local (default 3001) |
| `CORS_ORIGIN` | Não | Origem(s) CORS (local: `http://localhost:5173`; prod: `https://athlonsport.app.br`) |
| `APP_URL` | Não | URL do frontend para links mágicos (default: `CORS_ORIGIN`) |
| `COOKIE_DOMAIN` | Não | Domínio dos cookies de sessão (padrão em produção: `.athlonsport.app.br`) |
| `R2_ACCOUNT_ID` | Upload* | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | Upload* | R2 access key |
| `R2_SECRET_ACCESS_KEY` | Upload* | R2 secret key |
| `R2_BUCKET` | Não | Default: `athonsport` |
| `R2_PUBLIC_BASE_URL` | Upload* | URL pública do bucket principal (usada para fotos se `R2_FOTOS_PUBLIC_BASE_URL` não estiver definida) |
| `R2_FOTOS_BUCKET` | Não | Bucket público só das fotos de turma (recomendado: deixa o bucket principal, com os comprovantes, privado) |
| `R2_FOTOS_PUBLIC_BASE_URL` | Não | URL pública do bucket de fotos |
| `CRON_SECRET` | Não | Proteção dos endpoints `/api/cron/*` manuais |
| `CRON_ENABLED` | Não | Default `true`; desabilita `node-cron` |
| `VAPID_PUBLIC_KEY` | Produção | Web Push (já configurado no Railway) |
| `VAPID_PRIVATE_KEY` | Produção | Web Push (já configurado no Railway) |
| `VAPID_SUBJECT` | Produção | `mailto:suporte@athlonsport.app.br` |
| `RESEND_API_KEY` | Recuperação de senha | Chave Resend |
| `EMAIL_FROM` | Recuperação de senha | Remetente (ex.: `ATHLON <noreply@athlonsport.app.br>`) |
| `SENTRY_DSN` | Não | Endereço do projeto no Sentry; sem ela, os erros da API ficam só no log do Railway |
| `USO_LIMITE_BANCO_MB` | Não | Limite usado no painel de uso para o banco (padrão 5000, volume do Railway) |
| `USO_LIMITE_ARQUIVOS_MB` | Não | Limite usado no painel de uso para o R2 (padrão 10000, plano gratuito) |
| `RECOVERY_SHOW_CODE` | Dev | `true` exibe código na tela sem e-mail (desligar em produção) |
| `ADMIN_EMAIL` | Seed ADM | E-mail do administrador (`pnpm seed:admin`) |
| `ADMIN_PASSWORD` | Seed ADM | Senha inicial do administrador |
| `ADMIN_NOME` | Seed ADM | Nome exibido (opcional) |

\* Obrigatório para upload de comprovantes e fotos de turma.

### Frontend - `apps/frontend/.env`

| Variável | Descrição |
|----------|-----------|
| `VITE_API_URL` | URL da API. Local: `http://localhost:3001/api/v1`. Sem valor, usa `/api/v1` (mesmo domínio) |
| `VITE_SENTRY_DSN` | Opcional. Endereço do projeto do site no Sentry; vale a partir do próximo build |

**Ligar o Sentry:** em sentry.io, crie dois projetos (Node.js/Express para a API e React para o site) e copie o DSN de cada um. Defina `SENTRY_DSN` no Railway e `VITE_SENTRY_DSN` na Vercel e publique de novo o site. A linha "Aviso de erros" em `/admin/uso` passa a mostrar "Ligado". Só vão erros 500, falhas de tarefa automática, de e-mail e de push, e telas quebradas; não vão cookies, corpo das requisições, parâmetros de URL nem e-mails.

### Vercel (frontend)

O `buildCommand` do `vercel.json` já define `VITE_API_URL=/api/v1`: o navegador chama o próprio `athlonsport.app.br` e os rewrites do `vercel.json` (e a função `api/v1/[...path].js`) encaminham para `https://api.athlonsport.app.br`. Não é preciso configurar `VITE_API_URL` no painel da Vercel.

**Não** configure variáveis de backend na Vercel — apenas no Railway.

### Railway (backend)

Todas as variáveis do backend listadas acima. O `DATABASE_URL` é injetado automaticamente ao vincular o serviço PostgreSQL.

Exemplo de produção:

```
CORS_ORIGIN=https://athlonsport.app.br
APP_URL=https://athlonsport.app.br
```

Guia completo de deploy: [DEPLOY.md](./DEPLOY.md)

---

## 15. Desenvolvimento local

### Pré-requisitos

- Node.js 22 (o projeto fixa `22.x` em `package.json` > `engines` e em `.nvmrc`; o Railway e a Vercel usam essa versão)
- pnpm 9.x (`packageManager` no `package.json`)
- PostgreSQL local (ou instância remota com `DATABASE_URL`)

### Passo a passo

```bash
# 1. Clonar repositório
git clone <url-do-repo>
cd Athlon

# 2. Instalar dependências (OBRIGATÓRIO usar pnpm, não npm)
pnpm install

# 3. Configurar PostgreSQL
#    - Criar banco local (ex.: athonsport)
#    - Copiar apps/backend/.env.example → apps/backend/.env
#    - Ajustar DATABASE_URL

# 4. Aplicar migrations e criar ADM
pnpm db:migrate
pnpm seed:admin

# 5. Configurar frontend
cp apps/frontend/.env.example apps/frontend/.env
# VITE_API_URL=http://localhost:3001/api/v1

# 6. Testar conexão com banco
pnpm test:db

# 7. Rodar em dois terminais
pnpm dev:backend    # API em http://localhost:3001
pnpm dev:frontend   # PWA em http://localhost:5173

# Ou ambos juntos:
pnpm dev

# 8. Rodar testes automatizados (recomendado antes do deploy)
pnpm test
```

### Proxy local

O Vite (`vite.config.ts`) faz proxy de `/api` para o backend em desenvolvimento quando `VITE_API_URL` não é usado com URL absoluta.

### Storage (R2) em dev

Opcional. Sem as variáveis `R2_*`, uploads de comprovante/foto retornam 503. Para testar uploads localmente, configure um bucket R2 no Cloudflare.

---

## 16. Deploy em produção (Vercel + Railway)

### Arquitetura

- **Vercel:** frontend PWA em `https://athlonsport.app.br`
- **Railway:** API Express em `https://api.athlonsport.app.br` + PostgreSQL + crons (`node-cron`)
- **Cloudflare R2:** storage de comprovantes e fotos de turma
- **Resend:** e-mail transacional

Guia passo a passo: **[DEPLOY.md](./DEPLOY.md)**

### Passo a passo resumido

1. **Railway**
   - Criar projeto com serviço PostgreSQL + serviço da API (GitHub repo)
   - Configurar variáveis de ambiente (ver §14 e DEPLOY.md)
   - Vincular `DATABASE_URL` do Postgres ao serviço da API
   - Deploy automático via `railway.toml` (migrations + seed + start)
   - Configurar domínio `api.athlonsport.app.br`

2. **Vercel**
   - Importar repositório (frontend)
   - Build: `VITE_API_URL=/api/v1 pnpm run build:frontend` (já definido no `vercel.json`, com proxy para a API)
   - Domínio `athlonsport.app.br`

3. **Cloudflare R2**
   - Bucket com prefixos `comprovantes/` (privado) e `turmas-fotos/` (público)
   - Configurar `R2_PUBLIC_BASE_URL` para fotos de turma

4. **Resend**
   - Verificar domínio `athlonsport.app.br` (SPF, DKIM, DMARC)
   - Configurar `RESEND_API_KEY` e `EMAIL_FROM` no Railway

5. **Validar**
   - `https://api.athlonsport.app.br/health` → `{"status":"ok"}`
   - `pnpm test`
   - Testar login e fluxo de comprovante
   - Chrome DevTools → Application → Manifest (Installability OK)
   - Testar instalação PWA no Android e tutorial iOS no Safari

### O que NÃO vai no Git

- `apps/backend/.env`
- `apps/frontend/.env`
- `node_modules/`, `dist/`

O `.gitignore` já protege esses arquivos. Use `.env.example` como referência.

---

## 17. Scripts disponíveis

| Comando | Descrição |
|---------|-----------|
| `pnpm install` | Instala dependências do monorepo |
| `pnpm dev` | Frontend + backend em paralelo |
| `pnpm dev:frontend` | Só frontend (Vite :5173) |
| `pnpm dev:backend` | Só backend (Express + crons locais) |
| `pnpm dev:mobile` | Expo dev server (`apps/mobile`) |
| `pnpm build` | Build completo (shared-types + backend + frontend) |
| `pnpm build:frontend` | Build só do frontend (Vercel) |
| `pnpm build:backend` | Build só do backend (Railway) |
| `pnpm build:vercel` | Alias para `build:frontend` |
| `pnpm db:migrate` | Aplica migrations SQL |
| `pnpm test` | Testes de shared-types, frontend e backend |
| `pnpm typecheck` | Checagem de tipos do backend e do frontend |
| `pnpm test:db` | Testa conexão PostgreSQL |
| `pnpm seed:admin` | Cria usuário ADM inicial no banco |
| `pnpm --filter @athlon/frontend test:watch` | Testes do PWA em modo watch |
| `pnpm --filter @athlon/backend generate-vapid-keys` | Gera chaves VAPID |

---

## 18. Arquivos-chave

| Arquivo | Função |
|---------|--------|
| `apps/frontend/src/app/router.tsx` | Rotas do app (`React.lazy` / code-splitting) |
| `apps/frontend/src/app/guards.tsx` | Proteção de rotas no cliente |
| `apps/frontend/src/lib/api.ts` | Cliente HTTP, tokens, erros |
| `apps/frontend/src/lib/auth-context.tsx` | Estado de autenticação |
| `apps/backend/src/app.ts` | Montagem da API Express |
| `apps/backend/src/server.ts` | Servidor + node-cron |
| `railway.toml` | Deploy Railway (build, migrations, health check) |
| `vercel.json` | Deploy frontend (SPA) |
| `apps/backend/src/middleware/auth.ts` | JWT e roles |
| `apps/backend/src/modules/admin/` | API administrativa |
| `apps/backend/src/lib/storage/r2-storage.service.ts` | Upload R2 (URLs assinadas) |
| `apps/backend/src/lib/email.ts` | Envio de e-mail (Resend) |
| `apps/backend/scripts/seed-admin.ts` | Seed do usuário ADM inicial |
| `apps/backend/scripts/migrate.ts` | Aplica migrations SQL |
| `apps/frontend/src/features/admin/` | Telas do painel administrativo |
| `apps/backend/src/modules/eventos/eventos.service.ts` | Eventos de turma (amistoso/campeonato) e RSVP |
| `apps/backend/src/modules/carta/` | Carta do aluno (avaliação, votação, config admin) |
| `apps/backend/src/modules/assinaturas/` | Assinatura do professor |
| `packages/shared-types/src/carta.ts` | Conta da carta, níveis e configuração padrão por modalidade |
| `apps/frontend/src/components/domain/CartaFut.tsx` | Carta (frente e verso, formato por nível) |
| `apps/frontend/src/components/domain/CartaTelaCheia.tsx` | Carta em tela cheia (giro 3D, verso) |
| `api/v1/[...path].js` | Proxy da Vercel para a API no Railway |
| `apps/backend/src/lib/inadimplencia.ts` | Regra de bloqueio |
| `apps/backend/src/lib/mensalidade-focus.ts` | Status efetivo e foco |
| `apps/backend/src/jobs/cron.ts` | Jobs agendados |
| `packages/shared-types/` | Schemas Zod compartilhados |
| `apps/frontend/src/lib/is-athlon-app.ts` | Detecção app Play Store (WebView) |
| `apps/frontend/src/lib/use-pwa-install.ts` | Hook de instalação PWA (Android + iOS + app nativo) |
| `apps/frontend/src/components/pwa/PwaInstallPrompt.tsx` | Banner de convite para instalar |
| `apps/frontend/src/lib/push-notifications.ts` | Registro push VAPID (PWA) |
| `apps/backend/migrations/` | Schema do banco |

---

## 19. Decisões arquiteturais

1. **Auth própria** com JWT — controle total de perfis e tokens.
2. **Backend como único ponto de acesso ao banco** — sem RLS; segurança na camada API.
3. **Monorepo + shared-types** — validação Zod idêntica no front e back.
4. **Frontend e API separados** — Vercel (SPA) + Railway (Express), comunicação via `VITE_API_URL`.
5. **Crons no Railway** — `node-cron` no processo Express (avisos horários, diário, mensal).
6. **Upload direto ao R2** — backend gera URL assinada; não proxya arquivos.
7. **Bloqueio por turma** — inadimplência granular, não bloqueia o app inteiro.
8. **Eventos de turma** — amistoso/campeonato com confirmação "vou / não vou" (tabela `Presenca`); chamada dos treinos em tabelas próprias (`ChamadaTreino` / `ChamadaPresenca`).
9. **Três canais, um frontend** — Web + PWA + app Play Store (`apps/mobile` WebView); sem UI duplicada em nativo.
10. **Mesma conta da carta no app e na API** — `packages/shared-types/src/carta.ts`; o admin só muda a configuração (atributos/posições), não a fórmula.

---

## 20. Checklist para clonar em outro PC

```
[ ] Instalar Node.js 22 e pnpm 9.x
[ ] git clone <repositorio>
[ ] pnpm install
[ ] Criar apps/backend/.env (copiar de .env.example — NÃO commitar)
[ ] Criar apps/frontend/.env com VITE_API_URL apontando para o backend local
[ ] Configurar PostgreSQL local (DATABASE_URL)
[ ] pnpm db:migrate
[ ] Configurar ADMIN_EMAIL e ADMIN_PASSWORD em apps/backend/.env
[ ] pnpm seed:admin
[ ] (Opcional) Configurar R2 para testar uploads
[ ] pnpm test:db
[ ] pnpm test
[ ] pnpm dev
[ ] (Produção) Configurar variáveis no Railway (ver DEPLOY.md)
[ ] (Produção) Configurar Resend (recuperação de senha, verificação de e-mail, chamados)
[ ] (Produção) Validar https://api.athlonsport.app.br/health e fluxo de upload
```

### Subir para o Git (primeira vez)

```bash
git add .
git status                    # conferir que .env NÃO aparece
git commit -m "docs: documentação completa e projeto Athlon"
git remote add origin <url>
git push -u origin main
```

### Clonar no outro PC

```bash
git clone <url>
cd Athlon
pnpm install
# Recriar .env localmente (não vem do git)
```

---

## 21. Funcionalidades futuras

Backlog completo e priorizado em `docs/Melhoria.md`. Principais pendências:

- Admin corrigir dados sem mexer no banco: redefinir senha, editar cadastro, criar aluno, mensalidades e turmas pelo admin
- Bloqueio mais rígido de inadimplência (redirecionar direto para mensalidades)
- Testes E2E (Playwright) e de integração da API
- Analytics, feature flags reais e Sentry no frontend
- Push nativo (FCM) no app da Play Store

Já entregues (saíram desta lista): chamada e RSVP em jogos, eventos passados para o aluno, notificação ao professor quando chega comprovante, exclusão definitiva de professor, relatório financeiro com CSV, painel de uso do sistema no admin, CI, olhinho na senha, aviso de evento alterado/cancelado e aviso de nova mensalidade só para quem tem cobrança.

---

## 21.1. Atualizações recentes (jul/2026)

> Registro histórico. A navegação e as telas atuais estão em §6 e §7.

### UX / marca (professor)

- Login e seleção de perfil alinhados à marca (marrom + dourado)
- Dashboard com métricas operacionais (turmas, alunos, comprovantes, inadimplentes)
- Cards de turmas com foto, nome e código; detalhe com hero + treino + financeiro
- Foto da turma (upload no detalhe; migration `20250711000000_turma_foto.sql`)
- Lista de alunos com filtros de status financeiro, contador e empty states
- BottomNav: Eventos | Mensal | Início | Turmas | Alunos
- Página `/eventos` com listagem agregada

### UX / marca (aluno)

- BottomNav: Eventos | Mensal | Início (elevado) | Turmas | Perfil (Turmas ocultas se bloqueado)
- Página `/eventos` agrega amistosos/campeonatos de todas as turmas do aluno
- Dashboard com métricas financeiras, CTA de pagamento e aviso de bloqueio por turma
- Lista e detalhe de turmas com foto / hero alinhados ao professor
- Perfil com atalho **Chamado (suporte)**

### Chamados (suporte)

- Aluno e professor: `GET/POST /api/v1/chamados`, `GET /api/v1/chamados/:id` - telas `/chamados` e `/chamados/:id` (atalho no Perfil)
- ADM: `GET/PATCH /api/v1/admin/chamados` - telas em Edição → Chamados (`/admin/chamados`)
- Migrations: `20250712000000_chamados.sql`, `20250714000000_chamado_professor.sql` (`aluno_id` ou `professor_id`)

### Painel ADM

- Dashboard só com métricas + atalhos (lista completa em Professores)
- Jornada Professor → Turma → Aluno
- Aba Alunos global (busca nome/e-mail/CPF/RG; filtro sem turma)
- Perfil do aluno com data de conta e data de matrícula por turma
- Aba **Edição**: chamados, matricular, remover, trocar turma, desbloquear, **ativar/desativar/excluir professor**
- BottomNav: Profs | Alunos | Início | Edição | Perfil

### Padronização de texto

- Travessões tipográficos (em dash / en dash Unicode) substituídos por hífen (`-`) no código e na documentação

### Performance frontend (code-splitting)

- Rotas com `React.lazy` + `Suspense` em [`apps/frontend/src/app/router.tsx`](../apps/frontend/src/app/router.tsx)
- **Eager (bundle inicial):** `ProfileSelectPage`, `LoginFormPage`
- **Lazy (chunk sob demanda):** demas páginas (dashboards, aluno, professor, admin, legal, recuperação de senha)
- Bundle principal ~438 KB (antes ~550 KB); não altera quantidade de requests à API

### Otimização de requests

- Polling de notificações: 180s; React Query `staleTime` 90s e `refetchOnWindowFocus: false`
- Signed URL de comprovante no detalhe; na fila do professor, `previewUrl` só para imagens (evita N signed URLs em listagens de mensalidades)

### Onboarding iOS (PWA)

- Tutorial Safari → Compartilhar → Adicionar à Tela de Início
- Em navegadores que não são Safari no iPhone, modal orienta a abrir no Safari

---

## 21.2. Migração de infraestrutura (ago/2026)

Migração completa de Supabase para **Railway + Cloudflare R2**. Detalhes em [DEPLOY.md](./DEPLOY.md).

### O que mudou

| Antes | Depois |
|-------|--------|
| Supabase (PostgreSQL + Storage + pg_cron) | PostgreSQL no Railway |
| Supabase Storage (comprovantes, fotos) | Cloudflare R2 |
| API serverless na Vercel (`api/index.ts`) | API Express no Railway (`api.athlonsport.app.br`) |
| Crons híbridos (Vercel + pg_cron) | `node-cron` no processo Railway |
| TWA/APK Android (legado) | App Play Store (`apps/mobile` WebView) + PWA |
| Domínio `*.vercel.app` | `athlonsport.app.br` |

### Código

- Cliente `pg` (`apps/backend/src/lib/db.ts`) substitui `@supabase/supabase-js`
- Storage via `apps/backend/src/lib/storage/r2-storage.service.ts`
- Migrations consolidadas em `apps/backend/migrations/001_schema.sql`
- `railway.toml`: migrations + seed + start na subida do serviço
- Removidos: `api/index.ts`, `apps/backend/supabase/`, variáveis `SUPABASE_*`

### Domínio e CORS

- Frontend: `https://athlonsport.app.br` (Vercel)
- API: `https://api.athlonsport.app.br` (Railway)
- CORS aceita apex e `www` (configurável via `CORS_ORIGIN`)

### 21.3 Segurança, MFA, Web Push e exclusão de professor (ago/2026)

- **MFA obrigatório no ADM:** login em duas etapas; o QR é gerado **uma vez** (secret reutilizado até confirmar). Códigos de backup de 8 caracteres; coluna `codigo` em `"MfaBackupCode"` para consulta no banco. Em `/admin/perfil` dá para **gerar novos códigos** (TOTP de 6 dígitos; os antigos deixam de valer). Se houver várias contas ATHLON no autenticador, use a **mais recente**.
- **Proxy da API:** Vercel `/api/v1` e `/api/cron` apontam para `https://api.athlonsport.app.br` (DNS e certificado Railway ativos). Build do frontend usa `VITE_API_URL=/api/v1` (mesmo domínio).
- **Web Push:** `VAPID_*` no Railway; registro da subscription no login; notificação na barra do sistema via `push-handler.js`.
- **Exclusão definitiva de professor:** `DELETE /admin/professores/:id` no detalhe e em **Edição → Professores** (transação; turmas somem, alunos permanecem).

### 21.4 Estado do repositório e PRs mescladas (atualizado em dez/2026)

A branch `main` reflete o produto em **https://athlonsport.app.br** após as entregas mescladas até a PR **#57** (dez/2026). Use esta seção como mapa rápido; detalhes operacionais da Play Store ficam em [WHITELIST.md](./WHITELIST.md). Padrões de UI: [DESIGN.md](./DESIGN.md).

| Faixa / PRs | Tema principal |
|-------------|----------------|
| #12–#19 | Estabilidade (R2, dashboard, e-mail aluno, Play shell) |
| #20–#24 | Play Store shell, docs aluno, PWA (logo, ícones 192/512) |
| #26–#28 | Endurecimento API/frontend, cookies + refresh, deploy Railway |
| #29–#30 | MFA ADM, auditoria, sessão/loading |
| #31–#33 | Proxy Vercel → Railway (`api.athlonsport.app.br`) |
| #34 | Cadastro aluno sem vazar e-mail existente |
| #35–#39 | MFA produção (SSL, fixes SQL/TOTP, coluna backup) |
| #40 | Proxy no domínio próprio + aviso MFA no login |
| #41 | Web Push real + exclusão definitiva de professor |
| #42 | Screenshots Play Store (telas públicas 1080×1920) |
| #43 | `WHITELIST.md`, `play-store-ficha.md`, regenerar códigos MFA |
| #44 | Docs sincronizadas (`README`, `DOCUMENTACAO`, deploy, Play Store, mobile) |
| #45 | UX PWA: `EmptyState`, skeleton, toast, OTP login; avisos aluno (`/meus-avisos`); admin header; turma com abas; API paginação/validação |
| #46 | `DESIGN.md`; fila comprovantes (preview + ações); upload stepper R2; admin grid desktop; MFA wizard; batch N+1 em listagens admin |
| #47 | Visual V3 "Clube" em todos os perfis |
| #48 | Corrige tela branca na verificação MFA |
| #49 | Assinatura do professor: cobrança mensal, Pix, bloqueio e gestão no admin |
| #50 | Sessão do admin não cai no F5; MFA lembrado por 7 dias |
| #51 | Admin: espaçamento e responsividade |
| #52 | Jornada do professor: valor por aluno, Pix com valor, WhatsApp, chamada, jogos (RSVP), relatório e CSV, arquivar turma |
| #53 | Carta do aluno estilo FUT (treinador 60%, colegas 40%, presença) |
| #54 | Carta: Dedicação no vôlei, níveis, tela cheia e config no admin (`/admin/cartas`) |
| #55 | Carta: nível Lenda e design que evolui por nível |
| #56 | Carta em tela cheia: giro 3D e verso com as informações |
| #57 | Carta: animações mais leves na tela cheia |

**PRs fechadas sem merge (obsoletas):** [#16](https://github.com/OtavioAntocevicz/Athlon/pull/16) (ícones — coberto por #24), [#25](https://github.com/OtavioAntocevicz/Athlon/pull/25) (checklist — coberto por #42/#43).

**Próximo ciclo de desenvolvimento:** partir da `main` atual; backlog em [Melhoria.md](./Melhoria.md).

### 21.5 UI e componentes compartilhados (out/2026, #45–#46)

- Guia visual: [DESIGN.md](./DESIGN.md) (tokens Tailwind, layout `AppShell` até `lg:max-w-2xl`, padrão lista admin).
- Componentes reutilizáveis em `apps/frontend/src/components/ui/`: `empty-state`, `skeleton` (`ListSkeleton`), `query-error`, `toast`, `otp-input`, `segmented-tabs`, `step-indicator`.
- Listas admin (alunos, professores, auditoria, chamados): `QueryError` + `ListSkeleton` + grid `lg:grid-cols-2`.

---

## 22. Testes automatizados

O projeto usa **Vitest** (shared-types e frontend) e o runner nativo `node:test` (backend).

### Executar

```bash
pnpm test
```

Roda, em sequência:

1. Build de `@athlon/shared-types`
2. Testes de `shared-types` (schemas Zod e conta da carta)
3. Testes do frontend
4. Testes do backend (`tsx --test`)

Checagem de tipos do backend e do frontend: `pnpm typecheck`.

### CI (GitHub Actions)

`.github/workflows/ci.yml` roda em toda PR e em cada push na `main`: instala com `--frozen-lockfile`, `pnpm typecheck`, `pnpm test` e o build do frontend. Uma PR com o check vermelho não deve ser mesclada.

### O que é coberto

| Pacote | Arquivo(s) | Cenários |
|--------|------------|----------|
| `frontend` | `push-notifications.test.ts` | Fluxo VAPID no browser |
| `frontend` | `pwa-install-storage.test.ts` | Dispensa do tutorial iOS (localStorage) |
| `frontend` | `is-athlon-app.test.ts` | Detecção do shell Play Store |
| `frontend` | `use-pwa-install.test.ts` | Detecção iOS, standalone e app nativo |
| `frontend` | `pix.test.ts`, `masks.pix.test.ts`, `masks.currency.test.ts` | BR Code Pix, máscaras de chave e valor |
| `frontend` | `lazy-with-retry.test.ts`, `hide-boot-splash.test.ts` | Recarga de chunks e splash inicial |
| `shared-types` | `carta.test.ts` | Conta da carta, níveis, votos e presença |
| `shared-types` | `auth.codigo-convite.test.ts`, `auth.mfa.test.ts` | Schemas de convite e MFA |
| `backend` | `sessao.test.ts`, `security.test.ts` | Rotação do refresh token; escape de HTML e URL do comprovante |
| `backend` | `utils.cobranca.test.ts`, `utils.mes.test.ts` | Primeiro mês de cobrança, datas e meses de referência |

### O que não é coberto (manual ou futuro)

- `beforeinstallprompt` real no Chrome Android (testar em dispositivo)
- Tutorial iOS no Safari real
- `POST /dispositivos` contra API real
- E2E de login e fluxo completo (Playwright)

### Modo watch (desenvolvimento)

```bash
pnpm --filter @athlon/frontend test:watch
```

---

## Contato e licença

Software proprietário de **Otávio Morais Antocevicz**. Consulte `LICENSE` para termos de uso.

Para dúvidas técnicas sobre deploy, consulte também:
- `README.md` - início rápido
- `docs/DEPLOY.md` - deploy Vercel + Railway
- `docs/WHITELIST.md` - pendências operacionais (Play Store)
- `docs/play-store-mobile.md` - lançamento Android
- `docs/web-push-producao.md` - push em produção
- `docs/DESIGN.md` - guia visual e padrões de UI
- `docs/Melhoria.md` - backlog de melhorias
