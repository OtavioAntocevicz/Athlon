-- Melhorias da jornada do professor.

-- Valor por aluno: desconto, bolsa ou isenção na matrícula (NULL = valor da turma).
ALTER TABLE "MatriculaTurma" ADD COLUMN IF NOT EXISTS valor_centavos INTEGER;
ALTER TABLE "MatriculaTurma" ADD COLUMN IF NOT EXISTS isento BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MatriculaTurma" ADD COLUMN IF NOT EXISTS valor_motivo TEXT;

-- Arquivar turma em vez de excluir: some das listas e da cobrança, mantém histórico.
ALTER TABLE "Turma" ADD COLUMN IF NOT EXISTS arquivada_em TIMESTAMP(3);

-- Chamada de presença nos treinos.
CREATE TABLE IF NOT EXISTS "ChamadaTreino" (
    "id" TEXT NOT NULL,
    "turma_id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChamadaTreino_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ChamadaTreino_turma_fkey" FOREIGN KEY ("turma_id")
        REFERENCES "Turma"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ChamadaTreino_turma_data_key" ON "ChamadaTreino" ("turma_id", "data");

CREATE TABLE IF NOT EXISTS "ChamadaPresenca" (
    "chamada_id" TEXT NOT NULL,
    "aluno_id" TEXT NOT NULL,
    "presente" BOOLEAN NOT NULL,
    CONSTRAINT "ChamadaPresenca_pkey" PRIMARY KEY ("chamada_id", "aluno_id"),
    CONSTRAINT "ChamadaPresenca_chamada_fkey" FOREIGN KEY ("chamada_id")
        REFERENCES "ChamadaTreino"("id") ON DELETE CASCADE,
    CONSTRAINT "ChamadaPresenca_aluno_fkey" FOREIGN KEY ("aluno_id")
        REFERENCES "Aluno"("id") ON DELETE CASCADE
);

-- Confirmação de presença em jogos: a tabela "Presenca" já existe (evento_id, aluno_id, status).
CREATE UNIQUE INDEX IF NOT EXISTS "Presenca_evento_aluno_key" ON "Presenca" ("evento_id", "aluno_id");
