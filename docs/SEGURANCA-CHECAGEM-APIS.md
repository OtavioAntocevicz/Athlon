# Checagem de acesso às APIs - dezembro/2026

Verificação de "quem consegue acessar o quê" na API (Express em `apps/backend`), feita pelo código e com testes reais
(curl) contra uma **cópia local** do sistema (Postgres local, contas de teste). Produção não foi tocada.

## Resumo

- **~140 rotas** mapeadas em 16 módulos (auth, turmas, carta, alunos, mensalidades, comprovantes, dashboard, notificações,
  dispositivos, avisos, eventos, chamados, assinaturas, admin, admins, cron).
- **6 problemas** encontrados e corrigidos: 1 crítico, 3 médios, 2 baixos.
- O mais grave: **o MFA do admin podia ser pulado** - bastava a senha do admin para entrar no painel como dono.

O resto está bem protegido: todas as rotas exigem login (exceto login, cadastro, recuperação de senha e `/health`),
cada treinador/aluno só enxerga o que é dele (testado com treinadores A/B e alunos A/B), as rotas de admin exigem
perfil ADM + MFA + permissão, e campos como `perfil`/`admin_dono` enviados no cadastro ou no perfil são ignorados.

## Achados (todos corrigidos nesta PR)

### 1. Crítico - MFA do admin podia ser pulado só com a senha

**O que acontecia:** ao digitar e-mail e senha do admin, a API devolve um token "MFA pendente" (cookie
`athlon_mfa_pending`), que só deveria servir para a etapa do código de 6 dígitos. Esse token era assinado com a
**mesma chave** do token de sessão, e o middleware `authenticate` aceitava qualquer token válido. Resultado: o token
pendente funcionava como login.

**Como reproduzir (antes da correção):**

```bash
# 1) login só com a senha -> recebe o cookie athlon_mfa_pending
curl -i -H 'content-type: application/json' \
  -d '{"email":"admin@...","senha":"<senha>","perfil":"PROFESSOR"}' http://localhost:3001/api/v1/auth/login
# 2) usa o token pendente como sessão: lê dados de qualquer aluno
curl -H "authorization: Bearer <token pendente>" http://localhost:3001/api/v1/alunos/<id de qualquer aluno>   # 200
# 3) "troca" a senha pela mesma -> a API devolve uma sessão COMPLETA de admin
curl -i -H "authorization: Bearer <token pendente>" -H 'content-type: application/json' \
  -d '{"senhaAtual":"<senha>","senhaNova":"<senha>","confirmarSenha":"<senha>"}' http://localhost:3001/api/v1/auth/me/senha
# 4) com essa sessão: GET /admin/admins, /admin/alunos ... -> 200 (painel do dono, sem nunca digitar o código)
```

**Impacto:** quem descobrisse a senha do admin (vazamento, phishing, senha repetida) entrava no painel inteiro como
dono - dados de todos os treinadores e alunos, troca de senhas, gestão de admins. O MFA não protegia nada.
O token "aparelho lembrado" (7 dias) tinha o mesmo problema.

**Correção:**
- `middleware/auth.ts`: `authenticate` só aceita token de sessão (tem `sub` e `perfil` válido, sem `purpose`) -
  `lib/token-payload.ts`.
- `lib/jwt.ts`: tokens de MFA passam a usar uma chave derivada (`JWT_SECRET + ":mfa"`), separada da chave de sessão,
  e todas as verificações fixam o algoritmo `HS256`.
- Efeito colateral esperado: os "aparelhos lembrados" atuais deixam de valer; cada admin digita o código MFA uma vez.

### 2. Médio - `/alunos/:id` aceitava qualquer perfil logado

**O que acontecia:** o roteador `/alunos` só exigia login. Para perfis que não fossem ALUNO/PROFESSOR (o admin, ou o
token do achado 1) não havia checagem: `GET /alunos/:id` devolvia CPF, RG, telefone e mensalidades de **qualquer**
aluno e `PATCH /alunos/:id` alterava nome/e-mail - fora do painel admin, sem MFA nem permissão `ALUNOS`.

