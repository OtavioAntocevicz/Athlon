import { z } from "zod";

export const createTurmaSchema = z.object({
  nome: z.string().min(2),
  modalidade: z.enum(["VOLEI", "FUTEBOL", "BASQUETE", "FUTSAL", "HANDEBOL", "OUTRO"]).default("VOLEI"),
  nivel: z.enum(["INICIANTE", "INTERMEDIARIO", "AVANCADO"]).default("INICIANTE"),
  mensalidadeCentavos: z.number().int().positive(),
  diaVencimento: z.number().int().min(1).max(28),
  chavePix: z.string().min(1, "Chave PIX é obrigatória"),
  local: z.string().optional(),
  horarioInicio: z.string().optional(),
  horarioFim: z.string().optional(),
  diasTreino: z.array(z.string()).optional(),
});

export const updateTurmaSchema = createTurmaSchema.partial();

export const updateTurmaBasicoSchema = z.object({
  nome: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  modalidade: z.enum(["VOLEI", "FUTEBOL", "BASQUETE", "FUTSAL", "HANDEBOL", "OUTRO"]),
  nivel: z.enum(["INICIANTE", "INTERMEDIARIO", "AVANCADO"]),
  mensalidadeCentavos: z.number().int().positive("Mensalidade inválida"),
  diaVencimento: z.number().int().min(1).max(28),
  chavePix: z.string().min(1, "Chave PIX é obrigatória"),
  local: z.string().optional(),
  horarioInicio: z.string().optional(),
  horarioFim: z.string().optional(),
});

export type CreateTurmaInput = z.infer<typeof createTurmaSchema>;
export type UpdateTurmaInput = z.infer<typeof updateTurmaSchema>;
export type UpdateTurmaBasicoInput = z.infer<typeof updateTurmaBasicoSchema>;

export const atualizarFotoTurmaSchema = z.object({
  fotoUrl: z.string().url("URL da foto inválida"),
});

export type AtualizarFotoTurmaInput = z.infer<typeof atualizarFotoTurmaSchema>;

export const uploadFotoTurmaSchema = z.object({
  contentType: z
    .string()
    .min(1)
    .transform((v) => (v === "image/jpg" ? "image/jpeg" : v))
    .refine(
      (v) => ["image/jpeg", "image/png", "image/webp"].includes(v),
      "Tipo de imagem não permitido. Use JPEG, PNG ou WebP.",
    ),
  dataBase64: z.string().min(1, "Arquivo inválido"),
});

export type UploadFotoTurmaInput = z.infer<typeof uploadFotoTurmaSchema>;

/** Valor da mensalidade do aluno na turma: desconto/bolsa (valor próprio) ou isenção. */
export const valorAlunoTurmaSchema = z.object({
  valorCentavos: z.number().int().min(1).max(100_000_00).nullable(),
  isento: z.boolean().default(false),
  motivo: z.string().max(200).nullable().optional(),
});
export type ValorAlunoTurmaInput = z.infer<typeof valorAlunoTurmaSchema>;

export const salvarChamadaSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  presencas: z
    .array(z.object({ alunoId: z.string().min(1), presente: z.boolean() }))
    .max(500),
});
export type SalvarChamadaInput = z.infer<typeof salvarChamadaSchema>;
