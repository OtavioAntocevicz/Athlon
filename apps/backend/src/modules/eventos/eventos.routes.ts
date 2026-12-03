import { Router } from "express";
import { authenticate, requireAluno, requireAlunoEmailVerificado, requireProfessor } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error-handler.js";
import * as eventosService from "./eventos.service.js";

export const eventosRouter = Router();

eventosRouter.use(authenticate);

eventosRouter.get("/", requireAlunoEmailVerificado, async (req, res, next) => {
  try {
    if (req.user!.perfil === "ALUNO" && req.user!.alunoId) {
      const data = await eventosService.listarEventosDoAluno(req.user!.alunoId);
      res.json({ data });
      return;
    }
    if (req.user!.professorId) {
      const data = await eventosService.listarEventosDoProfessor(req.user!.professorId);
      res.json({ data });
      return;
    }
    throw new AppError(403, "FORBIDDEN", "Acesso restrito a treinadores ou alunos");
  } catch (e) {
    next(e);
  }
});

eventosRouter.post("/:id/presenca", requireAluno, requireAlunoEmailVerificado, async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (status !== "CONFIRMADA" && status !== "AUSENTE") {
      throw new AppError(400, "VALIDATION_ERROR", "Informe CONFIRMADA ou AUSENTE");
    }
    const data = await eventosService.responderPresencaEvento(req.user!.alunoId!, String(req.params.id), status);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

eventosRouter.get("/:id/confirmacoes", requireProfessor, async (req, res, next) => {
  try {
    const data = await eventosService.listarConfirmacoesEvento(String(req.params.id), req.user!.professorId!);
    res.json({ data });
  } catch (e) {
    next(e);
  }
});
