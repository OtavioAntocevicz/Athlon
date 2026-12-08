import type { PerfilUsuario, StatusMensalidade } from "./enums.js";
import type { AdminAcesso } from "./schemas/admin.js";

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

export interface AlunoPerfilDados {
  nome: string;
  sobrenome: string;
  telefone: string | null;
  rg: string | null;
  cpf: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  nome: string;
  perfil: PerfilUsuario;
  professorId?: string;
  alunoId?: string;
  /** Alunos precisam confirmar o e-mail antes de entrar em turmas. */
  emailVerificado?: boolean;
  /** Admin: MFA TOTP ativo. Sem isso o painel fica bloqueado. */
  mfaHabilitado?: boolean;
  /** Admin: dono da conta (acesso total) ou admin com permissões escolhidas pelo dono. */
  admin?: AdminAcesso;
  chavePix?: string | null;
  /** Professor: acesso bloqueado por assinatura em atraso com a plataforma. */
  assinaturaBloqueada?: boolean;
  aluno?: AlunoPerfilDados | null;
}

export interface AuthSession {
  user: AuthUser;
  codigoVerificacao?: string;
  requiresMfa?: boolean;
}

/** Cadastro público: mesma resposta exista ou não o e-mail (anti-enumeração). */
export interface RegisterAlunoResult {
  ok: true;
  message: string;
  /** Só em modo dev (`RECOVERY_SHOW_CODE=true`). */
  codigoVerificacao?: string;
}

export interface MfaStatus {
  habilitado: boolean;
  /** Secret já gerado e ainda não confirmado - use o autenticador existente, sem nova conta. */
  setupPendente: boolean;
  backupCodesRestantes: number;
}

export interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

export interface MfaConfirmResponse {
  backupCodes: string[];
}

/** Resposta de login/cadastro - tokens ficam em cookies httpOnly (não vêm no JSON). */
export type AuthTokens = AuthSession;

export interface DashboardProfessor {
  totalTurmas: number;
  totalAlunos: number;
  recebidoMesCentavos: number;
  pendenteCentavos: number;
  comprovantesAguardando: number;
  inadimplentes: number;
  mensalidadesEmAberto: number;
  atividadesRecentes: AtividadeRecente[];
}

export interface AtividadeRecente {
  id: string;
  tipo: string;
  titulo: string;
  descricao: string;
  criadoEm: string;
}

export interface EventoResumo {
  id: string;
  turmaId: string;
  turmaNome: string;
  tipo: string;
  titulo: string;
  adversario: string | null;
  descricao: string | null;
  local: string | null;
  inicio: string;
  fim: string | null;
  passado: boolean;
  /** Quantos alunos confirmaram / disseram que não vão. */
  confirmados?: number;
  recusas?: number;
  /** Resposta do aluno logado (só na visão do aluno). */
  minhaConfirmacao?: "CONFIRMADA" | "AUSENTE" | null;
}

export interface MensalidadeResumo {
  id: string;
  alunoId: string;
  alunoNome: string;
  turmaId: string;
  turmaNome: string;
  mesReferencia: string;
  vencimento: string;
  valorCentavos: number;
  status: StatusMensalidade;
  comprovanteUrl?: string | null;
  comprovanteEmAnalise?: boolean;
  comprovantePreviewUrl?: string | null;
}

export interface InadimplenciaPrevisao {
  bloqueado: boolean;
  desbloquearaAoPagar: boolean;
}
