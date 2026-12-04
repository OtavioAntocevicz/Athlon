import type { ConfigModalidade } from "@athlon/shared-types";

export type CartaAluno = {
  alunoId: string;
  nome: string;
  numeroCamisa: number | null;
  posicaoTexto: string | null;
  posicao: { key: string; abbr: string; nome: string };
  avaliada: boolean;
  avaliadaEm: string | null;
  geral: number | null;
  tier: { key: string; nome: string } | null;
  atributos: Record<string, number> | null;
  atributosTreinador: Record<string, number> | null;
  partes: { treinador: number; colegas: number | null; presenca: number } | null;
  presenca: { presentes: number; total: number };
  rodadasColegas: number;
  variacao: number;
};

export type PontoHistorico = { geral: number; motivo: string; data: string | null };

export type MinhasCartas = {
  cartas: {
    turma: { id: string; nome: string; modalidade: string };
    opcoes: { ranking: boolean; geralVisivel: boolean };
    config: ConfigModalidade;
    carta: CartaAluno;
    ranking: { posicao: number; total: number | null } | null;
    historico: PontoHistorico[];
  }[];
  votacoesPendentes: { id: string; data: string; fechaEm: string | null; turmaId: string; turmaNome: string }[];
};

export type RankingTurma = {
  turma: { id: string; nome: string; modalidade: string };
  ranking: {
    alunoId: string;
    nome: string;
    numeroCamisa: number | null;
    posicao: { key: string; abbr: string; nome: string };
    geral: number | null;
    tier: { key: string; nome: string } | null;
    variacao: number;
    eu: boolean;
  }[];
};

export type Votacao = {
  id: string;
  turmaNome: string;
  data: string;
  fechaEm: string | null;
  aberta: boolean;
  jaVotou: boolean;
  colegas: { alunoId: string; nome: string; numeroCamisa: number | null; minhaNota: number | null }[];
};

export type CartasTurma = {
  turma: { id: string; nome: string; modalidade: string };
  opcoes: { ranking: boolean; geralVisivel: boolean };
  config: ConfigModalidade;
  cartas: CartaAluno[];
};

export type CartaDetalhe = {
  turma: { id: string; nome: string; modalidade: string };
  config: ConfigModalidade;
  carta: CartaAluno;
  observacao: string | null;
  historico: PontoHistorico[];
};

export type VotacaoResumo = {
  id: string;
  data: string;
  fechaEm: string | null;
  fechada: boolean;
  destaque: string | null;
  participantes: number;
  votantes: number;
};

export const TIER_COR: Record<string, string> = {
  pedra: "#9A948C",
  bronze: "#B97A4E",
  prata: "#C3C8CF",
  ouro: "#F0C552",
  lenda: "#FF6A10",
};
