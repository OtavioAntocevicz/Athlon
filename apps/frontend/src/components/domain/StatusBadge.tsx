import { cn } from "@/lib/cn";
import type { StatusMensalidade } from "@athlon/shared-types";

const config: Record<StatusMensalidade, { label: string; className: string; dot: string }> = {
  PENDENTE: { label: "Pendente", className: "bg-[#FBEFC8] text-[#6A4E00]", dot: "bg-[#C99A00]" },
  EM_ANALISE: { label: "Em análise", className: "bg-[#DCE6F6] text-[#1D4E96]", dot: "bg-info" },
  PAGO: { label: "Pago", className: "bg-[#DDEEE3] text-[#1D5E39]", dot: "bg-success" },
  RECUSADO: { label: "Recusado", className: "bg-[#F7DDD9] text-[#9B2A1F]", dot: "bg-destructive" },
  ATRASADO: { label: "Atrasado", className: "bg-[#F7DDD9] text-[#9B2A1F]", dot: "bg-destructive" },
};

export function StatusBadge({ status, className }: { status: StatusMensalidade; className?: string }) {
  const c = config[status] ?? config.PENDENTE;
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold",
        c.className,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", c.dot)} aria-hidden />
      {c.label}
    </span>
  );
}
