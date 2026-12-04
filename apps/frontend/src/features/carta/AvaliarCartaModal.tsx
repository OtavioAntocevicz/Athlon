import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ajustePresenca, calcularCarta, tierDaCarta, valorAtributo } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { CartaFut } from "@/components/domain/CartaFut";
import type { CartaDetalhe } from "./types";

const sinal = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Treinador avalia os atributos do aluno. A prévia já soma colegas e presença. */
export function AvaliarCartaModal({
  turmaId,
  alunoId,
  onClose,
}: {
  turmaId: string;
  alunoId: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [posicao, setPosicao] = useState("");
  const [attrs, setAttrs] = useState<Record<string, number>>({});
  const [obs, setObs] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["carta-aluno", turmaId, alunoId],
    queryFn: () => api<CartaDetalhe>(`/turmas/${turmaId}/cartas/${alunoId}`),
    enabled: !!alunoId,
  });

  useEffect(() => {
    if (!data) return;
    setPosicao(data.carta.posicao.key);
    const base: Record<string, number> = {};
    for (const a of data.config.atributos) base[a.key] = valorAtributo(data.carta.atributosTreinador, a.key);
    setAttrs(base);
    setObs(data.observacao ?? "");
  }, [data]);

  const previa = useMemo(() => {
    if (!data || !posicao) return null;
    const c = calcularCarta({
      modalidade: data.turma.modalidade,
      posicao,
      atributosTreinador: attrs,
      valorColegas: data.carta.partes?.colegas ?? null,
      presentes: data.carta.presenca.presentes,
      totalChamadas: data.carta.presenca.total,
    });
    const pos = data.config.posicoes.find((p) => p.key === posicao) ?? data.config.posicoes[0];
    const t = tierDaCarta(c.geral);
    return {
      nome: data.carta.nome,
      geral: c.geral,
      tier: { key: t.key, nome: t.nome },
      posicao: { abbr: pos.abbr, nome: pos.nome },
      atributos: c.atributos,
      variacao: data.carta.geral != null ? c.geral - data.carta.geral : 0,
    };
  }, [data, posicao, attrs]);

  const salvar = useMutation({
    mutationFn: () =>
      api(`/turmas/${turmaId}/cartas/${alunoId}/avaliacao`, {
        method: "PUT",
        body: JSON.stringify({ posicao, atributos: attrs, observacao: obs.trim() || null }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["cartas-turma", turmaId] });
      void queryClient.invalidateQueries({ queryKey: ["carta-aluno", turmaId, alunoId] });
      toast("Avaliação salva", "success");
      onClose();
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível salvar."), "error"),
  });

  return (
    <Modal open={!!alunoId} onClose={onClose} title={data ? `Avaliar ${data.carta.nome.split(" ")[0]}` : "Avaliar"} className="sm:max-w-2xl">
      {isLoading && <div className="h-80 animate-pulse rounded-xl bg-muted" />}
      {error && <p className="text-sm text-destructive">{getErrorMessage(error, "Erro ao carregar")}</p>}
      {data && previa && (
        <div className="sm:flex sm:gap-6">
          <div className="mb-4 flex shrink-0 flex-col items-center sm:mb-0">
            <CartaFut carta={previa} atributos={data.config.atributos} size="md" />
            <p className="mt-2 max-w-[13rem] text-center text-xs text-muted-foreground">
              Prévia já com colegas
              {data.carta.partes?.colegas != null ? ` (${data.carta.partes.colegas})` : " (sem votos)"} e presença (
              {sinal(ajustePresenca(data.carta.presenca.presentes, data.carta.presenca.total))})
            </p>
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <p className="mb-1.5 text-sm font-semibold text-ink">Posição</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Posição">
                {data.config.posicoes.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={posicao === p.key}
                    onClick={() => setPosicao(p.key)}
                    className={cn(
                      "h-9 rounded-full px-3.5 text-sm font-semibold transition-colors",
                      posicao === p.key ? "bg-primary text-white" : "text-ink ring-[1.5px] ring-inset ring-line hover:bg-muted/60",
                    )}
                  >
                    {p.nome}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {data.config.atributos.map((a) => (
                <div key={a.key} className="flex items-center gap-3">
                  <label htmlFor={`attr-${a.key}`} className="w-28 shrink-0 text-sm font-semibold text-ink">
                    {a.nome}
                  </label>
                  <input
                    id={`attr-${a.key}`}
                    type="range"
                    min={40}
                    max={99}
                    value={attrs[a.key] ?? 60}
                    onChange={(e) => setAttrs((m) => ({ ...m, [a.key]: Number(e.target.value) }))}
                    className="h-8 min-w-0 flex-1 accent-[#8A5A12]"
                  />
                  <span className="num w-8 text-right text-2xl leading-none text-ink">{attrs[a.key] ?? 60}</span>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                40 é quem está começando, 70 é um bom nível para a turma, 90+ é destaque de verdade.
                {data.config.atributos.some((a) => a.key === "ded") &&
                  " Dedicação é esforço, pontualidade e atenção nos treinos."}
              </p>
            </div>

            <div>
              <label htmlFor="carta-obs" className="mb-1.5 block text-sm font-semibold text-ink">
                Observação <span className="font-normal text-muted-foreground">(só você vê)</span>
              </label>
              <textarea
                id="carta-obs"
                rows={2}
                maxLength={300}
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                className="w-full rounded-xl bg-white px-3 py-2 text-sm text-ink ring-[1.5px] ring-inset ring-line focus:outline-none focus:ring-primary"
                placeholder="Ex.: melhorar a recepção de saque viagem"
              />
            </div>

            {data.carta.avaliadaEm && (
              <p className="text-xs text-muted-foreground">Última avaliação em {formatDate(data.carta.avaliadaEm)}.</p>
            )}

            <Button variant="accent" size="lg" disabled={salvar.isPending || !posicao} onClick={() => salvar.mutate()}>
              {salvar.isPending ? "Salvando..." : "Salvar avaliação"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
