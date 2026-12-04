/**
 * Configuração da carta por modalidade (atributos e posições). O admin pode editar;
 * sem edição, vale o padrão do código.
 */
import {
  CARTA_CONFIG,
  configCarta,
  type ConfigModalidade,
  type ConfigModalidadeInput,
} from "@athlon/shared-types";
import { execute, now, query, queryMaybeOne } from "../../lib/db.js";
import { AppError } from "../../middleware/error-handler.js";

export const MODALIDADES = Object.keys(CARTA_CONFIG);

const ROTULO: Record<string, string> = {
  VOLEI: "Vôlei",
  FUTEBOL: "Futebol",
  FUTSAL: "Futsal",
  BASQUETE: "Basquete",
  HANDEBOL: "Handebol",
  OUTRO: "Outras modalidades",
};

const cache = new Map<string, { cfg: ConfigModalidade; ate: number }>();
const TTL = 60_000;

const chave = (m: string) => (MODALIDADES.includes(m) ? m : "OUTRO");

/** Configuração em uso para a modalidade (banco, senão padrão). */
export async function configDaModalidade(modalidade: string): Promise<ConfigModalidade> {
  const m = chave(modalidade);
  const c = cache.get(m);
  if (c && c.ate > Date.now()) return c.cfg;
  const row = await queryMaybeOne<{ config: ConfigModalidade }>(
    `SELECT config FROM "CartaConfig" WHERE modalidade = $1`,
    [m],
  );
  const cfg = row?.config ?? configCarta(m);
  cache.set(m, { cfg, ate: Date.now() + TTL });
  return cfg;
}

export async function listarConfigs() {
  const rows = await query<{ modalidade: string; config: ConfigModalidade; atualizado_em: string | Date }>(
    `SELECT modalidade, config, atualizado_em FROM "CartaConfig"`,
  );
  const mapa = new Map(rows.map((r) => [r.modalidade, r]));
  const turmas = await query<{ modalidade: string; total: string }>(
    `SELECT modalidade, COUNT(*)::text AS total FROM "Turma" WHERE arquivada_em IS NULL GROUP BY modalidade`,
  );
  const porModalidade = new Map(turmas.map((t) => [chave(t.modalidade), Number(t.total)]));
  return MODALIDADES.map((m) => ({
    modalidade: m,
    nome: ROTULO[m] ?? m,
    personalizada: mapa.has(m),
    atualizadoEm: mapa.get(m)?.atualizado_em ?? null,
    turmas: porModalidade.get(m) ?? 0,
    config: mapa.get(m)?.config ?? configCarta(m),
    padrao: configCarta(m),
  }));
}

function normalizar(input: ConfigModalidadeInput): ConfigModalidade {
  const keys = input.atributos.map((a) => a.key);
  return {
    atributos: input.atributos.map((a) => ({ key: a.key, abbr: a.abbr.trim().toUpperCase(), nome: a.nome.trim() })),
    posicoes: input.posicoes.map((p) => {
      const pesos: Record<string, number> = {};
      const soma = keys.reduce((t, k) => t + (p.pesos[k] ?? 0), 0) || 1;
      for (const k of keys) pesos[k] = Math.round(((p.pesos[k] ?? 0) / soma) * 1000) / 1000;
      return { key: p.key, abbr: p.abbr.trim().toUpperCase(), nome: p.nome.trim(), pesos };
    }),
  };
}

export async function salvarConfig(modalidade: string, input: ConfigModalidadeInput, usuarioId: string) {
  if (!MODALIDADES.includes(modalidade)) throw new AppError(404, "NOT_FOUND", "Modalidade não encontrada");
  const cfg = normalizar(input);
  await execute(
    `INSERT INTO "CartaConfig" (modalidade, config, atualizado_por, atualizado_em) VALUES ($1, $2, $3, $4)
     ON CONFLICT (modalidade) DO UPDATE SET config = EXCLUDED.config, atualizado_por = EXCLUDED.atualizado_por, atualizado_em = EXCLUDED.atualizado_em`,
    [modalidade, JSON.stringify(cfg), usuarioId, now()],
  );
  cache.delete(modalidade);
  return cfg;
}

export async function restaurarPadrao(modalidade: string) {
  if (!MODALIDADES.includes(modalidade)) throw new AppError(404, "NOT_FOUND", "Modalidade não encontrada");
  await execute(`DELETE FROM "CartaConfig" WHERE modalidade = $1`, [modalidade]);
  cache.delete(modalidade);
  return configCarta(modalidade);
}
