# Melhorias - ATHLON

Backlog do produto, revisado contra o código em **dez/2026** (main até a PR #66, mais as correções pelo admin, a saúde do sistema e o Sentry).

**Pendências que só o dono consegue concluir** (Play Store, testers, prints logados, Expo): [WHITELIST.md](./WHITELIST.md).

Legenda: **Alta** = vai aparecer no piloto ou hoje exige mexer no banco · **Média** = mais controle e segurança · **Baixa** = bom ter.

---

## Em andamento

- **Ligar o Sentry** (dono): o código está pronto e desligado. Falta criar a conta em sentry.io e definir `SENTRY_DSN` (Railway) e `VITE_SENTRY_DSN` (Vercel). Passo a passo em DOCUMENTACAO.md, seção de variáveis.
- **Separar o bucket das fotos** (dono, antes do piloto): o bucket principal do R2 é público e guarda também os comprovantes. O código da #64 está pronto; falta criar o bucket de fotos, definir `R2_FOTOS_BUCKET` e `R2_FOTOS_PUBLIC_BASE_URL` no Railway, rodar `migrar:fotos-bucket` e fechar o principal.
- **Turma piloto** (dono): uso real por 2 a 4 semanas para validar chamada, cobrança e carta antes de novas funções grandes.

---

## Pendente

### 1. Admin: corrigir dados sem depender do banco (Alta)

O admin já corrige cadastros, senhas e mensalidades. Falta o que está abaixo. Todas as ações abaixo devem exigir MFA e entrar na auditoria, como as atuais.

| # | Melhoria | Situação hoje (verificado no código) |
|---|----------|--------------------------------------|
| 1.1 | **Senha e acesso de qualquer conta:** enviar e-mail de redefinição ou gerar link (para mandar no WhatsApp); encerrar sessões sem trocar a senha | Parcial: o admin já define uma senha nova para treinador, aluno ou admin (encerra as sessões e, no aluno, confirma o e-mail). Falta o link/e-mail de redefinição |
| 1.3 | **Criar aluno pelo admin**, já com turma e e-mail confirmado (cadastro assistido, migração de turma) | Não existe. Aluno só entra pelo cadastro público |
| 1.5 | **Editar turma pelo admin:** valor, vencimento, Pix, arquivar/reativar e **transferir para outro treinador** | Não existe. `/admin/turmas/:id` é só leitura |

Sugestão: uma PR única "Admin: corrigir dados sem depender do banco" com os itens que faltam (1.1, 1.3 e 1.5).

### 2. Admin: mais controle e segurança (Média)

| # | Melhoria | Situação hoje |
|---|----------|---------------|
| 2.1 | **Ativar/desativar aluno** (bloqueia o login sem perder o histórico) | Para aluno só existe excluir (definitivo); treinador já tem ativar/desativar |
| 2.2 | **Aviso geral da plataforma**: notificação para todos, só treinadores ou só alunos (manutenção, novidades) | Não existe. Avisos são só do treinador para a turma |
| 2.5 | **Custo do Railway** no painel de uso (crédito gasto no mês) | Não existe. Exige um token da API do Railway no backend |

### 3. Admin: bom ter (Baixa)

| # | Melhoria | Situação hoje |
|---|----------|---------------|
| 3.1 | **Exportar CSV** de alunos, treinadores e pagamentos (contabilidade, pedidos LGPD) | O treinador já exporta o financeiro dele; o admin não exporta nada |
| 3.2 | **Lixeira**: desfazer exclusão de turma, aluno ou treinador por alguns dias | Exclusões são definitivas |
| 3.3 | "Ver como o usuário" (somente leitura) para suporte | Não existe. Não recomendado com permissão de escrita (privacidade) |

### 4. Produto (treinador e aluno)

| Melhoria | Prioridade | Situação hoje (verificado no código) |
|----------|------------|--------------------------------------|
| **Bloqueio mais rígido do aluno inadimplente** (ir direto para as mensalidades atrasadas) | Baixa | Opcional. Hoje bloqueia só as turmas; início, financeiro e perfil continuam abertos (comportamento atual é razoável) |
| **Relatório financeiro:** projeção de caixa e PDF | Baixa | Pendente. Já existem recebido × previsto por mês e CSV (#52) |
| **Carta:** temporadas, conquistas, destaque do mês | Depois do piloto | Ideia. Só vale se o piloto mostrar que os alunos usam a carta |
| **Push nativo (FCM) no app da Play Store** | Média | Pendente. No WebView da loja o push web é limitado; PWA e navegador funcionam |
| **App Store (iOS)** | Baixa | Pendente. Conta Apple (US$ 99/ano); hoje iPhone usa o PWA |

### 5. Técnico

| Melhoria | Prioridade | Situação hoje |
|----------|------------|---------------|
| **Testes E2E (Playwright)**: login, comprovante, chamada, carta | Média | Pendente. Hoje há 84 testes unitários (shared-types, frontend e backend) |
| **Testes de integração da API** com banco de teste | Média | Pendente |
| **Analytics e feature flags reais** | Baixa | Camadas prontas e desligadas (`lib/analytics/analytics.ts`, `lib/feature-flags/flags.ts`); falta escolher o serviço (PostHog etc.) |
| **N+1 nas tarefas automáticas** | Baixa | Pendente. `sincronizarBloqueiosInadimplencia` faz uma consulta por matrícula . Irrelevante no volume atual; revisar com centenas de alunos |

---

## Concluído

### dez/2026

- **[#47](https://github.com/OtavioAntocevicz/Athlon/pull/47)–[#51](https://github.com/OtavioAntocevicz/Athlon/pull/51)**:
  - visual V3 "Clube";
  - correção da tela branca no MFA;
  - assinatura do treinador (cobrança, Pix, bloqueio, gestão no admin);
  - sessão do admin estável e MFA lembrado por 7 dias;
  - responsividade do admin.
- **[#52](https://github.com/OtavioAntocevicz/Athlon/pull/52)**:
  - valor por aluno (desconto, bolsa ou isenção);
  - Pix copia e cola com valor e cobrança no WhatsApp;
  - chamada dos treinos e confirmação "vou / não vou" em jogos;
  - relatório financeiro + CSV;
  - arquivar turma;
  - aviso ao treinador quando chega comprovante;
  - padronização "Treinador".
- **[#53](https://github.com/OtavioAntocevicz/Athlon/pull/53)–[#57](https://github.com/OtavioAntocevicz/Athlon/pull/57)**:
  - carta do aluno estilo FUT (treinador, colegas e presença);
  - níveis Pedra → Lenda com design por nível;
  - configuração das cartas no admin;
  - tela cheia com giro 3D e verso;
  - animações otimizadas.
- **[#58](https://github.com/OtavioAntocevicz/Athlon/pull/58)**: documentação alinhada com o código.
- **[#59](https://github.com/OtavioAntocevicz/Athlon/pull/59)**: contas de teste (`treinador@gmail.com`, `aluno@gmail.com`) criadas por script opcional na subida da API.
- **[#60](https://github.com/OtavioAntocevicz/Athlon/pull/60)**: travessões trocados por hífen em todos os textos.
- **[#61](https://github.com/OtavioAntocevicz/Athlon/pull/61)**:
  - painel **Uso do sistema** no admin (banco no Railway e arquivos no Cloudflare R2, alertas em 70% e 90%);
  - **CI no GitHub Actions** (tipos, testes e build em toda PR) e testes do backend em `pnpm test`;
  - olhinho para mostrar/esconder a senha em todos os campos de senha;
  - alunos avisados quando um evento muda de horário, de local ou é cancelado (horários em Brasília);
  - aviso de nova mensalidade só para quem tem cobrança em aberto no mês, uma vez por mensalidade.
- **[#62](https://github.com/OtavioAntocevicz/Athlon/pull/62)**:
  - hierarquia de admins: dono com conta protegida contra exclusão, admins com permissões por área, desativar, nova senha, zerar autenticador e excluir;
  - admin define nova senha de treinador e aluno.
- **[#63](https://github.com/OtavioAntocevicz/Athlon/pull/63)–[#64](https://github.com/OtavioAntocevicz/Athlon/pull/64)**: segurança das APIs (bypass do MFA corrigido, limites por usuário, tentativas do código de recuperação, suporte a bucket separado para fotos). Detalhes em [SEGURANCA-CHECAGEM-APIS.md](./SEGURANCA-CHECAGEM-APIS.md).
- **[#65](https://github.com/OtavioAntocevicz/Athlon/pull/65)**: API e build em Node 22.
- **[#66](https://github.com/OtavioAntocevicz/Athlon/pull/66)**: o Railway republica a API também quando mudam os tipos compartilhados ou a configuração da raiz.
- **Correções pelo admin, saúde do sistema e Sentry**:
  - admin edita o cadastro de treinador (nome, e-mail, chave Pix) e de aluno (nome, e-mail, WhatsApp, RG, CPF);
  - admin marca mensalidade como paga, isenta, desfaz e corrige valor ou vencimento, tudo na auditoria;
  - **Saúde do sistema** no painel de uso: tarefas automáticas, e-mails, push e Sentry, com o último erro;
  - Sentry na API e no site, sem dados pessoais, ligado só quando as variáveis existem.

### out/2026

- **[#44](https://github.com/OtavioAntocevicz/Athlon/pull/44)**: segunda passagem de docs.
- **[#45](https://github.com/OtavioAntocevicz/Athlon/pull/45)**:
  - estados vazios, skeleton, toast e OTP;
  - avisos do aluno (`/meus-avisos`);
  - turma com abas;
  - paginação e validação na API.
- **[#46](https://github.com/OtavioAntocevicz/Athlon/pull/46)**:
  - [DESIGN.md](./DESIGN.md);
  - fila de comprovantes com preview;
  - upload direto ao R2 com passo a passo;
  - admin no desktop;
  - assistente de MFA;
  - contagens em lote no admin;
  - eventos passados para o aluno.
- PRs obsoletas fechadas: [#16](https://github.com/OtavioAntocevicz/Athlon/pull/16) e [#25](https://github.com/OtavioAntocevicz/Athlon/pull/25).

### ago/2026

- **Infraestrutura:**
  - Supabase → Railway (PostgreSQL) + Cloudflare R2;
  - API em `api.athlonsport.app.br` com proxy na Vercel;
  - tarefas automáticas com `node-cron` e recuperação quando a API dorme.
- **Acesso e canais:** Web, PWA e app da Play Store (`apps/mobile`, WebView); domínio próprio `athlonsport.app.br`.
- **E-mail e notificações:**
  - verificação de e-mail do aluno;
  - Resend em produção (recuperação de senha, verificação, resposta de chamado);
  - Web Push (VAPID).
- **Segurança e admin:**
  - rate limit, validação de origem, cookies httpOnly com rotação de sessão;
  - MFA obrigatório e auditoria no admin;
  - exclusão definitiva de treinador.
- **Play Store:** screenshots, ficha e `WHITELIST.md`.

### jul/2026

- **Treinador:** refino visual e foto da turma.
- **Admin:** jornada Treinador → Turma → Aluno, lista global de alunos, área **Edição** (matricular, remover, trocar, desbloquear, ativar/desativar treinador).
- **Chamados de suporte:** aluno e treinador abrem; o ADM responde.
- **Comprovantes:** o arquivo é apagado do R2 ao aprovar ou recusar.
- **Desempenho:** code-splitting no frontend e economia de requisições (polling de 180 s, cache do React Query).
- **iPhone:** tutorial de instalação do PWA no Safari.

Detalhes históricos em [DOCUMENTACAO.md §21](./DOCUMENTACAO.md#21-funcionalidades-futuras).
