import type { SaudeSistema } from "@athlon/shared-types";
import { cn } from "@/lib/cn";
import { sentrySiteAtivo } from "@/lib/sentry";
import { SectionTitle } from "@/components/ui/sheet-list";
import { avaliarSaude, type NivelSaude } from "./saude";

const COR: Record<NivelSaude, { ponto: string; texto: string }> = {
  ok: { ponto: "bg-success", texto: "text-success" },
  atencao: { ponto: "bg-accent-strong", texto: "text-accent-strong" },
  falha: { ponto: "bg-destructive", texto: "text-destructive" },
  neutro: { ponto: "bg-muted-foreground/40", texto: "text-muted-foreground" },
};

/** Tarefas automáticas, e-mails, push e Sentry: está tudo rodando? */
export function SaudeSistemaSection({ saude }: { saude: SaudeSistema }) {
  const linhas = avaliarSaude(saude, sentrySiteAtivo);
  return (
    <section>
      <SectionTitle>Saúde do sistema</SectionTitle>
      <ul className="divide-y overflow-hidden rounded-xl bg-white">
        {linhas.map((l) => (
          <li key={l.chave} className="flex gap-3 px-4 py-3.5">
            <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", COR[l.nivel].ponto)} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[15px] font-semibold text-ink">{l.titulo}</p>
                <span className={cn("shrink-0 text-[13px] font-semibold", COR[l.nivel].texto)}>{l.rotulo}</span>
              </div>
              <p className="text-[13px] leading-snug text-muted-foreground">{l.detalhe}</p>
              {l.erro && (
                <p className="mt-1 break-words rounded-md bg-muted/60 px-2 py-1 font-mono text-[11px] text-ink">{l.erro}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        A tarefa diária marca atrasos e bloqueios; a do mês gera as mensalidades no dia 1. Como a API dorme sem uso,
        elas rodam assim que alguém abre o app.
      </p>
    </section>
  );
}
