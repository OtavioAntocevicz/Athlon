import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { api, apiUrl } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/sheet-list";
import { useToast } from "@/components/ui/toast";

type MesRelatorio = {
  mes: string;
  previstoCentavos: number;
  recebidoCentavos: number;
  emAnaliseCentavos: number;
  atrasadoCentavos: number;
  pendenteCentavos: number;
  mensalidades: number;
};

const SERIES = [
  { key: "recebidoCentavos", label: "Recebido", cor: "bg-primary" },
  { key: "emAnaliseCentavos", label: "Em análise", cor: "bg-info" },
  { key: "pendenteCentavos", label: "A vencer", cor: "bg-accent" },
  { key: "atrasadoCentavos", label: "Atrasado", cor: "bg-destructive" },
] as const;

function nomeMes(chave: string) {
  const [y, m] = chave.split("-").map(Number);
  const s = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
  return s.replace(".", "").replace(" de ", "/");
}

/** Últimos 6 meses do financeiro, em barras empilhadas, e exportação em CSV. */
export function RelatorioMensal() {
  const { toast } = useToast();
  const [baixando, setBaixando] = useState(false);
  const { data } = useQuery({
    queryKey: ["mensalidades", "relatorio"],
    queryFn: () => api<MesRelatorio[]>("/mensalidades/relatorio?meses=6"),
  });

  const baixarCsv = async () => {
    setBaixando(true);
    try {
      const res = await fetch(apiUrl("/mensalidades/exportar.csv"), { credentials: "include" });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `athlon-mensalidades-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast("Não foi possível exportar. Tente de novo.", "error");
    } finally {
      setBaixando(false);
    }
  };

  if (!data?.length) return null;
  const max = Math.max(...data.map((m) => m.previstoCentavos), 1);

  return (
    <>
      <SectionTitle
        action={
          <Button variant="outline" size="sm" onClick={() => void baixarCsv()} disabled={baixando}>
            <Download className="h-4 w-4" /> {baixando ? "Exportando..." : "Exportar CSV"}
          </Button>
        }
      >
        Últimos 6 meses
      </SectionTitle>
      <div className="rounded-xl bg-white p-4">
        <ul className="space-y-3">
          {data.map((m) => (
            <li key={m.mes} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-3">
              <span className="text-sm font-semibold capitalize text-ink">{nomeMes(m.mes)}</span>
              <span
                className="flex h-3 overflow-hidden rounded-full bg-muted"
                style={{ width: `${Math.max((m.previstoCentavos / max) * 100, 4)}%` }}
                role="img"
                aria-label={`${nomeMes(m.mes)}: recebido ${formatCurrency(m.recebidoCentavos)} de ${formatCurrency(m.previstoCentavos)}`}
              >
                {SERIES.map((s) =>
                  m[s.key] > 0 ? (
                    <span key={s.key} className={s.cor} style={{ width: `${(m[s.key] / (m.previstoCentavos || 1)) * 100}%` }} />
                  ) : null,
                )}
              </span>
              <span className="whitespace-nowrap text-right text-sm text-muted-foreground">
                <b className="text-ink">{formatCurrency(m.recebidoCentavos)}</b>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${s.cor}`} aria-hidden /> {s.label}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
