import { Router } from "express";
import {
  createProfessorAdminSchema,
  updateProfessorStatusSchema,
  adminMatricularSchema,
  adminAfastarSchema,
  adminTrocarTurmaSchema,
  adminDesbloquearSchema,
  adminNovaSenhaSchema,
  adminUpdateProfessorSchema,
  adminUpdateAlunoSchema,
  adminMensalidadeAcaoSchema,
  adminMensalidadeEditarSchema,
} from "@athlon/shared-types";
import { validate } from "../../middleware/validate.js";
import {
  authenticate,
  requireAdmin,
  requireAdminMfa,
  requirePermissaoAdmin,
  requirePermissaoAdminNaEscrita,
} from "../../middleware/auth.js";
import {
  AcoesAuditoria,
  auditoriaFromRequest,
  listarAuditoriaAdmin,
  registrarAuditoriaAdmin,
} from "../../lib/auditoria.js";
import * as adminService from "./admin.service.js";
import * as correcoes from "./admin-correcoes.service.js";
import { getUsoInfra } from "../../lib/uso-infra.js";

export const adminRouter = Router();

adminRouter.use(authenticate, requireAdmin, requireAdminMfa);

// Qualquer admin vê painel, treinadores, turmas e alunos; mudar algo depende da permissão.
adminRouter.use("/uso", requirePermissaoAdmin("USO"));
adminRouter.use("/auditoria", requirePermissaoAdmin("AUDITORIA"));
adminRouter.use("/professores", requirePermissaoAdminNaEscrita("TREINADORES"));
adminRouter.use("/alunos", requirePermissaoAdminNaEscrita("ALUNOS"));
adminRouter.use("/mensalidades", requirePermissaoAdmin("ALUNOS"));

