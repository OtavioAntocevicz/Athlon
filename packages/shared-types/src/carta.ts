/**
 * Carta do aluno (estilo FUT).
 *
 * Geral = 60% avaliação do treinador + 40% nota dos colegas, mais um ajuste de presença.
 * Atributos vão de 40 a 99. A mesma conta roda no servidor e no app.
 */
import { z } from "zod";

export type ModalidadeCarta = "VOLEI" | "FUTEBOL" | "FUTSAL" | "BASQUETE" | "HANDEBOL" | "OUTRO";

export type AtributoDef = { key: string; abbr: string; nome: string };
export type PosicaoDef = { key: string; abbr: string; nome: string; pesos: Record<string, number> };
export type ConfigModalidade = { atributos: AtributoDef[]; posicoes: PosicaoDef[] };

const igual = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, 1 / keys.length]));

const VOLEI_ATTR = ["saq", "rec", "lev", "ata", "blo", "ded"];
const FUT_ATTR = ["vel", "fin", "pas", "dri", "def", "fis"];
const BAS_ATTR = ["arr", "pas", "dri", "reb", "def", "fis"];
const HAN_ATTR = ["arr", "pas", "vel", "def", "gol", "fis"];
const GEN_ATTR = ["tec", "tat", "fis", "vel", "def", "atq"];

