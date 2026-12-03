/** Relatório financeiro do professor mês a mês e exportação CSV. */
import { query, turmaIdsDoProfessor } from "../../lib/db.js";
import { statusEfetivo } from "../../lib/mensalidade-focus.js";
import {
  addMeses,
  chaveDiaFromIso,
  chaveMesFromIso,
  inicioDoMes,
  isMesFuturo,
  toMesReferenciaDate,
} from "../../lib/utils.js";

type Linha = {
  id: string;
  mes_referencia: string | Date;
  vencimento: string | Date | null;
  valor_centavos: number;
  status: string;
  aluno_nome: string;
  aluno_sobrenome: string | null;
  aluno_telefone: string | null;
  turma_nome: string;
};

async function pagamentosDoProfessor(professorId: string, desde: string, ate?: string) {
  const turmaIds = await turmaIdsDoProfessor(professorId);
  if (turmaIds.length === 0) return [];
  return query<Linha>(
    `SELECT p.id, p.mes_referencia, p.vencimento, p.valor_centavos, p.status::text AS status,
            a.nome AS aluno_nome, a.sobrenome AS aluno_sobrenome, a.telefone AS aluno_telefone,
            t.nome AS turma_nome
     FROM "Pagamento" p
     JOIN "Aluno" a ON a.id = p.aluno_id
     JOIN "Turma" t ON t.id = p.turma_id
     WHERE p.turma_id = ANY($1::text[]) AND p.mes_referencia >= $2
       AND ($3::timestamp IS NULL OR p.mes_referencia < $3::timestamp)
     ORDER BY p.mes_referencia DESC, a.nome`,
    [turmaIds, desde, ate ?? null],
  );
}

/** Últimos N meses (do mais recente ao mais antigo): previsto, recebido, em análise e atrasado. */
export async function relatorioMensal(professorId: string, meses = 6) {
  const n = Math.min(Math.max(meses, 1), 24);
  const atual = inicioDoMes();
  const desde = addMeses(atual, -(n - 1));
  const pagamentos = await pagamentosDoProfessor(professorId, toMesReferenciaDate(desde));
  const hoje = new Date();

  return Array.from({ length: n }, (_, i) => {
    const mes = toMesReferenciaDate(addMeses(atual, -i)).slice(0, 7);
    const doMes = pagamentos.filter((p) => chaveMesFromIso(p.mes_referencia) === mes);
    const soma = (f: (s: string) => boolean) =>
      doMes.filter((p) => f(statusEfetivo(p, hoje))).reduce((t, p) => t + p.valor_centavos, 0);
    return {
      mes,
      previstoCentavos: doMes.reduce((t, p) => t + p.valor_centavos, 0),
      recebidoCentavos: soma((s) => s === "PAGO"),
      emAnaliseCentavos: soma((s) => s === "EM_ANALISE"),
      atrasadoCentavos: soma((s) => s === "ATRASADO"),
      pendenteCentavos: soma((s) => s === "PENDENTE" || s === "RECUSADO"),
      mensalidades: doMes.length,
    };
  });
}

const STATUS_LABEL: Record<string, string> = {
  PAGO: "Pago",
  EM_ANALISE: "Em análise",
  PENDENTE: "Pendente",
  RECUSADO: "Recusado",
  ATRASADO: "Atrasado",
};

function csvCampo(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV (separador ";", padrão do Excel em português) das mensalidades de um mês ou de todos. */
export async function exportarCsv(professorId: string, mes?: string) {
  const hoje = new Date();
  let desde = "1970-01-01";
  let ate: string | undefined;
  if (mes && /^\d{4}-\d{2}$/.test(mes)) {
    const inicio = new Date(`${mes}-01T12:00:00`);
    desde = toMesReferenciaDate(inicio);
    ate = toMesReferenciaDate(addMeses(inicio, 1));
  }
  const linhas = (await pagamentosDoProfessor(professorId, desde, ate)).filter(
    (p) => !isMesFuturo(p.mes_referencia, hoje),
  );
  const cab = ["Aluno", "Turma", "Mês", "Vencimento", "Valor (R$)", "Situação", "Telefone"];
  const corpo = linhas.map((p) =>
    [
      [p.aluno_nome, p.aluno_sobrenome].filter(Boolean).join(" "),
      p.turma_nome,
      chaveMesFromIso(p.mes_referencia),
      p.vencimento ? chaveDiaFromIso(p.vencimento).split("-").reverse().join("/") : "",
      (p.valor_centavos / 100).toFixed(2).replace(".", ","),
      STATUS_LABEL[statusEfetivo(p, hoje)] ?? p.status,
      p.aluno_telefone ?? "",
    ]
      .map(csvCampo)
      .join(";"),
  );
  return "﻿" + [cab.join(";"), ...corpo].join("\r\n");
}
