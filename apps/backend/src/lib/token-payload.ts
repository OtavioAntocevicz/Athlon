import type { JwtPayload } from "../middleware/auth.js";

/** Perfis que um token de sessão pode ter. */
const PERFIS_VALIDOS: readonly string[] = ["ADM", "PROFESSOR", "ALUNO"];

/**
 * O payload é de um token de sessão? Tokens de MFA (pendente / aparelho lembrado) têm `purpose`
 * e não têm perfil, então nunca passam aqui.
 */
export function isAccessTokenPayload(payload: unknown): payload is JwtPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    p.purpose === undefined &&
    typeof p.sub === "string" &&
    p.sub.length > 0 &&
    typeof p.perfil === "string" &&
    PERFIS_VALIDOS.includes(p.perfil)
  );
}
