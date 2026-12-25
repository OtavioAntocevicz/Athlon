import {
  execute,
  generateId,
  now,
  query,
  queryMaybeOne,
  queryOne,
  turmaIdsDoProfessor,
} from "../../lib/db.js";
import { AppError } from "../../middleware/error-handler.js";
import {
  addMeses,
  calcularVencimento,
  chaveDiaCalendario,
  inicioDoMes,
  isMesFuturo,
  primeiroMesCobranca,
  toDateOnly,
  toMesReferenciaDate,
} from "../../lib/utils.js";
import type { StatusMensalidade } from "@athlon/shared-types";

type TurmaRow = {
  id: string;
  mensalidade_centavos: number | null;
  dia_vencimento: number | null;
};

type MatriculaRow = { aluno_id: string; valor_centavos: number | null; isento: boolean };

/** Valor da mensalidade do aluno na turma: isento → null; valor próprio (desconto/bolsa) ou o da turma. */
export function valorDaMatricula(
  matricula: { valor_centavos: number | null; isento: boolean },
  valorTurma: number,
): number | null {
  if (matricula.isento) return null;
  return matricula.valor_centavos ?? valorTurma;
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : value;
}

async function upsertPagamento(
  alunoId: string,
  turmaId: string,
  mesRef: Date,
  vencimento: Date,
  valorCentavos: number,
) {
  const ts = now();
  await execute(
    `INSERT INTO "Pagamento" (id, aluno_id, turma_id, mes_referencia, vencimento, valor_centavos, status, criado_em, atualizado_em)
     VALUES ($1, $2, $3, $4, $5, $6, 'PENDENTE', $7, $7)
     ON CONFLICT (aluno_id, turma_id, mes_referencia) DO NOTHING`,
    [
      generateId(),
      alunoId,
      turmaId,
      toMesReferenciaDate(mesRef),
      toDateOnly(vencimento),
      valorCentavos,
      ts,
    ],
  );
}

/**
 * Recalcula vencimento dos pagamentos em aberto com o dia_vencimento atual da turma.
 * Corrige registros antigos gravados como dia 1 e aplica mudança feita pelo professor.
 */
export async function sincronizarVencimentosDaTurma(turmaId: string) {
  const turma = await queryOne<TurmaRow>(
    `SELECT id, mensalidade_centavos, dia_vencimento FROM "Turma" WHERE id = $1`,
    [turmaId],
    { message: "Turma não encontrada" },
  );

  if (!turma.dia_vencimento) return;

  const dia = Math.min(turma.dia_vencimento, 28);
  const ts = now();

  await execute(
    `UPDATE "Pagamento" AS p
     SET
       vencimento = make_date(
         EXTRACT(YEAR FROM p.mes_referencia)::int,
         EXTRACT(MONTH FROM p.mes_referencia)::int,
         $1
       ),
       atualizado_em = $2
     WHERE p.turma_id = $3
       AND p.vencimento_ajustado = false
       AND p.status IN ('PENDENTE', 'ATRASADO', 'RECUSADO', 'EM_ANALISE')`,
    [dia, ts, turmaId],
  );
}

export async function sincronizarVencimentosTodasTurmas() {
  const turmas = await query<{ id: string }>(
    `SELECT id FROM "Turma" WHERE dia_vencimento IS NOT NULL`,
  );
  for (const turma of turmas) {
    await sincronizarVencimentosDaTurma(turma.id);
  }
}

export async function gerarMensalidadesParaTurma(turmaId: string, meses = 1) {
  const turma = await queryOne<TurmaRow & { arquivada_em: string | null }>(
    `SELECT id, mensalidade_centavos, dia_vencimento, arquivada_em FROM "Turma" WHERE id = $1`,
    [turmaId],
    { message: "Turma não encontrada" },
  );

  if (!turma.mensalidade_centavos || !turma.dia_vencimento || turma.arquivada_em) return;

  const matriculas = await query<MatriculaRow>(
    `SELECT aluno_id, valor_centavos, isento FROM "MatriculaTurma" WHERE turma_id = $1 AND afastado = false`,
    [turmaId],
  );

  const inicio = inicioDoMes();
  for (let i = 0; i < meses; i++) {
    const mesRef = addMeses(inicio, i);
    const vencimento = calcularVencimento(mesRef, turma.dia_vencimento);

    for (const matricula of matriculas) {
      const valor = valorDaMatricula(matricula, turma.mensalidade_centavos);
      if (valor == null || valor <= 0) continue;
      await upsertPagamento(matricula.aluno_id, turmaId, mesRef, vencimento, valor);
    }
  }
}

