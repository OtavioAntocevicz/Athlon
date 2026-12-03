import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Search, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useAlunoBloqueado } from "@/lib/use-aluno-bloqueado";
import { formatCurrency, formatMes } from "@/lib/format";
import { CourtLines } from "@/components/ui/court-lines";
import { RelatorioMensal } from "./RelatorioMensal";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { FilterPills } from "@/components/domain/FilterPills";
import { MensalidadeCard } from "@/components/domain/MensalidadeCard";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageEnter } from "@/components/ui/page-enter";
import type { DashboardProfessor, MensalidadeResumo, StatusMensalidade } from "@athlon/shared-types";

const filters = [
  { value: "", label: "Todos" },
  { value: "PENDENTE", label: "Pendentes" },
  { value: "EM_ANALISE", label: "Em análise" },
  { value: "PAGO", label: "Pagos" },
  { value: "ATRASADO", label: "Atrasados" },
];

export function MensalidadesPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState("");
  const [busca, setBusca] = useState("");
  const navigate = useNavigate();
  const isProfessor = user?.perfil === "PROFESSOR";
  const { bloqueado, bloqueios } = useAlunoBloqueado();

  const { data: dash } = useQuery({
    queryKey: ["dashboard", "professor"],
    queryFn: () => api<DashboardProfessor>("/dashboard/professor"),
    enabled: isProfessor,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["mensalidades", status],
    queryFn: () => {
      const params = status ? `?status=${status}` : "";
      return api<MensalidadeResumo[]>(`/mensalidades${params}`);
    },
  });

  const filtradas = useMemo(() => {
    if (!data) return [];
    const termo = busca.trim().toLowerCase();
    if (!termo) return data;
    return data.filter((m) => {
      if (isProfessor) {
        return m.alunoNome.toLowerCase().includes(termo);
      }
      const mes = formatMes(m.mesReferencia).toLowerCase();
      const turma = (m.turmaNome ?? "").toLowerCase();
      return mes.includes(termo) || turma.includes(termo);
    });
  }, [data, busca, isProfessor]);

  return (
    <AppShell>
      <PageEnter variant="fade">
        <PageHeader
          title="Mensalidades"
          subtitle={
            isProfessor
              ? "Gestão de mensalidades e status financeiros"
              : "Suas mensalidades e pagamentos"
          }
        />

        {!isProfessor && bloqueado && (
          <Card className="mb-4 bg-[#F7DDD9] p-4">
            <p className="text-sm font-semibold text-destructive">Acesso limitado por inadimplência</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Regularize as mensalidades em atraso abaixo.
            </p>
            {bloqueios.length > 0 && (
              <ul className="mt-2 list-inside list-disc text-xs text-muted-foreground">
                {bloqueios.map((b) => (
                  <li key={b.turmaId}>{b.turmaNome}</li>
                ))}
              </ul>
            )}
            <Button
              size="sm"
              className="mt-3"
              variant="outline"
              onClick={() => setStatus("ATRASADO")}
            >
              Ver atrasadas
            </Button>
          </Card>
        )}

        {isProfessor && (
          <ResumoCaixa dash={dash} onValidar={() => navigate("/comprovantes")} />
        )}
        {isProfessor && (
          <div className="mb-6">
            <RelatorioMensal />
          </div>
        )}

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder={isProfessor ? "Buscar aluno pelo nome..." : "Buscar por mês ou turma..."}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10"
          />
        </div>

        <FilterPills options={filters} value={status} onChange={setStatus} />

        <div className="mt-4 grid grid-cols-1 gap-2.5 lg:grid-cols-2 [&>*]:min-w-0">
          {isLoading && (
            <>
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
              ))}
            </>
          )}

          {!isLoading && filtradas.length === 0 && (
            <EmptyState
              icon={Wallet}
              title="Nenhuma mensalidade"
              description={
                isProfessor
                  ? "Quando houver pagamentos das suas turmas, eles aparecerão aqui."
                  : "Entre em uma turma para ver suas mensalidades."
              }
              action={
                !isProfessor
                  ? { label: "Minhas turmas", onClick: () => navigate("/minhas-turmas") }
                  : undefined
              }
            />
          )}

          {filtradas.map((m) => (
            <MensalidadeCard
              key={m.id}
              alunoNome={m.alunoNome}
              turmaNome={m.turmaNome}
              mesReferencia={m.mesReferencia}
              valorCentavos={m.valorCentavos}
              status={m.status as StatusMensalidade}
              comprovanteEmAnalise={m.comprovanteEmAnalise}
              comprovantePreviewUrl={m.comprovantePreviewUrl}
              visaoAluno={!isProfessor}
              onClick={() => navigate(`/mensalidades/${m.id}`)}
            />
          ))}
        </div>
      </PageEnter>
    </AppShell>
  );
}

function ResumoCaixa({
  dash,
  onValidar,
}: {
  dash: DashboardProfessor | undefined;
  onValidar: () => void;
}) {
  const recebido = dash?.recebidoMesCentavos ?? 0;
  const pendente = dash?.pendenteCentavos ?? 0;
  const previsto = recebido + pendente;
  const pct = previsto > 0 ? Math.round((recebido / previsto) * 100) : 0;
  const fila = dash?.comprovantesAguardando ?? 0;
  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="bg-wood relative overflow-hidden rounded-3xl px-[18px] py-4">
        <CourtLines variant="side" />
        <div className="relative flex items-end gap-3.5">
          <span className="num text-[64px] leading-[0.85] text-accent">{pct}%</span>
          <span className="pb-1 text-sm leading-snug text-white/80">
            recebido no mês
            <br />
            <b className="text-white">{formatCurrency(recebido)}</b> de {formatCurrency(previsto)}
          </span>
        </div>
        <div
          className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-white/15"
          role="img"
          aria-label={`${pct}% recebido`}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="relative mt-2 text-[13px] text-white/75">
          {dash?.inadimplentes ?? 0} aluno{(dash?.inadimplentes ?? 0) === 1 ? "" : "s"} em atraso
        </p>
      </section>
      <button
        type="button"
        onClick={onValidar}
        className="flex items-center gap-3 rounded-3xl bg-accent px-[18px] py-4 text-left text-wood-dark sm:flex-col sm:items-start sm:justify-between"
      >
        <span className="num text-[52px] leading-none">{fila}</span>
        <span className="flex min-w-0 flex-1 items-center justify-between gap-2 self-stretch">
          <span className="text-[15px] font-semibold leading-tight">
            comprovante{fila === 1 ? "" : "s"} para validar
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </span>
      </button>
    </div>
  );
}
