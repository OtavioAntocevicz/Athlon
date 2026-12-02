import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { FileCheck, Plus, Users, Shirt, UserPlus } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency, formatRelativeTime } from "@/lib/format";
import { dataPorExtenso, saudacao } from "@/lib/greeting";
import type { DashboardProfessor } from "@athlon/shared-types";
import { AppShell } from "@/components/layout/AppShell";
import { QueryError } from "@/components/ui/query-error";
import { PageEnter } from "@/components/ui/page-enter";
import { CourtLines } from "@/components/ui/court-lines";
import { AssinaturaAviso } from "@/features/assinatura/AssinaturaAviso";
import { RowIcon, SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";

export function DashboardProfessorPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard", "professor"],
    queryFn: () => api<DashboardProfessor>("/dashboard/professor"),
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-3 pt-2">
          <div className="h-56 animate-pulse rounded-3xl bg-muted" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </AppShell>
    );
  }

  if (isError || !data) {
    return (
      <AppShell>
        <QueryError
          message={getErrorMessage(error, "Não foi possível carregar o início.")}
          onRetry={() => void refetch()}
        />
      </AppShell>
    );
  }

  const dash = data;
  const previsto = dash.recebidoMesCentavos + dash.pendenteCentavos;
  const pct = previsto > 0 ? Math.round((dash.recebidoMesCentavos / previsto) * 100) : 0;

  return (
    <AppShell>
      <PageEnter variant="fade">
        <section className="bg-wood relative overflow-hidden rounded-3xl px-5 pb-5 pt-5">
          <CourtLines variant="side" />
          <div className="relative">
            <h1 className="text-2xl font-semibold">
              {saudacao()}, {user?.nome?.split(" ")[0]}
            </h1>
            <p className="mt-0.5 text-sm text-white/80">{dataPorExtenso()}</p>
          </div>
          <div className="relative mt-5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => navigate("/turmas")}
              className="flex min-w-0 flex-col rounded-[20px] bg-white/10 p-3 text-left text-white"
            >
              <span className="num text-[42px] leading-none">{dash.totalTurmas}</span>
              <span className="text-[13px]">{dash.totalTurmas === 1 ? "turma ativa" : "turmas ativas"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/comprovantes")}
              className="flex min-w-0 flex-col rounded-[20px] bg-accent p-3 text-left text-wood-dark"
            >
              <span className="num text-[42px] leading-none">{dash.comprovantesAguardando}</span>
              <span className="text-[13px] font-semibold">para validar</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/mensalidades")}
              className="flex min-w-0 flex-col rounded-[20px] bg-white p-3 text-left text-destructive"
            >
              <span className="num text-[42px] leading-none">{dash.inadimplentes}</span>
              <span className="text-[13px] font-semibold">em atraso</span>
            </button>
          </div>
        </section>

        <AssinaturaAviso />

        <SectionTitle>Caixa do mês</SectionTitle>
        <button
          type="button"
          onClick={() => navigate("/mensalidades")}
          className="w-full rounded-xl bg-white p-4 text-left"
        >
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground">Recebido</p>
              <p className="num text-[40px] leading-none text-ink">
                {formatCurrency(dash.recebidoMesCentavos)}
              </p>
            </div>
            <p className="num text-[40px] leading-none text-accent-strong">{pct}%</p>
          </div>
          <div
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`${pct}% do previsto recebido`}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">
            {formatCurrency(dash.pendenteCentavos)} a receber, {dash.mensalidadesEmAberto}{" "}
            {dash.mensalidadesEmAberto === 1 ? "mensalidade em aberto" : "mensalidades em aberto"}
          </p>
        </button>

        <SectionTitle>Atalhos</SectionTitle>
        <SheetList>
          <SheetRow
            lead={<RowIcon icon={FileCheck} gold />}
            title="Aprovar comprovantes"
            subtitle={`${dash.comprovantesAguardando} pendente${dash.comprovantesAguardando === 1 ? "" : "s"}`}
            onClick={() => navigate("/comprovantes")}
          />
          <SheetRow
            lead={<RowIcon icon={Users} />}
            title="Ver alunos"
            subtitle={`${dash.totalAlunos} no elenco`}
            onClick={() => navigate("/alunos")}
          />
          <SheetRow
            lead={<RowIcon icon={Plus} />}
            title="Criar turma"
            subtitle="Novo horário e código de convite"
            onClick={() => navigate("/turmas/nova")}
          />
          <SheetRow
            lead={<RowIcon icon={Shirt} />}
            title="Gerir turmas"
            subtitle="Horários, valores e alunos"
            onClick={() => navigate("/turmas")}
          />
        </SheetList>

        {dash.atividadesRecentes.length > 0 && (
          <>
            <SectionTitle>Atividades recentes</SectionTitle>
            <SheetList>
              {dash.atividadesRecentes.map((a) => (
                <SheetRow
                  key={a.id}
                  lead={<RowIcon icon={a.tipo?.toLowerCase().includes("aluno") ? UserPlus : FileCheck} />}
                  title={a.titulo}
                  subtitle={a.descricao}
                  trail={
                    <span className="text-xs text-muted-foreground">{formatRelativeTime(a.criadoEm)}</span>
                  }
                />
              ))}
            </SheetList>
          </>
        )}
      </PageEnter>
    </AppShell>
  );
}