/**
 * Primeira mensalidade do aluno ao entrar na turma. Se o vencimento deste mês já
 * passou, a cobrança começa no mês seguinte (o aluno não entra já atrasado).
 */
export async function gerarMensalidadesParaAluno(alunoId: string, turmaId: string) {
  const turma = await queryOne<TurmaRow & { arquivada_em: string | null }>(
    `SELECT id, mensalidade_centavos, dia_vencimento, arquivada_em FROM "Turma" WHERE id = $1`,
    [turmaId],
    { message: "Turma não encontrada" },
  );

  if (!turma.mensalidade_centavos || !turma.dia_vencimento || turma.arquivada_em) return;

  const matricula = await queryMaybeOne<MatriculaRow>(
    `SELECT aluno_id, valor_centavos, isento FROM "MatriculaTurma" WHERE aluno_id = $1 AND turma_id = $2`,
    [alunoId, turmaId],
  );
  const valor = valorDaMatricula(
    matricula ?? { valor_centavos: null, isento: false },
    turma.mensalidade_centavos,
  );
  if (valor == null || valor <= 0) return;

  const mesRef = primeiroMesCobranca(new Date(), turma.dia_vencimento);
  const vencimento = calcularVencimento(mesRef, turma.dia_vencimento);
  await upsertPagamento(alunoId, turmaId, mesRef, vencimento, valor);
}

export async function marcarAtrasados() {
  await execute(
    `UPDATE "Pagamento" SET status = 'ATRASADO'
     WHERE vencimento < $1::date AND status IN ('PENDENTE', 'RECUSADO')`,
    [chaveDiaCalendario()],
  );
}

export async function listarMensalidades(filters: {
  professorId?: string;
  alunoId?: string;
  turmaId?: string;
  status?: StatusMensalidade;
}) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIdx = 1;

  if (filters.alunoId) {
    conditions.push(`p.aluno_id = $${paramIdx++}`);
    params.push(filters.alunoId);
  }
  if (filters.turmaId) {
    conditions.push(`p.turma_id = $${paramIdx++}`);
    params.push(filters.turmaId);
  }
  if (filters.status) {
    conditions.push(`p.status = $${paramIdx++}`);
    params.push(filters.status);
  }
  if (filters.professorId) {
    const ids = await turmaIdsDoProfessor(filters.professorId);
    if (ids.length === 0) return [];
    conditions.push(`p.turma_id = ANY($${paramIdx++})`);
    params.push(ids);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query<{
    id: string;
    aluno_id: string;
    turma_id: string;
    mes_referencia: string | Date;
    vencimento: string | Date | null;
    valor_centavos: number;
    status: string;
    aluno_nome: string;
    turma_nome: string;
    comprovante_arquivo_url: string | null;
  }>(
    `SELECT p.id, p.aluno_id, p.turma_id, p.mes_referencia, p.vencimento, p.valor_centavos, p.status,
            a.nome AS aluno_nome, t.nome AS turma_nome, c.arquivo_url AS comprovante_arquivo_url
     FROM "Pagamento" p
     JOIN "Aluno" a ON a.id = p.aluno_id
     JOIN "Turma" t ON t.id = p.turma_id
     LEFT JOIN "Comprovante" c ON c.pagamento_id = p.id AND c.ativo = true
     ${whereClause}
     ORDER BY p.mes_referencia DESC`,
    params,
  );

  const visiveis = rows.filter((p) => !isMesFuturo(toIso(p.mes_referencia)));

  return visiveis.map((p) => {
    const emAnalise = p.status === "EM_ANALISE";

    return {
      id: p.id,
      alunoId: p.aluno_id,
      alunoNome: p.aluno_nome ?? "",
      turmaId: p.turma_id,
      turmaNome: p.turma_nome ?? "",
      mesReferencia: new Date(toIso(p.mes_referencia)).toISOString(),
      vencimento: p.vencimento ? new Date(toIso(p.vencimento)).toISOString() : null,
      valorCentavos: p.valor_centavos,
      status: p.status,
      comprovanteUrl: p.comprovante_arquivo_url ?? null,
      comprovanteEmAnalise: emAnalise,
      // Preview só no detalhe (evita signed URL em massa na listagem)
      comprovantePreviewUrl: null,
    };
  });
}

