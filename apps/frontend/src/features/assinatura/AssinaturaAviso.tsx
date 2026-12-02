import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronRight, Wallet } from "lucide-react";
import type { MinhaAssinatura } from "@athlon/shared-types";
import { api } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

const DIAS_AVISO = 5;

/** Faixa no início do professor quando a assinatura pede ação. Some quando está em dia. */
export function AssinaturaAviso() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ["assinatura"],
    queryFn: () => api<MinhaAssinatura>("/assinatura"),
    staleTime: 5 * 60 * 1000,
  });
  if (!data?.configurada) return null;

  const abertas = data.pagamentos
    .filter((p) => ["ATRASADO", "RECUSADO", "PENDENTE"].includes(p.status))
    .sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)));
  const foco = abertas[0];
  if (!foco) return null;

  const atrasada = foco.status === "ATRASADO" || foco.status === "RECUSADO";
  const diasParaVencer = foco.vencimento
    ? Math.ceil((new Date(foco.vencimento).getTime() - Date.now()) / 86_400_000)
    : Infinity;
  if (!atrasada && diasParaVencer > DIAS_AVISO) return null;

  const Icon = atrasada ? AlertTriangle : Wallet;
  return (
    <button
      type="button"
      onClick={() => navigate("/assinatura")}
      className={cn(
        "mt-3 flex w-full items-center gap-3 rounded-xl p-4 text-left",
        atrasada ? "bg-[#F7DDD9] text-[#9B2A1F]" : "bg-[#FBEFC8] text-[#5A4200]",
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">
          {atrasada ? "Assinatura do ATHLON em atraso" : "Sua assinatura do ATHLON vence em breve"}
        </span>
        <span className="block text-[13px]">
          {formatCurrency(foco.valorCentavos)}
          {foco.vencimento ? `, vencimento ${formatDate(foco.vencimento)}` : ""}
          {atrasada ? `. Com ${data.mesesParaBloqueio} meses em atraso o acesso é bloqueado.` : ""}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
    </button>
  );
}
