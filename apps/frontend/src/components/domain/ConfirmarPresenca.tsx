import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/toast";

type Status = "CONFIRMADA" | "AUSENTE";

/** "Vou" / "Não vou" do aluno num jogo. Para o clique não abrir o card de fundo. */
export function ConfirmarPresenca({
  eventoId,
  atual,
  className,
}: {
  eventoId: string;
  atual: Status | null | undefined;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const responder = useMutation({
    mutationFn: (status: Status) =>
      api(`/eventos/${eventoId}/presenca`, { method: "POST", body: JSON.stringify({ status }) }),
    onSuccess: (_d, status) => {
      toast(status === "CONFIRMADA" ? "Presença confirmada" : "Avisamos que você não vai", "success");
      void queryClient.invalidateQueries({ queryKey: ["eventos"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "aluno"] });
      void queryClient.invalidateQueries({ queryKey: ["minha-turma"] });
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível responder."), "error"),
  });

  const botao = (status: Status, label: string, Icon: typeof Check) => {
    const ativo = atual === status;
    return (
      <button
        type="button"
        aria-pressed={ativo}
        disabled={responder.isPending}
        onClick={(e) => {
          e.stopPropagation();
          responder.mutate(status);
        }}
        className={cn(
          "inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-60",
          ativo
            ? status === "CONFIRMADA"
              ? "bg-success text-white"
              : "bg-destructive text-white"
            : "bg-muted text-ink hover:bg-muted/70",
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2.6} /> {label}
      </button>
    );
  };

  return (
    <div className={cn("flex gap-2", className)} role="group" aria-label="Você vai?">
      {botao("CONFIRMADA", "Vou", Check)}
      {botao("AUSENTE", "Não vou", X)}
    </div>
  );
}
