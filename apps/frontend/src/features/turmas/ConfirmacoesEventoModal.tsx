import { useQuery } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";

type Confirmacoes = {
  eventoId: string;
  titulo: string;
  alunos: { alunoId: string; nome: string; numeroCamisa: number | null; status: "CONFIRMADA" | "AUSENTE" | null }[];
};

const GRUPOS = [
  { status: "CONFIRMADA" as const, titulo: "Vão", cor: "text-success" },
  { status: "AUSENTE" as const, titulo: "Não vão", cor: "text-[#9B2A1F]" },
  { status: null, titulo: "Não responderam", cor: "text-muted-foreground" },
];

/** Lista de quem confirmou presença num amistoso ou campeonato. */
export function ConfirmacoesEventoModal({ eventoId, onClose }: { eventoId: string | null; onClose: () => void }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["confirmacoes", eventoId],
    queryFn: () => api<Confirmacoes>(`/eventos/${eventoId}/confirmacoes`),
    enabled: !!eventoId,
  });

  return (
    <Modal open={!!eventoId} onClose={onClose} title={data?.titulo ?? "Confirmações"}>
      {isLoading && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {error && <p className="text-sm text-destructive">{getErrorMessage(error, "Erro ao carregar")}</p>}
      {data && (
        <div className="space-y-4">
          {GRUPOS.map((g) => {
            const lista = data.alunos.filter((a) => a.status === g.status);
            return (
              <section key={g.titulo}>
                <h3 className={cn("mb-1.5 text-sm font-semibold", g.cor)}>
                  {g.titulo} ({lista.length})
                </h3>
                {lista.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Ninguém.</p>
                ) : (
                  <ul className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-background">
                    {lista.map((a) => (
                      <li key={a.alunoId} className="flex items-center gap-3 px-3 py-2">
                        <span className="num w-8 text-center text-xl leading-none text-primary">
                          {a.numeroCamisa ?? "-"}
                        </span>
                        <span className="min-w-0 truncate text-sm font-semibold text-ink">{a.nome}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
