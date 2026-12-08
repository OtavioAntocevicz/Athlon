import { z } from "zod";
import { passwordSchema } from "./auth.js";

export const createProfessorAdminSchema = z.object({
  nome: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  chavePix: z.string().min(1, "Chave PIX é obrigatória"),
});

export const updateProfessorStatusSchema = z.object({
  ativo: z.boolean(),
});

export const adminMatricularSchema = z.object({
  turmaId: z.string().min(1),
});

export const adminAfastarSchema = z.object({
  turmaId: z.string().min(1),
});

export const adminTrocarTurmaSchema = z.object({
  turmaOrigemId: z.string().min(1),
  turmaDestinoId: z.string().min(1),
});

export const adminDesbloquearSchema = z.object({
  turmaId: z.string().min(1),
});

export type CreateProfessorAdminInput = z.infer<typeof createProfessorAdminSchema>;
export type UpdateProfessorStatusInput = z.infer<typeof updateProfessorStatusSchema>;
export type AdminMatricularInput = z.infer<typeof adminMatricularSchema>;
export type AdminAfastarInput = z.infer<typeof adminAfastarSchema>;
export type AdminTrocarTurmaInput = z.infer<typeof adminTrocarTurmaSchema>;
export type AdminDesbloquearInput = z.infer<typeof adminDesbloquearSchema>;

export interface AdminDashboard {
  professoresAtivos: number;
  totalTurmas: number;
  totalAlunos: number;
  alunosSemTurma: number;
  professores: AdminProfessorResumo[];
}

export interface AdminProfessorResumo {
  id: string;
  usuarioId: string;
  nome: string;
  email: string;
  ativo: boolean;
  totalTurmas: number;
  totalAlunos: number;
  criadoEm: string;
}

export interface AdminProfessorDetalhe {
  id: string;
  usuarioId: string;
  nome: string;
  email: string;
  chavePix: string | null;
  ativo: boolean;
  criadoEm: string;
  totalTurmas: number;
  totalAlunos: number;
  turmas: AdminTurmaResumo[];
  alunos: AdminAlunoResumo[];
}

export interface AdminTurmaResumo {
  id: string;
  nome: string;
  modalidade: string;
  totalAlunos: number;
  codigoConvite: string;
  criadoEm: string;
}

export interface AdminAlunoResumo {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  turmas: { id: string; nome: string }[];
  statusFinanceiro: string;
}

export interface AdminAlunoListaItem {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  cpf: string | null;
  rg: string | null;
  turmas: { id: string; nome: string }[];
  statusFinanceiro: string;
  semTurma: boolean;
}

export interface AdminTurmaDetalhe {
  id: string;
  nome: string;
  modalidade: string;
  nivel: string;
  codigoConvite: string;
  local: string | null;
  horarioInicio: string | null;
  horarioFim: string | null;
  mensalidadeCentavos: number;
  diaVencimento: number;
  fotoUrl: string | null;
  criadoEm: string;
  professor: { id: string; nome: string };
  totalAlunos: number;
  alunos: AdminAlunoResumo[];
}

export interface AdminAlunoDetalhe {
  id: string;
  nome: string;
  sobrenome: string;
  telefone: string | null;
  email: string | null;
  rg: string | null;
  cpf: string | null;
  /** Quando o registro/conta do aluno foi criado */
  criadoEm: string;
  /** Quando a conta de usuário foi criada (null se ainda não tem login) */
  contaCriadaEm: string | null;
  turmas: {
    id: string;
    nome: string;
    professorId: string;
    professorNome: string;
    numeroCamisa: number | null;
    posicao: string | null;
    bloqueadoInadimplencia: boolean;
    /** Quando o aluno entrou na turma */
    matriculadoEm: string;
  }[];
  mensalidades: {
    id: string;
    mesReferencia: string;
    valorCentavos: number;
    status: string;
    vencimento: string | null;
  }[];
}

export interface AdminProfessorCriado {
  id: string;
  usuarioId: string;
  nome: string;
  email: string;
  conviteEnviado: boolean;
  /** Modo dev (`RECOVERY_SHOW_CODE=true`): link do convite quando o e-mail não é enviado. */
  conviteLink?: string;
}

