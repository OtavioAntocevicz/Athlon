/**
 * Carta do aluno: avaliação do treinador (60%), votação dos colegas (40%) e ajuste de presença.
 * A regra fica em @athlon/shared-types (carta.ts); aqui só busca e grava.
 */
import {
  CARTA_REGRAS,
  calcularCarta,
  geralTecnico,
  inferirPosicao,
  mediaRodada,
  posicaoCarta,
  proximoValorColegas,
  tierDaCarta,
  type AvaliarCartaInput,
  type VotarCartaInput,
} from "@athlon/shared-types";
import { execute, generateId, now, query, queryMaybeOne, withTransaction } from "../../lib/db.js";
import { AppError } from "../../middleware/error-handler.js";
import { chaveDiaCalendario, chaveDiaFromIso, toIsoSafe } from "../../lib/utils.js";
import { criarNotificacao, usuarioIdDoAluno } from "../../lib/notificacoes.js";
import { configDaModalidade } from "./carta-config.service.js";

type TurmaCarta = {
  id: string;
  nome: string;
  modalidade: string;
  carta_ranking: boolean;
  carta_geral_visivel: boolean;
};

const TURMA_COLS = `t.id, t.nome, t.modalidade, t.carta_ranking, t.carta_geral_visivel`;

async function turmaDoProfessor(turmaId: string, professorId: string) {
  const t = await queryMaybeOne<TurmaCarta>(
    `SELECT ${TURMA_COLS} FROM "Turma" t WHERE t.id = $1 AND t.professor_id = $2`,
    [turmaId, professorId],
  );
  if (!t) throw new AppError(404, "NOT_FOUND", "Turma não encontrada");
  return t;
}

async function turmaDoAluno(turmaId: string, alunoId: string) {
  const t = await queryMaybeOne<TurmaCarta>(
    `SELECT ${TURMA_COLS} FROM "Turma" t
     JOIN "MatriculaTurma" m ON m.turma_id = t.id
     WHERE t.id = $1 AND m.aluno_id = $2 AND m.afastado = false AND t.arquivada_em IS NULL`,
    [turmaId, alunoId],
  );
  if (!t) throw new AppError(404, "NOT_FOUND", "Turma não encontrada");
  return t;
}

const opcoes = (t: TurmaCarta) => ({ ranking: t.carta_ranking, geralVisivel: t.carta_geral_visivel });

/* --------------------------------------------------------- cálculo em lote */

type CartaAluno = {
  alunoId: string;
  nome: string;
  numeroCamisa: number | null;
  posicaoTexto: string | null;
  posicao: { key: string; abbr: string; nome: string };
  avaliada: boolean;
  avaliadaEm: string | null;
  geral: number | null;
  tier: { key: string; nome: string } | null;
  atributos: Record<string, number> | null;
  atributosTreinador: Record<string, number> | null;
  partes: { treinador: number; colegas: number | null; presenca: number } | null;
  presenca: { presentes: number; total: number };
  rodadasColegas: number;
  variacao: number;
};