**Correção:** `alunosRouter` exige `requireProfessorOuAluno`; `getAluno`/`atualizarAluno` negam qualquer outro perfil.
O admin continua usando `/admin/alunos` (com MFA e permissão).

### 3. Médio - treinador via dados de turmas de outros treinadores do aluno

**O que acontecia:** se um aluno estava em turmas de dois treinadores, `GET /alunos/:id` mostrava a cada treinador
também as turmas, valores e as mensalidades pagas ao outro treinador.

**Correção:** para o treinador, a ficha do aluno agora mostra só as turmas e mensalidades dele.

### 4. Médio - código de recuperação de senha sem limite de tentativas

**O que acontecia:** o código tem 6 dígitos e vale 15 minutos. O único freio era o limite por IP (20 tentativas a cada
15 min); com muitos IPs dava para tentar adivinhar o código de alguém e trocar a senha da conta.

**Correção:** migration `012_recuperacao_tentativas.sql` (coluna `tentativas`) e, após **5 erros**, o código é
invalidado (é preciso pedir outro). O link do e-mail (token longo) não muda.

### 5. Baixo - foto da turma aceitava qualquer URL

**O que acontecia:** `PATCH /turmas/:id/foto` aceitava qualquer URL. O treinador podia pôr um link externo (rastreador
que vê o IP de cada aluno que abre a turma) ou o endereço da foto de **outra** turma - e, ao trocar a foto de novo,
o servidor apagava o arquivo da outra turma no R2.

**Correção:** a URL precisa ser do nosso storage, na pasta da própria turma (`assertFotoUrlDaTurma`), e o servidor só
apaga arquivo da pasta da própria turma (`fotoEhDaTurma`), inclusive ao excluir a turma.

### 6. Baixo - pequenos reforços

- Upload de comprovante (`POST /mensalidades/:id/comprovante/upload`): o dono da mensalidade é conferido **antes** de
  gravar o arquivo no storage (antes o arquivo de quem não era dono ficava órfão no R2).
- Segredo do cron (`/api/cron/*`) comparado em tempo constante.

## Tabela de rotas (status final)

| Módulo | Rotas | Exige login | Checa dono | Checa papel | Status |
|---|---|---|---|---|---|
| `/auth` login, cadastro, recuperar senha, refresh, logout | 7 | não (público, com rate limit) | - | - | 🟢 (achado 4 corrigido) |
| `/auth` me, senha, verificar e-mail | 5 | sim | usuário da sessão | - | 🟢 (achado 1 corrigido) |
| `/auth/mfa/*` | 5 | sim | usuário da sessão | ADM | 🟢 |
| `/turmas/*` (+ cartas, votações, eventos, chamada) | 30 | sim | turma do treinador | PROFESSOR | 🟢 (achado 5 corrigido) |
| `/carta/*` | 4 | sim | matrícula/presença do aluno | ALUNO | 🟢 |
| `/alunos/*` | 13 | sim | aluno / turma do treinador | PROFESSOR ou ALUNO | 🟢 (achados 2 e 3 corrigidos) |
| `/mensalidades/*` | 6 | sim | turma do treinador / aluno | PROFESSOR ou ALUNO | 🟢 |
| `/mensalidades/:id/comprovante/*` | 3 | sim | aluno da mensalidade + caminho do arquivo | ALUNO | 🟢 (achado 6) |
| `/comprovantes/*` | 4 | sim | turma do treinador | PROFESSOR | 🟢 |
| `/dashboard/*` | 2 | sim | usuário da sessão | por rota | 🟢 |
| `/notificacoes/*`, `/dispositivos` | 7 | sim | `usuario_id` da sessão | - | 🟢 |
| `/avisos`, `/eventos/*` | 5 | sim | turma do treinador / matrícula | por rota | 🟢 |
| `/chamados/*` | 3 | sim | autor do chamado | PROFESSOR ou ALUNO | 🟢 |
| `/assinatura/*` | 3 | sim | cobrança do treinador | PROFESSOR | 🟢 |
| `/admin/*`, `/admin/chamados`, `/admin/assinaturas`, `/admin/carta-config` | ~45 | sim | - | ADM + MFA + permissão | 🟢 |
| `/admin/admins/*` | 6 | sim | - | ADM + MFA + dono | 🟢 |
| `/api/cron/*` | 3 | segredo `CRON_SECRET` | - | - | 🟢 |

