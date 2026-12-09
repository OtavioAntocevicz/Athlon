import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { JwtPayload } from "../middleware/auth.js";

/**
 * Tokens de MFA usam uma chave derivada, separada da chave do token de sessão: assim um token
 * "MFA pendente" (emitido só com a senha) nunca é aceito como sessão, nem por engano.
 */
function mfaSecret(): string {
  return `${env.jwtSecret}:mfa`;
}

export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "15m" });
}

export function signRefreshToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtRefreshSecret, { expiresIn: "7d" });
}

export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, env.jwtRefreshSecret, { algorithms: ["HS256"] }) as JwtPayload;
}

export interface MfaPendingPayload {
  sub: string;
  purpose: "mfa_pending";
}

export function signMfaPendingToken(userId: string): string {
  return jwt.sign({ sub: userId, purpose: "mfa_pending" }, mfaSecret(), {
    expiresIn: "5m",
  });
}

export function verifyMfaPendingToken(token: string): MfaPendingPayload {
  const payload = jwt.verify(token, mfaSecret(), { algorithms: ["HS256"] }) as MfaPendingPayload;
  if (payload.purpose !== "mfa_pending") {
    throw new Error("Invalid MFA pending token");
  }
  return payload;
}

/** "Lembrar este aparelho": dispensa o código MFA por 7 dias neste navegador. */
export interface MfaDevicePayload {
  sub: string;
  purpose: "mfa_device";
  /** Data de ativação do MFA; reconfigurar o MFA invalida os aparelhos lembrados. */
  mfa: string;
}

export function signMfaDeviceToken(userId: string, mfaHabilitadoEm: string): string {
  return jwt.sign({ sub: userId, purpose: "mfa_device", mfa: mfaHabilitadoEm }, mfaSecret(), {
    expiresIn: "7d",
  });
}

export function verifyMfaDeviceToken(token: string): MfaDevicePayload | null {
  try {
    const payload = jwt.verify(token, mfaSecret(), { algorithms: ["HS256"] }) as MfaDevicePayload;
    return payload.purpose === "mfa_device" ? payload : null;
  } catch {
    return null;
  }
}