export async function getMensalidade(
  id: string,
  user: { perfil: string; professorId?: string; alunoId?: string },
) {
  const p = await queryOne<{
    id: string;
    aluno_id: string;
    turma_id: string;
    mes_referencia: string | Date;
    vencimento: string | Date | null;
    valor_centavos: number;
    status: string;
    aluno_nome: string;
    turma_nome: string;
    professor_id: string;
    chave_pix: string | null;
    comprovante_id: string | null;
    comprovante_arquivo_url: string | null;
    aluno_telefone: string | null;
    professor_nome: string | null;
  }>(
    `SELECT p.id, p.aluno_id, p.turma_id, p.mes_referencia, p.vencimento, p.valor_centavos, p.status,
            a.nome AS aluno_nome, a.telefone AS aluno_telefone, t.nome AS turma_nome, t.professor_id, t.chave_pix,
            c.id AS comprovante_id, c.arquivo_url AS comprovante_arquivo_url,
            u.nome AS professor_nome
     FROM "Pagamento" p
     JOIN "Aluno" a ON a.id = p.aluno_id
     JOIN "Turma" t ON t.id = p.turma_id
     JOIN "Professor" pr ON pr.id = t.professor_id
     JOIN "Usuario" u ON u.id = pr.usuario_id
     LEFT JOIN "Comprovante" c ON c.pagamento_id = p.id AND c.ativo = true
     WHERE p.id = $1`,
    [id],
    { message: "Mensalidade não encontrada" },
  );

  if (user.perfil === "ALUNO" && p.aluno_id !== user.alunoId) {
    throw new AppError(403, "FORBIDDEN", "Acesso negado");
  }
  if (user.perfil === "PROFESSOR" && p.professor_id !== user.professorId) {
    throw new AppError(403, "FORBIDDEN", "Acesso negado");
  }
  if (user.perfil === "ADM") {
    throw new AppError(403, "FORBIDDEN", "Use o painel administrativo");
  }

  let inadimplencia: { bloqueado: boolean; desbloquearaAoPagar: boolean } | null = null;
  if (user.perfil === "PROFESSOR" && p.status !== "PAGO") {
    const { preverDesbloqueioInadimplencia } = await import("../../lib/inadimplencia.js");
    inadimplencia = await preverDesbloqueioInadimplencia(p.aluno_id, p.turma_id, p.id);
  }

  return {
    id: p.id,
    alunoId: p.aluno_id,
    alunoNome: p.aluno_nome ?? "",
    turmaId: p.turma_id,
    turmaNome: p.turma_nome,
    chavePix: p.chave_pix,
    mesReferencia: new Date(toIso(p.mes_referencia)).toISOString(),
    vencimento: p.vencimento ? new Date(toIso(p.vencimento)).toISOString() : null,
    valorCentavos: p.valor_centavos,
    status: p.status,
    comprovanteUrl: p.comprovante_arquivo_url ?? null,
    comprovanteId: p.comprovante_id ?? null,
    inadimplencia,
    /** Recebedor do Pix (nome do treinador), usado no Pix copia e cola. */
    recebedorPix: p.professor_nome ?? null,
    /** Só o professor vê o telefone do aluno (cobrança pelo WhatsApp). */
    alunoTelefone: user.perfil === "PROFESSOR" ? p.aluno_telefone : undefined,
  };
}

export async function marcarPagoManual(id: string, professorId: string) {
  const p = await queryOne<{
    id: string;
    aluno_id: string;
    mes_referencia: string | Date;
    status: string;
    professor_id: string;
    usuario_id: string | null;
    aluno_nome: string;
  }>(
    `SELECT p.id, p.aluno_id, p.mes_referencia, p.status,
            t.professor_id, a.usuario_id, a.nome AS aluno_nome
     FROM "Pagamento" p
     JOIN "Turma" t ON t.id = p.turma_id
     JOIN "Aluno" a ON a.id = p.aluno_id
     WHERE p.id = $1`,
    [id],
    { message: "Mensalidade não encontrada" },
  );

  if (p.professor_id !== professorId) {
    throw new AppError(403, "FORBIDDEN", "Acesso negado");
  }

  if (p.status === "PAGO") {
    throw new AppError(400, "JA_PAGO", "Mensalidade já está paga");
  }

  const ts = now();

  await execute(`UPDATE "Comprovante" SET ativo = false WHERE pagamento_id = $1`, [id]);

  await execute(
    `UPDATE "Pagamento" SET status = 'PAGO', validado_por_id = $2, validado_em = $3, atualizado_em = $3 WHERE id = $1`,
    [id, professorId, ts],
  );

  if (p.usuario_id) {
    const { criarNotificacao } = await import("../../lib/notificacoes.js");
    const mes = new Date(toIso(p.mes_referencia)).toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    await criarNotificacao(
      p.usuario_id,
      "Pagamento confirmado",
      `Sua mensalidade de ${mes} foi confirmada pelo treinador.`,
      "PAGAMENTO_CONFIRMADO",
      `/mensalidades/${id}`,
    );
  }

  const { sincronizarBloqueioAluno } = await import("../../lib/inadimplencia.js");
  await sincronizarBloqueioAluno(p.aluno_id);

  return { ok: true };
}
