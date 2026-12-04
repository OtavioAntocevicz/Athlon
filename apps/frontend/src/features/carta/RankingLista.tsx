import { cn } from "@/lib/cn";
import { CartaFut } from "@/components/domain/CartaFut";
import type { RankingTurma } from "./types";
import { TIER_COR } from "./types";

type Item = RankingTurma["ranking"][number];

/** Pódio com as 3 primeiras cartas e lista do resto. */
export function RankingLista({ itens }: { itens: Item[] }) {
  if (!itens.length) {
    return <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-muted-foreground">Ninguém foi avaliado ainda.</p>;
  }
  const podio = itens.length >= 3 ? [itens[1], itens[0], itens[2]] : [];
  const resto = itens.length >= 3 ? itens.slice(3) : itens;

  return (
    <div>
      {podio.length > 0 && (
        <div className="bg-wood mb-3 flex items-end justify-center gap-1 rounded-3xl px-2 pb-4 pt-5 sm:gap-5">
          {podio.map((p) => {
            const lugar = itens.indexOf(p) + 1;
            return (
              <div key={p.alunoId} className={cn("flex flex-col items-center", lugar === 1 ? "-mt-2" : "mt-4")}>
                <CartaFut
                  carta={{ nome: p.nome, geral: p.geral, tier: p.tier, posicao: { abbr: p.posicao.abbr, nome: p.posicao.nome }, atributos: null, variacao: p.variacao }}
                  atributos={[]}
                  size="fluido"
                  className={
                    lugar === 1
                      ? "text-[7.6px] min-[400px]:text-[8.6px] sm:text-[10px]"
                      : "text-[5.4px] min-[400px]:text-[6.2px] sm:text-[7px]"
                  }
                />
                <span
                  className={cn(
                    "num mt-1.5 text-2xl leading-none",
                    lugar === 1 ? "text-accent" : "text-white/80",
                  )}
                >
                  {lugar}º{p.eu ? " (você)" : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {resto.length > 0 && (
        <ol className="divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
          {resto.map((p) => {
            const lugar = itens.indexOf(p) + 1;
            return (
              <li key={p.alunoId} className={cn("flex items-center gap-3 px-4 py-3", p.eu && "bg-accent/15")}>
                <span className="num w-7 shrink-0 text-center text-xl leading-none text-muted-foreground">{lugar}</span>
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ background: TIER_COR[p.tier?.key ?? ""] ?? "#D8D2CB" }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">
                    {p.nome}
                    {p.eu && <span className="font-normal text-muted-foreground"> (você)</span>}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {p.posicao.nome}, {p.tier?.nome}
                  </span>
                </span>
                {p.variacao !== 0 && (
                  <span className={cn("text-xs font-bold", p.variacao > 0 ? "text-success" : "text-destructive")}>
                    {p.variacao > 0 ? "▲" : "▼"}
                    {Math.abs(p.variacao)}
                  </span>
                )}
                <span className="num w-9 text-right text-[28px] leading-none text-ink">{p.geral}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Só aparece quem já foi avaliado. A seta mostra quanto a carta mudou na última atualização.
      </p>
    </div>
  );
}
