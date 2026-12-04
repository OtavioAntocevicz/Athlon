import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Star, Trophy } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { SectionTitle } from "@/components/ui/sheet-list";
import { QueryError } from "@/components/ui/query-error";
import { CartaFut } from "@/components/domain/CartaFut";
import { CartaTelaCheia } from "@/components/domain/CartaTelaCheia";
import { Evolucao } from "./Evolucao";
import { RankingLista } from "./RankingLista";
import type { MinhasCartas, RankingTurma } from "./types";

export function VotacoesPendentes({ votacoes }: { votacoes: MinhasCartas["votacoesPendentes"] }) {
  const navigate = useNavigate();
  if (!votacoes.length) return null;
  return (
    <div className="space-y-2">
      {votacoes.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => navigate(`/votacao/${v.id}`)}
          className="flex w-full items-center gap-3 rounded-xl bg-accent px-4 py-3 text-left text-wood-dark"
        >
          <Star className="h-5 w-5 shrink-0" fill="currentColor" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">Avalie seus colegas</span>
            <span className="block truncate text-[13px]">
              Treino de {formatDate(v.data)}, {v.turmaNome}. É anônimo.
            </span>
          </span>
          <span className="text-sm font-bold">Votar</span>
        </button>
      ))}
    </div>
  );
}

function Parte({ titulo, peso, valor, nota }: { titulo: string; peso: string; valor: string; nota: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">
          {titulo} <span className="text-[13px] font-normal text-muted-foreground">{peso}</span>
        </span>
        <span className="block text-[13px] text-muted-foreground">{nota}</span>
      </span>
      <span className="num text-[28px] leading-none text-ink">{valor}</span>
    </div>
  );
}