export const CARTA_CONFIG: Record<ModalidadeCarta, ConfigModalidade> = {
  VOLEI: {
    atributos: [
      { key: "saq", abbr: "SAQ", nome: "Saque" },
      { key: "rec", abbr: "REC", nome: "Recepção" },
      { key: "lev", abbr: "LEV", nome: "Levantamento" },
      { key: "ata", abbr: "ATA", nome: "Ataque" },
      { key: "blo", abbr: "BLO", nome: "Bloqueio" },
      { key: "ded", abbr: "DED", nome: "Dedicação" },
    ],
    posicoes: [
      { key: "lev", abbr: "LEV", nome: "Levantador", pesos: { lev: 0.45, ded: 0.15, saq: 0.15, rec: 0.1, ata: 0.1, blo: 0.05 } },
      { key: "pon", abbr: "PON", nome: "Ponteiro", pesos: { ata: 0.3, rec: 0.25, ded: 0.15, saq: 0.15, blo: 0.1, lev: 0.05 } },
      { key: "cen", abbr: "CEN", nome: "Central", pesos: { blo: 0.35, ata: 0.3, saq: 0.15, ded: 0.1, rec: 0.05, lev: 0.05 } },
      { key: "opo", abbr: "OPO", nome: "Oposto", pesos: { ata: 0.4, blo: 0.2, saq: 0.2, ded: 0.1, rec: 0.05, lev: 0.05 } },
      { key: "lib", abbr: "LÍB", nome: "Líbero", pesos: { rec: 0.55, ded: 0.25, lev: 0.1, saq: 0.1, ata: 0, blo: 0 } },
      { key: "cor", abbr: "COR", nome: "Coringa", pesos: igual(VOLEI_ATTR) },
    ],
  },
  FUTEBOL: {
    atributos: [
      { key: "vel", abbr: "VEL", nome: "Velocidade" },
      { key: "fin", abbr: "FIN", nome: "Finalização" },
      { key: "pas", abbr: "PAS", nome: "Passe" },
      { key: "dri", abbr: "DRI", nome: "Drible" },
      { key: "def", abbr: "DEF", nome: "Defesa" },
      { key: "fis", abbr: "FÍS", nome: "Físico" },
    ],
    posicoes: [
      { key: "gol", abbr: "GOL", nome: "Goleiro", pesos: { def: 0.5, fis: 0.2, pas: 0.15, vel: 0.15, fin: 0, dri: 0 } },
      { key: "zag", abbr: "ZAG", nome: "Zagueiro", pesos: { def: 0.45, fis: 0.25, pas: 0.15, vel: 0.1, dri: 0.05, fin: 0 } },
      { key: "lat", abbr: "LAT", nome: "Lateral", pesos: { vel: 0.3, def: 0.25, pas: 0.2, fis: 0.15, dri: 0.1, fin: 0 } },
      { key: "mei", abbr: "MEI", nome: "Meio-campo", pesos: { pas: 0.35, dri: 0.2, def: 0.15, vel: 0.1, fin: 0.1, fis: 0.1 } },
      { key: "ata", abbr: "ATA", nome: "Atacante", pesos: { fin: 0.4, dri: 0.2, vel: 0.2, fis: 0.1, pas: 0.1, def: 0 } },
      { key: "cor", abbr: "COR", nome: "Coringa", pesos: igual(FUT_ATTR) },
    ],
  },
  FUTSAL: {
    atributos: [
      { key: "vel", abbr: "VEL", nome: "Velocidade" },
      { key: "fin", abbr: "FIN", nome: "Finalização" },
      { key: "pas", abbr: "PAS", nome: "Passe" },
      { key: "dri", abbr: "DRI", nome: "Drible" },
      { key: "def", abbr: "DEF", nome: "Defesa" },
      { key: "fis", abbr: "FÍS", nome: "Físico" },
    ],
    posicoes: [
      { key: "gol", abbr: "GOL", nome: "Goleiro", pesos: { def: 0.5, fis: 0.2, pas: 0.15, vel: 0.15, fin: 0, dri: 0 } },
      { key: "fix", abbr: "FIX", nome: "Fixo", pesos: { def: 0.4, pas: 0.25, fis: 0.2, vel: 0.1, dri: 0.05, fin: 0 } },
      { key: "ala", abbr: "ALA", nome: "Ala", pesos: { vel: 0.3, dri: 0.25, pas: 0.2, fin: 0.15, def: 0.1, fis: 0 } },
      { key: "piv", abbr: "PIV", nome: "Pivô", pesos: { fin: 0.4, fis: 0.25, dri: 0.15, pas: 0.15, vel: 0.05, def: 0 } },
      { key: "cor", abbr: "COR", nome: "Coringa", pesos: igual(FUT_ATTR) },
    ],
  },
  BASQUETE: {
    atributos: [
      { key: "arr", abbr: "ARR", nome: "Arremesso" },
      { key: "pas", abbr: "PAS", nome: "Passe" },
      { key: "dri", abbr: "DRI", nome: "Drible" },
      { key: "reb", abbr: "REB", nome: "Rebote" },
      { key: "def", abbr: "DEF", nome: "Defesa" },
      { key: "fis", abbr: "FÍS", nome: "Físico" },
    ],
    posicoes: [
      { key: "arm", abbr: "ARM", nome: "Armador", pesos: { pas: 0.35, dri: 0.3, arr: 0.2, def: 0.1, fis: 0.05, reb: 0 } },
      { key: "ala", abbr: "ALA", nome: "Ala", pesos: { arr: 0.35, dri: 0.2, def: 0.15, pas: 0.1, reb: 0.1, fis: 0.1 } },
      { key: "piv", abbr: "PIV", nome: "Pivô", pesos: { reb: 0.35, fis: 0.25, def: 0.2, arr: 0.15, pas: 0.05, dri: 0 } },
      { key: "cor", abbr: "COR", nome: "Coringa", pesos: igual(BAS_ATTR) },
    ],
  },
  HANDEBOL: {
    atributos: [
      { key: "arr", abbr: "ARR", nome: "Arremesso" },
      { key: "pas", abbr: "PAS", nome: "Passe" },
      { key: "vel", abbr: "VEL", nome: "Velocidade" },
      { key: "def", abbr: "DEF", nome: "Defesa" },
      { key: "gol", abbr: "GOL", nome: "Goleiro" },
      { key: "fis", abbr: "FÍS", nome: "Físico" },
    ],
    posicoes: [
      { key: "gol", abbr: "GOL", nome: "Goleiro", pesos: { gol: 0.6, fis: 0.15, def: 0.15, pas: 0.1, arr: 0, vel: 0 } },
      { key: "arm", abbr: "ARM", nome: "Armador", pesos: { pas: 0.35, arr: 0.3, vel: 0.15, def: 0.1, fis: 0.1, gol: 0 } },
      { key: "pon", abbr: "PON", nome: "Ponta", pesos: { vel: 0.35, arr: 0.3, pas: 0.15, def: 0.1, fis: 0.1, gol: 0 } },
      { key: "piv", abbr: "PIV", nome: "Pivô", pesos: { fis: 0.35, arr: 0.3, def: 0.2, pas: 0.1, vel: 0.05, gol: 0 } },
      { key: "cor", abbr: "COR", nome: "Coringa", pesos: igual(HAN_ATTR.filter((k) => k !== "gol")) },
    ],
  },
  OUTRO: {
    atributos: [
      { key: "tec", abbr: "TÉC", nome: "Técnica" },
      { key: "tat", abbr: "TÁT", nome: "Tática" },
      { key: "fis", abbr: "FÍS", nome: "Físico" },
      { key: "vel", abbr: "VEL", nome: "Velocidade" },
      { key: "def", abbr: "DEF", nome: "Defesa" },
      { key: "atq", abbr: "ATQ", nome: "Ataque" },
    ],
    posicoes: [{ key: "cor", abbr: "GER", nome: "Geral", pesos: igual(GEN_ATTR) }],
  },
};