/** Uso do banco (Railway) e dos arquivos (Cloudflare R2). `?atualizar=1` ignora o cache. */
adminRouter.get("/uso", async (req, res, next) => {
  try {
    res.json({ data: await getUsoInfra(req.query.atualizar === "1") });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/dashboard", async (req, res, next) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
    const ativoParam = req.query.ativo;
    let ativo: boolean | undefined;
    if (ativoParam === "true") ativo = true;
    if (ativoParam === "false") ativo = false;

    const data = await adminService.getDashboard();
    if (busca || ativo !== undefined) {
      data.professores = await adminService.listarProfessores({ busca, ativo });
    }
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/professores", async (req, res, next) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
    const ativoParam = req.query.ativo;
    let ativo: boolean | undefined;
    if (ativoParam === "true") ativo = true;
    if (ativoParam === "false") ativo = false;

    const data = await adminService.listarProfessores({ busca, ativo });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.post(
  "/professores",
  validate(createProfessorAdminSchema),
  async (req, res, next) => {
    try {
      const data = await adminService.criarProfessor(req.body);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.CRIAR_PROFESSOR,
        "professor",
        data.id,
        { email: data.email, nome: data.nome },
      );
      res.status(201).json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.post("/professores/:id/reenviar-convite", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.reenviarConviteProfessor(id);
    await registrarAuditoriaAdmin(
      auditoriaFromRequest(req),
      AcoesAuditoria.REENVIAR_CONVITE_PROFESSOR,
      "professor",
      id,
    );
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/professores/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.obterProfessor(id);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.patch(
  "/professores/:id/status",
  validate(updateProfessorStatusSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.atualizarStatusProfessor(id, req.body);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.ATUALIZAR_STATUS_PROFESSOR,
        "professor",
        id,
        { ativo: req.body.ativo },
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.delete("/professores/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.excluirProfessorAdmin(id);
    await registrarAuditoriaAdmin(
      auditoriaFromRequest(req),
      AcoesAuditoria.EXCLUIR_PROFESSOR,
      "professor",
      id,
      { nome: data.nome, turmasExcluidas: data.turmasExcluidas },
    );
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/professores/:id/turmas", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.listarTurmasResumoProfessor(id);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/professores/:id/alunos", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const prof = await adminService.obterProfessor(id);
    const turmaId = typeof req.query.turmaId === "string" ? req.query.turmaId : undefined;
    const alunos = turmaId
      ? prof.alunos.filter((a) => a.turmas.some((t) => t.id === turmaId))
      : prof.alunos;
    res.json({ data: alunos });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/turmas", async (req, res, next) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
    const data = await adminService.listarTurmasAdmin(busca);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/turmas/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.obterTurmaAdmin(id);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/bloqueios", async (req, res, next) => {
  try {
    const data = await adminService.listarBloqueiosAdmin();
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/alunos", async (req, res, next) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
    const semTurma = req.query.semTurma === "true";
    const data = await adminService.listarAlunosAdmin({ busca, semTurma });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/alunos/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.obterAlunoAdmin(id);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.post(
  "/alunos/:id/matricular",
  validate(adminMatricularSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.matricularAlunoAdmin(id, req.body.turmaId);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.MATRICULAR_ALUNO,
        "aluno",
        id,
        { turmaId: req.body.turmaId },
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.post(
  "/alunos/:id/afastar",
  validate(adminAfastarSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.afastarAlunoAdmin(id, req.body.turmaId);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.AFASTAR_ALUNO,
        "aluno",
        id,
        { turmaId: req.body.turmaId },
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.post(
  "/alunos/:id/trocar-turma",
  validate(adminTrocarTurmaSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.trocarTurmaAdmin(
        id,
        req.body.turmaOrigemId,
        req.body.turmaDestinoId,
      );
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.TROCAR_TURMA,
        "aluno",
        id,
        {
          turmaOrigemId: req.body.turmaOrigemId,
          turmaDestinoId: req.body.turmaDestinoId,
        },
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.post(
  "/alunos/:id/desbloquear",
  validate(adminDesbloquearSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.desbloquearAlunoAdmin(id, req.body.turmaId);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        AcoesAuditoria.DESBLOQUEAR_ALUNO,
        "aluno",
        id,
        { turmaId: req.body.turmaId },
      );
      res.json({ data });
    } catch (e) {
      next(e);
    }
  },
);

adminRouter.delete("/alunos/:id", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = await adminService.excluirAlunoAdmin(id);
    await registrarAuditoriaAdmin(
      auditoriaFromRequest(req),
      AcoesAuditoria.EXCLUIR_ALUNO,
      "aluno",
      id,
      { nome: data.nome },
    );
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

adminRouter.get("/auditoria", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "30"), 10) || 30));
    const acao = typeof req.query.acao === "string" ? req.query.acao : undefined;
    const data = await listarAuditoriaAdmin({ page, limit, acao });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

/** Nova senha de treinador (permissão TREINADORES) ou aluno (ALUNOS, pelo middleware de /alunos). */
for (const [tipo, caminho] of [["professor", "/professores"], ["aluno", "/alunos"]] as const) {
  adminRouter.post(`${caminho}/:id/senha`, validate(adminNovaSenhaSchema), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const data = await adminService.definirSenhaUsuarioAdmin(tipo, id, req.body.senha);
      await registrarAuditoriaAdmin(
        auditoriaFromRequest(req),
        tipo === "professor" ? AcoesAuditoria.SENHA_PROFESSOR : AcoesAuditoria.SENHA_ALUNO,
        tipo,
        id,
        { nome: data.nome, email: data.email },
      );
      res.json({ data: { ok: true } });
    } catch (e) {
      next(e);
    }
  });
}

/** Corrige o cadastro do treinador: nome, e-mail de login e chave Pix. */
adminRouter.patch("/professores/:id", validate(adminUpdateProfessorSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const { detalhe, antes } = await correcoes.editarProfessorAdmin(id, req.body);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.EDITAR_PROFESSOR, "professor", id, {
      antes,
      depois: { nome: detalhe.nome, email: detalhe.email, chavePix: detalhe.chavePix },
    });
    res.json({ data: detalhe });
  } catch (e) {
    next(e);
  }
});

/** Corrige o cadastro do aluno (e o e-mail de login, se ele tem conta). */
adminRouter.patch("/alunos/:id", validate(adminUpdateAlunoSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const { detalhe, antes } = await correcoes.editarAlunoAdmin(id, req.body);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.EDITAR_ALUNO, "aluno", id, {
      antes,
      depois: {
        nome: [detalhe.nome, detalhe.sobrenome].filter(Boolean).join(" "),
        email: detalhe.email,
        telefone: detalhe.telefone,
      },
    });
    res.json({ data: detalhe });
  } catch (e) {
    next(e);
  }
});

/** Mensalidade do aluno: marcar paga, isentar ou desfazer (volta a ficar em aberto). */
adminRouter.post("/mensalidades/:id/acao", validate(adminMensalidadeAcaoSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const acao = req.body.acao as "marcar_paga" | "isentar" | "desfazer";
    const detalhes = await correcoes.acaoMensalidadeAdmin(id, acao);
    const acaoAuditoria = {
      marcar_paga: AcoesAuditoria.MENSALIDADE_PAGA,
      isentar: AcoesAuditoria.MENSALIDADE_ISENTA,
      desfazer: AcoesAuditoria.MENSALIDADE_DESFEITA,
    }[acao];
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), acaoAuditoria, "mensalidade", id, detalhes);
    res.json({ data: { ok: true } });
  } catch (e) {
    next(e);
  }
});

/** Muda o valor ou o vencimento de uma mensalidade. */
adminRouter.patch("/mensalidades/:id", validate(adminMensalidadeEditarSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const detalhes = await correcoes.editarMensalidadeAdmin(id, req.body);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.MENSALIDADE_EDITADA, "mensalidade", id, detalhes);
    res.json({ data: { ok: true } });
  } catch (e) {
    next(e);
  }
});
