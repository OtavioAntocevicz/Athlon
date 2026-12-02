import { z } from "zod";
import type { StatusMensalidade } from "../enums.js";

/** Ficha de assinatura do professor (valor combinado caso a caso). */
export const atualizarAssinaturaProfessorSchema = z.object({
  valorCentavos: z.number().int().min(0).max(100_000_00).nullable(),
  diaVencimento: z.number().int().min(1).max(28).nullable(),
  inicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .nullable(),
  observacoes: z.string().max(2000).nullable(),
});

export const configPixPlataformaSchema = z.object({
  chavePix: z.string().max(140).nullable(),
  recebedor: z.string().max(140).nullable(),
});

export const marcarPagoAssinaturaSchema = z.object({
  formaPagamento: z.enum(["PIX", "DINHEIRO", "TRANSFERENCIA", "OUTRO"]).default("PIX"),
  observacao: z.string().max(500).nullable().optional(),
});

export const uploadUrlAssinaturaSchema = z.object({
  contentType: z.string().min(1),
});

export type AtualizarAssinaturaProfessorInput = z.infer<typeof atualizarAssinaturaProfessorSchema>;
export type ConfigPixPlataformaInput = z.infer<typeof configPixPlataformaSchema>;
export type MarcarPagoAssinaturaInput = z.infer<typeof marcarPagoAssinaturaSchema>;

export interface AssinaturaPagamentoResumo {
  id: string;
  mesReferencia: string | null;
  vencimento: string | null;
  valorCentavos: number;
  status: StatusMensalidade;
  formaPagamento: string | null;
  observacao: string | null;
  pagoEm: string | null;
  comprovante: { id: string; enviadoEm: string | null; arquivoUrl: string | null } | null;
  motivoRecusa: string | null;
}

export interface MinhaAssinatura {
  valorCentavos: number | null;
  diaVencimento: number | null;
  inicio: string | null;
  bloqueada: boolean;
  liberadaAte: string | null;
  configurada: boolean;
  mesesParaBloqueio: number;
  pix: { chavePix: string | null; recebedor: string | null };
  pagamentos: AssinaturaPagamentoResumo[];
}

export interface FichaAssinaturaAdmin {
  valorCentavos: number | null;
  diaVencimento: number | null;
  inicio: string | null;
  observacoes: string | null;
  bloqueada: boolean;
  liberadaAte: string | null;
  configurada: boolean;
  pagamentos: AssinaturaPagamentoResumo[];
}

export interface ResumoAssinaturasAdmin {
  recebidoMesCentavos: number;
  previstoMesCentavos: number;
  comprovantesParaValidar: number;
  bloqueados: number;
  atrasados: { professorId: string; nome: string; atrasadas: number; bloqueada: boolean }[];
  emAnalise: { professorId: string; nome: string; emAnalise: number }[];
}
