import { cn } from "@/lib/cn";
import type { StatusMensalidade } from "@athlon/shared-types";

function dotClass(status: StatusMensalidade): string {
  if (status === "PAGO") return "bg-success";
  if (status === "ATRASADO" || status === "RECUSADO") return "bg-destructive";
  if (status === "EM_ANALISE") return "bg-info";
  return "bg-[#C99A00]";
}

export function StatusDot({ status }: { status: StatusMensalidade }) {
  return (
    <span
      className={cn("h-2.5 w-2.5 shrink-0 rounded-full", dotClass(status))}
      title={status}
    />
  );
}