Testes feitos (todos passaram depois das correções): sem login (401 em todas), token adulterado e `alg: none` (401),
treinador A acessando turma/aluno/mensalidade/chamada/carta do treinador B (403/404), aluno A acessando dados do aluno B
(403/404), aluno chamando rotas de treinador e treinador chamando rotas de admin (403), mass assignment de
`perfil`/`admin_dono` (ignorado), token MFA pendente usado como sessão (401), fluxo legítimo de MFA (ativar, entrar com
código, aparelho lembrado) continua funcionando.

## Segunda rodada - verificações em produção (PR seguinte)

Feitas depois do deploy da PR #63, sem imprimir segredos e só com leituras.

| Item | Resultado | O que foi feito |
|---|---|---|
| Correção do MFA no ar | Deploy OK, `/health` 200, migration `012` aplicada (logs do Railway), token falso recusado (401) | Teste automatizado `middleware/auth.test.ts` reproduz o ataque contra o middleware real; falha se a correção for removida |
| `JWT_SECRET` | Não é valor de exemplo: tokens assinados com os 4 valores de exemplo foram recusados (401) | A API não sobe em produção com valor de exemplo e avisa se tiver menos de 32 caracteres. `JWT_REFRESH_SECRET` não é usado (refresh token é aleatório, guardado no banco) |
| IP atrás da Vercel | **Confirmado o problema.** Uma mesma sessão chega à API por 3 IPs diferentes da AWS São Paulo (borda da Vercel, via rewrite do `vercel.json`; a função `api/v1/[...path].js` não é usada). Todos os limites por IP eram divididos entre os usuários - o de renovação de sessão (30 a cada 15 min) começaria a deslogar gente com ~30 usuários ativos | Limites por usuário, sessão ou IP+e-mail (`middleware/rate-limit.ts`); teto alto por IP contra quem testa muitos e-mails chamando a API direto |
| Bucket R2 | **Exposição baixa:** o bucket `athlon-sport` é público inteiro (no R2 não dá para liberar só uma pasta), então comprovantes também abrem pela URL pública, para sempre, por quem tiver o caminho (nome aleatório, não dá para adivinhar) | Código aceita um bucket separado só para fotos (`R2_FOTOS_BUCKET`, `R2_FOTOS_PUBLIC_BASE_URL`) e o script `migrar:fotos-bucket` copia as fotos existentes. Passos manuais abaixo |

### Passos manuais para fechar o bucket (item R2)

1. Cloudflare > R2: criar o bucket `athlon-sport-fotos` e ligar o acesso público (domínio próprio ou `r2.dev`).
2. Railway: definir `R2_FOTOS_BUCKET=athlon-sport-fotos` e `R2_FOTOS_PUBLIC_BASE_URL=<URL pública do bucket novo>`.
3. Rodar `pnpm --filter @athlon/backend migrar:fotos-bucket` (simula) e depois com `--aplicar`.
4. Cloudflare: desligar o acesso público do bucket `athlon-sport`. Comprovantes continuam abrindo pela URL assinada (5 min).

### Outra pendência encontrada

O projeto da Vercel guarda variáveis do backend (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`,
`VAPID_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`...). Não chegam ao navegador (não têm prefixo `VITE_`), mas o frontend
não precisa delas e o README pede para não defini-las lá. Recomendo apagar na Vercel (e revogar a chave antiga do Supabase,
se o projeto Supabase ainda existir).

## O que não foi testado (e por quê)

- **Produção** (`athlonsport.app.br`): por regra, só testes locais; em produção, só leituras (segunda rodada). O teste do
  MFA com a conta real de admin depende da senha dele: entrar no painel num navegador anônimo deve pedir o código.