async function cartasDaTurma(turma: TurmaCarta, alunoIds?: string[]): Promise<CartaAluno[]> {
  const filtro = alunoIds?.length ? `AND m.aluno_id = ANY($2::text[])` : "";
  const params: unknown[] = alunoIds?.length ? [turma.id, alunoIds] : [turma.id];

  const alunos = await query<{ aluno_id: string; nome: string; sobrenome: string | null; numero_camisa: number | null; posicao: string | null }>(
    `SELECT a.id AS aluno_id, a.nome, a.sobrenome, m.numero_camisa, m.posicao
     FROM "MatriculaTurma" m JOIN "Aluno" a ON a.id = m.aluno_id
     WHERE m.turma_id = $1 AND m.afastado = false ${filtro}
     ORDER BY a.nome`,
    params,
  );
  if (!alunos.length) return [];
  const ids = alunos.map((a) => a.aluno_id);
  const cfg = await configDaModalidade(turma.modalidade);

  const avaliacoes = await query<{ aluno_id: string; posicao: string; atributos: Record<string, number>; criado_em: string | Date }>(
    `SELECT DISTINCT ON (aluno_id) aluno_id, posicao, atributos, criado_em
     FROM "CartaAvaliacao" WHERE turma_id = $1 AND aluno_id = ANY($2::text[])
     ORDER BY aluno_id, criado_em DESC`,
    [turma.id, ids],
  );
  const colegas = await query<{ aluno_id: string; valor: string; rodadas: number }>(
    `SELECT aluno_id, valor::text, rodadas FROM "CartaColegas" WHERE turma_id = $1 AND aluno_id = ANY($2::text[])`,
    [turma.id, ids],
  );
  const desde = new Date();
  desde.setDate(desde.getDate() - CARTA_REGRAS.presencaDias);
  const presencas = await query<{ aluno_id: string; presentes: string; total: string }>(
    `SELECT p.aluno_id, COUNT(*) FILTER (WHERE p.presente)::text AS presentes, COUNT(*)::text AS total
     FROM "ChamadaPresenca" p JOIN "ChamadaTreino" c ON c.id = p.chamada_id
     WHERE c.turma_id = $1 AND c.data >= $2 AND p.aluno_id = ANY($3::text[])
     GROUP BY p.aluno_id`,
    [turma.id, chaveDiaCalendario(desde), ids],
  );
  const historico = await query<{ aluno_id: string; geral: number; n: string }>(
    `SELECT aluno_id, geral, n::text FROM (
       SELECT aluno_id, geral, ROW_NUMBER() OVER (PARTITION BY aluno_id ORDER BY criado_em DESC) AS n
       FROM "CartaHistorico" WHERE turma_id = $1 AND aluno_id = ANY($2::text[])
     ) h WHERE n <= 2`,
    [turma.id, ids],
  );

  const avMap = new Map(avaliacoes.map((a) => [a.aluno_id, a]));
  const colMap = new Map(colegas.map((c) => [c.aluno_id, c]));
  const preMap = new Map(presencas.map((p) => [p.aluno_id, p]));
  const histMap = new Map<string, number[]>();
  for (const h of historico.sort((a, b) => Number(a.n) - Number(b.n))) {
    histMap.set(h.aluno_id, [...(histMap.get(h.aluno_id) ?? []), h.geral]);
  }

  return alunos.map((a) => {
    const av = avMap.get(a.aluno_id);
    const col = colMap.get(a.aluno_id);
    const pre = preMap.get(a.aluno_id);
    const presentes = Number(pre?.presentes ?? 0);
    const total = Number(pre?.total ?? 0);
    const posKey = av?.posicao ?? inferirPosicao(cfg, a.posicao);
    const pos = posicaoCarta(cfg, posKey);
    const base = {
      alunoId: a.aluno_id,
      nome: [a.nome, a.sobrenome].filter(Boolean).join(" "),
      numeroCamisa: a.numero_camisa,
      posicaoTexto: a.posicao,
      posicao: { key: pos.key, abbr: pos.abbr, nome: pos.nome },
      presenca: { presentes, total },
      rodadasColegas: col?.rodadas ?? 0,
    };
    if (!av) {
      return { ...base, avaliada: false, avaliadaEm: null, geral: null, tier: null, atributos: null, atributosTreinador: null, partes: null, variacao: 0 };
    }
    const calc = calcularCarta({
      modalidade: cfg,
      posicao: pos.key,
      atributosTreinador: av.atributos,
      valorColegas: col ? Number(col.valor) : null,
      presentes,
      totalChamadas: total,
    });
    const hist = histMap.get(a.aluno_id) ?? [];
    const variacao = hist.length === 0 ? 0 : calc.geral !== hist[0] ? calc.geral - hist[0] : hist.length > 1 ? hist[0] - hist[1] : 0;
    const t = tierDaCarta(calc.geral);
    return {
      ...base,
      avaliada: true,
      avaliadaEm: toIsoSafe(av.criado_em),
      geral: calc.geral,
      tier: { key: t.key, nome: t.nome },
      atributos: calc.atributos,
      atributosTreinador: av.atributos,
      partes: calc.partes,
      variacao,
    };
  });
}

