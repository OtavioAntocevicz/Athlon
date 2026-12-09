import { Router } from "express";
import {
  loginSchema,
  registerAlunoSchema,
  updateProfessorPerfilSchema,
  updateAdminPerfilSchema,
  updateAlunoPerfilSchema,
  changePasswordSchema,
  requestPasswordResetSchema,
  confirmPasswordResetSchema,
  confirmEmailVerificationSchema,
  confirmMfaSchema,
  loginMfaSchema,
} from "@athlon/shared-types";
import { validate } from "../../middleware/validate.js";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import {
  authEmailLimiter,
  authIpLimiter,
  authUsuarioLimiter,
  mfaLoginLimiter,
  refreshTokenLimiter,
} from "../../middleware/rate-limit.js";
import { AppError } from "../../middleware/error-handler.js";
import {
  clearAuthCookies,
  clearMfaPendingCookie,
  getMfaPendingFromRequest,
  getRefreshTokenFromRequest,
  setMfaPendingCookie,
  getMfaDeviceFromRequest,
  setMfaDeviceCookie,
} from "../../lib/auth-cookies.js";
import {
  signMfaDeviceToken,
  signMfaPendingToken,
  verifyMfaDeviceToken,
  verifyMfaPendingToken,
} from "../../lib/jwt.js";
import { AcoesAuditoria, auditoriaFromRequest, registrarAuditoriaAdmin } from "../../lib/auditoria.js";
import { sendAuthResponse } from "./auth-response.js";
import * as authService from "./auth.service.js";

export const authRouter = Router();

