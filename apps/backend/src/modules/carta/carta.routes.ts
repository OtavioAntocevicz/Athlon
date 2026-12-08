import { Router, type Request, type Response, type NextFunction } from "express";
import {
  abrirVotacaoSchema,
  configModalidadeSchema,
  avaliarCartaSchema,
  opcoesCartaTurmaSchema,
  votarCartaSchema,
} from "@athlon/shared-types";
import {
  authenticate,
  requireAdmin,
  requireAdminMfa,
  requirePermissaoAdminNaEscrita,
  requireAluno,
  requireAlunoEmailVerificado,
  requireProfessor,
} from "../../middleware/auth.js";
import { AcoesAuditoria, auditoriaFromRequest, registrarAuditoriaAdmin } from "../../lib/auditoria.js";
import * as cartaConfig from "./carta-config.service.js";
import { requireAlunoSemBloqueio } from "../../middleware/inadimplencia-guard.js";
import { validate } from "../../middleware/validate.js";
import * as carta from "./carta.service.js";

type Handler = (req: Request) => Promise<unknown>;
const h = (fn: Handler, status = 200) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(status).json({ data: await fn(req) });
  } catch (e) {
    next(e);
  }
};
const p = (req: Request, k: string) => String(req.params[k]);

/** Treinador: /turmas/:id/cartas e /turmas/:id/votacoes */
export const cartaProfessorRouter = Router();
cartaProfessorRouter.use(authenticate, requireProfessor);

cartaProfessorRouter.get("/:id/cartas", h((req) => carta.listarCartasTurma(p(req, "id"), req.user!.professorId!)));
cartaProfessorRouter.patch(
  "/:id/cartas/opcoes",
  validate(opcoesCartaTurmaSchema),
  h((req) => carta.atualizarOpcoes(p(req, "id"), req.user!.professorId!, req.body)),
);
cartaProfessorRouter.get(
  "/:id/cartas/:alunoId",
  h((req) => carta.getCartaAlunoTreinador(p(req, "id"), p(req, "alunoId"), req.user!.professorId!)),
);
cartaProfessorRouter.put(
  "/:id/cartas/:alunoId/avaliacao",
  validate(avaliarCartaSchema),
  h((req) => carta.avaliarAluno(p(req, "id"), p(req, "alunoId"), req.user!.professorId!, req.body)),
);
cartaProfessorRouter.get("/:id/votacoes", h((req) => carta.listarVotacoes(p(req, "id"), req.user!.professorId!)));
cartaProfessorRouter.post(
  "/:id/votacoes",
  validate(abrirVotacaoSchema),
  h((req) => carta.abrirVotacao(p(req, "id"), req.user!.professorId!, req.body.data), 201),
);
cartaProfessorRouter.post(
  "/:id/votacoes/:votacaoId/encerrar",
  h((req) => carta.encerrarVotacao(p(req, "id"), req.user!.professorId!, p(req, "votacaoId"))),
);

/** Aluno: /carta */
export const cartaAlunoRouter = Router();
cartaAlunoRouter.use(authenticate, requireAluno, requireAlunoEmailVerificado, requireAlunoSemBloqueio);

cartaAlunoRouter.get("/", h((req) => carta.minhasCartas(req.user!.alunoId!)));
cartaAlunoRouter.get("/turmas/:turmaId/ranking", h((req) => carta.rankingTurma(p(req, "turmaId"), req.user!.alunoId!)));
cartaAlunoRouter.get("/votacoes/:id", h((req) => carta.getVotacao(p(req, "id"), req.user!.alunoId!)));
cartaAlunoRouter.put(
  "/votacoes/:id",
  validate(votarCartaSchema),
  h((req) => carta.votar(p(req, "id"), req.user!.alunoId!, req.body)),
);

/** Admin: /admin/carta-config */
export const cartaAdminRouter = Router();
cartaAdminRouter.use(authenticate, requireAdmin, requireAdminMfa, requirePermissaoAdminNaEscrita("CARTAS"));

cartaAdminRouter.get("/", h(() => cartaConfig.listarConfigs()));
cartaAdminRouter.put(
  "/:modalidade",
  validate(configModalidadeSchema),
  h(async (req) => {
    const cfg = await cartaConfig.salvarConfig(p(req, "modalidade"), req.body, req.user!.sub);
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.EDITAR_CARTA_CONFIG, "carta_config", p(req, "modalidade"), {
      atributos: cfg.atributos.map((a) => a.abbr),
      posicoes: cfg.posicoes.map((x) => x.abbr),
    });
    return cfg;
  }),
);
cartaAdminRouter.delete(
  "/:modalidade",
  h(async (req) => {
    const cfg = await cartaConfig.restaurarPadrao(p(req, "modalidade"));
    await registrarAuditoriaAdmin(auditoriaFromRequest(req), AcoesAuditoria.RESTAURAR_CARTA_CONFIG, "carta_config", p(req, "modalidade"));
    return cfg;
  }),
);