/** Guarda o geral no histórico quando mudou. */
async function registrarHistorico(turma: TurmaCarta, motivo: string, alunoIds?: string[]) {
  const cartas = await cartasDaTurma(turma, alunoIds);
  for (const c of cartas) {
    if (c.geral == null) continue;
    const ultimo = await queryMaybeOne<{ geral: number }>(
      `SELECT geral FROM "CartaHistorico" WHERE turma_id = $1 AND aluno_id = $2 ORDER BY criado_em DESC LIMIT 1`,
      [turma.id, c.alunoId],
    );
    if (ultimo?.geral === c.geral) continue;
    await execute(
      `INSERT INTO "CartaHistorico" (id, turma_id, aluno_id, geral, motivo, criado_em) VALUES ($1, $2, $3, $4, $5, $6)`,
      [generateId(), turma.id, c.alunoId, c.geral, motivo, now()],
    );
  }
}

/** Chamada salva mexe na presença: atualiza o histórico da turma (sem travar a resposta). */
export async function aposChamadaSalva(turmaId: string) {
  const t = await queryMaybeOne<TurmaCarta>(`SELECT ${TURMA_COLS} FROM "Turma" t WHERE t.id = $1`, [turmaId]);
  if (t) await registrarHistorico(t, "PRESENCA");
}

async function historicoDoAluno(turmaId: string, alunoId: string) {
  const rows = await query<{ geral: number; motivo: string; criado_em: string | Date }>(
    `SELECT geral, motivo, criado_em FROM "CartaHistorico"
     WHERE turma_id = $1 AND aluno_id = $2 ORDER BY criado_em DESC LIMIT 24`,
    [turmaId, alunoId],
  );
  return rows.reverse().map((r) => ({ geral: r.geral, motivo: r.motivo, data: toIsoSafe(r.criado_em) }));
}

/* ------------------------------------------------------------- votação */

/** Fecha as votações vencidas (a API dorme: roda nas leituras e no cron). */
export async function fecharVotacoesVencidas(turmaId?: string) {
  const rows = await query<{ id: string }>(
    `SELECT id FROM "CartaVotacao" WHERE fechada = false AND fecha_em <= $1 ${turmaId ? "AND turma_id = $2" : ""}`,
    turmaId ? [now(), turmaId] : [now()],
  );
  for (const r of rows) await fecharVotacao(r.id);
}

async function fecharVotacao(votacaoId: string) {
  const fechada = await withTransaction(async () => {
    const v = await queryMaybeOne<{ id: string; turma_id: string; data: string | Date }>(
      `UPDATE "CartaVotacao" SET fechada = true WHERE id = $1 AND fechada = false RETURNING id, turma_id, data`,
      [votacaoId],
    );
    if (!v) return null;
    const turma = await queryMaybeOne<TurmaCarta>(`SELECT ${TURMA_COLS} FROM "Turma" t WHERE t.id = $1`, [v.turma_id]);
    if (!turma) return null;

    const votos = await query<{ alvo_id: string; estrelas: number }>(
      `SELECT alvo_id, estrelas FROM "CartaVoto" WHERE votacao_id = $1`,
      [votacaoId],
    );
    const porAlvo = new Map<string, number[]>();
    for (const vt of votos) porAlvo.set(vt.alvo_id, [...(porAlvo.get(vt.alvo_id) ?? []), vt.estrelas]);

    let destaque: { id: string; media: number; n: number } | null = null;
    for (const [alvo, estrelas] of porAlvo) {
      const media = mediaRodada(estrelas);
      if (media == null) continue;
      if (!destaque || media > destaque.media || (media === destaque.media && estrelas.length > destaque.n)) {
        destaque = { id: alvo, media, n: estrelas.length };
      }
      const av = await queryMaybeOne<{ posicao: string; atributos: Record<string, number> }>(
        `SELECT posicao, atributos FROM "CartaAvaliacao" WHERE turma_id = $1 AND aluno_id = $2 ORDER BY criado_em DESC LIMIT 1`,
        [turma.id, alvo],
      );
      const geralTreinador = av ? geralTecnico(await configDaModalidade(turma.modalidade), av.posicao, av.atributos) : 60;
      const atual = await queryMaybeOne<{ valor: string }>(
        `SELECT valor::text FROM "CartaColegas" WHERE turma_id = $1 AND aluno_id = $2`,
        [turma.id, alvo],
      );
      const valor = proximoValorColegas(atual ? Number(atual.valor) : null, geralTreinador, media);
      await execute(
        `INSERT INTO "CartaColegas" (turma_id, aluno_id, valor, rodadas, atualizado_em) VALUES ($1, $2, $3, 1, $4)
         ON CONFLICT (turma_id, aluno_id) DO UPDATE SET valor = EXCLUDED.valor, rodadas = "CartaColegas".rodadas + 1, atualizado_em = EXCLUDED.atualizado_em`,
        [turma.id, alvo, valor.toFixed(2), now()],
      );
    }
    if (destaque) {
      await execute(`UPDATE "CartaVotacao" SET destaque_aluno_id = $2 WHERE id = $1`, [votacaoId, destaque.id]);
    }
    return { turma, destaque, data: chaveDiaFromIso(v.data) };
  });
  if (!fechada) return;

  await registrarHistorico(fechada.turma, "VOTACAO");
  if (fechada.destaque) {
    const usuarioId = await usuarioIdDoAluno(fechada.destaque.id);
    if (usuarioId) {
      await criarNotificacao(
        usuarioId,
        "Você foi o destaque!",
        `Seus colegas de ${fechada.turma.nome} te deram a maior nota do treino.`,
        "CARTA_DESTAQUE",
        "/minha-carta",
      ).catch(() => undefined);
    }
  }
}