authRouter.post(
  "/register/aluno",
  authIpLimiter,
  authEmailLimiter,
  validate(registerAlunoSchema),
  async (req, res, next) => {
    try {
      const data = await authService.registerAluno(req.body);
      res.status(201).json({ data });
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post("/login", authIpLimiter, authEmailLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const data = await authService.login(req.body);
    if ("requiresMfa" in data && data.requiresMfa) {
      // Aparelho lembrado (código MFA digitado nos últimos 7 dias): entra só com a senha.
      const deviceCookie = getMfaDeviceFromRequest(req);
      const lembrado = await authService.loginComAparelhoLembrado(
        data.usuarioId,
        deviceCookie ? verifyMfaDeviceToken(deviceCookie) : null,
      );
      if (lembrado) {
        clearMfaPendingCookie(res);
        return sendAuthResponse(res, lembrado);
      }
      const token = signMfaPendingToken(data.usuarioId);
      setMfaPendingCookie(res, token);
      return res.json({ data: { requiresMfa: true } });
    }
    sendAuthResponse(res, data as Parameters<typeof sendAuthResponse>[1]);
  } catch (e) {
    next(e);
  }
});

authRouter.post("/login/mfa", authIpLimiter, mfaLoginLimiter, validate(loginMfaSchema), async (req, res, next) => {
  try {
    const pending = getMfaPendingFromRequest(req);
    if (!pending) {
      throw new AppError(401, "MFA_SESSION_EXPIRED", "Sessão MFA expirada. Faça login novamente.");
    }

    let usuarioId: string;
    try {
      usuarioId = verifyMfaPendingToken(pending).sub;
    } catch {
      throw new AppError(401, "MFA_SESSION_EXPIRED", "Sessão MFA expirada. Faça login novamente.");
    }

    const data = await authService.loginMfa(usuarioId, req.body.codigo);
    clearMfaPendingCookie(res);
    const mfaEm = await authService.mfaHabilitadoEmChave(usuarioId);
    if (mfaEm) setMfaDeviceCookie(res, signMfaDeviceToken(usuarioId, mfaEm));
    sendAuthResponse(res, data);
  } catch (e) {
    next(e);
  }
});

authRouter.get("/mfa/status", authenticate, requireAdmin, async (req, res, next) => {
  try {
    const data = await authService.getMfaStatus(req.user!.sub);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/mfa/setup", authenticate, requireAdmin, async (req, res, next) => {
  try {
    const data = await authService.iniciarMfaSetup(req.user!.sub, req.user!.email);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

authRouter.post(
  "/mfa/confirm",
  authenticate,
  requireAdmin,
  validate(confirmMfaSchema),
  async (req, res, next) => {
    try {
      const data = await authService.confirmarMfaSetup(req.user!.sub, req.body.codigo);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.MFA_HABILITAR,
        "usuario",
        req.user!.sub,
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post(
  "/mfa/backup-codes",
  authenticate,
  requireAdmin,
  authUsuarioLimiter,
  validate(confirmMfaSchema),
  async (req, res, next) => {
    try {
      const data = await authService.regenerarBackupCodes(req.user!.sub, req.body.codigo);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.MFA_BACKUP_CODES_REGENERAR,
        "usuario",
        req.user!.sub,
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post("/mfa/disable", authenticate, requireAdmin, (_req, _res, next) => {
  next(new AppError(410, "MFA_OBRIGATORIO", "MFA é obrigatório para administradores e não pode ser desativado."));
});

authRouter.post(
  "/recuperar-senha/solicitar",
  authIpLimiter,
  authEmailLimiter,
  validate(requestPasswordResetSchema),
  async (req, res, next) => {
    try {
      const data = await authService.solicitarRecuperacaoSenha(req.body);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post(
  "/recuperar-senha/confirmar",
  authIpLimiter,
  authEmailLimiter,
  validate(confirmPasswordResetSchema),
  async (req, res, next) => {
    try {
      const data = await authService.confirmarRecuperacaoSenha(req.body);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post("/logout", async (req, res, next) => {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    const data = await authService.logout(refreshToken);
    clearAuthCookies(res);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

authRouter.get("/me", authenticate, async (req, res, next) => {
  try {
    const data = await authService.getMe(req.user!.sub);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

authRouter.patch(
  "/me",
  authenticate,
  (req, res, next) => {
    const schema =
      req.user!.perfil === "ADM"
        ? updateAdminPerfilSchema
        : req.user!.perfil === "PROFESSOR"
          ? updateProfessorPerfilSchema
          : updateAlunoPerfilSchema;
    validate(schema)(req, res, next);
  },
  async (req, res, next) => {
    try {
      if (req.user!.perfil === "ADM") {
        const data = await authService.updateAdminPerfil(req.user!.sub, req.body);
        return res.json({ data });
      }
      if (req.user!.perfil === "PROFESSOR") {
        const data = await authService.updateProfessorPerfil(
          req.user!.sub,
          req.user!.professorId!,
          req.body,
        );
        return res.json({ data });
      }
      if (req.user!.perfil === "ALUNO") {
        const data = await authService.updateAlunoPerfil(
          req.user!.sub,
          req.user!.alunoId!,
          req.body,
        );
        return res.json({ data });
      }
      throw new AppError(400, "INVALID_PERFIL", "Perfil não suportado");
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post(
  "/me/senha",
  authenticate,
  validate(changePasswordSchema),
  async (req, res, next) => {
    try {
      const data = await authService.alterarSenha(req.user!.sub, req.body);
      sendAuthResponse(res, data);
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post("/refresh", refreshTokenLimiter, async (req, res, next) => {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    if (!refreshToken) {
      return res.status(400).json({
        error: { code: "MISSING_TOKEN", message: "Sessão não encontrada" },
      });
    }
    const data = await authService.refreshToken(refreshToken);
    sendAuthResponse(res, data);
  } catch (e) {
    next(e);
  }
});

authRouter.post(
  "/verificar-email/confirmar",
  authenticate,
  authUsuarioLimiter,
  validate(confirmEmailVerificationSchema),
  async (req, res, next) => {
    try {
      const data = await authService.confirmarVerificacaoEmail(req.user!.sub, req.body);
      sendAuthResponse(res, data);
    } catch (e) {
      next(e);
    }
  },
);

authRouter.post(
  "/verificar-email/reenviar",
  authenticate,
  authUsuarioLimiter,
  async (req, res, next) => {
    try {
      const data = await authService.reenviarVerificacaoEmail(req.user!.sub);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);
