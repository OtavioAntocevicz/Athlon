import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { MapPin, Wallet, AlertTriangle, Plus } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useAlunoBloqueado } from "@/lib/use-aluno-bloqueado";
import { formatCurrency, formatDate, formatDateTime, formatMes } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { MetricCard } from "@/components/domain/MetricCard";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/ui/query-error";
import type { StatusMensalidade } from "@athlon/shared-types";
import { PageEnter } from "@/components/ui/page-enter";
import { labelTipoEvento } from "@/components/domain/EventoTurma";
import { ConfirmarPresenca } from "@/components/domain/ConfirmarPresenca";
import { PixPagamento } from "@/components/domain/PixPagamento";
import { CourtLines } from "@/components/ui/court-lines";
import { SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";
import { saudacao } from "@/lib/greeting";
import { EntrarTurmaModal } from "@/features/turmas/EntrarTurmaModal";
import { MinhaCartaResumo } from "@/features/carta/MinhaCartaPage";
import type { MinhasCartas } from "@/features/carta/types";

interface DashboardAluno {
  situacaoFinanceira: {
    pagamentoId: string | null;
    mesReferencia: string | null;
    turmaNome: string | null;
    status: StatusMensalidade;
    valorCentavos: number;
    vencimento: string | null;
    chavePix: string | null;
    totalAtrasadas: number;
    totalEmAberto: number;
  };
  turmas: {
    id: string;
    nome: string;
    modalidade: string;
    horarioInicio: string | null;
    local: string | null;
  }[];
  proximoEvento: {
    id: string;
    turmaId: string;
    turmaNome: string;
    tipo: string;
    titulo: string;
    adversario: string | null;
    local: string | null;
    inicio: string;
    minhaConfirmacao?: "CONFIRMADA" | "AUSENTE" | null;
  } | null;
  bloqueiosInadimplencia: { turmaId: string; turmaNome: string }[];
}

const STATUS_MSG: Partial<Record<StatusMensalidade, string>> = {
  PENDENTE: "Aguardando pagamento até o vencimento.",
  ATRASADO: "Pagamento em atraso. Regularize o quanto antes.",
  EM_ANALISE: "Comprovante enviado - aguardando aprovação do treinador.",
  RECUSADO: "Comprovante recusado. Envie um novo comprovante.",
  PAGO: "Mensalidade quitada neste período.",
};

export function DashboardAlunoPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { bloqueado, bloqueios } = useAlunoBloqueado();
  const [entrarTurmaOpen, setEntrarTurmaOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard", "aluno"],
    queryFn: () => api<DashboardAluno>("/dashboard/aluno"),
  });

  const temTurmas = !!data?.turmas.length;
  const cartas = useQuery({
    queryKey: ["minha-carta"],
    queryFn: () => api<MinhasCartas>("/carta"),
    enabled: temTurmas && !bloqueado,
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-3 pt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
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

  const fin = data.situacaoFinanceira;
  const proximoEvento = data.proximoEvento;
  const semTurmas = data.turmas.length === 0;
  const precisaPagar =
    !semTurmas && fin.status !== "PAGO" && fin.status !== "EM_ANALISE";
  const turmasBloqueadas =
    bloqueios.length > 0
      ? bloqueios
      : data.bloqueiosInadimplencia.map((b) => ({
          turmaId: b.turmaId,
          turmaNome: b.turmaNome,
        }));

  const primeiroNome = user?.nome?.split(" ")[0] ?? "";
  const iniciais = (user?.nome ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const turmaPrincipal = data.turmas[0];

  return (
    <AppShell>
      <PageEnter variant="fade">
        <EntrarTurmaModal
          open={entrarTurmaOpen}
          onClose={() => setEntrarTurmaOpen(false)}
          onSuccess={() => {
            void queryClient.invalidateQueries({ queryKey: ["dashboard", "aluno"] });
            void queryClient.invalidateQueries({ queryKey: ["minhas-turmas"] });
          }}
        />

        <section
          aria-label="Sua carteirinha"
          className="bg-wood relative flex min-h-[200px] flex-col justify-between overflow-hidden rounded-3xl px-5 py-5"
        >
          <CourtLines variant="card" />
          <span
            aria-hidden
            className="num pointer-events-none absolute -top-1 right-4 text-[112px] leading-none text-transparent [-webkit-text-stroke:2px_rgba(232,184,74,0.5)] sm:text-[128px]"
          >
            {iniciais}
          </span>
          <div className="relative max-w-[55%]">
            <p className="w-fit text-sm text-white/80">{saudacao()},</p>
            <h1 className="w-fit truncate text-2xl font-semibold">{primeiroNome}</h1>
          </div>
          <div className="relative mt-8">
            <p className="text-[19px] font-bold leading-tight">{user?.nome}</p>
            <p className="mt-0.5 text-sm text-white/85">
              {semTurmas
                ? "Entre na sua primeira turma para começar"
                : data.turmas.length === 1
                  ? `${turmaPrincipal.nome}, ${turmaPrincipal.modalidade.toLowerCase()}`
                  : `${data.turmas.length} turmas`}
            </p>
          </div>
        </section>

        {semTurmas && (
          <div className="mt-4 rounded-3xl bg-white px-6 py-8 text-center">
            <p className="text-lg font-semibold text-ink">Nenhuma turma ainda</p>
            <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
              Peça o código de convite ao seu treinador e entre na sua primeira turma.
            </p>
            <Button
              variant="accent"
              size="lg"
              className="mx-auto mt-6 max-w-xs"
              onClick={() => setEntrarTurmaOpen(true)}
            >
              <Plus className="h-4 w-4" /> Entrar com código da turma
            </Button>
          </div>
        )}

        {!semTurmas && bloqueado && (
          <div className="mt-4 rounded-3xl bg-[#F7DDD9] p-4 text-[#9B2A1F]">
            <p className="text-sm font-semibold">Conta bloqueada por inadimplência</p>
            <p className="mt-1 text-sm">
              Seu acesso está limitado. Regularize as mensalidades em atraso e peça o desbloqueio
              ao treinador.
            </p>
            {turmasBloqueadas.length > 0 && (
              <ul className="mt-2 list-inside list-disc text-xs">
                {turmasBloqueadas.map((b) => (
                  <li key={b.turmaId}>{b.turmaNome}</li>
                ))}
              </ul>
            )}
            <Button className="mt-3 w-full" onClick={() => navigate("/mensalidades")}>
              Ir para pagamentos
            </Button>
          </div>
        )}

        {!semTurmas && !bloqueado && cartas.data && <MinhaCartaResumo data={cartas.data} />}

        {!semTurmas && (
          <>
            <section aria-label="Mensalidade" className="mt-3.5 overflow-hidden rounded-3xl bg-white">
              <div className="flex flex-col gap-2 px-[18px] pb-4 pt-[18px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[15px] font-semibold text-ink">
                    {fin.mesReferencia ? formatMes(fin.mesReferencia) : "Mensalidade"}
                  </span>
                  <StatusBadge status={fin.status} />
                </div>
                <span className="num text-[52px] leading-[0.95] text-ink">
                  {formatCurrency(fin.valorCentavos)}
                </span>
                <span className="text-sm text-muted-foreground">
                  {fin.vencimento && precisaPagar
                    ? `Vence em ${formatDate(fin.vencimento)}`
                    : STATUS_MSG[fin.status]}
                </span>
              </div>

              {precisaPagar ? (
                <div className="flex flex-col gap-3 border-t border-dashed border-line px-[18px] pb-[18px] pt-3.5">
                  {fin.chavePix && (
                    <div className="min-w-0">
                      <p className="text-[13px] text-muted-foreground">Chave Pix do treinador</p>
                      <p className="truncate text-[15px] font-semibold text-ink">{fin.chavePix}</p>
                    </div>
                  )}
                  {fin.chavePix && (
                    <PixPagamento
                      chave={fin.chavePix}
                      valorCentavos={fin.valorCentavos}
                      recebedor={null}
                      txid={fin.pagamentoId ?? undefined}
                    />
                  )}
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() =>
                      navigate(fin.pagamentoId ? `/mensalidades/${fin.pagamentoId}` : "/mensalidades")
                    }
                  >
                    {fin.status === "RECUSADO" ? "Reenviar comprovante" : "Já paguei, enviar comprovante"}
                  </Button>
                </div>
              ) : (
                <div className="border-t border-dashed border-line px-[18px] pb-[18px] pt-3.5">
                  <Button variant="secondary" size="lg" onClick={() => navigate("/mensalidades")}>
                    Ver pagamentos
                  </Button>
                </div>
              )}
            </section>

            {(fin.totalAtrasadas > 0 || fin.totalEmAberto > 1) && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <MetricCard
                  title="Em aberto"
                  value={String(fin.totalEmAberto)}
                  icon={Wallet}
                  accent={fin.totalEmAberto > 0 ? "warning" : "default"}
                />
                <MetricCard
                  title="Atrasadas"
                  value={String(fin.totalAtrasadas)}
                  icon={AlertTriangle}
                  accent={fin.totalAtrasadas > 0 ? "danger" : "default"}
                />
              </div>
            )}

            {!bloqueado && proximoEvento && (() => {
              const d = new Date(proximoEvento.inicio);
              return (
                <div className="mt-3.5 rounded-xl bg-white px-[18px] py-3.5">
                  <button
                    type="button"
                    className="flex w-full items-center gap-3.5 text-left"
                    onClick={() => navigate(`/minhas-turmas/${proximoEvento.turmaId}`)}
                  >
                    <span className="flex w-[52px] shrink-0 flex-col items-center">
                      <span className="num text-[38px] leading-[0.9] text-primary">
                        {String(d.getDate()).padStart(2, "0")}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[13px] text-muted-foreground">
                        Próximo {labelTipoEvento(proximoEvento.tipo).toLowerCase()}, {formatDateTime(proximoEvento.inicio)}
                      </span>
                      <span className="truncate text-base font-semibold text-ink">{proximoEvento.titulo}</span>
                      {proximoEvento.local && (
                        <span className="flex items-center gap-1 truncate text-[13px] text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 shrink-0" /> {proximoEvento.local}
                        </span>
                      )}
                    </span>
                  </button>
                  <ConfirmarPresenca
                    className="mt-3"
                    eventoId={proximoEvento.id}
                    atual={proximoEvento.minhaConfirmacao}
                  />
                </div>
              );
            })()}

            {!bloqueado && (
              <>
                <SectionTitle
                  action={
                    <button
                      type="button"
                      onClick={() => setEntrarTurmaOpen(true)}
                      className="text-sm font-semibold text-accent-strong"
                    >
                      Entrar em outra
                    </button>
                  }
                >
                  Minhas turmas
                </SectionTitle>
                <SheetList>
                  {data.turmas.map((t) => (
                    <SheetRow
                      key={t.id}
                      title={t.nome}
                      subtitle={[t.modalidade, t.horarioInicio, t.local].filter(Boolean).join(", ")}
                      onClick={() => navigate(`/minhas-turmas/${t.id}`)}
                    />
                  ))}
                </SheetList>
              </>
            )}
          </>
        )}
      </PageEnter>
    </AppShell>
  );
}