async function presentesDaChamada(chamadaId: string) {
  return query<{ aluno_id: string; nome: string; sobrenome: string | null; numero_camisa: number | null }>(
    `SELECT a.id AS aluno_id, a.nome, a.sobrenome, m.numero_camisa
     FROM "ChamadaPresenca" p
     JOIN "ChamadaTreino" c ON c.id = p.chamada_id
     JOIN "Aluno" a ON a.id = p.aluno_id
     JOIN "MatriculaTurma" m ON m.aluno_id = a.id AND m.turma_id = c.turma_id AND m.afastado = false
     WHERE p.chamada_id = $1 AND p.presente = true
     ORDER BY a.nome`,
    [chamadaId],
  );
}

export async function abrirVotacao(turmaId: string, professorId: string, data: string) {
  const turma = await turmaDoProfessor(turmaId, professorId);
  const chamada = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "ChamadaTreino" WHERE turma_id = $1 AND data = $2`,
    [turma.id, data],
  );
  if (!chamada) throw new AppError(400, "SEM_CHAMADA", "Salve a chamada deste dia antes de abrir a votação");
  const existente = await queryMaybeOne<{ id: string }>(`SELECT id FROM "CartaVotacao" WHERE chamada_id = $1`, [chamada.id]);
  if (existente) throw new AppError(409, "VOTACAO_EXISTE", "Já existe uma votação para este dia");

  const presentes = await presentesDaChamada(chamada.id);
  if (presentes.length < CARTA_REGRAS.votosMinimos + 1) {
    throw new AppError(
      400,
      "POUCOS_PRESENTES",
      `A votação precisa de pelo menos ${CARTA_REGRAS.votosMinimos + 1} alunos presentes`,
    );
  }

  const id = generateId();
  const fechaEm = new Date(Date.now() + CARTA_REGRAS.votacaoHoras * 3600e3).toISOString();
  await execute(
    `INSERT INTO "CartaVotacao" (id, turma_id, chamada_id, data, fecha_em, criado_em) VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, turma.id, chamada.id, data, fechaEm, now()],
  );

  for (const p of presentes) {
    const usuarioId = await usuarioIdDoAluno(p.aluno_id);
    if (!usuarioId) continue;
    await criarNotificacao(
      usuarioId,
      "Avalie seus colegas",
      `Dê de 1 a 5 estrelas para quem treinou com você em ${turma.nome}. É anônimo.`,
      "CARTA_VOTACAO",
      `/votacao/${id}`,
    ).catch(() => undefined);
  }
  return { id, fechaEm, participantes: presentes.length };
}

