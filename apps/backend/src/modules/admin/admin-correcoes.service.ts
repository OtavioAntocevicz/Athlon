/**
 * Correções feitas pelo admin sem mexer direto no banco:
 * cadastro de treinador e aluno, e mensalidades dos alunos.
 */
import type {
  AdminMensalidadeAcao,
  AdminMensalidadeEditarInput,
  AdminUpdateAlunoInput,
  AdminUpdateProfessorInput,
} from "@athlon/shared-types";
import { execute, now, queryMaybeOne, withTransaction } from "../../lib/db.js";
import { chaveDiaCalendario } from "../../lib/utils.js";
import { AppError } from "../../middleware/error-handler.js";
import { obterAlunoAdmin, obterProfessor } from "./admin.service.js";

async function emailEmUso(email: string, usuarioIdAtual: string | null): Promise<boolean> {
  const row = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "Usuario" WHERE lower(email) = lower($1) AND ($2::text IS NULL OR id <> $2)`,
    [email, usuarioIdAtual],
  );
  return Boolean(row);
}

/* ------------------------------------------------------------- cadastro */

export async function editarProfessorAdmin(professorId: string, input: AdminUpdateProfessorInput) {
  const prof = await queryMaybeOne<{ usuario_id: string; email: string; nome: string; chave_pix: string | null }>(
    `SELECT p.usuario_id, u.email, u.nome, p.chave_pix
       FROM "Professor" p JOIN "Usuario" u ON u.id = p.usuario_id
      WHERE p.id = $1`,
    [professorId],
  );
  if (!prof) throw new AppError(404, "NOT_FOUND", "Treinador não encontrado");

  const emailMudou = prof.email.toLowerCase() !== input.email;
  if (emailMudou && (await emailEmUso(input.email, prof.usuario_id))) {
    throw new AppError(409, "EMAIL_EXISTS", "Este e-mail já é usado por outra conta");
  }

  const ts = now();
  await withTransaction(async () => {
    // E-mail trocado pelo admin conta como confirmado: foi ele quem conferiu com a pessoa.
    await execute(
      `UPDATE "Usuario"
          SET nome = $2, email = $3, atualizado_em = $4,
              email_verificado_em = CASE WHEN $5 THEN $4 ELSE email_verificado_em END
        WHERE id = $1`,
      [prof.usuario_id, input.nome, input.email, ts, emailMudou],
    );
    await execute(`UPDATE "Professor" SET chave_pix = $2, atualizado_em = $3 WHERE id = $1`, [
      professorId,
      input.chavePix,
      ts,
    ]);
  });

  return {
    detalhe: await obterProfessor(professorId),
    antes: { nome: prof.nome, email: prof.email, chavePix: prof.chave_pix },
  };
}

export async function editarAlunoAdmin(alunoId: string, input: AdminUpdateAlunoInput) {
  const aluno = await queryMaybeOne<{
    usuario_id: string | null;
    nome: string;
    sobrenome: string | null;
    email: string | null;
    conta_email: string | null;
    telefone: string | null;
  }>(
    `SELECT a.usuario_id, a.nome, a.sobrenome, a.email, u.email AS conta_email, a.telefone
       FROM "Aluno" a LEFT JOIN "Usuario" u ON u.id = a.usuario_id
      WHERE a.id = $1`,
    [alunoId],
  );
  if (!aluno) throw new AppError(404, "NOT_FOUND", "Aluno não encontrado");

  if (aluno.usuario_id && !input.email) {
    throw new AppError(400, "EMAIL_OBRIGATORIO", "Este aluno entra no app com o e-mail: ele não pode ficar vazio");
  }

  const emailAtual = (aluno.conta_email ?? aluno.email ?? "").toLowerCase();
  const emailMudou = (input.email ?? "") !== emailAtual;
  if (aluno.usuario_id && emailMudou && input.email && (await emailEmUso(input.email, aluno.usuario_id))) {
    throw new AppError(409, "EMAIL_EXISTS", "Este e-mail já é usado por outra conta");
  }

  const ts = now();
  const nomeCompleto = [input.nome, input.sobrenome].filter(Boolean).join(" ");
  await withTransaction(async () => {
    await execute(
      `UPDATE "Aluno"
          SET nome = $2, sobrenome = $3, email = $4, telefone = $5, rg = $6, cpf = $7, atualizado_em = $8
        WHERE id = $1`,
      [
        alunoId,
        input.nome,
        input.sobrenome,
        input.email,
        input.telefone?.replace(/\D/g, "") ?? null,
        input.rg,
        input.cpf?.replace(/\D/g, "") ?? null,
        ts,
      ],
    );
    if (aluno.usuario_id) {
      await execute(
        `UPDATE "Usuario"
            SET nome = $2, email = $3, atualizado_em = $4,
                email_verificado_em = CASE WHEN $5 THEN $4 ELSE email_verificado_em END
          WHERE id = $1`,
        [aluno.usuario_id, nomeCompleto, input.email, ts, emailMudou],
      );
    }
  });

  return {
    detalhe: await obterAlunoAdmin(alunoId),
    antes: {
      nome: [aluno.nome, aluno.sobrenome].filter(Boolean).join(" "),
      email: aluno.conta_email ?? aluno.email,
      telefone: aluno.telefone,
    },
  };
}

/* ------------------------------------------------------------- mensalidades */

type PagamentoAdminRow = {
  id: string;
  aluno_id: string;
  status: string;
  valor_centavos: number;
  valor_original_centavos: number | null;
  vencimento: string | Date | null;
  mes_referencia: string | Date;
  usuario_id: string | null;
  turma_nome: string;
};

async function carregarPagamento(id: string): Promise<PagamentoAdminRow> {
  const p = await queryMaybeOne<PagamentoAdminRow>(
    `SELECT p.id, p.aluno_id, p.status, p.valor_centavos, p.valor_original_centavos,
            p.vencimento, p.mes_referencia, a.usuario_id, t.nome AS turma_nome
       FROM "Pagamento" p
       JOIN "Aluno" a ON a.id = p.aluno_id
       JOIN "Turma" t ON t.id = p.turma_id
      WHERE p.id = $1`,
    [id],
  );
  if (!p) throw new AppError(404, "NOT_FOUND", "Mensalidade não encontrada");
  return p;
}

function diaIso(v: string | Date | null): string | null {
  if (!v) return null;
  return (v instanceof Date ? v.toISOString() : String(v)).slice(0, 10);
}

function mesPorExtenso(v: string | Date): string {
  return new Date(v instanceof Date ? v.toISOString() : v).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Status de uma cobrança em aberto pelo vencimento: passou do dia → atrasada. */
function statusEmAberto(vencimento: string | null): "PENDENTE" | "ATRASADO" {
  return vencimento && vencimento < chaveDiaCalendario() ? "ATRASADO" : "PENDENTE";
}

async function depoisDeMudar(p: PagamentoAdminRow, aviso?: { titulo: string; corpo: string; tipo: string }) {
  if (aviso && p.usuario_id) {
    const { criarNotificacao } = await import("../../lib/notificacoes.js");
    await criarNotificacao(p.usuario_id, aviso.titulo, aviso.corpo, aviso.tipo, `/mensalidades/${p.id}`);
  }
  const { sincronizarBloqueioAluno } = await import("../../lib/inadimplencia.js");
  await sincronizarBloqueioAluno(p.aluno_id);
}

export async function acaoMensalidadeAdmin(id: string, acao: AdminMensalidadeAcao) {
  const p = await carregarPagamento(id);
  const ts = now();
  const mes = mesPorExtenso(p.mes_referencia);
  const resumo = { alunoId: p.aluno_id, turma: p.turma_nome, mes, valorCentavos: p.valor_centavos };

  if (acao === "marcar_paga" || acao === "isentar") {
    if (p.status === "PAGO") {
      throw new AppError(
        400,
        "JA_PAGO",
        p.valor_original_centavos != null ? "Esta mensalidade já está isenta" : "Esta mensalidade já está paga",
      );
    }
    await withTransaction(async () => {
      // Comprovante enviado deixa de valer: a cobrança foi resolvida pelo admin.
      await execute(`UPDATE "Comprovante" SET ativo = false WHERE pagamento_id = $1`, [id]);
      if (acao === "marcar_paga") {
        await execute(
          `UPDATE "Pagamento"
              SET status = 'PAGO', validado_por_id = NULL, validado_em = $2, atualizado_em = $2,
                  observacao = 'Marcada como paga pelo admin'
            WHERE id = $1`,
          [id, ts],
        );
      } else {
        await execute(
          `UPDATE "Pagamento"
              SET status = 'PAGO', valor_original_centavos = valor_centavos, valor_centavos = 0,
                  validado_por_id = NULL, validado_em = $2, atualizado_em = $2,
                  observacao = 'Isenta pelo admin'
            WHERE id = $1`,
          [id, ts],
        );
      }
    });
    await depoisDeMudar(
      p,
      acao === "marcar_paga"
        ? { titulo: "Pagamento confirmado", corpo: `Sua mensalidade de ${mes} foi confirmada.`, tipo: "PAGAMENTO_CONFIRMADO" }
        : { titulo: "Mensalidade isenta", corpo: `Sua mensalidade de ${mes} (${p.turma_nome}) foi isenta.`, tipo: "PAGAMENTO_CONFIRMADO" },
    );
    return resumo;
  }

  // desfazer: volta a cobrança para em aberto (e o valor original, se tinha sido isentada).
  if (p.status !== "PAGO") {
    throw new AppError(400, "NAO_PAGO", "Só dá para desfazer uma mensalidade paga ou isenta");
  }
  const status = statusEmAberto(diaIso(p.vencimento));
  await execute(
    `UPDATE "Pagamento"
        SET status = $2::"StatusMensalidade",
            valor_centavos = COALESCE(valor_original_centavos, valor_centavos),
            valor_original_centavos = NULL, observacao = NULL,
            validado_por_id = NULL, validado_em = NULL, atualizado_em = $3
      WHERE id = $1`,
    [id, status, ts],
  );
  await depoisDeMudar(p);
  return { ...resumo, valorCentavos: p.valor_original_centavos ?? p.valor_centavos, eraIsenta: p.valor_original_centavos != null };
}

export async function editarMensalidadeAdmin(id: string, input: AdminMensalidadeEditarInput) {
  const p = await carregarPagamento(id);
  if (input.valorCentavos !== undefined && p.valor_original_centavos != null) {
    throw new AppError(400, "ISENTA", "Desfaça a isenção antes de mudar o valor");
  }

  const vencimento = input.vencimento ?? diaIso(p.vencimento);
  let status = p.status;
  // Novo vencimento muda se a cobrança em aberto está atrasada ou não.
  if (input.vencimento && ["PENDENTE", "ATRASADO", "RECUSADO"].includes(p.status)) {
    const calculado = statusEmAberto(vencimento);
    status = p.status === "RECUSADO" && calculado === "PENDENTE" ? "RECUSADO" : calculado;
  }

  await execute(
    `UPDATE "Pagamento"
        SET valor_centavos = COALESCE($2, valor_centavos),
            vencimento = $3::date,
            vencimento_ajustado = vencimento_ajustado OR $6,
            status = $4::"StatusMensalidade",
            atualizado_em = $5
      WHERE id = $1`,
    [id, input.valorCentavos ?? null, vencimento, status, now(), input.vencimento !== undefined],
  );
  await depoisDeMudar(p);
  return {
    alunoId: p.aluno_id,
    turma: p.turma_nome,
    mes: mesPorExtenso(p.mes_referencia),
    antes: { valorCentavos: p.valor_centavos, vencimento: diaIso(p.vencimento) },
    depois: { valorCentavos: input.valorCentavos ?? p.valor_centavos, vencimento },
  };
}
