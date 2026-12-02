/**
 * Assinatura do professor com a plataforma.
 *
 * Mesmo modelo da mensalidade do aluno: uma cobrança por mês, Pix do dono da
 * plataforma, comprovante enviado pelo app e aprovado pelo admin (ou baixa manual).
 * Duas cobranças atrasadas bloqueiam o professor; os alunos dele não são afetados.
 */
import { execute, generateId, now, query, queryMaybeOne, queryOne } from "../../lib/db.js";
import { AppError } from "../../middleware/error-handler.js";
import { statusEfetivo } from "../../lib/mensalidade-focus.js";
import {
  addMeses,
  calcularVencimento,
  chaveDiaCalendario,
  chaveDiaFromIso,
  inicioDoMes,
  isMesFuturo,
  primeiroMesCobranca,
  toDateOnly,
  toIsoSafe,
  toMesReferenciaDate,
} from "../../lib/utils.js";
import { assertArquivoUrlDoPagamento } from "../../lib/security.js";
import { criarUploadUrl, getSignedReadUrl, removerArquivoStorage } from "../../lib/storage/index.js";
import { criarNotificacao } from "../../lib/notificacoes.js";
import type { StatusMensalidade } from "@athlon/shared-types";

export const MESES_PARA_BLOQUEIO_PROFESSOR = 2;
/** Dias de liberação dados por um desbloqueio manual do admin. */
export const DIAS_LIBERACAO_MANUAL = 7;
/** Começa a lembrar o professor alguns dias antes do vencimento. */
const DIAS_AVISO_ANTES = 3;
const STATUS_ENVIAVEL = ["PENDENTE", "RECUSADO", "ATRASADO"] as const;

const CONFIG_PIX_CHAVE = "pix_chave";
const CONFIG_PIX_RECEBEDOR = "pix_recebedor";

type ProfessorAssinaturaRow = {
  id: string;
  usuario_id: string;
  nome: string;
  email: string;
  ativo: boolean;
  assinatura_valor_centavos: number | null;
  assinatura_dia_vencimento: number | null;
  assinatura_inicio: string | Date | null;
  assinatura_observacoes: string | null;
  assinatura_bloqueada: boolean;
  assinatura_liberada_ate: string | Date | null;
};

type AssinaturaPagamentoRow = {
  id: string;
  professor_id: string;
  mes_referencia: string | Date;
  vencimento: string | Date | null;
  valor_centavos: number;
  status: string;
  forma_pagamento: string | null;
  observacao: string | null;
  validado_em: string | Date | null;
};

const PROFESSOR_SELECT = `
  SELECT p.id, p.usuario_id, u.nome, u.email, u.ativo,
         p.assinatura_valor_centavos, p.assinatura_dia_vencimento, p.assinatura_inicio,
         p.assinatura_observacoes, p.assinatura_bloqueada, p.assinatura_liberada_ate
  FROM "Professor" p
  JOIN "Usuario" u ON u.id = p.usuario_id`;

function iso(value: string | Date | null | undefined): string | null {
  return toIsoSafe(value);
}