export async function encerrarVotacao(turmaId: string, professorId: string, votacaoId: string) {
  await turmaDoProfessor(turmaId, professorId);
  const v = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "CartaVotacao" WHERE id = $1 AND turma_id = $2`,
    [votacaoId, turmaId],
  );
  if (!v) throw new AppError(404, "NOT_FOUND", "Votação não encontrada");
  await fecharVotacao(votacaoId);
  return { ok: true };
}

export async function listarVotacoes(turmaId: string, professorId: string) {
  await turmaDoProfessor(turmaId, professorId);
  await fecharVotacoesVencidas(turmaId);
  const rows = await query<{
    id: string; data: string | Date; fecha_em: string | Date; fechada: boolean;
    destaque: string | null; participantes: string; votantes: string;
  }>(
    `SELECT v.id, v.data, v.fecha_em, v.fechada,
            NULLIF(TRIM(CONCAT(a.nome, ' ', a.sobrenome)), '') AS destaque,
            (SELECT COUNT(*) FROM "ChamadaPresenca" p WHERE p.chamada_id = v.chamada_id AND p.presente)::text AS participantes,
            (SELECT COUNT(DISTINCT votante_id) FROM "CartaVoto" vt WHERE vt.votacao_id = v.id)::text AS votantes
     FROM "CartaVotacao" v LEFT JOIN "Aluno" a ON a.id = v.destaque_aluno_id
     WHERE v.turma_id = $1 ORDER BY v.data DESC LIMIT 12`,
    [turmaId],
  );
  return rows.map((r) => ({
    id: r.id,
    data: chaveDiaFromIso(r.data),
    fechaEm: toIsoSafe(r.fecha_em),
    fechada: r.fechada,
    destaque: r.destaque,
    participantes: Number(r.participantes),
    votantes: Number(r.votantes),
  }));
}

/* ------------------------------------------------------------ treinador */

export async function listarCartasTurma(turmaId: string, professorId: string) {
  const turma = await turmaDoProfessor(turmaId, professorId);
  await fecharVotacoesVencidas(turmaId);
  const cartas = await cartasDaTurma(turma);
  return {
    turma: { id: turma.id, nome: turma.nome, modalidade: turma.modalidade },
    opcoes: opcoes(turma),
    config: await configDaModalidade(turma.modalidade),
    cartas,
  };
}

export async function getCartaAlunoTreinador(turmaId: string, alunoId: string, professorId: string) {
  const turma = await turmaDoProfessor(turmaId, professorId);
  const [carta] = await cartasDaTurma(turma, [alunoId]);
  if (!carta) throw new AppError(404, "NOT_FOUND", "Aluno não está nesta turma");
  const ultima = await queryMaybeOne<{ observacao: string | null }>(
    `SELECT observacao FROM "CartaAvaliacao" WHERE turma_id = $1 AND aluno_id = $2 ORDER BY criado_em DESC LIMIT 1`,
    [turma.id, alunoId],
  );
  return {
    turma: { id: turma.id, nome: turma.nome, modalidade: turma.modalidade },
    config: await configDaModalidade(turma.modalidade),
    carta,
    observacao: ultima?.observacao ?? null,
    historico: await historicoDoAluno(turma.id, alunoId),
  };
}

export async function avaliarAluno(turmaId: string, alunoId: string, professorId: string, input: AvaliarCartaInput) {
  const turma = await turmaDoProfessor(turmaId, professorId);
  const cfg = await configDaModalidade(turma.modalidade);
  if (!cfg.posicoes.some((p) => p.key === input.posicao)) {
    throw new AppError(400, "POSICAO_INVALIDA", "Posição inválida para esta modalidade");
  }
  const atributos: Record<string, number> = {};
  for (const a of cfg.atributos) {
    const v = input.atributos[a.key];
    if (typeof v !== "number") throw new AppError(400, "ATRIBUTO_FALTANDO", `Informe ${a.nome}`);
    atributos[a.key] = v;
  }
  const m = await queryMaybeOne<{ id: string }>(
    `SELECT id FROM "MatriculaTurma" WHERE turma_id = $1 AND aluno_id = $2 AND afastado = false`,
    [turma.id, alunoId],
  );
  if (!m) throw new AppError(404, "NOT_FOUND", "Aluno não está nesta turma");

  const primeira = !(await queryMaybeOne(
    `SELECT 1 FROM "CartaAvaliacao" WHERE turma_id = $1 AND aluno_id = $2 LIMIT 1`,
    [turma.id, alunoId],
  ));
  await execute(
    `INSERT INTO "CartaAvaliacao" (id, turma_id, aluno_id, posicao, atributos, observacao, criado_em)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [generateId(), turma.id, alunoId, input.posicao, JSON.stringify(atributos), input.observacao?.trim() || null, now()],
  );
  await registrarHistorico(turma, "AVALIACAO", [alunoId]);

  const usuarioId = await usuarioIdDoAluno(alunoId);
  if (usuarioId) {
    await criarNotificacao(
      usuarioId,
      primeira ? "Sua carta chegou!" : "Sua carta foi atualizada",
      primeira
        ? `O treinador de ${turma.nome} avaliou você. Veja seus atributos.`
        : `O treinador de ${turma.nome} fez uma nova avaliação.`,
      "CARTA_AVALIACAO",
      "/minha-carta",
    ).catch(() => undefined);
  }
  return getCartaAlunoTreinador(turma.id, alunoId, professorId);
}

