import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Check, MapPin, Clock, CalendarDays } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency, formatDateTime, getInitials } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { CourtLines } from "@/components/ui/court-lines";
import { rotuloModalidadeNivel, semQuebrarHifen } from "@/lib/format";
import { JerseyTile } from "@/components/domain/JerseyTile";
import { ConfirmarPresenca } from "@/components/domain/ConfirmarPresenca";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { PageEnter } from "@/components/ui/page-enter";
import { eventoTipoStyles, labelTipoEvento } from "@/components/domain/EventoTurma";

interface Colega {
  nome: string;
  numeroCamisa: number | null;
  posicao: string | null;
}

interface TurmaAlunoDetail {
  id: string;
  nome: string;
  modalidade: string;
  nivel: string;
  local: string | null;
  horarioInicio: string | null;
  horarioFim: string | null;
  mensalidadeCentavos: number;
  codigoConvite: string;
  diaVencimento: number;
  fotoUrl?: string | null;
  numeroCamisa: number | null;
  posicao: string | null;
  bloqueadoInadimplencia: boolean;
  alunos: Colega[];
}

interface EventoTurmaItem {
  id: string;
  tipo: string;
  titulo: string;
  adversario: string | null;
  descricao: string | null;
  local: string | null;
  inicio: string;
  minhaConfirmacao?: "CONFIRMADA" | "AUSENTE" | null;
}

