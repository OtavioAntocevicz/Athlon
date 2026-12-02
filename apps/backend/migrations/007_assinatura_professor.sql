-- Assinatura do professor com a plataforma (o professor é o cliente do dono do ATHLON).
-- Valor e vencimento combinados caso a caso; cobrança mensal no mesmo modelo da mensalidade do aluno.

ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_valor_centavos INTEGER;
ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_dia_vencimento INTEGER;
ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_inicio DATE;
ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_observacoes TEXT;
ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_bloqueada BOOLEAN NOT NULL DEFAULT false;
-- Desbloqueio manual pelo admin vale até esta data, mesmo com atraso.
ALTER TABLE "Professor" ADD COLUMN IF NOT EXISTS assinatura_liberada_ate DATE;

CREATE TABLE IF NOT EXISTS "AssinaturaPagamento" (
    "id" TEXT NOT NULL,
    "professor_id" TEXT NOT NULL,
    "mes_referencia" TIMESTAMP(3) NOT NULL,
    "vencimento" DATE,
    "valor_centavos" INTEGER NOT NULL,
    "status" "StatusMensalidade" NOT NULL DEFAULT 'PENDENTE',
    "forma_pagamento" TEXT,
    "observacao" TEXT,
    "validado_por_id" TEXT,
    "validado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssinaturaPagamento_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssinaturaPagamento_professor_fkey" FOREIGN KEY ("professor_id")
        REFERENCES "Professor"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AssinaturaPagamento_professor_mes_key"
    ON "AssinaturaPagamento" ("professor_id", "mes_referencia");
CREATE INDEX IF NOT EXISTS "AssinaturaPagamento_status_idx"
    ON "AssinaturaPagamento" ("status");

CREATE TABLE IF NOT EXISTS "AssinaturaComprovante" (
    "id" TEXT NOT NULL,
    "assinatura_pagamento_id" TEXT NOT NULL,
    "arquivo_url" TEXT,
    "enviado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revisado_em" TIMESTAMP(3),
    "motivo_recusa" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "AssinaturaComprovante_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssinaturaComprovante_pagamento_fkey" FOREIGN KEY ("assinatura_pagamento_id")
        REFERENCES "AssinaturaPagamento"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "AssinaturaComprovante_pagamento_idx"
    ON "AssinaturaComprovante" ("assinatura_pagamento_id");

-- Chave/valor da plataforma: Pix do dono e registro da última execução dos jobs.
CREATE TABLE IF NOT EXISTS "ConfiguracaoPlataforma" (
    "chave" TEXT NOT NULL,
    "valor" TEXT,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConfiguracaoPlataforma_pkey" PRIMARY KEY ("chave")
);
