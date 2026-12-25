# ATHLON (AthonSport)

Plataforma mobile-first de gestão esportiva para treinadores e alunos: mensalidades com Pix e comprovante, chamada e confirmação em jogos, avisos, eventos e a carta do aluno estilo FUT.

Disponível em **três canais** com o mesmo frontend:

| Canal | Acesso |
|-------|--------|
| **Web** | Navegador → https://athlonsport.app.br |
| **PWA** | Instalar no celular (Android: prompt nativo; iOS: tutorial Safari) |
| **Play Store** | App nativo shell (`apps/mobile`) — WebView do site |

**Produção:** https://athlonsport.app.br

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 19 + Vite + PWA + Tailwind + TanStack Query (Vercel) |
| API | Node.js + Express + JWT (Railway) |
| Banco | PostgreSQL (Railway) |
| Storage | Cloudflare R2 |
| E-mail | Resend (recuperação de senha, verificação de e-mail, resposta de chamado) |
| App Play Store | Expo + React Native WebView (`apps/mobile`) |
| Push | Web Push (VAPID) |

## Arquitetura

```
Vercel (frontend + proxy /api/v1)  →  api.athlonsport.app.br (Railway Express)
                              ↓
                    PostgreSQL (Railway)
                              ↓
                    Cloudflare R2 (comprovantes, turmas-fotos)
```

## Estrutura do monorepo

```
apps/frontend              - PWA React (Web + PWA instalável)
apps/mobile                - App Play Store (Expo + WebView)
apps/backend               - API REST Express
apps/backend/migrations/   - Schema SQL (PostgreSQL)
packages/shared-types      - Zod schemas e tipos compartilhados
docs/                      - Documentação (ver tabela abaixo)
```

### Documentação

| Arquivo | Conteúdo |
|---------|----------|
| [docs/DOCUMENTACAO.md](./docs/DOCUMENTACAO.md) | Referência completa do sistema |
| [docs/DEPLOY.md](./docs/DEPLOY.md) | Vercel + Railway + DNS |
| [docs/WHITELIST.md](./docs/WHITELIST.md) | Pendências manuais (Play Store, Expo, testers) |
| [docs/play-store-mobile.md](./docs/play-store-mobile.md) | App Android (Expo + WebView) |
| [docs/play-store-ficha.md](./docs/play-store-ficha.md) | Textos para colar na Play Console |
| [docs/Melhoria.md](./docs/Melhoria.md) | Backlog pós-MVP |
| [docs/DESIGN.md](./docs/DESIGN.md) | Guia visual e padrões de UI |
| [docs/SEGURANCA-CHECAGEM-APIS.md](./docs/SEGURANCA-CHECAGEM-APIS.md) | Checagem de acesso às APIs (achados e correções) |
| [docs/config-resend-web-push.md](./docs/config-resend-web-push.md) | Resend e VAPID |
| [docs/web-push-producao.md](./docs/web-push-producao.md) | Web Push em produção |

## Configuração local

### 1. Dependências

```bash
pnpm install
```

> Use `pnpm`, não `npm` — este projeto é monorepo.

### 2. PostgreSQL

Crie um banco local e configure `apps/backend/.env` (copie de `apps/backend/.env.example`):

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/athonsport
```

Aplique as migrations:

```bash
pnpm db:migrate
pnpm seed:admin   # cria usuário ADM
pnpm test:db      # testa conexão
```

### 3. Frontend

Configure `apps/frontend/.env`:

```bash
VITE_API_URL=http://localhost:3001/api/v1
```

### 4. Storage (R2) e e-mail (Resend)

Opcional em desenvolvimento. Sem R2, uploads de comprovante/foto retornam erro 503. Sem Resend, e-mails saem no log `[email:dev]` do backend (ou use `RECOVERY_SHOW_CODE=true` para exibir código na tela).

## Desenvolvimento

```bash
pnpm dev:backend   # API em http://localhost:3001
pnpm dev:frontend  # PWA em http://localhost:5173
pnpm dev:mobile    # Expo (app Play Store) — ver apps/mobile/README.md
# ou frontend + backend:
pnpm dev
```

## Deploy

| Serviço | Onde | Observação |
|---------|------|------------|
| Frontend | Vercel | Build com `VITE_API_URL=/api/v1` (no `vercel.json`); a Vercel faz proxy para a API |
| API + Cron | Railway | `railway.toml` na raiz; health check em `/health` |
| PostgreSQL | Railway | `DATABASE_URL` injetado automaticamente |
| R2 | Cloudflare | Credenciais no Railway |
| Resend | resend.com | Configurado em produção — DNS em athlonsport.app.br |
| Play Store | Expo EAS | Build AAB — ver docs/play-store-mobile.md |

Documentação completa: **[docs/DOCUMENTACAO.md](./docs/DOCUMENTACAO.md)**

## Scripts

| Comando | Descrição |
|---------|-----------|
| `pnpm dev` | Frontend + Backend em paralelo |
| `pnpm build` | Build completo |
| `pnpm build:frontend` | Build só do frontend (Vercel) |
| `pnpm build:backend` | Build só do backend (Railway) |
| `pnpm db:migrate` | Aplica migrations SQL |
| `pnpm test:db` | Testa conexão PostgreSQL |
| `pnpm seed:admin` | Cria usuário ADM |
| `pnpm test` | Testes de shared-types, frontend e backend |
| `pnpm typecheck` | Checagem de tipos (backend e frontend) |
| `pnpm dev:mobile` | Expo dev server (app Play Store) |

## Licença

Software proprietário. Todos os direitos reservados a **Otávio Morais Antocevicz**.
