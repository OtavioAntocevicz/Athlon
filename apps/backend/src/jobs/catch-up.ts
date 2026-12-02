/**
 * Recuperação das tarefas agendadas.
 *
 * A API no Railway "dorme" sem tráfego (sleepApplication), então o node-cron pode
 * perder o horário do job diário (06:00) e do mensal (dia 1). Aqui guardamos a
 * última execução no banco e, sempre que a API acorda ou recebe tráfego, rodamos
 * o que estiver pendente. Todos os jobs são idempotentes.
 */
import type { NextFunction, Request, Response } from "express";
import { runAvisosJob, runDiarioJob, runMensalJob } from "./cron.js";
import { getConfigValor, setConfigValor } from "../modules/assinaturas/assinaturas.service.js";
import { chaveDiaCalendario } from "../lib/utils.js";

const CHAVE_DIARIO = "job_diario_ultimo";
const CHAVE_MENSAL = "job_mensal_ultimo";
const INTERVALO_CHECAGEM_MS = 10 * 60 * 1000;

let emExecucao: Promise<void> | null = null;
let ultimaChecagem = 0;

export async function garantirJobsEmDia(hoje = new Date()): Promise<void> {
  const dia = chaveDiaCalendario(hoje);
  const mes = dia.slice(0, 7);

  const ultimoMensal = await getConfigValor(CHAVE_MENSAL);
  if (ultimoMensal !== mes) {
    console.log(`[catch-up] Job mensal pendente (último: ${ultimoMensal ?? "nunca"})`);
    await runMensalJob();
    await setConfigValor(CHAVE_MENSAL, mes);
  }

  const ultimoDiario = await getConfigValor(CHAVE_DIARIO);
  if (ultimoDiario !== dia) {
    console.log(`[catch-up] Job diário pendente (último: ${ultimoDiario ?? "nunca"})`);
    await runDiarioJob();
    await setConfigValor(CHAVE_DIARIO, dia);
  } else {
    await runAvisosJob();
  }
}

/** Dispara a checagem sem bloquear (uma por vez, no máximo a cada 10 min). */
export function dispararCatchUp(): Promise<void> {
  if (emExecucao) return emExecucao;
  ultimaChecagem = Date.now();
  emExecucao = garantirJobsEmDia()
    .catch((err) => console.error("[catch-up] Falha:", err))
    .finally(() => {
      emExecucao = null;
    });
  return emExecucao;
}

export function catchUpMiddleware(_req: Request, _res: Response, next: NextFunction) {
  if (!emExecucao && Date.now() - ultimaChecagem > INTERVALO_CHECAGEM_MS) {
    void dispararCatchUp();
  }
  next();
}

/** Marca a execução feita pelo node-cron, para o catch-up não repetir. */
export async function registrarExecucao(job: "diario" | "mensal", hoje = new Date()) {
  const dia = chaveDiaCalendario(hoje);
  await setConfigValor(job === "diario" ? CHAVE_DIARIO : CHAVE_MENSAL, job === "diario" ? dia : dia.slice(0, 7));
}
