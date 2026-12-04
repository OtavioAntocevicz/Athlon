# Melhorias pendentes - ATHLON

Itens fora do escopo do MVP atual, organizados por prioridade.

**Pendências que só o dono consegue concluir** (Play Store, testers, prints logados, Expo): [WHITELIST.md](./WHITELIST.md).

---

## Concluído recentemente (dez/2026)

- **[#47](https://github.com/OtavioAntocevicz/Athlon/pull/47)–[#51](https://github.com/OtavioAntocevicz/Athlon/pull/51)** — visual V3 "Clube"; correção da tela branca no MFA; assinatura do professor (cobrança, Pix, bloqueio, gestão no admin); sessão do admin estável e MFA lembrado por 7 dias; responsividade do admin.
- **[#52](https://github.com/OtavioAntocevicz/Athlon/pull/52)** — valor por aluno (desconto/bolsa/isenção), Pix copia e cola com valor, cobrança no WhatsApp, chamada dos treinos, RSVP em jogos, relatório financeiro + CSV, arquivar turma.
- **[#53](https://github.com/OtavioAntocevicz/Athlon/pull/53)–[#57](https://github.com/OtavioAntocevicz/Athlon/pull/57)** — carta do aluno estilo FUT (avaliação do treinador, votação dos colegas, presença), níveis Pedra → Lenda com design por nível, configuração no admin, tela cheia com giro 3D e verso, animações otimizadas.

## Concluído recentemente (out/2026)

- **Documentação sincronizada** com a `main` pós-PRs #16–#43: índice no `README.md`, guias Play Store, `WHITELIST.md` e referência em [DOCUMENTACAO.md §21.4](./DOCUMENTACAO.md#214-estado-do-repositório-e-prs-mescladas-atualizado-em-dez2026).
- **PRs obsoletas fechadas:** [#16](https://github.com/OtavioAntocevicz/Athlon/pull/16) (ícones PWA) e [#25](https://github.com/OtavioAntocevicz/Athlon/pull/25) (checklist Play Store) — conteúdo já incorporado na `main`.
- **[#44](https://github.com/OtavioAntocevicz/Athlon/pull/44)** — segunda passagem de docs (`README`, `DOCUMENTACAO`, `DEPLOY`, `WHITELIST`, `Melhoria`, Play Store, `apps/mobile`).
- **[#45](https://github.com/OtavioAntocevicz/Athlon/pull/45)** — primeira onda UX: estados vazios/skeleton/toast/OTP; avisos do aluno (`GET /alunos/meus-avisos`); bottom nav e turma com abas; melhorias em mensalidades/comprovantes; API com paginação de notificações e validação de query.
- **[#46](https://github.com/OtavioAntocevicz/Athlon/pull/46)** — [DESIGN.md](./DESIGN.md); fila de comprovantes com `previewUrl` e ações rápidas; upload aluno via `upload-url` + stepper; admin desktop (grid + erro/skeleton); MFA ADM com `StepIndicator`; batch de contagens em `listarProfessores` / status financeiro em `listarAlunosAdmin`; eventos do aluno com filtro passados/próximos.

## Concluído recentemente (ago/2026)

- **Migração de infraestrutura:** Supabase → Railway (PostgreSQL) + Cloudflare R2 + API separada (`api.athlonsport.app.br`)
- **Crons unificados:** `node-cron` no Railway (avisos horários, diário, mensal)
- **Três canais de acesso:** Web + PWA + app Play Store (`apps/mobile` — Expo + WebView apontando para o site)
- **Domínio próprio:** `athlonsport.app.br` (frontend) + `api.athlonsport.app.br` (API)
- **Verificação de e-mail do aluno:** cadastro sem código da turma → código 6 dígitos por e-mail → entrar na turma depois
- **Resend em produção:** recuperação de senha, verificação de e-mail e resposta de chamado funcionando
- **E-mail ao responder chamado:** ADM responde → aluno/professor recebe e-mail com a resposta
- **App Play Store (shell):** `apps/mobile` com detecção `__ATHLON_APP__`; banner PWA oculto dentro do WebView
- Migrations consolidadas em `apps/backend/migrations/` (inclui `003_email_verificacao.sql`)
- Guias: [DEPLOY.md](./DEPLOY.md), [play-store-mobile.md](./play-store-mobile.md), [WHITELIST.md](./WHITELIST.md), [play-store-ficha.md](./play-store-ficha.md)
- **Web Push:** VAPID no Railway; subscription no login; notificação na barra do sistema (PWA / HTTPS)
- **Exclusão definitiva de professor:** detalhe do professor e Edição → Professores (`DELETE /admin/professores/:id`)
- **MFA obrigatório no ADM:** um QR só até confirmar; códigos de backup consultáveis na tabela `"MfaBackupCode"`; regenerar códigos em `/admin/perfil`
- **API:** subdomínio `api.athlonsport.app.br` (Railway) + proxy na Vercel (`/api/v1`, `/api/cron`)
- **Segurança (PRs #26–#30):** rate limit, validação de origem, cookies httpOnly com rotação de refresh (`Sessao`), endurecimento de CORS/CRON
- **MFA + auditoria ADM (#29–#39):** TOTP obrigatório, log em `AuditoriaAdmin`, tela **Edição → Log de auditoria**
- **Play Store no repo (#42–#43):** screenshots públicos 1080×1920, `play-store-ficha.md`, `WHITELIST.md` operacional
- **Ícones PWA (#24):** `icon-192.png` / `icon-512.png` quadrados a partir de `logo.png`

## Concluído recentemente (jul/2026)

Estes itens saíram do pendente ou foram entregues nesta rodada de UX/Admin:

- Refino visual do app do **professor** (login, dashboard, turmas com foto, alunos, BottomNav, eventos)
- Painel **ADM** expandido: jornada Professor → Turma → Aluno; lista global de alunos; área **Edição** (matricular, remover, trocar, desbloquear, ativar/desativar professor)
- Foto da turma (`foto_url` + bucket `turmas-fotos`)
- Dashboard ADM sem lista duplicada de professores (métricas + atalhos)
- Travessões tipográficos padronizados para hífen (`-`)
- UX do **aluno**: BottomNav com 5 itens (Eventos | Mensal | Início | Turmas | Perfil); dashboard; turmas com foto; perfil com **Chamado**
- **Chamados**: aluno e professor abrem/acompanham; ADM responde em Edição → Chamados (migrations `20250712000000_chamados.sql`, `20250714000000_chamado_professor.sql`)
- Comprovante: arquivo removido do R2 ao aprovar/recusar
- Guia de configuração: [config-resend-web-push.md](./config-resend-web-push.md)
- Economia free tier: polling de notificações 180s; react-query `staleTime` 90s / sem refetch on focus; signed URL só no detalhe do comprovante
- **Code-splitting** no frontend: rotas com `React.lazy` (só login eager); bundle inicial menor (~438 KB); chunks sob demanda
- Tutorial **iOS** (PWA): Safari → Tela de Início

Detalhes em [DOCUMENTACAO.md §21.1](./DOCUMENTACAO.md#211-atualizações-recentes-jul2026).

---

## Pós-MVP

### Relatório financeiro

- **Entregue (#52):** recebido × previsto dos últimos meses (`GET /mensalidades/relatorio`) e exportação CSV (`GET /mensalidades/exportar.csv`).
- **Pendente:** projeção de caixa e exportação em PDF.

### Presença / chamada (RSVP)

- **Entregue (#52):** chamada dos treinos (`ChamadaTreino` / `ChamadaPresenca`, % de presença em 90 dias) e confirmação "vou / não vou" em jogos (tabela `Presenca`).
- A presença também entra na carta do aluno (#53).
- Ver regras em [DOCUMENTACAO.md §10 - Chamada e confirmação em jogos](./DOCUMENTACAO.md#chamada-e-confirmação-em-jogos).

### Instalação (Web / PWA / Play Store)

- **Web:** navegador em https://athlonsport.app.br
- **PWA — Android / Chromium:** banner com `beforeinstallprompt` ("Instalar app").
- **PWA — iOS:** tutorial Safari → Adicionar à Tela de Início.
- **Play Store:** app nativo shell (`apps/mobile`) — WebView do mesmo frontend; guia em [play-store-mobile.md](./play-store-mobile.md).
- Dentro do app da loja, o banner de instalar PWA **não** aparece (`is-athlon-app.ts`).

### Web Push em produção

- **Status:** entregue em produção (ago/2026, refinado na [#41](https://github.com/OtavioAntocevicz/Athlon/pull/41)). Configuração: [config-resend-web-push.md](./config-resend-web-push.md) (Parte B) e [web-push-producao.md](./web-push-producao.md).
- Requisitos do usuário: HTTPS, permissão concedida; no iOS, PWA na Tela de Início. No app da Play Store o push nativo (FCM) continua como fase 2.

### E-mail transacional (Resend)

- **Status:** configurado e **funcionando em produção** (domínio verificado, `RESEND_API_KEY` no Railway).
- Tipos enviados: recuperação de senha, verificação de e-mail do aluno, resposta de chamado.
- **Configuração / troubleshooting:** [config-resend-web-push.md](./config-resend-web-push.md) (Parte A)
- **Contorno dev:** sem `RESEND_API_KEY`, o backend loga `[email:dev]` no terminal.
- **Contorno legado:** `RECOVERY_SHOW_CODE=true` exibe código na tela (desligar em produção).

---

## Refinamento

### Eventos de turma

- **Entregue (#46):** aluno vê passados em `/eventos` (filtros Próximos / Passados / Todos).
- **Pendente:** notificação ao editar evento (hoje só dispara na criação).

### BottomNav do aluno

- Atual: `Início | Turmas | Financeiro | Eventos | Avisos` (e-mail pendente: `Verificar | Chamados | Perfil`).
### Testes E2E (futuro)

- Testes unitários já existem: frontend (`pnpm test`, Vitest), shared-types (Vitest) e backend (`node:test`).
- Pendente: E2E com Playwright (PWA no browser, incluindo fluxo de instalação simulado).
- Pendente: testes de integração da API `POST /dispositivos` com banco de teste.

### Analytics e Feature Flags

- Camadas desacopladas no frontend (`lib/analytics/`, `lib/feature-flags/`) com providers no-op.
- Pendente: integrar PostHog, Firebase Analytics ou Amplitude; Feature Flags reais por ambiente/plataforma.

### Sentry no frontend web

- Pendente: `@sentry/react` no frontend web para crash reporting.

### Comprovante temporário (R2)

- **Entregue:** ao aprovar ou recusar, o arquivo é removido do R2 e `arquivo_url` é limpo (`null`).
- Falha ao apagar o R2 é só logada - a aprovação/recusa do pagamento não é bloqueada.
- **Entregue (#46):** fila do professor expõe `previewUrl` para imagens; mensalidades continuam sem signed URL por item na listagem.
- **Entregue (#46):** aluno envia via URL assinada de escrita (stepper na mensalidade); rota legada base64 permanece para compatibilidade.

### Otimização N+1 (PostgreSQL)

- **Entregue (#46):** `listarProfessores` (contagem de turmas/alunos em batch) e `listarAlunosAdmin` (`statusFinanceiroPorAlunos` em batch).
- **Ainda adiado:** `sincronizarBloqueiosInadimplencia` (query por matrícula), outros loops em crons/avisos/eventos até volume real de usuários.

### Notificação de nova mensalidade

- Hoje o cron do dia 1 pode gerar notificação de "nova mensalidade" sem deduplicação (diferente do atraso, que já é limitado a 1x por semana).
- Melhoria: enviar apenas uma vez por mês/turma/aluno, ou só quando a mensalidade for realmente criada pela primeira vez.

### Bloqueio do aluno

- Hoje o bloqueio por inadimplência restringe turmas e mantém acesso a home, mensalidades e perfil.
- Melhoria opcional: bloqueio mais rígido - redirecionar o aluno direto para mensalidades em atraso e ocultar home/perfil até regularizar.

### Painel ADM - exclusão de professores

- O ADM pode **inativar** a conta (`PATCH /admin/professores/:id/status`) e **excluir definitivamente** (`DELETE /admin/professores/:id`) no detalhe do professor e em **Edição → Professores**.
- A exclusão remove login, turmas e dados das turmas; alunos do sistema são preservados.
