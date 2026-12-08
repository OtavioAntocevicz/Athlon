import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  atualizarAssinaturaProfessorSchema,
  configPixPlataformaSchema,
  confirmarComprovanteSchema,
  marcarPagoAssinaturaSchema,
  recusarComprovanteSchema,
  uploadUrlAssinaturaSchema,
} from "@athlon/shared-types";
import {
  authenticate,
  requireAdmin,
  requireAdminMfa,
  requirePermissaoAdmin,
  requireProfessorBase,
} from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { AcoesAuditoria, auditoriaFromRequest, registrarAuditoriaAdmin } from "../../lib/auditoria.js";
import * as service from "./assinaturas.service.js";

const uploadLimiter = rateLimit({ windowMs: 60 * 1000, max: 10 });

/* Professor: /api/v1/assinatura - liberado mesmo com acesso bloqueado, para ele pagar. */
export const assinaturaProfessorRouter = Router();
assinaturaProfessorRouter.use(authenticate, requireProfessorBase);

assinaturaProfessorRouter.get("/", async (req, res, next) => {
  try {
    res.json({ data: await service.getMinhaAssinatura(req.user!.professorId!) });
  } catch (e) {
    next(e);
  }
});

assinaturaProfessorRouter.post(
  "/pagamentos/:id/upload-url",
  uploadLimiter,
  validate(uploadUrlAssinaturaSchema),
  async (req, res, next) => {
    try {
      const data = await service.criarUploadUrlAssinatura(
        String(req.params.id),
        req.user!.professorId!,
        req.body.contentType,
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

assinaturaProfessorRouter.post(
  "/pagamentos/:id/comprovante",
  uploadLimiter,
  validate(confirmarComprovanteSchema),
  async (req, res, next) => {
    try {
      const data = await service.confirmarComprovanteAssinatura(
        String(req.params.id),
        req.user!.professorId!,
        req.body.arquivoUrl,
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

/* Admin: /api/v1/admin/assinaturas */
export const assinaturaAdminRouter = Router();
assinaturaAdminRouter.use(authenticate, requireAdmin, requireAdminMfa, requirePermissaoAdmin("ASSINATURAS"));

assinaturaAdminRouter.get("/resumo", async (_req, res, next) => {
  try {
    res.json({ data: await service.resumoAdmin() });
  } catch (e) {
    next(e);
  }
});

assinaturaAdminRouter.get("/config", async (_req, res, next) => {
  try {
    res.json({ data: await service.getConfigPix() });
  } catch (e) {
    next(e);
  }
});

assinaturaAdminRouter.put("/config", validate(configPixPlataformaSchema), async (req, res, next) => {
  try {
    const data = await service.atualizarConfigPix(req.body);
    await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ASSINATURA_CONFIG_PIX,
        "PLATAFORMA",
        "pix",
      ).catch(() => undefined);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

assinaturaAdminRouter.get("/professores/:id", async (req, res, next) => {
  try {
    res.json({ data: await service.getFichaAdmin(String(req.params.id)) });
  } catch (e) {
    next(e);
  }
});

assinaturaAdminRouter.put(
  "/professores/:id",
  validate(atualizarAssinaturaProfessorSchema),
  async (req, res, next) => {
    try {
      const data = await service.atualizarFichaAdmin(String(req.params.id), req.body);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ASSINATURA_FICHA,
        "PROFESSOR",
        String(req.params.id),
      ).catch(() => undefined);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

assinaturaAdminRouter.post("/professores/:id/desbloquear", async (req, res, next) => {
  try {
    const data = await service.desbloquearAdmin(String(req.params.id));
    await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ASSINATURA_DESBLOQUEIO,
        "PROFESSOR",
        String(req.params.id),
      ).catch(() => undefined);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

assinaturaAdminRouter.post(
  "/pagamentos/:id/marcar-pago",
  validate(marcarPagoAssinaturaSchema),
  async (req, res, next) => {
    try {
      const data = await service.marcarPagoAdmin(String(req.params.id), req.user!.sub, req.body);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ASSINATURA_PAGA,
        "ASSINATURA_PAGAMENTO",
        String(req.params.id),
      ).catch(() => undefined);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

assinaturaAdminRouter.post(
  "/pagamentos/:id/recusar",
  validate(recusarComprovanteSchema),
  async (req, res, next) => {
    try {
      const data = await service.recusarComprovanteAdmin(String(req.params.id), req.body.motivo);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ASSINATURA_RECUSADA,
        "ASSINATURA_PAGAMENTO",
        String(req.params.id),
      ).catch(() => undefined);
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);
