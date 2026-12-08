import bcrypt from "bcryptjs";
import {
  PERMISSOES_ADMIN,
  type AdminConta,
  type CreateAdminInput,
  type PermissaoAdmin,
  type UpdateAdminInput,
} from "@athlon/shared-types";
import { execute, generateId, now, query, queryMaybeOne, withTransaction } from "../../lib/db.js";
import { revogarTodasSessoes } from "../../lib/sessao.js";
import { AppError } from "../../middleware/error-handler.js";

const BCRYPT_ROUNDS = 12;

type AdminRow = {
  id: string;
  nome: string;
  email: string;
  ativo: boolean;
  admin_dono: boolean;
  admin_permissoes: string[] | null;
  mfa_habilitado_em: string | null;
  criado_em: string;
};

const COLUNAS = `id, nome, email, ativo, admin_dono, admin_permissoes, mfa_habilitado_em, criado_em`;

/** Mantém só permissões conhecidas, na ordem da lista oficial. */
function normalizarPermissoes(lista: readonly string[] | null | undefined): PermissaoAdmin[] {
  const set = new Set(lista ?? []);
  return PERMISSOES_ADMIN.filter((p) => set.has(p));
}

function paraConta(r: AdminRow): AdminConta {
  return {
    id: r.id,
    nome: r.nome,
    email: r.email,
    ativo: r.ativo,
    dono: r.admin_dono,
    permissoes: r.admin_dono ? [...PERMISSOES_ADMIN] : normalizarPermissoes(r.admin_permissoes),
    mfaAtivo: !!r.mfa_habilitado_em,
    criadoEm: new Date(r.criado_em).toISOString(),
  };
}

export async function listarAdmins(): Promise<AdminConta[]> {
  const rows = await query<AdminRow>(
    `SELECT ${COLUNAS} FROM "Usuario" WHERE perfil = 'ADM' ORDER BY admin_dono DESC, ativo DESC, nome`,
  );
  return rows.map(paraConta);
}

/** Admin que o dono pode alterar: existe, é ADM e não é o próprio dono. */
async function adminEditavel(id: string): Promise<AdminRow> {
  const row = await queryMaybeOne<AdminRow & { perfil: string }>(
    `SELECT ${COLUNAS}, perfil FROM "Usuario" WHERE id = $1`,
    [id],
  );
  if (!row || row.perfil !== "ADM") {
    throw new AppError(404, "NOT_FOUND", "Administrador não encontrado");
  }
  if (row.admin_dono) {
    throw new AppError(403, "FORBIDDEN", "A conta do dono do sistema não pode ser alterada por aqui.");
  }
  return row;
}

export async function criarAdmin(input: CreateAdminInput): Promise<AdminConta> {
  const existente = await queryMaybeOne<{ perfil: string }>(
    `SELECT perfil FROM "Usuario" WHERE lower(email) = lower($1)`,
    [input.email],
  );
  if (existente) {
    throw new AppError(409, "CONFLICT", "Já existe uma conta com este e-mail.");
  }
  const id = generateId();
  const ts = now();
  const senhaHash = await bcrypt.hash(input.senha, BCRYPT_ROUNDS);
  await execute(
    `INSERT INTO "Usuario"
       (id, email, nome, senha_hash, perfil, ativo, email_verificado_em, admin_dono, admin_permissoes, criado_em, atualizado_em)
     VALUES ($1, $2, $3, $4, 'ADM', true, $5, false, $6, $5, $5)`,
    [id, input.email, input.nome, senhaHash, ts, normalizarPermissoes(input.permissoes)],
  );
  const row = await queryMaybeOne<AdminRow>(`SELECT ${COLUNAS} FROM "Usuario" WHERE id = $1`, [id]);
  return paraConta(row!);
}

export async function atualizarAdmin(id: string, input: UpdateAdminInput): Promise<AdminConta> {
  const atual = await adminEditavel(id);
  const nome = input.nome ?? atual.nome;
  const permissoes = input.permissoes ? normalizarPermissoes(input.permissoes) : normalizarPermissoes(atual.admin_permissoes);
  const ativo = input.ativo ?? atual.ativo;
  await execute(
    `UPDATE "Usuario" SET nome = $2, admin_permissoes = $3, ativo = $4, atualizado_em = $5 WHERE id = $1`,
    [id, nome, permissoes, ativo, now()],
  );
  // Desativado: derruba as sessões abertas na hora.
  if (atual.ativo && !ativo) await revogarTodasSessoes(id);
  const row = await queryMaybeOne<AdminRow>(`SELECT ${COLUNAS} FROM "Usuario" WHERE id = $1`, [id]);
  return paraConta(row!);
}

/** Nova senha definida pelo dono (ex.: o admin esqueceu). Encerra as sessões dele. */
export async function definirSenhaAdmin(id: string, senha: string) {
  await adminEditavel(id);
  const senhaHash = await bcrypt.hash(senha, BCRYPT_ROUNDS);
  await execute(`UPDATE "Usuario" SET senha_hash = $2, atualizado_em = $3 WHERE id = $1`, [id, senhaHash, now()]);
  await revogarTodasSessoes(id);
}

/** Zera o autenticador (o admin perdeu o celular). No próximo login ele configura de novo. */
export async function resetarMfaAdmin(id: string) {
  await adminEditavel(id);
  await withTransaction(async () => {
    await execute(
      `UPDATE "Usuario" SET mfa_secret = NULL, mfa_habilitado_em = NULL, atualizado_em = $2 WHERE id = $1`,
      [id, now()],
    );
    await execute(`DELETE FROM "MfaBackupCode" WHERE usuario_id = $1`, [id]);
  });
  await revogarTodasSessoes(id);
}

/** Exclui a conta. A auditoria fica, com o nome e o e-mail guardados. */
export async function excluirAdmin(id: string) {
  const atual = await adminEditavel(id);
  await withTransaction(async () => {
    await execute(
      `UPDATE "AuditoriaAdmin" SET admin_nome = COALESCE(admin_nome, $2), admin_email = COALESCE(admin_email, $3)
        WHERE admin_usuario_id = $1`,
      [id, atual.nome, atual.email],
    );
    await execute(`DELETE FROM "Usuario" WHERE id = $1`, [id]);
  });
  return { id, nome: atual.nome, email: atual.email };
}
