/**
 * Ferramentas do professor na turma: valor por aluno, arquivamento e chamada.
 */
import { execute, generateId, now, query, queryMaybeOne, queryOne } from "../../lib/db.js";
import { AppError } from "../../middleware/error-handler.js";
import { chaveDiaCalendario, chaveDiaFromIso, inicioDoMes, toMesReferenciaDate } from "../../lib/utils.js";

async function assertTurmaDoProfessor(turmaId: string, professorId: string) {
  const turma = await queryMaybeOne<{ id: string; nome: string; arquivada_em: string | null; mensalidade_centavos: number | null }>(
    `SELECT id, nome, arquivada_em, mensalidade_centavos FROM "Turma" WHERE id = $1 AND professor_id = $2`,
    [turmaId, professorId],
  );
  if (!turma) throw new AppError(404, "NOT_FOUND", "Turma não encontrada");
  return turma;
}

/* ------------------------------------------------------- valor por aluno */

export async function atualizarValorAluno(
  turmaId: string,
  alunoId: string,
  professorId: string,
  input: { valorCentavos: number | null; isento: boolean; motivo: string | null },
) {
  const turma = await assertTurmaDoProfessor(turmaId, professorId);
  const matricula = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "MatriculaTurma" WHERE aluno_id = $1 AND turma_id = $2 AND afastado = false`,
    [alunoId, turmaId],
  );
  if (!matricula) throw new AppError(404, "NOT_FOUND", "Aluno não está nesta turma");

  const valor = input.isento ? null : input.valorCentavos;
  await execute(
    `UPDATE "MatriculaTurma" SET valor_centavos = $2, isento = $3, valor_motivo = $4 WHERE id = $1`,
    [matricula.id, valor, input.isento, input.motivo?.trim() || null],
  );

  // Ajusta as mensalidades do mês atual em diante que ainda não foram pagas nem enviadas.
  const desde = toMesReferenciaDate(inicioDoMes());
  if (input.isento) {
    await execute(
      `DELETE FROM "Pagamento"
       WHERE aluno_id = $1 AND turma_id = $2 AND status = 'PENDENTE' AND mes_referencia >= $3`,
      [alunoId, turmaId, desde],
    );
  } else {
    const novoValor = valor ?? turma.mensalidade_centavos;
    if (novoValor) {
      await execute(
        `UPDATE "Pagamento" SET valor_centavos = $4, atualizado_em = $5
         WHERE aluno_id = $1 AND turma_id = $2 AND status IN ('PENDENTE', 'RECUSADO') AND mes_referencia >= $3`,
        [alunoId, turmaId, desde, novoValor, now()],
      );
    }
    const { gerarMensalidadesParaAluno } = await import("../mensalidades/mensalidades.service.js");
    await gerarMensalidadesParaAluno(alunoId, turmaId);
  }

  return { valorCentavos: valor, isento: input.isento, motivo: input.motivo?.trim() || null };
}

/* ------------------------------------------------------------ arquivar */

export async function arquivarTurma(turmaId: string, professorId: string) {
  await assertTurmaDoProfessor(turmaId, professorId);
  await execute(`UPDATE "Turma" SET arquivada_em = $2, atualizado_em = $2 WHERE id = $1`, [turmaId, now()]);
  // Mensalidades futuras ainda não pagas deixam de existir; o histórico fica.
  await execute(
    `DELETE FROM "Pagamento"
     WHERE turma_id = $1 AND status = 'PENDENTE' AND mes_referencia > $2`,
    [turmaId, toMesReferenciaDate(inicioDoMes())],
  );
  return { ok: true };
}

export async function desarquivarTurma(turmaId: string, professorId: string) {
  await assertTurmaDoProfessor(turmaId, professorId);
  await execute(`UPDATE "Turma" SET arquivada_em = NULL, atualizado_em = $2 WHERE id = $1`, [turmaId, now()]);
  const { gerarMensalidadesParaTurma } = await import("../mensalidades/mensalidades.service.js");
  await gerarMensalidadesParaTurma(turmaId, 1);
  return { ok: true };
}

/* ------------------------------------------------------------- chamada */

type AlunoChamada = { aluno_id: string; nome: string; sobrenome: string | null; numero_camisa: number | null };

async function alunosAtivos(turmaId: string) {
  return query<AlunoChamada>(
    `SELECT a.id AS aluno_id, a.nome, a.sobrenome, m.numero_camisa
     FROM "MatriculaTurma" m JOIN "Aluno" a ON a.id = m.aluno_id
     WHERE m.turma_id = $1 AND m.afastado = false
     ORDER BY a.nome`,
    [turmaId],
  );
}

function validarData(data: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new AppError(400, "INVALID_DATE", "Data inválida");
  if (data > chaveDiaCalendario()) {
    throw new AppError(400, "INVALID_DATE", "Não dá para fazer chamada de um dia futuro");
  }
  return data;
}

/** Chamada de um dia (padrão: hoje). Alunos sem marcação vêm como `null`. */
export async function getChamada(turmaId: string, professorId: string, data?: string) {
  await assertTurmaDoProfessor(turmaId, professorId);
  const dia = validarData(data || chaveDiaCalendario());

  const chamada = await queryMaybeOne<{ id: string; atualizado_em: string | Date }>(
    `SELECT id, atualizado_em FROM "ChamadaTreino" WHERE turma_id = $1 AND data = $2`,
    [turmaId, dia],
  );
  const marcacoes = chamada
    ? await query<{ aluno_id: string; presente: boolean }>(
        `SELECT aluno_id, presente FROM "ChamadaPresenca" WHERE chamada_id = $1`,
        [chamada.id],
      )
    : [];
  const mapa = new Map(marcacoes.map((m) => [m.aluno_id, m.presente]));

  const historico = await query<{ data: string | Date; presentes: string; total: string }>(
    `SELECT c.data,
            COUNT(*) FILTER (WHERE p.presente)::text AS presentes,
            COUNT(p.aluno_id)::text AS total
     FROM "ChamadaTreino" c
     LEFT JOIN "ChamadaPresenca" p ON p.chamada_id = c.id
     WHERE c.turma_id = $1
     GROUP BY c.id, c.data
     ORDER BY c.data DESC
     LIMIT 12`,
    [turmaId],
  );

  return {
    data: dia,
    salva: !!chamada,
    alunos: (await alunosAtivos(turmaId)).map((a) => ({
      alunoId: a.aluno_id,
      nome: [a.nome, a.sobrenome].filter(Boolean).join(" "),
      numeroCamisa: a.numero_camisa,
      presente: mapa.has(a.aluno_id) ? mapa.get(a.aluno_id)! : null,
    })),
    historico: historico.map((h) => ({
      data: chaveDiaFromIso(h.data),
      presentes: Number(h.presentes),
      total: Number(h.total),
    })),
  };
}

export async function salvarChamada(
  turmaId: string,
  professorId: string,
  input: { data: string; presencas: { alunoId: string; presente: boolean }[] },
) {
  await assertTurmaDoProfessor(turmaId, professorId);
  const dia = validarData(input.data);
  const validos = new Set((await alunosAtivos(turmaId)).map((a) => a.aluno_id));

  const ts = now();
  const existente = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "ChamadaTreino" WHERE turma_id = $1 AND data = $2`,
    [turmaId, dia],
  );
  const chamadaId = existente?.id ?? generateId();
  if (existente) {
    await execute(`UPDATE "ChamadaTreino" SET atualizado_em = $2 WHERE id = $1`, [chamadaId, ts]);
  } else {
    await execute(
      `INSERT INTO "ChamadaTreino" (id, turma_id, data, criado_em, atualizado_em) VALUES ($1, $2, $3, $4, $4)`,
      [chamadaId, turmaId, dia, ts],
    );
  }

  for (const p of input.presencas) {
    if (!validos.has(p.alunoId)) continue;
    await execute(
      `INSERT INTO "ChamadaPresenca" (chamada_id, aluno_id, presente) VALUES ($1, $2, $3)
       ON CONFLICT (chamada_id, aluno_id) DO UPDATE SET presente = EXCLUDED.presente`,
      [chamadaId, p.alunoId, p.presente],
    );
  }
  // A presença mexe na carta dos alunos.
  const { aposChamadaSalva } = await import("../carta/carta.service.js");
  await aposChamadaSalva(turmaId).catch((e) => console.error("[carta] histórico após chamada", e));
  return getChamada(turmaId, professorId, dia);
}