/** Configuração padrão (do código) de uma modalidade. O admin pode sobrescrever no banco. */
export function configCarta(modalidade: string): ConfigModalidade {
  return CARTA_CONFIG[(modalidade as ModalidadeCarta) in CARTA_CONFIG ? (modalidade as ModalidadeCarta) : "OUTRO"];
}

/** Aceita o nome da modalidade (usa o padrão) ou a configuração já carregada. */
export type ModalidadeOuConfig = string | ConfigModalidade;
const cfgDe = (m: ModalidadeOuConfig) => (typeof m === "string" ? configCarta(m) : m);

export function posicaoCarta(modalidade: ModalidadeOuConfig, key: string | null | undefined): PosicaoDef {
  const cfg = cfgDe(modalidade);
  return cfg.posicoes.find((p) => p.key === key) ?? cfg.posicoes[cfg.posicoes.length - 1];
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Tenta reconhecer a posição escrita livremente pelo treinador ("Ponteira", "líbero"...). */
export function inferirPosicao(modalidade: ModalidadeOuConfig, texto: string | null | undefined): string {
  const cfg = cfgDe(modalidade);
  if (!texto) return cfg.posicoes[cfg.posicoes.length - 1].key;
  const t = semAcento(texto);
  const pistas: Record<string, string[]> = {
    lev: ["levant"], pon: ["ponte", "ponta", "extrem"], cen: ["central", "meio de rede", "meio-de-rede"],
    opo: ["opost"], lib: ["libero"], gol: ["goleir", "gol"], zag: ["zague"], lat: ["lateral"],
    mei: ["meia", "meio", "volante"], ata: ["atacant", "centroavante", "ponta"], fix: ["fixo"],
    ala: ["ala"], piv: ["pivo"], arm: ["armador"],
  };
  for (const p of cfg.posicoes) {
    if ((pistas[p.key] ?? []).some((w) => t.includes(w))) return p.key;
    if (semAcento(p.nome).length >= 4 && t.includes(semAcento(p.nome).slice(0, 5))) return p.key;
  }
  return cfg.posicoes[cfg.posicoes.length - 1].key;
}

/** Níveis pelo geral (o máximo é 99): Pedra até 69, Bronze 70, Prata 80, Ouro 90, Lenda 99. */
export const TIERS_CARTA = [
  { key: "pedra", nome: "Pedra", min: 0 },
  { key: "bronze", nome: "Bronze", min: 70 },
  { key: "prata", nome: "Prata", min: 80 },
  { key: "ouro", nome: "Ouro", min: 90 },
  { key: "lenda", nome: "Lenda", min: 99 },
] as const;
export type TierCarta = (typeof TIERS_CARTA)[number]["key"];

export function tierDaCarta(geral: number) {
  let t: (typeof TIERS_CARTA)[number] = TIERS_CARTA[0];
  for (const x of TIERS_CARTA) if (geral >= x.min) t = x;
  return t;
}

export const CARTA_REGRAS = {
  pesoTreinador: 0.6,
  pesoColegas: 0.4,
  /** Votos mínimos de colegas para a rodada contar. */
  votosMinimos: 3,
  /** A partir de quantos votos descarta a maior e a menor nota. */
  votosParaAparar: 5,
  /** Quanto o geral pode mudar por rodada de votação. */
  limitePorRodada: 2,
  /** Janela de presença em dias e mínimo de chamadas para o ajuste valer. */
  presencaDias: 30,
  presencaMinChamadas: 2,
  presencaMax: 2,
  presencaMin: -3,
  /** Horas que a votação fica aberta. */
  votacaoHoras: 48,
} as const;

export const clampAttr = (v: number) => Math.max(40, Math.min(99, v));

/** Atributos que mudaram de nome: avaliação antiga continua valendo (vôlei: Defesa virou Dedicação). */
const NOMES_ANTIGOS: Record<string, string> = { ded: "def" };

/** Valor de um atributo numa avaliação, aceitando o nome antigo. Sem nota, 60. */
export function valorAtributo(atributos: Record<string, number> | null | undefined, key: string): number {
  const v = atributos?.[key] ?? (NOMES_ANTIGOS[key] ? atributos?.[NOMES_ANTIGOS[key]] : undefined);
  return typeof v === "number" ? v : 60;
}

export function geralTecnico(modalidade: ModalidadeOuConfig, posicao: string | null | undefined, atributos: Record<string, number>) {
  const pos = posicaoCarta(modalidade, posicao);
  let t = 0;
  for (const a of cfgDe(modalidade).atributos) t += (pos.pesos[a.key] ?? 0) * clampAttr(valorAtributo(atributos, a.key));
  return t;
}

/** Estrelas (1 a 5) na escala da carta: 1 = 40, 3 = 69,5, 5 = 99. */
export const estrelasParaEscala = (media: number) => clampAttr(40 + (media - 1) * (59 / 4));

/** Média das estrelas de uma rodada, já aparada. `null` se não tem votos suficientes. */
export function mediaRodada(estrelas: number[]): number | null {
  const v = estrelas.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5).sort((a, b) => a - b);
  if (v.length < CARTA_REGRAS.votosMinimos) return null;
  const usados = v.length >= CARTA_REGRAS.votosParaAparar ? v.slice(1, -1) : v;
  return usados.reduce((a, b) => a + b, 0) / usados.length;
}

