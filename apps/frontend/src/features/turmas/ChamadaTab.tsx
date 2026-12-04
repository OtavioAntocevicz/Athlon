import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionTitle } from "@/components/ui/sheet-list";
import { useToast } from "@/components/ui/toast";
import type { VotacaoResumo } from "@/features/carta/types";

type Chamada = {
  data: string;
  salva: boolean;
  alunos: { alunoId: string; nome: string; numeroCamisa: number | null; presente: boolean | null }[];
  historico: { data: string; presentes: number; total: number }[];
};

type Frequencia = {
  totalChamadas: number;
  alunos: { alunoId: string; presentes: number; total: number; percentual: number }[];
};

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Chamada do treino: um toque por aluno (presente / falta), salva por dia. */
export function ChamadaTab({ turmaId }: { turmaId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [data, setData] = useState(hojeLocal());
  const [marcas, setMarcas] = useState<Record<string, boolean>>({});

  const { data: chamada, isLoading, error } = useQuery({
    queryKey: ["chamada", turmaId, data],
    queryFn: () => api<Chamada>(`/turmas/${turmaId}/chamada?data=${data}`),
  });
  const { data: freq } = useQuery({
    queryKey: ["frequencia", turmaId],
    queryFn: () => api<Frequencia>(`/turmas/${turmaId}/frequencia`),
  });

  useEffect(() => {
    if (!chamada) return;
    const m: Record<string, boolean> = {};
    for (const a of chamada.alunos) if (a.presente !== null) m[a.alunoId] = a.presente;
    setMarcas(m);
  }, [chamada]);

  const salvar = useMutation({
    mutationFn: () =>
      api<Chamada>(`/turmas/${turmaId}/chamada`, {
        method: "PUT",
        body: JSON.stringify({
          data,
          presencas: Object.entries(marcas).map(([alunoId, presente]) => ({ alunoId, presente })),
        }),
      }),
    onSuccess: (d) => {
      queryClient.setQueryData(["chamada", turmaId, data], d);
      void queryClient.invalidateQueries({ queryKey: ["frequencia", turmaId] });
      toast("Chamada salva", "success");
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível salvar a chamada."), "error"),
  });

  const votacoes = useQuery({
    queryKey: ["votacoes", turmaId],
    queryFn: () => api<VotacaoResumo[]>(`/turmas/${turmaId}/votacoes`),
  });
  const votacaoDoDia = votacoes.data?.find((v) => v.data === data);
  const abrirVotacao = useMutation({
    mutationFn: () => api(`/turmas/${turmaId}/votacoes`, { method: "POST", body: JSON.stringify({ data }) }),
    onSuccess: () => {
      toast("Votação aberta. Os alunos presentes foram avisados.", "success");
      void queryClient.invalidateQueries({ queryKey: ["votacoes", turmaId] });
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível abrir a votação."), "error"),
  });

  const freqPorAluno = useMemo(
    () => new Map((freq?.alunos ?? []).map((f) => [f.alunoId, f])),
    [freq],
  );
  const presentes = Object.values(marcas).filter(Boolean).length;
  const marcados = Object.keys(marcas).length;
  const total = chamada?.alunos.length ?? 0;

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[10rem] flex-1">
          <label htmlFor="chamada-data" className="mb-1.5 block text-sm font-semibold text-ink">
            Dia do treino
          </label>
          <Input
            id="chamada-data"
            type="date"
            max={hojeLocal()}
            value={data}
            onChange={(e) => e.target.value && setData(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          onClick={() => setMarcas(Object.fromEntries((chamada?.alunos ?? []).map((a) => [a.alunoId, true])))}
          disabled={!total}
        >
          Todos presentes
        </Button>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-white px-4 py-3">
        <span className="text-sm text-muted-foreground">
          {chamada?.salva ? "Chamada salva" : "Ainda não salva"}
        </span>
        <span className="text-sm text-ink">
          <b className="num text-2xl leading-none">{presentes}</b> {presentes === 1 ? "presente" : "presentes"} de {total}
          {marcados < total && <span className="text-muted-foreground">, {total - marcados} sem marcar</span>}
        </span>
      </div>

      {isLoading && <div className="mt-3 h-40 animate-pulse rounded-xl bg-muted" />}
      {error && <p className="mt-3 text-sm text-destructive">{getErrorMessage(error, "Erro ao carregar")}</p>}

      {chamada && total === 0 && (
        <p className="mt-3 rounded-xl bg-white p-4 text-sm text-muted-foreground">
          Nenhum aluno na turma ainda.
        </p>
      )}

      {chamada && total > 0 && (
        <ul className="mt-3 divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
          {chamada.alunos.map((a) => {
            const v = marcas[a.alunoId];
            const f = freqPorAluno.get(a.alunoId);
            return (
              <li key={a.alunoId} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <span className="num w-9 shrink-0 text-center text-2xl leading-none text-primary">
                  {a.numeroCamisa ?? "-"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{a.nome}</span>
                  {f && f.total > 0 && (
                    <span className={cn("text-xs", f.percentual < 60 ? "text-[#9B2A1F]" : "text-muted-foreground")}>
                      {f.percentual}% de presença
                    </span>
                  )}
                </span>
                <div className="flex shrink-0 gap-1.5" role="group" aria-label={`Presença de ${a.nome}`}>
                  <button
                    type="button"
                    aria-pressed={v === true}
                    onClick={() => setMarcas((m) => ({ ...m, [a.alunoId]: true }))}
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full transition-colors",
                      v === true ? "bg-success text-white" : "bg-muted text-muted-foreground hover:bg-muted/70",
                    )}
                    aria-label="Presente"
                  >
                    <Check className="h-5 w-5" strokeWidth={2.6} />
                  </button>
                  <button
                    type="button"
                    aria-pressed={v === false}
                    onClick={() => setMarcas((m) => ({ ...m, [a.alunoId]: false }))}
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full transition-colors",
                      v === false ? "bg-destructive text-white" : "bg-muted text-muted-foreground hover:bg-muted/70",
                    )}
                    aria-label="Falta"
                  >
                    <X className="h-5 w-5" strokeWidth={2.6} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {total > 0 && (
        <Button
          variant="accent"
          size="lg"
          className="mt-4"
          disabled={salvar.isPending || marcados === 0}
          onClick={() => salvar.mutate()}
        >
          {salvar.isPending ? "Salvando..." : "Salvar chamada"}
        </Button>
      )}

      {chamada?.salva && total > 0 && (
        <div className="mt-4 rounded-xl bg-white px-4 py-3.5">
          <p className="text-[15px] font-semibold text-ink">Votação dos colegas</p>
          {votacaoDoDia ? (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {votacaoDoDia.fechada
                ? `Encerrada. ${votacaoDoDia.votantes} de ${votacaoDoDia.participantes} votaram${votacaoDoDia.destaque ? `, destaque: ${votacaoDoDia.destaque}` : ""}.`
                : `Aberta por 48 horas. ${votacaoDoDia.votantes} de ${votacaoDoDia.participantes} já votaram.`}
            </p>
          ) : (
            <>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Quem esteve presente dá de 1 a 5 estrelas para os colegas, de forma anônima. Vale 40% da carta.
                {(chamada.alunos.filter((a) => a.presente).length < 4) && " Precisa de pelo menos 4 presentes."}
              </p>
              <Button
                variant="outline"
                className="mt-3 w-full"
                disabled={abrirVotacao.isPending || chamada.alunos.filter((a) => a.presente).length < 4}
                onClick={() => abrirVotacao.mutate()}
              >
                {abrirVotacao.isPending ? "Abrindo..." : "Abrir votação deste treino"}
              </Button>
            </>
          )}
        </div>
      )}

      {!!chamada?.historico.length && (
        <>
          <SectionTitle>Últimas chamadas</SectionTitle>
          <div className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
            {chamada.historico.map((h) => (
              <button
                key={h.data}
                type="button"
                onClick={() => setData(h.data)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40"
              >
                <span className="text-[15px] font-semibold text-ink">{formatDate(h.data)}</span>
                <span className="text-sm text-muted-foreground">
                  <b className="text-ink">{h.presentes}</b> de {h.total} {h.total === 1 ? "presente" : "presentes"}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