export async function atualizarOpcoes(
  turmaId: string,
  professorId: string,
  input: { cartaRanking?: boolean; cartaGeralVisivel?: boolean },
) {
  const turma = await turmaDoProfessor(turmaId, professorId);
  await execute(
    `UPDATE "Turma" SET carta_ranking = $2, carta_geral_visivel = $3, atualizado_em = $4 WHERE id = $1`,
    [turma.id, input.cartaRanking ?? turma.carta_ranking, input.cartaGeralVisivel ?? turma.carta_geral_visivel, now()],
  );
  return { ranking: input.cartaRanking ?? turma.carta_ranking, geralVisivel: input.cartaGeralVisivel ?? turma.carta_geral_visivel };
}

/* ---------------------------------------------------------------- aluno */

/** O que o aluno pode ver da própria carta, respeitando as opções da turma. */
function cartaParaAluno(c: CartaAluno, turma: TurmaCarta) {
  if (turma.carta_geral_visivel) return c;
  return { ...c, geral: null, atributos: null, atributosTreinador: null, partes: null, variacao: Math.sign(c.variacao) };
}

export async function minhasCartas(alunoId: string) {
  const turmas = await query<TurmaCarta>(
    `SELECT ${TURMA_COLS} FROM "Turma" t JOIN "MatriculaTurma" m ON m.turma_id = t.id
     WHERE m.aluno_id = $1 AND m.afastado = false AND t.arquivada_em IS NULL
     ORDER BY m.matriculado_em`,
    [alunoId],
  );
  const out = [];
  for (const t of turmas) {
    await fecharVotacoesVencidas(t.id);
    const [c] = await cartasDaTurma(t, [alunoId]);
    if (!c) continue;
    let posicaoRanking: number | null = null;
    let totalRanking: number | null = null;
    if (t.carta_ranking && t.carta_geral_visivel && c.geral != null) {
      const todas = (await cartasDaTurma(t)).filter((x) => x.geral != null);
      totalRanking = todas.length;
      posicaoRanking = todas.filter((x) => (x.geral ?? 0) > c.geral!).length + 1;
    }
    out.push({
      turma: { id: t.id, nome: t.nome, modalidade: t.modalidade },
      opcoes: opcoes(t),
      config: await configDaModalidade(t.modalidade),
      carta: cartaParaAluno(c, t),
      ranking: posicaoRanking ? { posicao: posicaoRanking, total: totalRanking } : null,
      historico: t.carta_geral_visivel ? await historicoDoAluno(t.id, alunoId) : [],
    });
  }
  return { cartas: out, votacoesPendentes: await votacoesPendentes(alunoId) };
}

async function votacoesPendentes(alunoId: string) {
  const rows = await query<{ id: string; data: string | Date; fecha_em: string | Date; turma_nome: string; turma_id: string }>(
    `SELECT v.id, v.data, v.fecha_em, t.nome AS turma_nome, t.id AS turma_id
     FROM "CartaVotacao" v
     JOIN "Turma" t ON t.id = v.turma_id
     JOIN "ChamadaPresenca" p ON p.chamada_id = v.chamada_id AND p.aluno_id = $1 AND p.presente = true
     JOIN "MatriculaTurma" m ON m.turma_id = t.id AND m.aluno_id = $1 AND m.afastado = false
     WHERE v.fechada = false AND v.fecha_em > $2
       AND NOT EXISTS (SELECT 1 FROM "CartaVoto" vt WHERE vt.votacao_id = v.id AND vt.votante_id = $1)
     ORDER BY v.fecha_em`,
    [alunoId, now()],
  );
  return rows.map((r) => ({
    id: r.id,
    data: chaveDiaFromIso(r.data),
    fechaEm: toIsoSafe(r.fecha_em),
    turmaId: r.turma_id,
    turmaNome: r.turma_nome,
  }));
}