export interface AdminProfessorConviteReenviado {
  ok: true;
  message: string;
  conviteLink?: string;
}

export interface AdminTurmaListaItem {
  id: string;
  nome: string;
  modalidade: string;
  professorId: string;
  professorNome: string;
  totalAlunos: number;
  codigoConvite: string;
}

export interface AdminBloqueioItem {
  alunoId: string;
  alunoNome: string;
  turmaId: string;
  turmaNome: string;
  professorNome: string;
}

export interface AuditoriaAdminItem {
  id: string;
  adminUsuarioId: string | null;
  adminNome: string;
  adminEmail: string;
  acao: string;
  entidade: string | null;
  entidadeId: string | null;
  detalhes: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  criadoEm: string;
}

export interface AuditoriaAdminLista {
  items: AuditoriaAdminItem[];
  total: number;
  page: number;
  limit: number;
}

/** Uso da infraestrutura (painel do ADM): banco no Railway e arquivos no Cloudflare R2. */
export interface UsoTabela {
  nome: string;
  bytes: number;
  linhas: number;
}

export interface UsoInfra {
  geradoEm: string;
  banco: {
    bytes: number;
    limiteBytes: number;
    tabelas: UsoTabela[];
    conexoes: number;
    versao: string;
  };
  /** null quando o R2 não está configurado ou não respondeu. */
  arquivos: {
    bytes: number;
    limiteBytes: number;
    objetos: number;
    pastas: { prefixo: string; bytes: number; objetos: number }[];
    erro?: string;
  } | null;
}

/* ---------- Hierarquia de admins (dono + admins com permissões) ---------- */

/** O que um admin pode fazer além de ver os dados. O dono tem tudo e é o único que gerencia admins. */
export const PERMISSOES_ADMIN = [
  "TREINADORES",
  "ALUNOS",
  "ASSINATURAS",
  "CHAMADOS",
  "CARTAS",
  "AUDITORIA",
  "USO",
] as const;

export type PermissaoAdmin = (typeof PERMISSOES_ADMIN)[number];

export const PERMISSAO_ADMIN_INFO: Record<PermissaoAdmin, { titulo: string; descricao: string }> = {
  TREINADORES: { titulo: "Treinadores", descricao: "Cadastrar, ativar, desativar e excluir treinadores" },
  ALUNOS: { titulo: "Alunos", descricao: "Matricular, afastar, trocar de turma, desbloquear e excluir alunos" },
  ASSINATURAS: { titulo: "Assinaturas", descricao: "Cobrança dos treinadores e Pix da plataforma" },
  CHAMADOS: { titulo: "Chamados", descricao: "Ver e responder chamados de suporte" },
  CARTAS: { titulo: "Cartas", descricao: "Editar a configuração das cartas dos alunos" },
  AUDITORIA: { titulo: "Auditoria", descricao: "Ver o histórico de ações dos admins" },
  USO: { titulo: "Uso do sistema", descricao: "Ver o espaço do banco e dos arquivos" },
};

const permissoesAdminSchema = z.array(z.enum(PERMISSOES_ADMIN)).max(PERMISSOES_ADMIN.length);

export const createAdminSchema = z.object({
  nome: z.string().trim().min(2, "Nome deve ter no mínimo 2 caracteres").max(120),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  senha: passwordSchema,
  permissoes: permissoesAdminSchema,
});

export const updateAdminSchema = z
  .object({
    nome: z.string().trim().min(2, "Nome deve ter no mínimo 2 caracteres").max(120).optional(),
    permissoes: permissoesAdminSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((v) => v.nome !== undefined || v.permissoes !== undefined || v.ativo !== undefined, "Nada para alterar");

export const adminNovaSenhaSchema = z.object({ senha: passwordSchema });

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;
export type AdminNovaSenhaInput = z.infer<typeof adminNovaSenhaSchema>;

export interface AdminConta {
  id: string;
  nome: string;
  email: string;
  ativo: boolean;
  dono: boolean;
  permissoes: PermissaoAdmin[];
  mfaAtivo: boolean;
  criadoEm: string;
}

/** Acesso do admin logado (vem em /auth/me e no login). */
export interface AdminAcesso {
  dono: boolean;
  permissoes: PermissaoAdmin[];
}
