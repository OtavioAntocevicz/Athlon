import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { SectionTitle } from "@/components/ui/sheet-list";
import { useToast } from "@/components/ui/toast";
import { AvaliarCartaModal } from "./AvaliarCartaModal";
import { TIER_COR, type CartasTurma, type VotacaoResumo } from "./types";

function Opcao({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        <span className="block text-[13px] text-muted-foreground">{hint}</span>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary",
          checked ? "bg-success" : "bg-line",
        )}
      >
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
      </span>
    </label>
  );
}

/** Aba "Cartas" da turma: avaliação dos alunos, opções de visibilidade e votações. */
export function CartasTab({ turmaId }: { turmaId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [avaliando, setAvaliando] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["cartas-turma", turmaId],
    queryFn: () => api<CartasTurma>(`/turmas/${turmaId}/cartas`),
  });
  const votacoes = useQuery({
    queryKey: ["votacoes", turmaId],
    queryFn: () => api<VotacaoResumo[]>(`/turmas/${turmaId}/votacoes`),
  });

  const opcoes = useMutation({
    mutationFn: (body: { cartaRanking?: boolean; cartaGeralVisivel?: boolean }) =>
      api(`/turmas/${turmaId}/cartas/opcoes`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["cartas-turma", turmaId] }),
    onError: (e) => toast(getErrorMessage(e, "Não foi possível salvar."), "error"),
  });

  const encerrar = useMutation({
    mutationFn: (id: string) => api(`/turmas/${turmaId}/votacoes/${id}/encerrar`, { method: "POST" }),
    onSuccess: () => {
      toast("Votação encerrada e cartas atualizadas", "success");
      void queryClient.invalidateQueries({ queryKey: ["votacoes", turmaId] });
      void queryClient.invalidateQueries({ queryKey: ["cartas-turma", turmaId] });
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível encerrar."), "error"),
  });

  if (isLoading) return <div className="mt-5 h-60 animate-pulse rounded-xl bg-muted" />;
  if (error || !data) return <p className="mt-5 text-sm text-destructive">{getErrorMessage(error, "Erro ao carregar")}</p>;

  const pendentes = data.cartas.filter((c) => !c.avaliada).length;
  const ordenadas = [...data.cartas].sort((a, b) => (b.geral ?? -1) - (a.geral ?? -1) || a.nome.localeCompare(b.nome));

  return (
    <div className="mt-5">
      <div className="rounded-xl bg-wood px-4 py-3.5 text-sm text-white/90">
        A carta de cada aluno é <b className="text-accent">60% a sua avaliação</b>, 40% a nota dos colegas (votação depois
        do treino, na aba Chamada) e um ajuste pela presença dos últimos 30 dias.
      </div>

      {pendentes > 0 && (
        <p className="mt-3 rounded-xl bg-[#FBEFC8] px-4 py-3 text-sm text-[#5A4200]">
          {pendentes === 1 ? "1 aluno ainda está" : `${pendentes} alunos ainda estão`} sem carta. Toque no nome para avaliar.
        </p>
      )}

      <SectionTitle>Alunos</SectionTitle>
      {data.cartas.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-muted-foreground">Nenhum aluno na turma ainda.</p>
      ) : (
        <ul className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
          {ordenadas.map((c) => (
            <li key={c.alunoId}>
              <button
                type="button"
                onClick={() => setAvaliando(c.alunoId)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <span className="num w-8 shrink-0 text-center text-2xl leading-none text-primary">{c.numeroCamisa ?? "-"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{c.nome}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {c.avaliada
                      ? `${c.posicao.nome}, ${c.tier?.nome}${c.partes?.colegas != null ? `, colegas ${c.partes.colegas}` : ""}`
                      : "Sem avaliação"}
                  </span>
                </span>
                {c.avaliada ? (
                  <>
                    {c.variacao !== 0 && (
                      <span className={cn("text-xs font-bold", c.variacao > 0 ? "text-success" : "text-destructive")}>
                        {c.variacao > 0 ? "▲" : "▼"}
                        {Math.abs(c.variacao)}
                      </span>
                    )}
                    <span
                      className="num flex h-11 w-11 items-center justify-center rounded-[14px] text-[24px] leading-none"
                      style={{
                        background:
                          c.tier?.key === "lenda"
                            ? "linear-gradient(to top,#FFB21A,#FF5A0A 30%,#C80A0A 65%,#2A0204)"
                            : (TIER_COR[c.tier?.key ?? ""] ?? "#ECE8E3"),
                        color: c.tier?.key === "lenda" ? "#FFFFFF" : "#24160F",
                        boxShadow: c.tier?.key === "lenda" ? "0 0 10px rgba(255,90,10,.55)" : undefined,
                      }}
                    >
                      {c.geral}
                    </span>
                  </>
                ) : (
                  <span className="rounded-full bg-accent px-3 py-1.5 text-sm font-bold text-wood-dark">Avaliar</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>O que os alunos veem</SectionTitle>
      <div className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
        <Opcao
          id="carta-geral"
          label="Mostrar número e atributos"
          hint="Desligado, o aluno vê só o nível (Bronze, Prata...)."
          checked={data.opcoes.geralVisivel}
          disabled={opcoes.isPending}
          onChange={(v) => opcoes.mutate({ cartaGeralVisivel: v })}
        />
        <Opcao
          id="carta-ranking"
          label="Mostrar ranking da turma"
          hint="Bom para competir. Em turmas de crianças, avalie se vale."
          checked={data.opcoes.ranking && data.opcoes.geralVisivel}
          disabled={opcoes.isPending || !data.opcoes.geralVisivel}
          onChange={(v) => opcoes.mutate({ cartaRanking: v })}
        />
      </div>

      <SectionTitle>Votações dos colegas</SectionTitle>
      {!votacoes.data?.length ? (
        <p className="rounded-xl bg-white px-4 py-4 text-sm text-muted-foreground">
          Nenhuma votação ainda. Depois de salvar a chamada de um treino, abra a votação na aba Chamada.
        </p>
      ) : (
        <ul className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
          {votacoes.data.map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink">Treino de {formatDate(v.data)}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {v.votantes} de {v.participantes} votaram
                  {v.fechada ? (v.destaque ? `, destaque: ${v.destaque}` : ", encerrada") : ", aberta"}
                </span>
              </span>
              {!v.fechada && (
                <button
                  type="button"
                  disabled={encerrar.isPending}
                  onClick={() => encerrar.mutate(v.id)}
                  className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink ring-[1.5px] ring-inset ring-line hover:bg-muted/60"
                >
                  Encerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <AvaliarCartaModal turmaId={turmaId} alunoId={avaliando} onClose={() => setAvaliando(null)} />
    </div>
  );
}
