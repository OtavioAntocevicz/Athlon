import { cn } from "@/lib/cn";

/** Unidades decimais, como Railway e Cloudflare mostram (1 GB = 1000 MB). */
export function formatBytes(b: number): string {
  if (b < 1000) return `${b} B`;
  const un = ["KB", "MB", "GB", "TB"];
  let v = b / 1000;
  let i = 0;
  while (v >= 1000 && i < un.length - 1) {
    v /= 1000;
    i++;
  }
  return `${v.toLocaleString("pt-BR", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${un[i]}`;
}

/** Faixa de alerta: até 70% tranquilo, até 90% atenção, acima disso crítico. */
export function nivelUso(pct: number) {
  if (pct >= 90) return { cor: "bg-destructive", texto: "text-destructive", rotulo: "Quase cheio" };
  if (pct >= 70) return { cor: "bg-accent-strong", texto: "text-accent-strong", rotulo: "Atenção" };
  return { cor: "bg-primary", texto: "text-success", rotulo: "Tranquilo" };
}

export function porcentagem(bytes: number, limite: number) {
  if (limite <= 0) return 0;
  const p = (bytes / limite) * 100;
  return p > 0 && p < 0.1 ? 0.1 : Math.min(100, Math.round(p * 10) / 10);
}

export function BarraUso({ bytes, limite, className }: { bytes: number; limite: number; className?: string }) {
  const pct = porcentagem(bytes, limite);
  const n = nivelUso(pct);
  return (
    <div
      className={cn("h-2.5 overflow-hidden rounded-full bg-muted", className)}
      role="img"
      aria-label={`${pct.toLocaleString("pt-BR")}% usado`}
    >
      <div className={cn("h-full rounded-full", n.cor)} style={{ width: `${Math.max(pct, 1)}%` }} />
    </div>
  );
}