/** Frequência de cada aluno nas chamadas da turma (últimos 90 dias). */
export async function frequenciaTurma(turmaId: string, professorId: string) {
  await assertTurmaDoProfessor(turmaId, professorId);
  const desde = new Date();
  desde.setDate(desde.getDate() - 90);
  const rows = await query<{ aluno_id: string; presentes: string; total: string }>(
    `SELECT p.aluno_id,
            COUNT(*) FILTER (WHERE p.presente)::text AS presentes,
            COUNT(*)::text AS total
     FROM "ChamadaPresenca" p
     JOIN "ChamadaTreino" c ON c.id = p.chamada_id
     WHERE c.turma_id = $1 AND c.data >= $2
     GROUP BY p.aluno_id`,
    [turmaId, chaveDiaCalendario(desde)],
  );
  const total = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM "ChamadaTreino" WHERE turma_id = $1 AND data >= $2`,
    [turmaId, chaveDiaCalendario(desde)],
  );
  return {
    totalChamadas: Number(total.count),
    alunos: rows.map((r) => ({
      alunoId: r.aluno_id,
      presentes: Number(r.presentes),
      total: Number(r.total),
      percentual: Number(r.total) ? Math.round((Number(r.presentes) / Number(r.total)) * 100) : 0,
    })),
  };
}
