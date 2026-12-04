-- Carta do aluno (estilo FUT): avaliação do treinador, votação dos colegas e histórico.

-- Opções da turma: mostrar ranking e o número geral para os alunos.
ALTER TABLE "Turma" ADD COLUMN IF NOT EXISTS carta_ranking BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Turma" ADD COLUMN IF NOT EXISTS carta_geral_visivel BOOLEAN NOT NULL DEFAULT true;

-- Cada avaliação do treinador fica guardada; a mais recente é a que vale.
CREATE TABLE IF NOT EXISTS "CartaAvaliacao" (
    "id" TEXT NOT NULL,
    "turma_id" TEXT NOT NULL,
    "aluno_id" TEXT NOT NULL,
    "posicao" TEXT NOT NULL,
    "atributos" JSONB NOT NULL,
    "observacao" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaAvaliacao_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CartaAvaliacao_turma_fkey" FOREIGN KEY ("turma_id") REFERENCES "Turma"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaAvaliacao_aluno_fkey" FOREIGN KEY ("aluno_id") REFERENCES "Aluno"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "CartaAvaliacao_turma_aluno_idx" ON "CartaAvaliacao" ("turma_id", "aluno_id", "criado_em" DESC);

-- Rodada de votação dos colegas, aberta pelo treinador a partir de uma chamada.
CREATE TABLE IF NOT EXISTS "CartaVotacao" (
    "id" TEXT NOT NULL,
    "turma_id" TEXT NOT NULL,
    "chamada_id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "fecha_em" TIMESTAMP(3) NOT NULL,
    "fechada" BOOLEAN NOT NULL DEFAULT false,
    "destaque_aluno_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaVotacao_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CartaVotacao_turma_fkey" FOREIGN KEY ("turma_id") REFERENCES "Turma"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaVotacao_chamada_fkey" FOREIGN KEY ("chamada_id") REFERENCES "ChamadaTreino"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "CartaVotacao_chamada_key" ON "CartaVotacao" ("chamada_id");
CREATE INDEX IF NOT EXISTS "CartaVotacao_aberta_idx" ON "CartaVotacao" ("fechada", "fecha_em");

-- Votos: anônimos para os alunos (a API nunca devolve quem votou em quem).
CREATE TABLE IF NOT EXISTS "CartaVoto" (
    "votacao_id" TEXT NOT NULL,
    "votante_id" TEXT NOT NULL,
    "alvo_id" TEXT NOT NULL,
    "estrelas" SMALLINT NOT NULL CHECK ("estrelas" BETWEEN 1 AND 5),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaVoto_pkey" PRIMARY KEY ("votacao_id", "votante_id", "alvo_id"),
    CONSTRAINT "CartaVoto_votacao_fkey" FOREIGN KEY ("votacao_id") REFERENCES "CartaVotacao"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaVoto_votante_fkey" FOREIGN KEY ("votante_id") REFERENCES "Aluno"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaVoto_alvo_fkey" FOREIGN KEY ("alvo_id") REFERENCES "Aluno"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaVoto_nao_em_si" CHECK ("votante_id" <> "alvo_id")
);

-- Estado atual da parte dos colegas (já com o limite por rodada aplicado).
CREATE TABLE IF NOT EXISTS "CartaColegas" (
    "turma_id" TEXT NOT NULL,
    "aluno_id" TEXT NOT NULL,
    "valor" NUMERIC(5,2) NOT NULL,
    "rodadas" INTEGER NOT NULL DEFAULT 0,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaColegas_pkey" PRIMARY KEY ("turma_id", "aluno_id"),
    CONSTRAINT "CartaColegas_turma_fkey" FOREIGN KEY ("turma_id") REFERENCES "Turma"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaColegas_aluno_fkey" FOREIGN KEY ("aluno_id") REFERENCES "Aluno"("id") ON DELETE CASCADE
);

-- Histórico do geral, para a seta de evolução e o gráfico.
CREATE TABLE IF NOT EXISTS "CartaHistorico" (
    "id" TEXT NOT NULL,
    "turma_id" TEXT NOT NULL,
    "aluno_id" TEXT NOT NULL,
    "geral" INTEGER NOT NULL,
    "motivo" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaHistorico_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CartaHistorico_turma_fkey" FOREIGN KEY ("turma_id") REFERENCES "Turma"("id") ON DELETE CASCADE,
    CONSTRAINT "CartaHistorico_aluno_fkey" FOREIGN KEY ("aluno_id") REFERENCES "Aluno"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "CartaHistorico_turma_aluno_idx" ON "CartaHistorico" ("turma_id", "aluno_id", "criado_em" DESC);
