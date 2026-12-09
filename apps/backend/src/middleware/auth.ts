import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { getAccessTokenFromRequest } from "../lib/auth-cookies.js";
import { AppError } from "./error-handler.js";
import { isAccessTokenPayload } from "../lib/token-payload.js";
import type { AdminAcesso, PermissaoAdmin, PerfilUsuario } from "@athlon/shared-types";

export interface JwtPayload {
  sub: string;
  email: string;
  nome: string;
  perfil: PerfilUsuario;
  professorId?: string;
  alunoId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      /** Preenchido por requireAdminMfa: dono ou permissões do admin logado. */
      adminAcesso?: AdminAcesso;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = getAccessTokenFromRequest(req);
  if (!token) {
    return next(new AppError(401, "UNAUTHORIZED", "Token não informado"));
  }

  let payload: unknown;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return next(new AppError(401, "INVALID_TOKEN", "Token inválido ou expirado"));
  }

  // Só aceita token de sessão: tokens de MFA (pendente / aparelho lembrado) não têm perfil e
  // não podem ser usados como login - senão a senha sozinha bastaria para entrar como admin.
  if (!isAccessTokenPayload(payload)) {
    return next(new AppError(401, "INVALID_TOKEN", "Token inválido ou expirado"));
  }
  req.user = payload;
  next();
}


/** Professor sem checar assinatura (usado pela tela de assinatura, para ele conseguir pagar). */
export function requireProfessorBase(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "PROFESSOR" || !req.user.professorId) {
    return next(new AppError(403, "FORBIDDEN", "Acesso restrito a treinadores"));
  }
  next();
}

/** Professor com assinatura em dia (bloqueado com 2+ mensalidades da plataforma em atraso). */
export async function requireProfessor(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "PROFESSOR" || !req.user.professorId) {
    return next(new AppError(403, "FORBIDDEN", "Acesso restrito a treinadores"));
  }
  try {
    const { queryMaybeOne } = await import("../lib/db.js");
    const prof = await queryMaybeOne<{ assinatura_bloqueada: boolean }>(
      `SELECT assinatura_bloqueada FROM "Professor" WHERE id = $1`,
      [req.user.professorId],
    );
    if (prof?.assinatura_bloqueada) {
      return next(
        new AppError(
          403,
          "ASSINATURA_BLOQUEADA",
          "Seu acesso está bloqueado por mensalidades do ATHLON em atraso. Regularize em Assinatura.",
        ),
      );
    }
    next();
  } catch (e) {
    next(e);
  }
}

export async function requireAluno(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "ALUNO" || !req.user.alunoId) {
    return next(new AppError(403, "FORBIDDEN", "Acesso restrito a alunos"));
  }
  next();
}

export async function requireAlunoEmailVerificado(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (req.user?.perfil !== "ALUNO") return next();

  const { queryMaybeOne } = await import("../lib/db.js");
  const usuario = await queryMaybeOne<{ email_verificado_em: string | null }>(
    `SELECT email_verificado_em FROM "Usuario" WHERE id = $1`,
    [req.user.sub],
  );

  if (!usuario?.email_verificado_em) {
    return next(
      new AppError(
        403,
        "EMAIL_NAO_VERIFICADO",
        "Confirme seu e-mail antes de continuar.",
      ),
    );
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "ADM") {
    return next(new AppError(403, "FORBIDDEN", "Acesso restrito a administradores"));
  }
  next();
}

/**
 * Bloqueia rotas administrativas até o MFA estar ativo (setup em /auth/mfa/* continua liberado)
 * e carrega o acesso do admin (dono ou permissões) em `req.adminAcesso`.
 */
export async function requireAdminMfa(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "ADM") {
    return next(new AppError(403, "FORBIDDEN", "Acesso restrito a administradores"));
  }

  const { queryMaybeOne } = await import("../lib/db.js");
  const usuario = await queryMaybeOne<{
    mfa_habilitado_em: string | null;
    ativo: boolean;
    perfil: string;
    admin_dono: boolean;
    admin_permissoes: string[] | null;
  }>(
    `SELECT mfa_habilitado_em, ativo, perfil, admin_dono, admin_permissoes FROM "Usuario" WHERE id = $1`,
    [req.user.sub],
  );

  // Admin desativado ou excluído perde o acesso na hora, mesmo com o token ainda válido.
  if (!usuario || !usuario.ativo || usuario.perfil !== "ADM") {
    return next(new AppError(401, "ACCOUNT_DISABLED", "Conta desativada"));
  }

  if (!usuario.mfa_habilitado_em) {
    return next(
      new AppError(
        403,
        "MFA_OBRIGATORIO",
        "Ative a autenticação em duas etapas no perfil para usar o painel.",
      ),
    );
  }
  req.adminAcesso = {
    dono: usuario.admin_dono,
    permissoes: (usuario.admin_permissoes ?? []) as PermissaoAdmin[],
  };
  next();
}

export function temPermissaoAdmin(acesso: AdminAcesso | undefined, permissao: PermissaoAdmin) {
  return !!acesso && (acesso.dono || acesso.permissoes.includes(permissao));
}

/** Exige a permissão (o dono tem todas). Usar depois de requireAdminMfa. */
export function requirePermissaoAdmin(permissao: PermissaoAdmin) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!temPermissaoAdmin(req.adminAcesso, permissao)) {
      return next(
        new AppError(403, "SEM_PERMISSAO", "Seu acesso de admin não inclui esta área. Peça ao dono do sistema."),
      );
    }
    next();
  };
}

/** Só o dono do sistema. Usar depois de requireAdminMfa. */
export function requireAdminDono(req: Request, _res: Response, next: NextFunction) {
  if (!req.adminAcesso?.dono) {
    return next(new AppError(403, "SEM_PERMISSAO", "Só o dono do sistema pode gerenciar administradores."));
  }
  next();
}

/** Escritas (POST/PATCH/PUT/DELETE) exigem a permissão; leituras ficam liberadas para qualquer admin. */
export function requirePermissaoAdminNaEscrita(permissao: PermissaoAdmin) {
  const check = requirePermissaoAdmin(permissao);
  return (req: Request, res: Response, next: NextFunction) =>
    req.method === "GET" || req.method === "HEAD" ? next() : check(req, res, next);
}

export function requireProfessorOuAluno(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.perfil !== "PROFESSOR" && req.user?.perfil !== "ALUNO") {
    return next(new AppError(403, "FORBIDDEN", "Acesso negado"));
  }
  next();
}
