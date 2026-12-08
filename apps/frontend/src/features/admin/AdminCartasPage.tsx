import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Maximize2, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  CARTA_MAX_ATRIBUTOS,
  TIERS_CARTA,
  configModalidadeSchema,
  type ConfigModalidade,
} from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { SectionTitle } from "@/components/ui/sheet-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { QueryError } from "@/components/ui/query-error";
import { useToast } from "@/components/ui/toast";
import { CartaFut } from "@/components/domain/CartaFut";
import { CartaTelaCheia } from "@/components/domain/CartaTelaCheia";
import { useAdminAcesso } from "@/lib/admin-acesso";

type ItemConfig = {
  modalidade: string;
  nome: string;
  personalizada: boolean;
  atualizadoEm: string | null;
  turmas: number;
  config: ConfigModalidade;
  padrao: ConfigModalidade;
};

const AMOSTRA: Record<string, number> = { pedra: 62, bronze: 74, prata: 84, ouro: 93, lenda: 99 };
const VARIA = [3, -2, 1, -4, 2, 0];

const novaChave = (usadas: string[]) => {
  const letras = "abcdefghijklmnopqrstuvwxyz";
  for (;;) {
    let k = "x";
    for (let i = 0; i < 5; i++) k += letras[Math.floor(Math.random() * 26)];
    if (!usadas.includes(k)) return k;
  }
};

const copia = (c: ConfigModalidade): ConfigModalidade => JSON.parse(JSON.stringify(c));

