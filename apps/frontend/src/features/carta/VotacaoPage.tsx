import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Star } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/ui/query-error";
import { useToast } from "@/components/ui/toast";
import type { Votacao } from "./types";

const ROTULO = ["", "Fraco", "Abaixo", "Bom", "Muito bom", "Craque"];

function Estrelas({
  nome,
  valor,
  onChange,
  disabled,
}: {
  nome: string;
  valor: number | undefined;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className="flex items-center gap-0.5"
      role="radiogroup"
      aria-label={`Nota para ${nome}`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}, ${ROTULO[n]}`}
          disabled={disabled}
          onClick={() => onChange(n)}
          className="flex h-11 w-9 items-center justify-center disabled:opacity-60"
        >
          <Star
            className={cn(
              "h-7 w-7 transition-colors",
              valor && n <= valor ? "text-accent" : "text-line",
            )}
            fill={valor && n <= valor ? "currentColor" : "none"}
            strokeWidth={1.8}
          />
        </button>
      ))}
    </div>
  );
}

export function VotacaoPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [notas, setNotas] = useState<Record<string, number>>({});

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["votacao", id],
    queryFn: () => api<Votacao>(`/carta/votacoes/${id}`),
  });

  useEffect(() => {
    if (!data) return;
    const m: Record<string, number> = {};
    for (const c of data.colegas) if (c.minhaNota) m[c.alunoId] = c.minhaNota;
    setNotas(m);
  }, [data]);

  const enviar = useMutation({
    mutationFn: () =>
      api<Votacao>(`/carta/votacoes/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          votos: Object.entries(notas).map(([alunoId, estrelas]) => ({
            alunoId,
            estrelas,
          })),
        }),
      }),
    onSuccess: (d) => {
      queryClient.setQueryData(["votacao", id], d);
      void queryClient.invalidateQueries({ queryKey: ["minha-carta"] });
      toast("Votos enviados. Obrigado!", "success");
      navigate("/minha-carta");
    },
    onError: (e) =>
      toast(getErrorMessage(e, "Não foi possível enviar."), "error"),
  });

  const total = data?.colegas.length ?? 0;
  const feitos = Object.keys(notas).length;

  return (
    <AppShell>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <PageHeader
        title="Avaliar colegas"
        subtitle={
          data
            ? `Treino de ${formatDate(data.data)}, ${data.turmaNome}`
            : undefined
        }
      />

      {isLoading && <div className="h-60 animate-pulse rounded-xl bg-muted" />}
      {isError && (
        <QueryError
          message={getErrorMessage(error, "Não foi possível abrir a votação.")}
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          <div className="rounded-xl bg-[#FBEFC8] px-4 py-3 text-sm text-[#5A4200]">
            Dê de 1 a 5 estrelas para como cada um jogou neste treino.{" "}
            <b>Ninguém vê o seu voto</b>, nem o treinador. A nota dos colegas
            vale 40% da carta.
          </div>

          {!data.aberta && (
            <p className="mt-3 rounded-xl bg-white px-4 py-4 text-sm text-muted-foreground">
              Esta votação já terminou
              {data.jaVotou ? ". Seus votos foram contados." : "."}
            </p>
          )}

          <ul className="mt-3 divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
            {data.colegas.map((c) => (
              <li
                key={c.alunoId}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:px-4"
              >
                <span className="num w-8 shrink-0 text-center text-2xl leading-none text-primary">
                  {c.numeroCamisa ?? "-"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">
                    {c.nome}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {notas[c.alunoId] ? ROTULO[notas[c.alunoId]] : "Sem nota"}
                  </span>
                </span>
                <div className="w-full pl-11 sm:w-auto sm:pl-0">
                  <Estrelas
                    nome={c.nome}
                    valor={notas[c.alunoId]}
                    disabled={!data.aberta}
                    onChange={(n) =>
                      setNotas((m) => ({ ...m, [c.alunoId]: n }))
                    }
                  />
                </div>
              </li>
            ))}
          </ul>

          {data.aberta && (
            <>
              <Button
                variant="accent"
                size="lg"
                className="mt-4"
                disabled={feitos === 0 || enviar.isPending}
                onClick={() => enviar.mutate()}
              >
                {enviar.isPending
                  ? "Enviando..."
                  : data.jaVotou
                    ? "Atualizar votos"
                    : `Enviar votos (${feitos} de ${total})`}
              </Button>
              {data.fechaEm && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Aberta até {formatDateTime(data.fechaEm)}
                </p>
              )}
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
