import { createHash } from "node:crypto";
import type { Request } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  getAccessTokenFromRequest,
  getMfaPendingFromRequest,
  getRefreshTokenFromRequest,
} from "../lib/auth-cookies.js";

/*
 * Atenção ao IP: no site, as chamadas passam pelo rewrite da Vercel (vercel.json) e chegam à API com
 * o IP de servidores da Vercel, compartilhado entre muitos usuários. Por isso os limites abaixo contam
 * por usuário, sessão ou e-mail sempre que possível - contar só por IP bloquearia todo mundo junto.
 */

const MSG_PADRAO = "Muitas tentativas. Tente novamente em instantes.";

function hash(valor: string): string {
  return createHash("sha256").update(valor).digest("hex").slice(0, 32);
}

function ip(req: Request): string {
  return req.ip ?? "sem-ip";
}

/** Usuário do token de sessão válido; sem token (ou token inválido) cai no IP. */
export function chaveUsuarioOuIp(req: Request): string {
  const token = getAccessTokenFromRequest(req);
  if (token) {
    try {
      const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] }) as { sub?: unknown };
      if (typeof payload.sub === "string" && payload.sub) return `u:${payload.sub}`;
    } catch {
      /* token inválido: conta pelo IP */
    }
  }
  return `ip:${ip(req)}`;
}

/** IP + e-mail do corpo: limita tentativas numa mesma conta sem misturar usuários que dividem IP. */
export function chaveIpEmail(req: Request): string {
  const body = req.body as { email?: unknown; token?: unknown } | undefined;
  if (typeof body?.email === "string" && body.email.trim()) {
    return `ip:${ip(req)}|e:${hash(body.email.trim().toLowerCase())}`;
  }
  // Redefinição pelo link do e-mail: não vem e-mail, só o token do link.
  if (typeof body?.token === "string" && body.token) {
    return `ip:${ip(req)}|t:${hash(body.token)}`;
  }
  return `ip:${ip(req)}`;
}

/** Cada login em andamento (cookie de MFA pendente) tem o próprio limite de códigos. */
function chaveMfaPendente(req: Request): string {
  const pendente = getMfaPendingFromRequest(req);
  return pendente ? `mfa:${hash(pendente)}` : `ip:${ip(req)}`;
}

/** Cada sessão (refresh token) tem o próprio limite de renovação. */
function chaveSessao(req: Request): string {
  const refresh = getRefreshTokenFromRequest(req);
  return refresh ? `s:${hash(refresh)}` : `ip:${ip(req)}`;
}

function limite(windowMs: number, max: number, keyGenerator: (req: Request) => string, message = MSG_PADRAO) {
  return rateLimit({
    windowMs,
    max,
    keyGenerator,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMIT", message } },
  });
}

const MIN = 60 * 1000;

/** Limite global da API - protege contra abuso automatizado. */
export const globalApiLimiter = limite(MIN, 200, chaveUsuarioOuIp);

/** Renovação de tokens: por sessão (o refresh token é aleatório e longo, não dá para adivinhar). */
export const refreshTokenLimiter = limite(
  15 * MIN,
  30,
  chaveSessao,
  "Muitas tentativas de renovação de sessão",
);

/** Tentativas de código de convite de turma (por aluno). */
export const inviteCodeLimiter = limite(15 * MIN, 15, chaveUsuarioOuIp, "Muitas tentativas de código de turma");

/** Login, cadastro e recuperação de senha: tentativas por conta (IP + e-mail). */
export const authEmailLimiter = limite(15 * MIN, 20, chaveIpEmail, "Muitas tentativas");

/**
 * Teto por IP nas mesmas rotas, para quem chama a API direto testando muitos e-mails.
 * Alto de propósito: no site, vários usuários chegam pelo mesmo IP da Vercel.
 */
export const authIpLimiter = limite(15 * MIN, 300, (req) => `ip:${ip(req)}`, "Muitas tentativas");

/** Códigos MFA no login: por login em andamento. */
export const mfaLoginLimiter = limite(15 * MIN, 20, chaveMfaPendente, "Muitas tentativas");

/** Ações sensíveis de quem já está logado (códigos de backup, verificação de e-mail). */
export const authUsuarioLimiter = limite(15 * MIN, 20, chaveUsuarioOuIp, "Muitas tentativas");

/** Uploads de comprovante (por usuário). */
export const uploadLimiter = limite(MIN, 10, chaveUsuarioOuIp);