export async function rankingTurma(turmaId: string, alunoId: string) {
  const turma = await turmaDoAluno(turmaId, alunoId);
  if (!turma.carta_ranking || !turma.carta_geral_visivel) {
    throw new AppError(403, "RANKING_OCULTO", "O treinador deixou o ranking desta turma oculto");
  }
  await fecharVotacoesVencidas(turmaId);
  const cartas = (await cartasDaTurma(turma))
    .filter((c) => c.geral != null)
    .sort((a, b) => (b.geral ?? 0) - (a.geral ?? 0) || a.nome.localeCompare(b.nome));
  return {
    turma: { id: turma.id, nome: turma.nome, modalidade: turma.modalidade },
    ranking: cartas.map((c) => ({
      alunoId: c.alunoId,
      nome: c.nome,
      numeroCamisa: c.numeroCamisa,
      posicao: c.posicao,
      geral: c.geral,
      tier: c.tier,
      variacao: c.variacao,
      eu: c.alunoId === alunoId,
    })),
  };
}

async function votacaoDoAluno(votacaoId: string, alunoId: string) {
  const v = await queryMaybeOne<{ id: string; turma_id: string; chamada_id: string; data: string | Date; fecha_em: string | Date; fechada: boolean; turma_nome: string }>(
    `SELECT v.id, v.turma_id, v.chamada_id, v.data, v.fecha_em, v.fechada, t.nome AS turma_nome
     FROM "CartaVotacao" v JOIN "Turma" t ON t.id = v.turma_id WHERE v.id = $1`,
    [votacaoId],
  );
  if (!v) throw new AppError(404, "NOT_FOUND", "Votação não encontrada");
  const presentes = await presentesDaChamada(v.chamada_id);
  if (!presentes.some((p) => p.aluno_id === alunoId)) {
    throw new AppError(403, "FORA_DA_VOTACAO", "Só vota quem esteve presente neste treino");
  }
  return { v, presentes };
}

export async function getVotacao(votacaoId: string, alunoId: string) {
  await fecharVotacoesVencidas();
  const { v, presentes } = await votacaoDoAluno(votacaoId, alunoId);
  const meus = await query<{ alvo_id: string; estrelas: number }>(
    `SELECT alvo_id, estrelas FROM "CartaVoto" WHERE votacao_id = $1 AND votante_id = $2`,
    [v.id, alunoId],
  );
  const mapa = new Map(meus.map((m) => [m.alvo_id, m.estrelas]));
  return {
    id: v.id,
    turmaNome: v.turma_nome,
    data: chaveDiaFromIso(v.data),
    fechaEm: toIsoSafe(v.fecha_em),
    aberta: !v.fechada && new Date(v.fecha_em).getTime() > Date.now(),
    jaVotou: meus.length > 0,
    colegas: presentes
      .filter((p) => p.aluno_id !== alunoId)
      .map((p) => ({
        alunoId: p.aluno_id,
        nome: [p.nome, p.sobrenome].filter(Boolean).join(" "),
        numeroCamisa: p.numero_camisa,
        minhaNota: mapa.get(p.aluno_id) ?? null,
      })),
  };
}

export async function votar(votacaoId: string, alunoId: string, input: VotarCartaInput) {
  const { v, presentes } = await votacaoDoAluno(votacaoId, alunoId);
  if (v.fechada || new Date(v.fecha_em).getTime() <= Date.now()) {
    throw new AppError(400, "VOTACAO_FECHADA", "Esta votação já terminou");
  }
  const validos = new Set(presentes.map((p) => p.aluno_id));
  validos.delete(alunoId);
  await withTransaction(async () => {
    for (const voto of input.votos) {
      if (!validos.has(voto.alunoId)) continue;
      await execute(
        `INSERT INTO "CartaVoto" (votacao_id, votante_id, alvo_id, estrelas, criado_em) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (votacao_id, votante_id, alvo_id) DO UPDATE SET estrelas = EXCLUDED.estrelas, criado_em = EXCLUDED.criado_em`,
        [v.id, alunoId, voto.alunoId, voto.estrelas, now()],
      );
    }
  });
  return getVotacao(votacaoId, alunoId);
}
