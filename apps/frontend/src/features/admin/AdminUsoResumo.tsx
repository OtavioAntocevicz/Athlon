import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { UsoInfra } from "@athlon/shared-types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { SectionTitle } from "@/components/ui/sheet-list";
import { BarraUso, formatBytes, nivelUso, porcentagem } from "./uso";
import { avaliarSaude } from "./saude";
import { sentrySiteAtivo } from "@/lib/sentry";

function Linha({ titulo, bytes, limite }: { titulo: string; bytes: number; limite: number }) {
  const pct = porcentagem(bytes, limite);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="font-semibold text-ink">{titulo}</span>
        <span className="text-muted-foreground">
          {formatBytes(bytes)} de {formatBytes(limite)}{" "}
          <b className={cn(nivelUso(pct).texto)}>({pct.toLocaleString("pt-BR")}%)</b>
        </span>
      </div>
      <BarraUso bytes={bytes} limite={limite} className="mt-1.5 h-2" />
    </div>
  );
}

/** Cartão do início do admin: banco e arquivos, com link para o detalhe. */
export function AdminUsoResumo() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ["admin", "uso"],
    queryFn: () => api<UsoInfra>("/admin/uso"),
    staleTime: 5 * 60 * 1000,
  });
  if (!data) return null;
  const alertas = data.saude
    ? avaliarSaude(data.saude, sentrySiteAtivo).filter((l) => l.nivel === "falha" || l.nivel === "atencao")
    : [];

  return (
    <>
      <SectionTitle>Uso do sistema</SectionTitle>
      <button
        type="button"
        onClick={() => navigate("/admin/uso")}
        className="flex w-full items-center gap-3 rounded-xl bg-white p-4 text-left"
      >
        <div className="min-w-0 flex-1 space-y-3">
          <Linha titulo="Banco (Railway)" bytes={data.banco.bytes} limite={data.banco.limiteBytes} />
          {data.arquivos && !data.arquivos.erro && (
            <Linha titulo="Arquivos (R2)" bytes={data.arquivos.bytes} limite={data.arquivos.limiteBytes} />
          )}
          <p className={cn("text-[13px] font-semibold", alertas.length ? "text-destructive" : "text-success")}>
            {alertas.length
              ? `Saúde: ${alertas.map((a) => a.titulo.toLowerCase()).join(", ")} ${alertas.length === 1 ? "precisa" : "precisam"} de atenção`
              : "Saúde: tudo em dia"}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </>
  );
}