export function AdminCartasPage() {
  const navigate = useNavigate();
  const acesso = useAdminAcesso();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [modalidade, setModalidade] = useState("VOLEI");
  const [rascunho, setRascunho] = useState<ConfigModalidade | null>(null);
  const [nivel, setNivel] = useState("ouro");
  const [cheia, setCheia] = useState(false);
  const [confirmaPadrao, setConfirmaPadrao] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-carta-config"],
    queryFn: () => api<ItemConfig[]>("/admin/carta-config"),
  });
  const item = data?.find((d) => d.modalidade === modalidade);

  useEffect(() => {
    if (item) setRascunho(copia(item.config));
  }, [item]);

  const validacao = useMemo(() => (rascunho ? configModalidadeSchema.safeParse(rascunho) : null), [rascunho]);
  const erro = validacao && !validacao.success ? validacao.error.issues[0]?.message : null;
  const alterado = !!item && !!rascunho && JSON.stringify(item.config) !== JSON.stringify(rascunho);

  const salvar = useMutation({
    mutationFn: () => api<ConfigModalidade>(`/admin/carta-config/${modalidade}`, { method: "PUT", body: JSON.stringify(rascunho) }),
    onSuccess: () => {
      toast("Carta salva. Já vale para as turmas desta modalidade.", "success");
      void queryClient.invalidateQueries({ queryKey: ["admin-carta-config"] });
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível salvar."), "error"),
  });
  const restaurar = useMutation({
    mutationFn: () => api(`/admin/carta-config/${modalidade}`, { method: "DELETE" }),
    onSuccess: () => {
      toast("Padrão restaurado", "success");
      setConfirmaPadrao(false);
      void queryClient.invalidateQueries({ queryKey: ["admin-carta-config"] });
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível restaurar."), "error"),
  });

  const muda = (fn: (c: ConfigModalidade) => void) =>
    setRascunho((r) => {
      if (!r) return r;
      const c = copia(r);
      fn(c);
      return c;
    });

  const previa = useMemo(() => {
    if (!rascunho) return null;
    const base = AMOSTRA[nivel] ?? 90;
    const t = TIERS_CARTA.find((x) => x.key === nivel) ?? TIERS_CARTA[3];
    const pos = rascunho.posicoes[0];
    return {
      nome: "Aluno Exemplo",
      geral: base,
      tier: { key: t.key, nome: t.nome },
      posicao: { abbr: pos?.abbr || "?", nome: pos?.nome || "" },
      atributos: Object.fromEntries(
        rascunho.atributos.map((a, i) => [a.key, Math.max(40, Math.min(99, base + (base >= 99 ? 0 : VARIA[i % 6])))]),
      ),
      variacao: 2,
    };
  }, [rascunho, nivel]);

  return (
    <AdminShell>
      <button
        type="button"
        onClick={() => navigate("/admin/edicao")}
        className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <PageHeader
        title="Cartas"
        subtitle="Atributos e posições da carta de cada modalidade. O treinador avalia o que estiver aqui."
      />

      {isLoading && <div className="h-80 animate-pulse rounded-xl bg-muted" />}
      {isError && <QueryError message={getErrorMessage(error, "Erro ao carregar")} onRetry={() => void refetch()} />}

      {data && (
        <SegmentedTabs
          tabs={data.map((d) => ({ id: d.modalidade, label: d.nome }))}
          value={modalidade}
          onChange={(m) => {
            if (alterado && !window.confirm("Descartar as alterações não salvas?")) return;
            setModalidade(m);
          }}
        />
      )}

      {item && rascunho && previa && (
        <div className="mt-5 lg:grid lg:grid-cols-[300px_1fr] lg:gap-8">
          {/* Prévia */}
          <div className="lg:sticky lg:top-4 lg:self-start">
            <div className="bg-wood flex flex-col items-center rounded-3xl px-4 pb-4 pt-5">
              <CartaFut carta={previa} atributos={rascunho.atributos} size="md" />
              <div className="mt-4 flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Nível da prévia">
                {TIERS_CARTA.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="radio"
                    aria-checked={nivel === t.key}
                    onClick={() => setNivel(t.key)}
                    className={cn(
                      "h-8 rounded-full px-3 text-xs font-bold transition-colors",
                      nivel === t.key ? "bg-accent text-wood-dark" : "bg-white/10 text-white hover:bg-white/20",
                    )}
                  >
                    {t.nome}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setCheia(true)}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
              >
                <Maximize2 className="h-4 w-4" /> Tela cheia
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Pedra até 69, Bronze 70 a 79, Prata 80 a 89, Ouro 90 a 98, Lenda 99.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {item.turmas} {item.turmas === 1 ? "turma usa" : "turmas usam"} esta carta.{" "}
              {item.personalizada
                ? `Personalizada${item.atualizadoEm ? ` em ${formatDate(item.atualizadoEm)}` : ""}.`
                : "Usando o padrão do sistema."}
            </p>
          </div>

          <div className="min-w-0">
            {/* Atributos */}
            <SectionTitle
              action={
                <span className="text-sm text-muted-foreground">
                  {rascunho.atributos.length} de {CARTA_MAX_ATRIBUTOS}
                </span>
              }
            >
              Atributos
            </SectionTitle>
            <ul className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
              {rascunho.atributos.map((a, i) => (
                <li key={a.key} className="flex items-center gap-2 px-3 py-2.5">
                  <div className="flex shrink-0 flex-col">
                    <button
                      type="button"
                      aria-label={`Subir ${a.nome}`}
                      disabled={i === 0}
                      onClick={() => muda((c) => ([c.atributos[i - 1], c.atributos[i]] = [c.atributos[i], c.atributos[i - 1]]))}
                      className="flex h-6 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Descer ${a.nome}`}
                      disabled={i === rascunho.atributos.length - 1}
                      onClick={() => muda((c) => ([c.atributos[i + 1], c.atributos[i]] = [c.atributos[i], c.atributos[i + 1]]))}
                      className="flex h-6 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                  <Input
                    aria-label="Sigla"
                    value={a.abbr}
                    maxLength={4}
                    onChange={(e) => muda((c) => (c.atributos[i].abbr = e.target.value.toUpperCase()))}
                    className="w-[4.5rem] shrink-0 text-center font-bold uppercase"
                  />
                  <Input
                    aria-label="Nome do atributo"
                    value={a.nome}
                    maxLength={20}
                    onChange={(e) => muda((c) => (c.atributos[i].nome = e.target.value))}
                    className="min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    aria-label={`Remover ${a.nome}`}
                    disabled={rascunho.atributos.length <= 3}
                    onClick={() =>
                      muda((c) => {
                        c.atributos.splice(i, 1);
                        for (const p of c.posicoes) delete p.pesos[a.key];
                      })
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-destructive hover:bg-destructive/5 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              className="mt-2.5 w-full"
              disabled={rascunho.atributos.length >= CARTA_MAX_ATRIBUTOS}
              onClick={() =>
                muda((c) => {
                  const key = novaChave(c.atributos.map((x) => x.key));
                  c.atributos.push({ key, abbr: "NOV", nome: "Novo atributo" });
                  for (const p of c.posicoes) p.pesos[key] = 0;
                })
              }
            >
              <Plus className="h-4 w-4" />
              {rascunho.atributos.length >= CARTA_MAX_ATRIBUTOS ? "Limite de 6 atributos" : "Adicionar atributo"}
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Quem já foi avaliado começa um atributo novo com 60, até o treinador avaliar de novo. Mudar o nome não
              perde as notas.
            </p>

            {/* Posições */}
            <SectionTitle>Posições e pesos</SectionTitle>
            <p className="-mt-1 mb-2.5 text-sm text-muted-foreground">
              O peso diz quanto cada atributo conta no número da carta naquela posição. A última posição é a usada quando
              o treinador não escolhe.
            </p>
            <div className="space-y-3">
              {rascunho.posicoes.map((p, pi) => {
                const soma = Math.round(rascunho.atributos.reduce((t, a) => t + (p.pesos[a.key] ?? 0), 0) * 100);
                return (
                  <div key={p.key} className="rounded-xl bg-white p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label="Sigla da posição"
                        value={p.abbr}
                        maxLength={4}
                        onChange={(e) => muda((c) => (c.posicoes[pi].abbr = e.target.value.toUpperCase()))}
                        className="w-[4.5rem] shrink-0 text-center font-bold uppercase"
                      />
                      <Input
                        aria-label="Nome da posição"
                        value={p.nome}
                        maxLength={20}
                        onChange={(e) => muda((c) => (c.posicoes[pi].nome = e.target.value))}
                        className="min-w-0 flex-1"
                      />
                      <button
                        type="button"
                        aria-label={`Remover ${p.nome}`}
                        disabled={rascunho.posicoes.length <= 1}
                        onClick={() => muda((c) => c.posicoes.splice(pi, 1))}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-destructive hover:bg-destructive/5 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                      {rascunho.atributos.map((a) => (
                        <label key={a.key} className="flex items-center gap-2">
                          <span className="w-10 shrink-0 text-xs font-bold text-muted-foreground">{a.abbr}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={100}
                            aria-label={`Peso de ${a.nome} em ${p.nome}`}
                            value={Math.round((p.pesos[a.key] ?? 0) * 100)}
                            onChange={(e) =>
                              muda((c) => (c.posicoes[pi].pesos[a.key] = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100))
                            }
                            className="h-10 w-full min-w-0 rounded-[12px] bg-background px-2 text-right text-sm font-semibold text-ink ring-[1.5px] ring-inset ring-line focus:outline-none focus:ring-primary"
                          />
                          <span className="text-xs text-muted-foreground">%</span>
                        </label>
                      ))}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className={cn("text-sm font-semibold", soma === 100 ? "text-success" : "text-destructive")}>
                        Total {soma}%{soma !== 100 && " (precisa dar 100%)"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          muda((c) => {
                            const n = c.atributos.length;
                            for (const a of c.atributos) c.posicoes[pi].pesos[a.key] = Math.round(1000 / n) / 1000;
                          })
                        }
                        className="text-sm font-semibold text-accent-strong hover:underline"
                      >
                        Distribuir igual
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <Button
              variant="outline"
              className="mt-2.5 w-full"
              disabled={rascunho.posicoes.length >= 8}
              onClick={() =>
                muda((c) => {
                  const key = novaChave(c.posicoes.map((x) => x.key));
                  const n = c.atributos.length;
                  c.posicoes.splice(Math.max(0, c.posicoes.length - 1), 0, {
                    key,
                    abbr: "POS",
                    nome: "Nova posição",
                    pesos: Object.fromEntries(c.atributos.map((a) => [a.key, Math.round(1000 / n) / 1000])),
                  });
                })
              }
            >
              <Plus className="h-4 w-4" /> Adicionar posição
            </Button>

            {!acesso.pode("CARTAS") ? (
              <p className="mt-6 rounded-2xl bg-white p-3 text-center text-sm text-muted-foreground">
                Só leitura: seu acesso de admin não inclui editar as cartas.
              </p>
            ) : (
            <div className="sticky bottom-[calc(env(safe-area-inset-bottom,0px)+96px)] z-10 mt-6 rounded-2xl bg-white p-3 shadow-brand-lg sm:bottom-4">
              {erro && <p className="mb-2 text-sm text-destructive">{erro}</p>}
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <Button
                  variant="outline"
                  disabled={!item.personalizada || restaurar.isPending}
                  onClick={() => setConfirmaPadrao(true)}
                  aria-label="Restaurar padrão"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="hidden sm:inline">Restaurar padrão</span>
                </Button>
                <Button variant="accent" disabled={!alterado || !!erro || salvar.isPending} onClick={() => salvar.mutate()}>
                  {salvar.isPending ? "Salvando..." : alterado ? "Salvar alterações" : "Sem alterações"}
                </Button>
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      <CartaTelaCheia
        carta={cheia ? previa : null}
        atributos={rascunho?.atributos ?? []}
        subtitulo={`Prévia, ${item?.nome ?? ""}`}
        verso={
          previa
            ? {
                posicao: previa.posicao.nome,
                turma: "Turma exemplo",
                partes: { treinador: Math.min(99, (previa.geral ?? 90) - 1), colegas: Math.min(99, (previa.geral ?? 90) + 1), presenca: 2 },
                presenca: { presentes: 9, total: 10 },
                rodadasColegas: 4,
                historico: [-9, -6, -7, -4, -2, 0].map((d) => Math.max(40, (previa.geral ?? 90) + d)),
                ranking: { posicao: 1, total: 12 },
                avaliadaEm: new Date().toLocaleDateString("pt-BR"),
              }
            : undefined
        }
        onClose={() => setCheia(false)}
      />

      <Modal open={confirmaPadrao} onClose={() => setConfirmaPadrao(false)} title="Restaurar padrão?">
        <p className="text-sm text-muted-foreground">
          A carta de {item?.nome} volta para os atributos e posições originais do sistema. As notas já dadas pelos
          treinadores continuam guardadas.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Button variant="outline" size="lg" onClick={() => setConfirmaPadrao(false)}>
            Cancelar
          </Button>
          <Button variant="primary" size="lg" disabled={restaurar.isPending} onClick={() => restaurar.mutate()}>
            Restaurar
          </Button>
        </div>
      </Modal>
    </AdminShell>
  );
}