export function TurmaAlunoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [camisa, setCamisa] = useState("");
  const [posicao, setPosicao] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveOk, setSaveOk] = useState(false);

  const {
    data: turma,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["minha-turma", id],
    queryFn: () => api<TurmaAlunoDetail>(`/alunos/minhas-turmas/${id}`),
    enabled: !!id,
  });

  const { data: eventos } = useQuery({
    queryKey: ["minha-turma", id, "eventos"],
    queryFn: () => api<EventoTurmaItem[]>(`/alunos/minhas-turmas/${id}/eventos`),
    enabled: !!id,
  });

  const salvarMutation = useMutation({
    mutationFn: () =>
      api(`/alunos/minhas-turmas/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          numeroCamisa: camisa.trim() ? parseInt(camisa, 10) : null,
          posicao: posicao.trim() || null,
        }),
      }),
    onSuccess: () => {
      setSaveError("");
      setSaveOk(true);
      queryClient.invalidateQueries({ queryKey: ["minha-turma", id] });
      queryClient.invalidateQueries({ queryKey: ["minhas-turmas"] });
      setTimeout(() => setSaveOk(false), 2000);
    },
    onError: (e: Error) => setSaveError(e.message),
  });

  useEffect(() => {
    if (!turma) return;
    setCamisa(turma.numeroCamisa != null ? String(turma.numeroCamisa) : "");
    setPosicao(turma.posicao ?? "");
  }, [turma]);

  if (isLoading) {
    return (
      <AppShell>
        <div className="mt-4 h-40 animate-pulse rounded-xl bg-muted" />
      </AppShell>
    );
  }

  if (isError || !turma) {
    return (
      <AppShell>
        <QueryError
          message={getErrorMessage(error, "Não foi possível carregar a turma.")}
          onRetry={() => void refetch()}
        />
      </AppShell>
    );
  }

  const copyCodigo = async () => {
    await navigator.clipboard.writeText(turma.codigoConvite);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppShell>
      <PageEnter variant="fade">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      {turma.bloqueadoInadimplencia && (
        <Card className="mb-4 bg-[#F7DDD9] p-4">
          <p className="text-sm font-semibold text-destructive">Acesso restrito por inadimplência</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Regularize sua mensalidade da turma <strong>{turma.nome}</strong> e solicite seu
            desbloqueio ao professor.
          </p>
        </Card>
      )}

      <section className="bg-wood relative overflow-hidden rounded-3xl p-4 sm:p-5">
        <CourtLines variant="side" />
        <div className="relative flex items-start gap-4">
          {turma.fotoUrl ? (
            <img
              src={turma.fotoUrl}
              alt={turma.nome}
              className="aspect-square w-20 shrink-0 rounded-[20px] object-cover ring-2 ring-accent sm:w-28"
            />
          ) : (
            <div className="num flex aspect-square w-20 shrink-0 items-center justify-center rounded-[20px] bg-wood-dark text-4xl text-accent ring-2 ring-accent sm:w-28">
              {getInitials(turma.nome)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/75">
              {rotuloModalidadeNivel(turma.modalidade, turma.nivel)}
            </p>
            <h1 className="num break-words text-[28px] leading-[0.95] min-[400px]:text-[32px] sm:text-[44px]">{semQuebrarHifen(turma.nome)}</h1>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-white/80">
            {turma.alunos.length} {turma.alunos.length === 1 ? "atleta" : "atletas"} no elenco
          </span>
          <button
            type="button"
            onClick={copyCodigo}
            className="flex h-10 items-center gap-2 rounded-full bg-white/15 pl-4 pr-3 text-white hover:bg-white/25"
            aria-label={copied ? "Código copiado" : `Copiar código de convite ${turma.codigoConvite}`}
          >
            <span className="text-xs text-white/75">Convite</span>
            <span className="num text-xl tracking-wider">{turma.codigoConvite}</span>
            {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </section>

      <div className="mt-4 space-y-3">
        {(turma.local || turma.horarioInicio) && (
          <Card className="p-4">
            <p className="mb-3 text-sm font-semibold text-primary">Treino</p>
            <div className="space-y-2.5">
              {turma.local && (
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-primary">{turma.local}</p>
                </div>
              )}
              {turma.horarioInicio && (
                <div className="flex items-start gap-2 text-sm">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-primary">
                    {turma.horarioInicio}
                    {turma.horarioFim ? ` - ${turma.horarioFim}` : ""}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}

        <Card className="p-4">
          <p className="mb-2 text-sm font-semibold text-primary">Mensalidade</p>
          <p className="text-sm font-medium text-primary">
            {formatCurrency(turma.mensalidadeCentavos)}/mês · venc. dia {turma.diaVencimento}
          </p>
        </Card>
      </div>

      {eventos && eventos.length > 0 && (
        <>
          <h2 className="mb-3 mt-6 flex items-center gap-2 font-bold text-primary">
            <CalendarDays className="h-5 w-5" /> Próximos eventos
          </h2>
          <div className="space-y-2">
            {eventos.map((evento) => {
              const styles = eventoTipoStyles(evento.tipo);
              const Icon = styles.Icon;
              return (
                <Card key={evento.id} className={`p-4 ${styles.cardClass}`}>
                  <div className="flex items-start gap-3">
                    <div className={`rounded-lg bg-white p-2 ${styles.iconClass}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles.badgeClass}`}
                      >
                        {labelTipoEvento(evento.tipo)}
                      </span>
                      <p className="mt-1 font-semibold text-primary">{evento.titulo}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(evento.inicio)}
                      </p>
                      {evento.local && (
                        <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5" /> {evento.local}
                        </p>
                      )}
                      {evento.descricao && (
                        <p className="mt-2 text-sm text-muted-foreground">{evento.descricao}</p>
                      )}
                    </div>
                  </div>
                  <ConfirmarPresenca className="mt-3" eventoId={evento.id} atual={evento.minhaConfirmacao} />
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Card className="mt-4 space-y-3 p-4">
        <h2 className="font-semibold text-primary">Minha camisa e posição</h2>
        <p className="text-xs text-muted-foreground">
          Cada turma tem sua própria camisa e posição
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Nº camisa</label>
            <Input
              type="number"
              min={1}
              max={99}
              placeholder="Ex: 10"
              value={camisa}
              onChange={(e) => setCamisa(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Posição</label>
            <Input
              placeholder="Ex: Levantador"
              value={posicao}
              onChange={(e) => setPosicao(e.target.value)}
            />
          </div>
        </div>
        {saveError && <p className="text-sm text-destructive">{saveError}</p>}
        {saveOk && <p className="text-sm text-success">Salvo com sucesso!</p>}
        <Button
          className="w-full"
          disabled={salvarMutation.isPending}
          onClick={() => salvarMutation.mutate()}
        >
          {salvarMutation.isPending ? "Salvando..." : "Salvar"}
        </Button>
      </Card>

      <h2 className="mb-3 mt-7 text-[17px] font-semibold text-ink">
        Elenco ({turma.alunos.length})
      </h2>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {turma.alunos.map((a, i) => (
          <JerseyTile key={`${a.nome}-${i}`} nome={a.nome} numero={a.numeroCamisa} posicao={a.posicao} />
        ))}
      </div>
      </PageEnter>
    </AppShell>
  );
}
