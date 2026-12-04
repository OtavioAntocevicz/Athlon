import type { PontoHistorico } from "./types";

/** Linha simples da evolução do geral. */
export function Evolucao({ pontos }: { pontos: PontoHistorico[] }) {
  if (pontos.length < 2) {
    return (
      <p className="rounded-xl bg-white px-4 py-4 text-sm text-muted-foreground">
        A evolução aparece aqui conforme sua carta mudar: nova avaliação, votação dos colegas ou presença.
      </p>
    );
  }
  const W = 320;
  const H = 96;
  const P = 12;
  const vals = pontos.map((p) => p.geral);
  const min = Math.min(...vals) - 2;
  const max = Math.max(...vals) + 2;
  const x = (i: number) => P + (i * (W - 2 * P)) / (pontos.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const d = pontos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.geral).toFixed(1)}`).join(" ");
  const ultimo = pontos[pontos.length - 1];
  const primeiro = pontos[0];
  const delta = ultimo.geral - primeiro.geral;

  return (
    <div className="rounded-xl bg-white px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-muted-foreground">Desde a primeira avaliação</span>
        <span className={delta >= 0 ? "text-sm font-bold text-success" : "text-sm font-bold text-destructive"}>
          {delta > 0 ? "+" : ""}
          {delta}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-24 w-full" role="img" aria-label={`Geral foi de ${primeiro.geral} para ${ultimo.geral}`}>
        <path d={d} fill="none" stroke="#8A5A12" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {pontos.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.geral)} r={i === pontos.length - 1 ? 4.5 : 3} fill={i === pontos.length - 1 ? "#E8B84A" : "#8A5A12"} />
        ))}
        <text x={x(pontos.length - 1)} y={y(ultimo.geral) - 9} textAnchor="end" className="fill-ink text-[13px] font-bold">
          {ultimo.geral}
        </text>
      </svg>
    </div>
  );
}