/**
 * Novo valor dos colegas depois de uma rodada. Anda no máximo o suficiente para o geral
 * mudar `limitePorRodada` pontos. Sem valor anterior, parte do geral do treinador.
 */
export function proximoValorColegas(anterior: number | null, geralTreinador: number, media: number) {
  const base = anterior ?? geralTreinador;
  const alvo = estrelasParaEscala(media);
  const passo = CARTA_REGRAS.limitePorRodada / CARTA_REGRAS.pesoColegas;
  return clampAttr(base + Math.max(-passo, Math.min(passo, alvo - base)));
}

/** Ajuste de presença: 100% dá +2, 75% dá 0, 50% dá -2, abaixo disso até -3. */
export function ajustePresenca(presentes: number, total: number) {
  if (total < CARTA_REGRAS.presencaMinChamadas) return 0;
  const pct = presentes / total;
  return Math.max(CARTA_REGRAS.presencaMin, Math.min(CARTA_REGRAS.presencaMax, Math.round((pct - 0.75) * 8)));
}

export type CalculoCarta = {
  geral: number;
  atributos: Record<string, number>;
  partes: { treinador: number; colegas: number | null; presenca: number };
};

/**
 * Junta as três partes. Os atributos exibidos são os do treinador deslocados pela diferença que
 * colegas e presença fazem, assim o geral bate com os atributos.
 */
