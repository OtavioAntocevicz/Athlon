-- Conta tentativas erradas do código de 6 dígitos da recuperação de senha.
-- Depois de 5 erros o código é invalidado (evita adivinhar o código por força bruta).
ALTER TABLE "RecuperacaoSenha" ADD COLUMN IF NOT EXISTS tentativas INTEGER NOT NULL DEFAULT 0;
