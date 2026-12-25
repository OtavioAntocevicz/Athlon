import cron from "node-cron";
import { monitorar } from "../lib/saude.js";
import { query } from "../lib/db.js";
import { inicioDoMes, toMesReferenciaDate } from "../lib/utils.js";
import {
  marcarAtrasados,
  gerarMensalidadesParaTurma,
} from "../modules/mensalidades/mensalidades.service.js";
import { sincronizarBloqueiosInadimplencia } from "../lib/inadimplencia.js";
import {
  criarNotificacao,
  criarNotificacaoSemanal,
  usuarioIdDoAluno,
} from "../lib/notificacoes.js";
import { processarAvisosAgendados } from "../modules/avisos/avisos.service.js";
import {
  runAssinaturasDiario,
  runAssinaturasMensal,
} from "../modules/assinaturas/assinaturas.service.js";

/**
 * Avisa quem ganhou cobrança no mês: só mensalidades do mês atual ainda em aberto (isento não
 * tem cobrança, então não recebe) e uma vez por mensalidade, mesmo que o job rode de novo.
 */
async function notificarNovasMensalidades() {
  const mes = toMesReferenciaDate(inicioDoMes());
  const pendentes = await query<{ id: string; aluno_id: string; turma_nome: string; vencimento: string | Date | null }>(
    `SELECT p.id, p.aluno_id, t.nome AS turma_nome, p.vencimento
       FROM "Pagamento" p
       JOIN "Turma" t ON t.id = p.turma_id AND t.arquivada_em IS NULL
       JOIN "MatriculaTurma" m ON m.aluno_id = p.aluno_id AND m.turma_id = p.turma_id AND m.afastado = false
      WHERE p.mes_referencia = $1::date
        AND p.status = 'PENDENTE'
        AND NOT EXISTS (
          SELECT 1 FROM "Notificacao" n
           WHERE n.tipo = 'MENSALIDADE_NOVA' AND n.url = '/mensalidades/' || p.id
        )`,
    [mes],
  );

  for (const p of pendentes) {
    const usuarioId = await usuarioIdDoAluno(p.aluno_id);
    if (!usuarioId) continue;
    const venc = p.vencimento
      ? ` com vencimento em ${new Date(p.vencimento).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" })}`
      : "";
    await criarNotificacao(
      usuarioId,
      "Nova mensalidade",
      `Você tem uma nova mensalidade da turma ${p.turma_nome}${venc}.`,
      "MENSALIDADE_NOVA",
      `/mensalidades/${p.id}`,
    );
  }
}

async function notificarAtrasos() {
  const pagamentos = await query<{
    id: string;
    aluno_id: string;
    turma_id: string;
    turma_nome: string;
  }>(
    `SELECT p.id, p.aluno_id, p.turma_id, t.nome AS turma_nome
     FROM "Pagamento" p
     JOIN "Turma" t ON t.id = p.turma_id
     WHERE p.status = 'ATRASADO'`,
  );

  for (const p of pagamentos) {
    const usuarioId = await usuarioIdDoAluno(p.aluno_id);
    if (!usuarioId) continue;
    await criarNotificacaoSemanal(
      usuarioId,
      "Mensalidade em atraso",
      `Sua mensalidade da turma ${p.turma_nome} está em atraso. Regularize o quanto antes.`,
      `MENSALIDADE_ATRASADA:${p.turma_id}`,
      `/mensalidades/${p.id}`,
    );
  }
}

async function avisosJob() {
  await processarAvisosAgendados();
  const { fecharVotacoesVencidas } = await import("../modules/carta/carta.service.js");
  await fecharVotacoesVencidas().catch((e) => console.error("[cron] votações da carta", e));
}

async function diarioJob() {
  await runAvisosJob();
  console.log("[cron] Marcando mensalidades atrasadas...");
  await marcarAtrasados();
  await sincronizarBloqueiosInadimplencia();
  await notificarAtrasos();
  console.log("[cron] Assinaturas dos professores (atrasos, bloqueios, lembretes)...");
  await runAssinaturasDiario();
}

async function mensalJob() {
  console.log("[cron] Gerando mensalidades do mês...");
  const turmas = await query<{ id: string }>(
    `SELECT id FROM "Turma" WHERE mensalidade_centavos IS NOT NULL AND arquivada_em IS NULL`,
  );

  for (const turma of turmas) {
    await gerarMensalidadesParaTurma(turma.id, 1);
  }
  await notificarNovasMensalidades();
  await sincronizarBloqueiosInadimplencia();
  console.log("[cron] Gerando cobranças de assinatura dos professores...");
  await runAssinaturasMensal();
}

/** As três tarefas, com sucesso e falha registrados para o painel de saúde do admin. */
export const runAvisosJob = () => monitorar("job_avisos", avisosJob);
export const runDiarioJob = () => monitorar("job_diario", diarioJob);
export const runMensalJob = () => monitorar("job_mensal", mensalJob);

const logFalha = (job: string) => (err: unknown) => console.error(`[cron] Falha no job ${job}:`, err);

export function startCronJobs() {
  cron.schedule("0 * * * *", () => {
    void runAvisosJob().catch(logFalha("avisos"));
  });

  cron.schedule("0 6 * * *", () => {
    void runDiarioJob().then(() => registrarExecucaoLazy("diario")).catch(logFalha("diário"));
  });

  cron.schedule("0 7 1 * *", () => {
    void runMensalJob().then(() => registrarExecucaoLazy("mensal")).catch(logFalha("mensal"));
  });
}

async function registrarExecucaoLazy(job: "diario" | "mensal") {
  const { registrarExecucao } = await import("./catch-up.js");
  await registrarExecucao(job).catch(() => undefined);
}