function mesLegivel(mes: string | Date): string {
  return new Date(iso(mes)!).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function assinaturaConfigurada(p: ProfessorAssinaturaRow): boolean {
  return !!p.assinatura_valor_centavos && !!p.assinatura_dia_vencimento;
}

/* ---------------------------------------------------------------- config */

export async function getConfigPix() {
  const rows = await query<{ chave: string; valor: string | null }>(
    `SELECT chave, valor FROM "ConfiguracaoPlataforma" WHERE chave = ANY($1)`,
    [[CONFIG_PIX_CHAVE, CONFIG_PIX_RECEBEDOR]],
  );
  const map = new Map(rows.map((r) => [r.chave, r.valor]));
  return {
    chavePix: map.get(CONFIG_PIX_CHAVE) ?? null,
    recebedor: map.get(CONFIG_PIX_RECEBEDOR) ?? null,
  };
}

export async function setConfigValor(chave: string, valor: string | null) {
  await execute(
    `INSERT INTO "ConfiguracaoPlataforma" (chave, valor, atualizado_em)
     VALUES ($1, $2, $3)
     ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = EXCLUDED.atualizado_em`,
    [chave, valor, now()],
  );
}

export async function getConfigValor(chave: string): Promise<string | null> {
  const row = await queryMaybeOne<{ valor: string | null }>(
    `SELECT valor FROM "ConfiguracaoPlataforma" WHERE chave = $1`,
    [chave],
  );
  return row?.valor ?? null;
}

export async function atualizarConfigPix(input: { chavePix: string | null; recebedor: string | null }) {
  await setConfigValor(CONFIG_PIX_CHAVE, input.chavePix?.trim() || null);
  await setConfigValor(CONFIG_PIX_RECEBEDOR, input.recebedor?.trim() || null);
  return getConfigPix();
}

/* ------------------------------------------------------------- geração */

async function upsertAssinaturaPagamento(professor: ProfessorAssinaturaRow, mesRef: Date) {
  const vencimento = calcularVencimento(mesRef, professor.assinatura_dia_vencimento!);
  const ts = now();
  await execute(
    `INSERT INTO "AssinaturaPagamento"
       (id, professor_id, mes_referencia, vencimento, valor_centavos, status, criado_em, atualizado_em)
     VALUES ($1, $2, $3, $4, $5, 'PENDENTE', $6, $6)
     ON CONFLICT (professor_id, mes_referencia) DO NOTHING`,
    [
      generateId(),
      professor.id,
      toMesReferenciaDate(mesRef),
      toDateOnly(vencimento),
      professor.assinatura_valor_centavos,
      ts,
    ],
  );
}

/** Gera as cobranças do primeiro mês até o mês atual (idempotente). */
export async function gerarCobrancasProfessor(professorId: string, hoje = new Date()) {
  const professor = await queryMaybeOne<ProfessorAssinaturaRow>(
    `${PROFESSOR_SELECT} WHERE p.id = $1`,
    [professorId],
  );
  if (!professor || !professor.ativo || !assinaturaConfigurada(professor)) return;

  const inicioRaw = professor.assinatura_inicio ? chaveDiaFromIso(professor.assinatura_inicio) : null;
  const inicio = inicioRaw ? new Date(`${inicioRaw}T12:00:00`) : hoje;
  let mes = primeiroMesCobranca(inicio, professor.assinatura_dia_vencimento!);
  const limite = inicioDoMes(hoje);

  // Teto de segurança: no máximo 24 meses retroativos.
  for (let i = 0; i < 24 && mes <= limite; i++) {
    await upsertAssinaturaPagamento(professor, mes);
    mes = addMeses(mes, 1);
  }
}

export async function gerarCobrancasTodosProfessores(hoje = new Date()) {
  const professores = await query<{ id: string }>(
    `SELECT p.id FROM "Professor" p JOIN "Usuario" u ON u.id = p.usuario_id
     WHERE u.ativo = true
       AND p.assinatura_valor_centavos IS NOT NULL
       AND p.assinatura_dia_vencimento IS NOT NULL`,
  );
  for (const p of professores) {
    await gerarCobrancasProfessor(p.id, hoje);
  }
}

/* -------------------------------------------------------- atraso/bloqueio */

export async function marcarAtrasadosAssinatura() {
  await execute(
    `UPDATE "AssinaturaPagamento" SET status = 'ATRASADO', atualizado_em = $2
     WHERE status IN ('PENDENTE', 'RECUSADO') AND vencimento IS NOT NULL AND vencimento < $1::date`,
    [chaveDiaCalendario(), now()],
  );
}

async function contarAtrasadas(professorId: string, hoje = new Date()): Promise<number> {
  const pagamentos = await query<AssinaturaPagamentoRow>(
    `SELECT * FROM "AssinaturaPagamento" WHERE professor_id = $1`,
    [professorId],
  );
  return pagamentos.filter(
    (p) =>
      !isMesFuturo(String(iso(p.mes_referencia)), hoje) &&
      statusEfetivo({ status: p.status, vencimento: p.vencimento }, hoje) === "ATRASADO",
  ).length;
}

/** Bloqueia com 2+ cobranças atrasadas; desbloqueia sozinho quando regulariza. */
export async function sincronizarBloqueioProfessor(professorId: string) {
  const professor = await queryMaybeOne<{
    assinatura_bloqueada: boolean;
    assinatura_liberada_ate: string | Date | null;
  }>(
    `SELECT assinatura_bloqueada, assinatura_liberada_ate FROM "Professor" WHERE id = $1`,
    [professorId],
  );
  if (!professor) return false;

  const liberado =
    !!professor.assinatura_liberada_ate &&
    chaveDiaFromIso(professor.assinatura_liberada_ate) >= chaveDiaCalendario();
  const deveBloquear =
    !liberado && (await contarAtrasadas(professorId)) >= MESES_PARA_BLOQUEIO_PROFESSOR;
  if (deveBloquear !== professor.assinatura_bloqueada) {
    await execute(`UPDATE "Professor" SET assinatura_bloqueada = $1 WHERE id = $2`, [
      deveBloquear,
      professorId,
    ]);
  }
  return deveBloquear;
}

export async function sincronizarBloqueiosProfessores() {
  const professores = await query<{ id: string }>(
    `SELECT DISTINCT professor_id AS id FROM "AssinaturaPagamento"
     UNION SELECT id FROM "Professor" WHERE assinatura_bloqueada = true`,
  );
  for (const p of professores) {
    await sincronizarBloqueioProfessor(p.id);
  }
}

export async function professorEstaBloqueado(professorId: string): Promise<boolean> {
  const row = await queryMaybeOne<{ assinatura_bloqueada: boolean }>(
    `SELECT assinatura_bloqueada FROM "Professor" WHERE id = $1`,
    [professorId],
  );
  return !!row?.assinatura_bloqueada;
}

/* ---------------------------------------------------------- notificações */

async function notificadoHoje(usuarioId: string, tipo: string): Promise<boolean> {
  const row = await queryMaybeOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM "Notificacao"
     WHERE usuario_id = $1 AND tipo = $2 AND criado_em >= $3`,
    [usuarioId, tipo, new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString()],
  );
  return Number(row?.count ?? 0) > 0;
}

/** Lembrete diário a partir de 3 dias antes do vencimento até o pagamento. */
export async function notificarCobrancasProfessores(hoje = new Date()) {
  const limiteAviso = new Date(hoje);
  limiteAviso.setDate(limiteAviso.getDate() + DIAS_AVISO_ANTES);

  const pendentes = await query<
    AssinaturaPagamentoRow & { usuario_id: string; bloqueada: boolean }
  >(
    `SELECT ap.*, p.usuario_id, p.assinatura_bloqueada AS bloqueada
     FROM "AssinaturaPagamento" ap
     JOIN "Professor" p ON p.id = ap.professor_id
     JOIN "Usuario" u ON u.id = p.usuario_id
     WHERE u.ativo = true
       AND ap.status IN ('PENDENTE', 'RECUSADO', 'ATRASADO')
       AND ap.vencimento IS NOT NULL
       AND ap.vencimento <= $1::date
     ORDER BY ap.vencimento ASC`,
    [toDateOnly(limiteAviso)],
  );

  // Uma notificação por professor por dia, sobre a cobrança mais antiga em aberto.
  const vistos = new Set<string>();
  for (const p of pendentes) {
    if (vistos.has(p.professor_id)) continue;
    vistos.add(p.professor_id);

    const tipo = "ASSINATURA_COBRANCA";
    if (await notificadoHoje(p.usuario_id, tipo)) continue;

    const status = statusEfetivo({ status: p.status, vencimento: p.vencimento }, hoje);
    const venc = chaveDiaFromIso(p.vencimento!);
    const hojeKey = chaveDiaCalendario(hoje);
    const valor = formatarReais(p.valor_centavos);
    const dataVenc = venc.split("-").reverse().join("/");

    let titulo: string;
    let corpo: string;
    if (p.bloqueada) {
      titulo = "Acesso bloqueado";
      corpo = `Sua assinatura do ATHLON tem mensalidades em atraso. Pague ${valor} para liberar o acesso.`;
    } else if (status === "ATRASADO") {
      titulo = "Assinatura em atraso";
      corpo = `A mensalidade do ATHLON de ${mesLegivel(p.mes_referencia)} (${valor}) venceu em ${dataVenc}. Com 2 meses em atraso o acesso é bloqueado.`;
    } else if (venc === hojeKey) {
      titulo = "Sua assinatura vence hoje";
      corpo = `Mensalidade do ATHLON: ${valor}. Pague pelo Pix e envie o comprovante no app.`;
    } else {
      titulo = "Assinatura vencendo";
      corpo = `A mensalidade do ATHLON (${valor}) vence em ${dataVenc}.`;
    }

    await criarNotificacao(p.usuario_id, titulo, corpo, tipo, "/assinatura");
  }
}

async function notificarAdmins(titulo: string, corpo: string, tipo: string, url: string) {
  const admins = await query<{ id: string }>(
    `SELECT id FROM "Usuario" WHERE perfil = 'ADM' AND ativo = true`,
  );
  for (const a of admins) {
    await criarNotificacao(a.id, titulo, corpo, tipo, url);
  }
}

/* --------------------------------------------------------- serialização */

async function serializarPagamentos(professorId: string, comArquivo: boolean) {
  const hoje = new Date();
  const pagamentos = await query<AssinaturaPagamentoRow>(
    `SELECT * FROM "AssinaturaPagamento" WHERE professor_id = $1 ORDER BY mes_referencia DESC`,
    [professorId],
  );
  const comprovantes = await query<{
    id: string;
    assinatura_pagamento_id: string;
    arquivo_url: string | null;
    enviado_em: string | Date;
    motivo_recusa: string | null;
    ativo: boolean;
  }>(
    `SELECT c.* FROM "AssinaturaComprovante" c
     JOIN "AssinaturaPagamento" ap ON ap.id = c.assinatura_pagamento_id
     WHERE ap.professor_id = $1
     ORDER BY c.enviado_em DESC`,
    [professorId],
  );

  return Promise.all(
    pagamentos
      .filter((p) => !isMesFuturo(String(iso(p.mes_referencia)), hoje))
      .map(async (p) => {
        const doPagamento = comprovantes.filter((c) => c.assinatura_pagamento_id === p.id);
        const ativo = doPagamento.find((c) => c.ativo);
        const ultimoRecusado = doPagamento.find((c) => !c.ativo && c.motivo_recusa);
        return {
          id: p.id,
          mesReferencia: iso(p.mes_referencia),
          vencimento: iso(p.vencimento),
          valorCentavos: p.valor_centavos,
          status: statusEfetivo({ status: p.status, vencimento: p.vencimento }, hoje) as StatusMensalidade,
          formaPagamento: p.forma_pagamento,
          observacao: p.observacao,
          pagoEm: iso(p.validado_em),
          comprovante: ativo
            ? {
                id: ativo.id,
                enviadoEm: iso(ativo.enviado_em),
                arquivoUrl: comArquivo ? await getSignedReadUrl(ativo.arquivo_url).catch(() => null) : null,
              }
            : null,
          motivoRecusa: p.status === "RECUSADO" ? (ultimoRecusado?.motivo_recusa ?? null) : null,
        };
      }),
  );
}

function serializarFicha(p: ProfessorAssinaturaRow) {
  return {
    valorCentavos: p.assinatura_valor_centavos,
    diaVencimento: p.assinatura_dia_vencimento,
    inicio: p.assinatura_inicio ? chaveDiaFromIso(p.assinatura_inicio) : null,
    observacoes: p.assinatura_observacoes,
    bloqueada: p.assinatura_bloqueada,
    liberadaAte: p.assinatura_liberada_ate ? chaveDiaFromIso(p.assinatura_liberada_ate) : null,
    configurada: assinaturaConfigurada(p),
  };
}

/* -------------------------------------------------------------- professor */

export async function getMinhaAssinatura(professorId: string) {
  await gerarCobrancasProfessor(professorId);
  await sincronizarBloqueioProfessor(professorId);
  const professor = await queryOne<ProfessorAssinaturaRow>(
    `${PROFESSOR_SELECT} WHERE p.id = $1`,
    [professorId],
    { message: "Professor não encontrado" },
  );
  return {
    ...serializarFicha(professor),
    observacoes: undefined,
    pix: await getConfigPix(),
    mesesParaBloqueio: MESES_PARA_BLOQUEIO_PROFESSOR,
    pagamentos: await serializarPagamentos(professorId, false),
  };
}

async function getPagamentoDoProfessor(pagamentoId: string, professorId: string) {
  const pagamento = await queryOne<AssinaturaPagamentoRow>(
    `SELECT * FROM "AssinaturaPagamento" WHERE id = $1`,
    [pagamentoId],
    { message: "Cobrança não encontrada" },
  );
  if (pagamento.professor_id !== professorId) {
    throw new AppError(403, "FORBIDDEN", "Acesso negado");
  }
  return pagamento;
}

export async function criarUploadUrlAssinatura(
  pagamentoId: string,
  professorId: string,
  contentType: string,
) {
  await getPagamentoDoProfessor(pagamentoId, professorId);
  return criarUploadUrl(pagamentoId, contentType);
}

export async function confirmarComprovanteAssinatura(
  pagamentoId: string,
  professorId: string,
  arquivoUrl: string,
) {
  const pagamento = await getPagamentoDoProfessor(pagamentoId, professorId);
  const status = statusEfetivo({ status: pagamento.status, vencimento: pagamento.vencimento });
  if (!STATUS_ENVIAVEL.includes(status as (typeof STATUS_ENVIAVEL)[number])) {
    throw new AppError(400, "INVALID_STATUS", "Esta cobrança não pode receber comprovante");
  }
  assertArquivoUrlDoPagamento(pagamentoId, arquivoUrl);

  const ts = now();
  await execute(
    `UPDATE "AssinaturaComprovante" SET ativo = false WHERE assinatura_pagamento_id = $1 AND ativo = true`,
    [pagamentoId],
  );
  await execute(
    `INSERT INTO "AssinaturaComprovante" (id, assinatura_pagamento_id, arquivo_url, enviado_em, ativo)
     VALUES ($1, $2, $3, $4, true)`,
    [generateId(), pagamentoId, arquivoUrl, ts],
  );
  await execute(
    `UPDATE "AssinaturaPagamento" SET status = 'EM_ANALISE', atualizado_em = $2 WHERE id = $1`,
    [pagamentoId, ts],
  );

  const prof = await queryOne<{ nome: string }>(
    `SELECT u.nome FROM "Professor" p JOIN "Usuario" u ON u.id = p.usuario_id WHERE p.id = $1`,
    [professorId],
  );
  await notificarAdmins(
    "Comprovante de assinatura",
    `${prof.nome} enviou o comprovante de ${mesLegivel(pagamento.mes_referencia)} (${formatarReais(pagamento.valor_centavos)}).`,
    "ASSINATURA_COMPROVANTE",
    `/admin/professores/${professorId}`,
  );

  return { ok: true };
}

/* ------------------------------------------------------------------ admin */

export async function getFichaAdmin(professorId: string) {
  await gerarCobrancasProfessor(professorId);
  await sincronizarBloqueioProfessor(professorId);
  const professor = await queryOne<ProfessorAssinaturaRow>(
    `${PROFESSOR_SELECT} WHERE p.id = $1`,
    [professorId],
    { message: "Professor não encontrado" },
  );
  return {
    ...serializarFicha(professor),
    pagamentos: await serializarPagamentos(professorId, true),
  };
}

export async function atualizarFichaAdmin(
  professorId: string,
  input: {
    valorCentavos: number | null;
    diaVencimento: number | null;
    inicio: string | null;
    observacoes: string | null;
  },
) {
  await queryOne(`SELECT id FROM "Professor" WHERE id = $1`, [professorId], {
    message: "Professor não encontrado",
  });

  await execute(
    `UPDATE "Professor"
     SET assinatura_valor_centavos = $2, assinatura_dia_vencimento = $3,
         assinatura_inicio = $4, assinatura_observacoes = $5, atualizado_em = $6
     WHERE id = $1`,
    [
      professorId,
      input.valorCentavos,
      input.diaVencimento,
      input.inicio ?? (input.valorCentavos ? chaveDiaCalendario() : null),
      input.observacoes?.trim() || null,
      now(),
    ],
  );

  // Atualiza valor e vencimento das cobranças ainda em aberto.
  if (input.valorCentavos && input.diaVencimento) {
    const abertas = await query<{ id: string; mes_referencia: string | Date }>(
      `SELECT id, mes_referencia FROM "AssinaturaPagamento"
       WHERE professor_id = $1 AND status IN ('PENDENTE', 'ATRASADO', 'RECUSADO')`,
      [professorId],
    );
    for (const a of abertas) {
      const mes = new Date(`${chaveDiaFromIso(a.mes_referencia)}T12:00:00`);
      await execute(
        `UPDATE "AssinaturaPagamento"
         SET valor_centavos = $2, vencimento = $3, status = 'PENDENTE', atualizado_em = $4
         WHERE id = $1`,
        [a.id, input.valorCentavos, toDateOnly(calcularVencimento(mes, input.diaVencimento)), now()],
      );
    }
  }

  await gerarCobrancasProfessor(professorId);
  await marcarAtrasadosAssinatura();
  await sincronizarBloqueioProfessor(professorId);
  return getFichaAdmin(professorId);
}

async function getPagamento(pagamentoId: string) {
  return queryOne<AssinaturaPagamentoRow & { usuario_id: string }>(
    `SELECT ap.*, p.usuario_id FROM "AssinaturaPagamento" ap
     JOIN "Professor" p ON p.id = ap.professor_id
     WHERE ap.id = $1`,
    [pagamentoId],
    { message: "Cobrança não encontrada" },
  );
}

async function limparComprovanteAtivo(pagamentoId: string, opts: { recusa?: string }) {
  const ativo = await queryMaybeOne<{ id: string; arquivo_url: string | null }>(
    `SELECT id, arquivo_url FROM "AssinaturaComprovante"
     WHERE assinatura_pagamento_id = $1 AND ativo = true`,
    [pagamentoId],
  );
  if (!ativo) return;
  await removerArquivoStorage(ativo.arquivo_url).catch(() => undefined);
  await execute(
    `UPDATE "AssinaturaComprovante"
     SET arquivo_url = NULL, revisado_em = $2, motivo_recusa = $3, ativo = $4
     WHERE id = $1`,
    [ativo.id, now(), opts.recusa ?? null, !opts.recusa],
  );
}

export async function marcarPagoAdmin(
  pagamentoId: string,
  adminUsuarioId: string,
  input: { formaPagamento?: string | null; observacao?: string | null },
) {
  const pagamento = await getPagamento(pagamentoId);
  const ts = now();
  await execute(
    `UPDATE "AssinaturaPagamento"
     SET status = 'PAGO', validado_por_id = $2, validado_em = $3, forma_pagamento = $4,
         observacao = $5, atualizado_em = $3
     WHERE id = $1`,
    [pagamentoId, adminUsuarioId, ts, input.formaPagamento ?? "PIX", input.observacao ?? null],
  );
  await limparComprovanteAtivo(pagamentoId, {});

  await criarNotificacao(
    pagamento.usuario_id,
    "Pagamento confirmado",
    `Recebemos a mensalidade do ATHLON de ${mesLegivel(pagamento.mes_referencia)}. Obrigado!`,
    "ASSINATURA_PAGA",
    "/assinatura",
  );
  await sincronizarBloqueioProfessor(pagamento.professor_id);
  return { ok: true };
}

export async function recusarComprovanteAdmin(pagamentoId: string, motivo: string) {
  const pagamento = await getPagamento(pagamentoId);
  await execute(
    `UPDATE "AssinaturaPagamento" SET status = 'RECUSADO', atualizado_em = $2 WHERE id = $1`,
    [pagamentoId, now()],
  );
  await limparComprovanteAtivo(pagamentoId, { recusa: motivo });
  await criarNotificacao(
    pagamento.usuario_id,
    "Comprovante recusado",
    `O comprovante da mensalidade do ATHLON foi recusado. Motivo: ${motivo}. Envie um novo.`,
    "ASSINATURA_RECUSADA",
    "/assinatura",
  );
  await sincronizarBloqueioProfessor(pagamento.professor_id);
  return { ok: true };
}

/** Desbloqueio manual: libera o acesso por alguns dias, mesmo com atraso. */
export async function desbloquearAdmin(professorId: string) {
  const ate = new Date();
  ate.setDate(ate.getDate() + DIAS_LIBERACAO_MANUAL);
  await execute(
    `UPDATE "Professor" SET assinatura_bloqueada = false, assinatura_liberada_ate = $2 WHERE id = $1`,
    [professorId, toDateOnly(ate)],
  );
  return { ok: true, liberadaAte: toDateOnly(ate) };
}

/** Resumo para o início do admin. */
export async function resumoAdmin() {
  await gerarCobrancasTodosProfessores();
  const hoje = new Date();
  const mesAtual = toMesReferenciaDate(inicioDoMes(hoje));

  const pagamentos = await query<AssinaturaPagamentoRow & { nome: string; bloqueada: boolean }>(
    `SELECT ap.*, u.nome, p.assinatura_bloqueada AS bloqueada
     FROM "AssinaturaPagamento" ap
     JOIN "Professor" p ON p.id = ap.professor_id
     JOIN "Usuario" u ON u.id = p.usuario_id
     WHERE u.ativo = true`,
  );

  const doMes = pagamentos.filter((p) => chaveDiaFromIso(p.mes_referencia) === mesAtual);
  const recebidoMes = doMes.filter((p) => p.status === "PAGO").reduce((s, p) => s + p.valor_centavos, 0);
  const previstoMes = doMes.reduce((s, p) => s + p.valor_centavos, 0);

  const porProfessor = new Map<
    string,
    { professorId: string; nome: string; atrasadas: number; emAnalise: number; bloqueada: boolean; proximoVencimento: string | null }
  >();
  for (const p of pagamentos) {
    const st = statusEfetivo({ status: p.status, vencimento: p.vencimento }, hoje);
    const item = porProfessor.get(p.professor_id) ?? {
      professorId: p.professor_id,
      nome: p.nome,
      atrasadas: 0,
      emAnalise: 0,
      bloqueada: p.bloqueada,
      proximoVencimento: null,
    };
    if (st === "ATRASADO") item.atrasadas++;
    if (st === "EM_ANALISE") item.emAnalise++;
    if ((st === "PENDENTE" || st === "RECUSADO") && p.vencimento) {
      const v = chaveDiaFromIso(p.vencimento);
      if (!item.proximoVencimento || v < item.proximoVencimento) item.proximoVencimento = v;
    }
    porProfessor.set(p.professor_id, item);
  }

  const lista = [...porProfessor.values()];
  return {
    recebidoMesCentavos: recebidoMes,
    previstoMesCentavos: previstoMes,
    comprovantesParaValidar: lista.reduce((s, p) => s + p.emAnalise, 0),
    atrasados: lista.filter((p) => p.atrasadas > 0).sort((a, b) => b.atrasadas - a.atrasadas),
    emAnalise: lista.filter((p) => p.emAnalise > 0),
    bloqueados: lista.filter((p) => p.bloqueada).length,
  };
}

/* ---------------------------------------------------------------- jobs */

export async function runAssinaturasMensal() {
  await gerarCobrancasTodosProfessores();
  await sincronizarBloqueiosProfessores();
}

export async function runAssinaturasDiario() {
  await gerarCobrancasTodosProfessores();
  await marcarAtrasadosAssinatura();
  await sincronizarBloqueiosProfessores();
  await notificarCobrancasProfessores();
}
