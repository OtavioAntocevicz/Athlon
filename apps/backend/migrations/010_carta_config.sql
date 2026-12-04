-- Configuração da carta por modalidade, editada pelo admin.
-- Sem linha aqui, vale o padrão do código (packages/shared-types/src/carta.ts).
CREATE TABLE IF NOT EXISTS "CartaConfig" (
    "modalidade" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "atualizado_por" TEXT,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaConfig_pkey" PRIMARY KEY ("modalidade")
);
