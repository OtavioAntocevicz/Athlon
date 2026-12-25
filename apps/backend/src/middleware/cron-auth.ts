import type { Request, Response, NextFunction } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

function mesmoValor(a: string, b: string): boolean {
  // Compara hashes de tamanho fixo em tempo constante (não vaza o segredo pelo tempo de resposta).
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function requireCronAuth(req: Request, res: Response, next: NextFunction) {
  if (!env.cronSecret) {
    res.status(503).json({
      error: { code: "CRON_DISABLED", message: "Endpoints de cron não configurados" },
    });
    return;
  }

  const auth = req.headers.authorization;
  if (typeof auth !== "string" || !mesmoValor(auth, `Bearer ${env.cronSecret}`)) {
    res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Acesso negado" },
    });
    return;
  }

  next();
}
