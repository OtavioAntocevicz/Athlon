import { useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Users,
  MapPin,
  Clock,
  Wallet,
  Copy,
  Check,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/api";
import type { AdminTurmaDetalhe } from "@athlon/shared-types";
import { AdminShell } from "@/components/layout/AdminShell";
import { Card } from "@/components/ui/card";
import { CourtLines } from "@/components/ui/court-lines";
import { rotuloModalidadeNivel, semQuebrarHifen } from "@/lib/format";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageEnter } from "@/components/ui/page-enter";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate, getInitials } from "@/lib/format";
import type { StatusMensalidade } from "@athlon/shared-types";

export function AdminTurmaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "turma", id],
    queryFn: () => api<AdminTurmaDetalhe>(`/admin/turmas/${id}`),
    enabled: !!id,
  });

  const copyCodigo = async (e: MouseEvent) => {
    e.stopPropagation();
    if (!data) return;
    await navigator.clipboard.writeText(data.codigoConvite);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <AdminShell>
        <div className="space-y-3 pt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </AdminShell>
    );
  }

  if (error || !data) {
    return (
      <AdminShell>
        <p className="pt-8 text-sm text-destructive">Turma não encontrada</p>
        <Button className="mt-4" onClick={() => navigate(-1)}>
          Voltar
        </Button>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>

        <section className="bg-wood relative overflow-hidden rounded-3xl p-4 sm:p-5">
          <CourtLines variant="side" />
          <div className="relative flex items-start gap-4">
            {data.fotoUrl ? (
              <img
                src={data.fotoUrl}
                alt={data.nome}
                className="aspect-square w-20 shrink-0 rounded-[20px] object-cover ring-2 ring-accent sm:w-28"
              />
            ) : (
              <div className="num flex aspect-square w-20 shrink-0 items-center justify-center rounded-[20px] bg-wood-dark text-4xl text-accent ring-2 ring-accent sm:w-28">
                {getInitials(data.nome)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-white/75">
                {rotuloModalidadeNivel(data.modalidade, data.nivel)}
              </p>
              <h1 className="num break-words text-[28px] leading-[0.95] min-[400px]:text-[32px] sm:text-[40px]">{semQuebrarHifen(data.nome)}</h1>
              <button
                type="button"
                onClick={() => navigate(`/admin/professores/${data.professor.id}`)}
                className="mt-1 text-left text-sm text-white/85 underline-offset-2 hover:underline"
              >
                {data.professor.nome}
              </button>
            </div>
          </div>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-white/80">
              {data.totalAlunos} {data.totalAlunos === 1 ? "aluno" : "alunos"}
            </span>
            <button
              type="button"
              onClick={copyCodigo}
              className="flex h-10 items-center gap-2 rounded-full bg-white/15 pl-4 pr-3 text-white hover:bg-white/25"
              aria-label={copied ? "Código copiado" : `Copiar código de convite ${data.codigoConvite}`}
            >
              <span className="text-xs text-white/75">Convite</span>
              <span className="num text-xl tracking-wider">{data.codigoConvite}</span>
              {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </section>

        <div className="mt-4 space-y-3">
          {(data.local || data.horarioInicio) && (
            <Card className="p-4">
              <p className="mb-3 text-sm font-semibold text-primary">Treino</p>
              <div className="space-y-2.5">
                {data.local && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-primary">{data.local}</p>
                  </div>
                )}
                {data.horarioInicio && (
                  <div className="flex items-start gap-2 text-sm">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-primary">
                      {data.horarioInicio}
                      {data.horarioFim ? ` - ${data.horarioFim}` : ""}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          )}

          <Card className="p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
              <Wallet className="h-4 w-4" /> Financeiro
            </p>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-muted-foreground">Mensalidade</p>
                <p className="font-semibold text-primary">
                  {formatCurrency(data.mensalidadeCentavos)}/mês
                </p>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-muted-foreground">Vencimento</p>
                <p className="font-medium text-primary">Dia {data.diaVencimento}</p>
              </div>
              <div className="border-t border-primary/5 pt-3">
                <p className="text-xs text-muted-foreground">Criada em</p>
                <p className="mt-0.5 text-sm font-medium text-primary">
                  {formatDate(data.criadoEm)}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-primary">
            <Users className="h-5 w-5" /> Alunos ({data.alunos.length})
          </h2>
          {data.alunos.length === 0 ? (
            <Card className="p-4 text-center text-sm text-muted-foreground">
              Nenhum aluno nesta turma.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {data.alunos.map((aluno) => (
                <Card
                  key={aluno.id}
                  className="flex cursor-pointer items-center gap-3 p-3 active:scale-[0.99]"
                  onClick={() => navigate(`/admin/alunos/${aluno.id}`)}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                    {getInitials(aluno.nome)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-primary">{aluno.nome}</p>
                  </div>
                  <StatusBadge status={aluno.statusFinanceiro as StatusMensalidade} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Card>
              ))}
            </div>
          )}
        </section>
      </PageEnter>
    </AdminShell>
  );
}