export function MinhaCartaPage() {
  const [idx, setIdx] = useState("0");
  const [cheia, setCheia] = useState(false);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["minha-carta"],
    queryFn: () => api<MinhasCartas>("/carta"),
  });
  const atual = data?.cartas[Number(idx)] ?? data?.cartas[0];
  const mostraRanking = !!atual && atual.opcoes.ranking && atual.opcoes.geralVisivel;
  const ranking = useQuery({
    queryKey: ["carta-ranking", atual?.turma.id],
    queryFn: () => api<RankingTurma>(`/carta/turmas/${atual!.turma.id}/ranking`),
    enabled: mostraRanking,
  });

  return (
    <AppShell>
      <PageHeader title="Minha carta" subtitle="Treinador 60%, colegas 40% e presença nos treinos." />

      {isLoading && <div className="mx-auto h-[360px] w-60 animate-pulse rounded-3xl bg-muted" />}
      {isError && (
        <QueryError message={getErrorMessage(error, "Não foi possível carregar sua carta.")} onRetry={() => void refetch()} />
      )}

      {data && (
        <>
          <VotacoesPendentes votacoes={data.votacoesPendentes} />

          {data.cartas.length === 0 && (
            <p className="mt-3 rounded-xl bg-white px-4 py-8 text-center text-sm text-muted-foreground">
              Entre em uma turma para ganhar sua carta.
            </p>
          )}

          {data.cartas.length > 1 && (
            <SegmentedTabs
              className="mt-4"
              tabs={data.cartas.map((c, i) => ({ id: String(i), label: c.turma.nome }))}
              value={idx}
              onChange={setIdx}
            />
          )}

          {atual && (
            <>
              <div className="mt-5 flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:gap-8">
                <button
                  type="button"
                  onClick={() => setCheia(true)}
                  aria-label="Ver carta em tela cheia"
                  className="group flex flex-col items-center gap-2 rounded-3xl transition-transform active:scale-[0.98]"
                >
                  <CartaFut carta={atual.carta} atributos={atual.config.atributos} size="lg" />
                  <span className="text-xs font-semibold text-muted-foreground group-hover:text-ink">Toque para ver em tela cheia</span>
                </button>
                <CartaTelaCheia
                  carta={cheia ? atual.carta : null}
                  atributos={atual.config.atributos}
                  subtitulo={`${atual.carta.posicao.nome}, ${atual.turma.nome}`}
                  verso={{
                    posicao: atual.carta.posicao.nome,
                    turma: atual.turma.nome,
                    partes: atual.carta.partes,
                    presenca: atual.carta.presenca,
                    rodadasColegas: atual.carta.rodadasColegas,
                    historico: atual.historico.map((h) => h.geral),
                    ranking: atual.ranking,
                    avaliadaEm: atual.carta.avaliadaEm ? formatDate(atual.carta.avaliadaEm) : null,
                  }}
                  onClose={() => setCheia(false)}
                />

                <div className="w-full min-w-0 flex-1">
                  {!atual.carta.avaliada ? (
                    <p className="rounded-xl bg-white px-4 py-4 text-sm text-muted-foreground">
                      Seu treinador ainda não avaliou você nesta turma. Quando avaliar, sua carta ganha número,
                      nível e atributos.
                    </p>
                  ) : (
                    <>
                      {atual.ranking && (
                        <div className="flex items-center gap-3 rounded-xl bg-wood px-4 py-3 text-white">
                          <Trophy className="h-6 w-6 text-accent" aria-hidden />
                          <span className="flex-1 text-[15px]">
                            Você está em <b className="num text-2xl leading-none text-accent">{atual.ranking.posicao}º</b> de{" "}
                            {atual.ranking.total} na turma
                          </span>
                        </div>
                      )}

                      {atual.carta.partes ? (
                        <>
                          <SectionTitle>Como sua carta é calculada</SectionTitle>
                          <div className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
                            <Parte titulo="Treinador" peso="60%" valor={String(atual.carta.partes.treinador)} nota="Avaliação dos seus atributos" />
                            <Parte
                              titulo="Colegas"
                              peso="40%"
                              valor={atual.carta.partes.colegas == null ? "–" : String(atual.carta.partes.colegas)}
                              nota={
                                atual.carta.partes.colegas == null
                                  ? "Ainda sem votação suficiente"
                                  : `${atual.carta.rodadasColegas} ${atual.carta.rodadasColegas === 1 ? "votação" : "votações"} dos colegas`
                              }
                            />
                            <Parte
                              titulo="Presença"
                              peso="30 dias"
                              valor={`${atual.carta.partes.presenca > 0 ? "+" : ""}${atual.carta.partes.presenca}`}
                              nota={
                                atual.carta.presenca.total
                                  ? `${atual.carta.presenca.presentes} de ${atual.carta.presenca.total} treinos`
                                  : "Sem chamadas no período"
                              }
                            />
                          </div>
                        </>
                      ) : (
                        <p className="mt-3 rounded-xl bg-white px-4 py-4 text-sm text-muted-foreground">
                          Nesta turma o treinador mostra só o nível da carta. Continue treinando para subir!
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {atual.opcoes.geralVisivel && atual.carta.avaliada && (
                <>
                  <SectionTitle>Evolução</SectionTitle>
                  <Evolucao pontos={atual.historico} />
                </>
              )}

              {mostraRanking && (
                <>
                  <SectionTitle>Ranking da turma</SectionTitle>
                  {ranking.isLoading && <div className="h-40 animate-pulse rounded-xl bg-muted" />}
                  {ranking.data && <RankingLista itens={ranking.data.ranking} />}
                </>
              )}
            </>
          )}
        </>
      )}
    </AppShell>
  );
}

export function MinhaCartaResumo({ data }: { data: MinhasCartas }) {
  const navigate = useNavigate();
  const c = data.cartas[0];
  if (!c) return null;
  return (
    <section aria-label="Minha carta" className="mt-3.5">
      <VotacoesPendentes votacoes={data.votacoesPendentes} />
      <button
        type="button"
        onClick={() => navigate("/minha-carta")}
        className={cn(
          "mt-3 flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-white px-4 py-4 text-left transition-colors hover:bg-muted/40",
        )}
      >
        <CartaFut carta={c.carta} atributos={c.config.atributos} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-muted-foreground">Minha carta, {c.turma.nome}</span>
          <span className="mt-0.5 block text-lg font-semibold leading-tight text-ink">
            {!c.carta.avaliada
              ? "Aguardando a avaliação do treinador"
              : c.ranking
                ? `${c.ranking.posicao}º de ${c.ranking.total} na turma`
                : `Nível ${c.carta.tier?.nome}`}
          </span>
          {c.carta.avaliada && c.carta.variacao !== 0 && (
            <span className={cn("mt-1 block text-sm font-semibold", c.carta.variacao > 0 ? "text-success" : "text-destructive")}>
              {c.carta.variacao > 0 ? "Subiu" : "Caiu"}
              {c.carta.geral != null ? ` ${Math.abs(c.carta.variacao)}` : ""} na última atualização
            </span>
          )}
          <span className="mt-3 inline-flex h-9 items-center rounded-full bg-muted px-4 text-sm font-semibold text-ink">
            Ver carta
          </span>
        </span>
      </button>
    </section>
  );
}
