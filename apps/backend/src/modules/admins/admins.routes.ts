import { Router } from "express";
import { adminNovaSenhaSchema, createAdminSchema, updateAdminSchema } from "@athlon/shared-types";
import { validate } from "../../middleware/validate.js";
import { authenticate, requireAdmin, requireAdminDono, requireAdminMfa } from "../../middleware/auth.js";
import { AcoesAuditoria, auditoriaFromRequest, registrarAuditoriaAdmin } from "../../lib/auditoria.js";
import * as service from "./admins.service.js";

/** Gestão dos administradores. Só o dono do sistema usa; a conta dele não aparece como editável. */
export const adminsRouter = Router();

adminsRouter.use(authenticate, requireAdmin, requireAdminMfa, requireAdminDono);

adminsRouter.get("/", async (_req, res, next) => {
  try {
    res.json({ data: await service.listarAdmins() });
  } catch (e) {
    next(e);
  }
});

adminsRouter.post("/", validate(createAdminSchema), async (req, res, next) => {
  try {
    const data = await service.criarAdmin(req.body);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.CRIAR_ADMIN, "admin", data.id, {
      nome: data.nome,
      email: data.email,
      permissoes: data.permissoes,
    });
    res.status(201).json({ data });
  } catch (e) {
    next(e);
  }
});

adminsRouter.patch("/:id", validate(updateAdminSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await service.atualizarAdmin(id, req.body);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.EDITAR_ADMIN, "admin", id, {
      email: data.email,
      ...req.body,
    });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminsRouter.post("/:id/senha", validate(adminNovaSenhaSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    await service.definirSenhaAdmin(id, req.body.senha);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.SENHA_ADMIN, "admin", id);
    res.json({ data: { ok: true } });
  } catch (e) {
    next(e);
  }
});

adminsRouter.post("/:id/resetar-mfa", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    await service.resetarMfaAdmin(id);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.RESETAR_MFA_ADMIN, "admin", id);
    res.json({ data: { ok: true } });
  } catch (e) {
    next(e);
  }
});

adminsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const excluido = await service.excluirAdmin(id);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.EXCLUIR_ADMIN, "admin", id, {
      nome: excluido.nome,
      email: excluido.email,
    });
    res.json({ data: { ok: true } });
  } catch (e) {
    next(e);
  }
});
