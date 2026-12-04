import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import type { ResumoAssinaturasAdmin } from "@athlon/shared-types";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";

/** O que o dono tem a receber dos professores neste mês e quem precisa de atenção. */
export function AdminAssinaturasResumo() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ["admin", "assinaturas", "resumo"],
    queryFn: () => api<ResumoAssinaturasAdmin>("/admin/assinaturas/resumo"),
  });
  if (!data) return null;

  const pct =
    data.previstoMesCentavos > 0
      ? Math.round((data.recebidoMesCentavos / data.previstoMesCentavos) * 100)
      : 0;
  const atencao = [
    ...data.emAnalise.map((p) => ({ ...p, motivo: "comprovante para validar", urgente: false })),
    ...data.atrasados
      .filter((p) => !data.emAnalise.some((e) => e.professorId === p.professorId))
      .map((p) => ({
        ...p,
        motivo: p.bloqueada
          ? `bloqueado, ${p.atrasadas} em atraso`
          : `${p.atrasadas} ${p.atrasadas === 1 ? "mensalidade atrasada" : "mensalidades atrasadas"}`,
        urgente: true,
      })),
  ];

  return (
    <>
      <SectionTitle>Assinaturas dos treinadores</SectionTitle>
      <div className="rounded-xl bg-white p-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted-foreground">Recebido neste mês</p>
            <p className="num text-[36px] leading-none text-ink">{formatCurrency(data.recebidoMesCentavos)}</p>
          </div>
          <p className="text-right text-[13px] text-muted-foreground">
            previsto
            <br />
            <b className="text-ink">{formatCurrency(data.previstoMesCentavos)}</b>
          </p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${pct}% recebido`}>
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        {data.previstoMesCentavos === 0 && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            Nenhuma cobrança neste mês. Defina o valor de cada treinador na ficha dele.
          </p>
        )}
      </div>
      {atencao.length > 0 && (
        <SheetList className="mt-3">
          {atencao.map((p) => (
            <SheetRow
              key={p.professorId + p.motivo}
              title={p.nome}
              subtitle={<span className={p.urgente ? "text-[#9B2A1F]" : "text-info"}>{p.motivo}</span>}
              onClick={() => navigate(`/admin/professores/${p.professorId}`)}
            />
          ))}
        </SheetList>
      )}
    </>
  );
}