export function calcularCarta(input: {
  modalidade: ModalidadeOuConfig;
  posicao: string | null | undefined;
  atributosTreinador: Record<string, number>;
  valorColegas: number | null;
  presentes: number;
  totalChamadas: number;
}): CalculoCarta {
  const tec = geralTecnico(input.modalidade, input.posicao, input.atributosTreinador);
  const comColegas =
    input.valorColegas == null
      ? tec
      : CARTA_REGRAS.pesoTreinador * tec + CARTA_REGRAS.pesoColegas * input.valorColegas;
  const presenca = ajustePresenca(input.presentes, input.totalChamadas);
  const geral = Math.round(clampAttr(comColegas + presenca));
  const desloc = comColegas + presenca - tec;
  const atributos: Record<string, number> = {};
  for (const a of cfgDe(input.modalidade).atributos) {
    atributos[a.key] = Math.round(clampAttr(valorAtributo(input.atributosTreinador, a.key) + desloc));
  }
  return {
    geral,
    atributos,
    partes: {
      treinador: Math.round(tec),
      colegas: input.valorColegas == null ? null : Math.round(input.valorColegas),
      presenca,
    },
  };
}

/* ------------------------------------------------------------- schemas */

export const avaliarCartaSchema = z.object({
  posicao: z.string().min(1).max(10),
  atributos: z.record(z.string().max(10), z.number().int().min(40).max(99)),
  observacao: z.string().max(300).nullable().optional(),
});
export type AvaliarCartaInput = z.infer<typeof avaliarCartaSchema>;

export const abrirVotacaoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const votarCartaSchema = z.object({
  votos: z
    .array(z.object({ alunoId: z.string().min(1), estrelas: z.number().int().min(1).max(5) }))
    .min(1)
    .max(60),
});
export type VotarCartaInput = z.infer<typeof votarCartaSchema>;

/** Configuração editada pelo admin: de 3 a 6 atributos, posições com pesos que somam 100%. */
export const CARTA_MAX_ATRIBUTOS = 6;
export const configModalidadeSchema = z
  .object({
    atributos: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z]{2,8}$/, "Código inválido"),
          abbr: z.string().trim().min(2).max(4),
          nome: z.string().trim().min(2).max(20),
        }),
      )
      .min(3, "Use pelo menos 3 atributos")
      .max(CARTA_MAX_ATRIBUTOS, `No máximo ${CARTA_MAX_ATRIBUTOS} atributos`),
    posicoes: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z]{2,8}$/, "Código inválido"),
          abbr: z.string().trim().min(2).max(4),
          nome: z.string().trim().min(2).max(20),
          pesos: z.record(z.string(), z.number().min(0).max(1)),
        }),
      )
      .min(1, "Use pelo menos 1 posição")
      .max(8, "No máximo 8 posições"),
  })
  .superRefine((cfg, ctx) => {
    const keys = cfg.atributos.map((a) => a.key);
    if (new Set(keys).size !== keys.length) ctx.addIssue({ code: "custom", message: "Atributos repetidos" });
    const abbrs = cfg.atributos.map((a) => a.abbr.toUpperCase());
    if (new Set(abbrs).size !== abbrs.length) ctx.addIssue({ code: "custom", message: "Siglas de atributo repetidas" });
    const pk = cfg.posicoes.map((p) => p.key);
    if (new Set(pk).size !== pk.length) ctx.addIssue({ code: "custom", message: "Posições repetidas" });
    for (const p of cfg.posicoes) {
      const soma = keys.reduce((t, k) => t + (p.pesos[k] ?? 0), 0);
      if (Math.abs(soma - 1) > 0.011) {
        ctx.addIssue({ code: "custom", message: `Os pesos de ${p.nome} precisam somar 100%` });
      }
    }
  });
export type ConfigModalidadeInput = z.infer<typeof configModalidadeSchema>;

export const opcoesCartaTurmaSchema = z.object({
  cartaRanking: z.boolean().optional(),
  cartaGeralVisivel: z.boolean().optional(),
});
