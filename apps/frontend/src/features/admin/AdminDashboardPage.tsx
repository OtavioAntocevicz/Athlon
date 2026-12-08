import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus, Users, GraduationCap, UserX, Pencil } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AdminDashboard } from "@athlon/shared-types";
import { AdminShell } from "@/components/layout/AdminShell";
import { MetricCard } from "@/components/domain/MetricCard";
import { CourtLines } from "@/components/ui/court-lines";
import { AdminAssinaturasResumo } from "./AdminAssinaturasResumo";
import { AdminUsoResumo } from "./AdminUsoResumo";
import { RowIcon, SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";
import { dataPorExtenso, saudacao } from "@/lib/greeting";
import { QueryError } from "@/components/ui/query-error";
import { PageEnter } from "@/components/ui/page-enter";
import { useAdminAcesso } from "@/lib/admin-acesso";

export function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const acesso = useAdminAcesso();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => api<AdminDashboard>("/admin/dashboard"),
  });

  if (isLoading) {
    return (
      <AdminShell>
        <div className="space-y-3 pt-2">
          <div className="h-56 animate-pulse rounded-3xl bg-muted" />
          {[1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </AdminShell>
    );
  }

  if (isError || !data) {
    return (
      <AdminShell>
        <QueryError
          message={getErrorMessage(error, "Não foi possível carregar o painel.")}
          onRetry={() => void refetch()}
        />
      </AdminShell>
    );
  }

  const dash = data;
  const totalProfessores = dash.professores.length;
  const inativos = totalProfessores - dash.professoresAtivos;

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <div className="lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
          <div>
            <section className="bg-wood relative overflow-hidden rounded-3xl px-5 pb-5 pt-5">
              <CourtLines variant="side" />
              <div className="relative">
                <h1 className="text-2xl font-semibold">
                  {saudacao()}, {user?.nome?.split(" ")[0]}
                </h1>
                <p className="mt-0.5 text-sm text-white/80">Resumo da plataforma, {dataPorExtenso().toLowerCase()}</p>
              </div>
              <div className="relative mt-5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/admin/professores")}
                  className="flex min-w-0 flex-col rounded-[20px] bg-white/10 p-3 text-left text-white"
                >
                  <span className="num text-[42px] leading-none">{dash.professoresAtivos}</span>
                  <span className="text-[13px]">
                    {dash.professoresAtivos === 1 ? "treinador ativo" : "treinadores ativos"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/admin/alunos")}
                  className="flex min-w-0 flex-col rounded-[20px] bg-accent p-3 text-left text-wood-dark"
                >
                  <span className="num text-[42px] leading-none">{dash.totalAlunos}</span>
                  <span className="text-[13px] font-semibold">alunos matriculados</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/admin/alunos")}
                  className={`flex min-w-0 flex-col rounded-[20px] bg-white p-3 text-left ${
                    dash.alunosSemTurma ? "text-destructive" : "text-ink"
                  }`}
                >
                  <span className="num text-[42px] leading-none">{dash.alunosSemTurma}</span>
                  <span className="text-[13px] font-semibold">sem turma</span>
                </button>
              </div>
            </section>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <MetricCard title="Turmas" value={String(dash.totalTurmas)} icon={GraduationCap} />
              <MetricCard
                title="Treinadores inativos"
                value={String(inativos)}
                icon={UserX}
                accent={inativos > 0 ? "warning" : "default"}
              />
            </div>

            {acesso.pode("ASSINATURAS") && <AdminAssinaturasResumo />}
            {acesso.pode("USO") && <AdminUsoResumo />}
          </div>

          <div>
            <SectionTitle>Atalhos</SectionTitle>
            <SheetList>
              {acesso.pode("TREINADORES") && (
                <SheetRow
                  lead={<RowIcon icon={Plus} gold />}
                  title="Novo treinador"
                  subtitle="Criar acesso de treinador"
                  onClick={() => navigate("/admin/professores/novo")}
                />
              )}
              <SheetRow
                lead={<RowIcon icon={GraduationCap} />}
                title="Ver treinadores"
                subtitle={`${totalProfessores} ${totalProfessores === 1 ? "cadastrado" : "cadastrados"}`}
                onClick={() => navigate("/admin/professores")}
              />
              <SheetRow
                lead={<RowIcon icon={Users} />}
                title="Ver alunos"
                subtitle={`${dash.totalAlunos} matriculado${dash.totalAlunos === 1 ? "" : "s"}${
                  dash.alunosSemTurma > 0 ? `, ${dash.alunosSemTurma} sem turma` : ""
                }`}
                onClick={() => navigate("/admin/alunos")}
              />
              <SheetRow
                lead={<RowIcon icon={Pencil} />}
                title="Edição de turmas"
                subtitle="Matricular, trocar e desbloquear"
                onClick={() => navigate("/admin/edicao")}
              />
            </SheetList>
          </div>
        </div>
      </PageEnter>
    </AdminShell>
  );
}
