import { useState, useRef, type MouseEvent } from "react";
import { CourtLines } from "@/components/ui/court-lines";
import { rotuloModalidadeNivel, semQuebrarHifen } from "@/lib/format";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useToast } from "@/components/ui/toast";
import { copyTextWithToast } from "@/lib/copy-with-toast";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Copy, Check, ClipboardList, Pencil, X, MapPin, Clock, Plus, CalendarDays, Trash2, Camera, Wallet } from "lucide-react";
import {
  updateTurmaBasicoSchema,
  type UpdateTurmaBasicoInput,
  Modalidade,
  NivelTurma,
  TipoEvento,
  type StatusMensalidade,
} from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency, formatDateTime, getInitials } from "@/lib/format";
import {
  formatCentavosInput,
  maskChavePix,
  maskCurrencyBRL,
  maskRg,
  parseReaisToCentavos,
} from "@/lib/masks";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { QueryError } from "@/components/ui/query-error";
import { JerseyTile } from "@/components/domain/JerseyTile";
import { ChamadaTab } from "./ChamadaTab";
import { CartasTab } from "@/features/carta/CartasTab";
import { ConfirmacoesEventoModal } from "./ConfirmacoesEventoModal";
import {
  eventoTipoStyles,
  fromDatetimeLocalValue,
  labelTipoEvento,
  toDatetimeLocalValue,
} from "@/components/domain/EventoTurma";

interface TurmaDetail {
  id: string;
  nome: string;
  modalidade: string;
  nivel: string;
  codigoConvite: string;
  mensalidadeCentavos: number;
  diaVencimento: number;
  chavePix: string;
  local: string | null;
  horarioInicio: string | null;
  horarioFim: string | null;
  fotoUrl: string | null;
  arquivadaEm?: string | null;
}

interface AlunoTurma {
  id: string;
  nome: string;
  sobrenome: string;
  rg: string | null;
  numeroCamisa: number | null;
  posicao: string | null;
  statusFinanceiro: StatusMensalidade;
}

interface EventoTurmaItem {
  id: string;
  tipo: string;
  titulo: string;
  adversario: string | null;
  descricao: string | null;
  local: string | null;
  inicio: string;
  passado: boolean;
  confirmados?: number;
  recusas?: number;
}

interface EventoFormState {
  tipo: (typeof TipoEvento)[keyof typeof TipoEvento];
  adversario: string;
  local: string;
  inicio: string;
  descricao: string;
}

const EMPTY_EVENTO_FORM: EventoFormState = {
  tipo: TipoEvento.AMISTOSO,
  adversario: "",
  local: "",
  inicio: "",
  descricao: "",
};

function formatAlunosParaCopia(alunos: AlunoTurma[]): string {
  const linhas = [
    "Nome completo\tRG\tNº camisa\tPosição",
    ...alunos.map((a) => {
      const nome = [a.nome, a.sobrenome].filter(Boolean).join(" ");
      const rg = a.rg ? maskRg(a.rg) : "-";
      const camisa = a.numeroCamisa != null ? String(a.numeroCamisa) : "-";
      const pos = a.posicao ?? "-";
      return `${nome}\t${rg}\t${camisa}\t${pos}`;
    }),
  ];
  return linhas.join("\n");
}

type TurmaTab = "alunos" | "chamada" | "cartas" | "dados" | "eventos";

export function TurmaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<TurmaTab>("alunos");
  const [confirmacoesEventoId, setConfirmacoesEventoId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [copiedCodigo, setCopiedCodigo] = useState(false);
  const [copiedAlunos, setCopiedAlunos] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [eventoFormOpen, setEventoFormOpen] = useState(false);
  const [eventoEditId, setEventoEditId] = useState<string | null>(null);
  const [eventoForm, setEventoForm] = useState<EventoFormState>(EMPTY_EVENTO_FORM);
  const [eventoError, setEventoError] = useState("");
  const [fotoError, setFotoError] = useState("");
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const {
    data: turma,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["turma", id],
    queryFn: () => api<TurmaDetail>(`/turmas/${id}`),
    enabled: !!id,
  });

  const { data: alunos } = useQuery({
    queryKey: ["turma", id, "alunos"],
    queryFn: () => api<AlunoTurma[]>(`/turmas/${id}/alunos`),
    enabled: !!id,
  });

  const { data: eventos } = useQuery({
    queryKey: ["turma", id, "eventos"],
    queryFn: () => api<EventoTurmaItem[]>(`/turmas/${id}/eventos`),
    enabled: !!id,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty },
  } = useForm<UpdateTurmaBasicoInput>({
    resolver: zodResolver(updateTurmaBasicoSchema),
    values: turma
      ? {
          nome: turma.nome,
          modalidade: turma.modalidade as UpdateTurmaBasicoInput["modalidade"],
          nivel: turma.nivel as UpdateTurmaBasicoInput["nivel"],
          mensalidadeCentavos: turma.mensalidadeCentavos,
          diaVencimento: turma.diaVencimento,
          chavePix: maskChavePix(turma.chavePix),
          local: turma.local ?? "",
          horarioInicio: turma.horarioInicio ?? "",
          horarioFim: turma.horarioFim ?? "",
        }
      : undefined,
  });

  const salvarMutation = useMutation({
    mutationFn: (data: UpdateTurmaBasicoInput) =>
      api<TurmaDetail>(`/turmas/${id}/basico`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      setSaveError("");
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["turma", id] });
      queryClient.invalidateQueries({ queryKey: ["turmas"] });
    },
    onError: (e: Error) => setSaveError(e.message),
  });

  const uploadFotoMutation = useMutation({
    mutationFn: async (file: File) => {
      setUploadingFoto(true);
      setFotoError("");

      const contentType = file.type === "image/jpg" ? "image/jpeg" : file.type || "image/jpeg";
      if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
        throw new Error("Tipo de imagem não permitido. Use JPEG, PNG ou WebP.");
      }
      if (file.size > 6 * 1024 * 1024) {
        throw new Error("Foto muito grande. Máximo 6 MB.");
      }

      const { fileToBase64 } = await import("@/lib/file-to-base64");
      const dataBase64 = await fileToBase64(file);

      return api<TurmaDetail>(`/turmas/${id}/foto/upload`, {
        method: "POST",
        body: JSON.stringify({ contentType, dataBase64 }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["turma", id] });
      queryClient.invalidateQueries({ queryKey: ["turmas"] });
    },
    onError: (e: Error) => setFotoError(e.message),
    onSettled: () => setUploadingFoto(false),
  });

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFotoMutation.mutate(file);
    e.target.value = "";
  };

  const salvarEventoMutation = useMutation({
    mutationFn: (payload: EventoFormState) => {
      const body = {
        tipo: payload.tipo,
        adversario: payload.adversario.trim() || null,
        local: payload.local.trim() || null,
        inicio: fromDatetimeLocalValue(payload.inicio),
        descricao: payload.descricao.trim() || null,
      };

      if (eventoEditId) {
        return api<EventoTurmaItem>(`/turmas/${id}/eventos/${eventoEditId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      }

      return api<EventoTurmaItem>(`/turmas/${id}/eventos`, {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setEventoError("");
      setEventoFormOpen(false);
      setEventoEditId(null);
      setEventoForm(EMPTY_EVENTO_FORM);
      queryClient.invalidateQueries({ queryKey: ["turma", id, "eventos"] });
    },
    onError: (e: Error) => setEventoError(e.message),
  });

  const excluirEventoMutation = useMutation({
    mutationFn: (eventoId: string) =>
      api(`/turmas/${id}/eventos/${eventoId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["turma", id, "eventos"] });
    },
    onError: (e: Error) => setEventoError(e.message),
  });

  const copyCodigo = async (e: MouseEvent) => {
    e.stopPropagation();
    if (!turma) return;
    await copyTextWithToast(turma.codigoConvite, toast, "Código copiado!");
    setCopiedCodigo(true);
    setTimeout(() => setCopiedCodigo(false), 2000);
  };

  const copyAlunos = async () => {
    if (!alunos?.length) return;
    await copyTextWithToast(formatAlunosParaCopia(alunos), toast, "Lista copiada!");
    setCopiedAlunos(true);
    setTimeout(() => setCopiedAlunos(false), 2000);
  };

  const turmaFormValues = (t: TurmaDetail): UpdateTurmaBasicoInput => ({
    nome: t.nome,
    modalidade: t.modalidade as UpdateTurmaBasicoInput["modalidade"],
    nivel: t.nivel as UpdateTurmaBasicoInput["nivel"],
    mensalidadeCentavos: t.mensalidadeCentavos,
    diaVencimento: t.diaVencimento,
    chavePix: t.chavePix,
    local: t.local ?? "",
    horarioInicio: t.horarioInicio ?? "",
    horarioFim: t.horarioFim ?? "",
  });

  const iniciarEdicao = () => {
    if (!turma) return;
    reset(turmaFormValues(turma));
    setSaveError("");
    setEditing(true);
  };

  const cancelarEdicao = () => {
    if (turma) reset(turmaFormValues(turma));
    setSaveError("");
    setEditing(false);
  };

  const abrirNovoEvento = () => {
    setEventoEditId(null);
    setEventoForm(EMPTY_EVENTO_FORM);
    setEventoError("");
    setEventoFormOpen(true);
  };

  const abrirEditarEvento = (evento: EventoTurmaItem) => {
    setEventoEditId(evento.id);
    setEventoForm({
      tipo: evento.tipo as EventoFormState["tipo"],
      adversario: evento.adversario ?? "",
      local: evento.local ?? "",
      inicio: toDatetimeLocalValue(evento.inicio),
      descricao: evento.descricao ?? "",
    });
    setEventoError("");
    setEventoFormOpen(true);
  };

  const cancelarEventoForm = () => {
    setEventoFormOpen(false);
    setEventoEditId(null);
    setEventoForm(EMPTY_EVENTO_FORM);
    setEventoError("");
  };

  const salvarEvento = () => {
    if (!eventoForm.inicio) {
      setEventoError("Informe data e horário do evento.");
      return;
    }
    setEventoError("");
    salvarEventoMutation.mutate(eventoForm);
  };

  const excluirEvento = (evento: EventoTurmaItem) => {
    const ok = window.confirm(`Excluir o evento "${evento.titulo}"?`);
    if (!ok) return;
    excluirEventoMutation.mutate(evento.id);
  };

  const eventosFuturos = eventos?.filter((e) => !e.passado) ?? [];
  const eventosPassados = eventos?.filter((e) => e.passado) ?? [];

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

  return (
    <AppShell>
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      {/* Hero - piso de madeira com a identidade da turma */}
      <section className="bg-wood relative overflow-hidden rounded-3xl p-4 sm:p-5">
        <CourtLines variant="side" />
        <div className="relative flex items-start gap-4">
          <div className="relative w-20 shrink-0 sm:w-28">
            {turma.fotoUrl ? (
              <img
                src={turma.fotoUrl}
                alt={turma.nome}
                className="aspect-square w-full rounded-[20px] object-cover ring-2 ring-accent"
              />
            ) : (
              <div className="num flex aspect-square w-full items-center justify-center rounded-[20px] bg-wood-dark text-4xl text-accent ring-2 ring-accent">
                {getInitials(turma.nome)}
              </div>
            )}
            <input
              ref={fotoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFotoChange}
            />
            <button
              type="button"
              onClick={() => fotoInputRef.current?.click()}
              disabled={uploadingFoto}
              className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-wood-dark ring-4 ring-wood disabled:opacity-60"
              aria-label="Alterar foto da turma"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/75">
              {rotuloModalidadeNivel(turma.modalidade, turma.nivel)}
            </p>
            <h1 className="num break-words text-[28px] leading-[0.95] min-[400px]:text-[32px] sm:text-[44px]">{semQuebrarHifen(turma.nome)}</h1>
            {uploadingFoto && <p className="mt-1 text-xs text-white/75">Enviando foto...</p>}
            {fotoError && <p className="mt-1 text-xs text-[#F7B5AC]">{fotoError}</p>}
          </div>

          {!editing && (
            <button
              type="button"
              onClick={iniciarEdicao}
              aria-label="Editar dados da turma"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {!editing && (
          <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex gap-5">
              <span className="flex flex-col">
                <span className="num text-[30px] leading-none">{alunos?.length ?? 0}</span>
                <span className="text-xs text-white/75">
                  {(alunos?.length ?? 0) === 1 ? "aluno" : "alunos"}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={copyCodigo}
              className="flex h-10 items-center gap-2 rounded-full bg-white/15 pl-4 pr-3 text-white hover:bg-white/25"
              aria-label={copiedCodigo ? "Código copiado" : `Copiar código de convite ${turma.codigoConvite}`}
            >
              <span className="text-xs text-white/75">Convite</span>
              <span className="num text-xl tracking-wider">{turma.codigoConvite}</span>
              {copiedCodigo ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        )}
      </section>

      {turma.arquivadaEm && (
        <div className="mt-3 rounded-xl bg-[#FBEFC8] p-4 text-sm text-[#5A4200]">
          <b>Turma arquivada.</b> Não gera mensalidades nem aceita novos alunos. Para reativar, vá em
          Perfil, Gerir turmas.
        </div>
      )}

      {!editing && (
        <SegmentedTabs
          className="mt-4"
          tabs={[
            { id: "alunos", label: `Alunos (${alunos?.length ?? 0})` },
            { id: "chamada", label: "Chamada" },
            { id: "cartas", label: "Cartas" },
            { id: "dados", label: "Dados" },
            { id: "eventos", label: "Eventos" },
          ]}
          value={tab}
          onChange={setTab}
        />
      )}

      {editing ? (
        <Card className="mt-5 space-y-4 p-4">
          <h2 className="font-semibold text-primary">Editar turma</h2>
          <form
            onSubmit={handleSubmit((data) => salvarMutation.mutate(data))}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium">Nome</label>
              <Input {...register("nome")} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Modalidade</label>
              <select
                className="flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm"
                {...register("modalidade")}
              >
                {Object.values(Modalidade).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Nível</label>
              <select
                className="flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm"
                {...register("nivel")}
              >
                {Object.values(NivelTurma).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Mensalidade (R$)</label>
              <Controller
                name="mensalidadeCentavos"
                control={control}
                render={({ field }) => (
                  <MaskedInput
                    className="placeholder:text-muted-foreground/50"
                    placeholder="150,00"
                    inputMode="decimal"
                    mask={maskCurrencyBRL}
                    value={
                      typeof field.value === "number" && field.value > 0
                        ? formatCentavosInput(field.value)
                        : ""
                    }
                    onChange={(masked) => {
                      field.onChange(parseReaisToCentavos(masked) ?? 0);
                    }}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                )}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Dia do vencimento</label>
              <Input
                type="number"
                min={1}
                max={28}
                {...register("diaVencimento", { valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Chave PIX</label>
              <Controller
                name="chavePix"
                control={control}
                render={({ field }) => (
                  <MaskedInput
                    placeholder="Ex: (41) 91234-5678, CPF ou e-mail"
                    inputMode="text"
                    autoComplete="off"
                    mask={maskChavePix}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                )}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Local</label>
              <Input placeholder="Ex: Ginásio Municipal" {...register("local")} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Horário início</label>
                <Input type="time" {...register("horarioInicio")} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Horário fim</label>
                <Input type="time" {...register("horarioFim")} />
              </div>
            </div>

            {saveError && <p className="text-sm text-destructive">{saveError}</p>}

            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={isSubmitting || !isDirty}>
                {isSubmitting ? "Salvando..." : "Salvar"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={isSubmitting}
                onClick={cancelarEdicao}
              >
                <X className="h-4 w-4" /> Cancelar
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {!editing && tab === "dados" && (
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
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
              <Wallet className="h-4 w-4" /> Financeiro
            </p>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-muted-foreground">Mensalidade</p>
                <p className="font-semibold text-primary">
                  {formatCurrency(turma.mensalidadeCentavos)}/mês
                </p>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-muted-foreground">Vencimento</p>
                <p className="font-medium text-primary">Dia {turma.diaVencimento}</p>
              </div>
              <div className="border-t border-primary/5 pt-3">
                <p className="text-xs text-muted-foreground">Chave PIX</p>
                <p className="mt-0.5 break-all text-sm font-medium text-primary">
                  {maskChavePix(turma.chavePix)}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {!editing && tab === "eventos" && (
      <>
      <div className="mt-6 mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-primary">
          <CalendarDays className="h-5 w-5" /> Eventos
        </h2>
        {!eventoFormOpen && (
          <Button type="button" variant="secondary" size="sm" onClick={abrirNovoEvento}>
            <Plus className="h-4 w-4" /> Adicionar
          </Button>
        )}
      </div>

      {eventoFormOpen && (
        <Card className="mb-4 space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-primary">
              {eventoEditId ? "Editar evento" : "Novo evento"}
            </h3>
            <Button type="button" variant="outline" size="sm" onClick={cancelarEventoForm}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Tipo</label>
            <select
              className="flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm"
              value={eventoForm.tipo}
              onChange={(e) =>
                setEventoForm((f) => ({
                  ...f,
                  tipo: e.target.value as EventoFormState["tipo"],
                }))
              }
            >
              <option value={TipoEvento.AMISTOSO}>Amistoso</option>
              <option value={TipoEvento.CAMPEONATO}>Campeonato</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Adversário</label>
            <Input
              placeholder="Ex: Time do bairro"
              value={eventoForm.adversario}
              onChange={(e) => setEventoForm((f) => ({ ...f, adversario: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Data e horário</label>
            <Input
              type="datetime-local"
              value={eventoForm.inicio}
              onChange={(e) => setEventoForm((f) => ({ ...f, inicio: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Local</label>
            <Input
              placeholder="Ex: Ginásio Municipal"
              value={eventoForm.local}
              onChange={(e) => setEventoForm((f) => ({ ...f, local: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Descrição (opcional)</label>
            <textarea
              rows={3}
              placeholder="Detalhes extras para os alunos..."
              className="w-full rounded-lg border-[1.5px] border-line text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 px-3 py-2 text-sm"
              value={eventoForm.descricao}
              onChange={(e) => setEventoForm((f) => ({ ...f, descricao: e.target.value }))}
            />
          </div>

          {eventoError && <p className="text-sm text-destructive">{eventoError}</p>}

          <Button
            type="button"
            className="w-full"
            disabled={salvarEventoMutation.isPending}
            onClick={salvarEvento}
          >
            {salvarEventoMutation.isPending
              ? "Salvando..."
              : eventoEditId
                ? "Salvar alterações"
                : "Criar evento"}
          </Button>
        </Card>
      )}

      <div className="space-y-2">
        {eventosFuturos.map((evento) => {
          const styles = eventoTipoStyles(evento.tipo);
          const Icon = styles.Icon;
          return (
            <Card key={evento.id} className={`p-4 ${styles.cardClass}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className={`mt-0.5 rounded-lg bg-white p-2 ${styles.iconClass}`}>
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
                    <button
                      type="button"
                      onClick={() => setConfirmacoesEventoId(evento.id)}
                      className="mt-2 inline-flex h-9 items-center whitespace-nowrap rounded-full bg-muted px-3.5 text-sm font-semibold text-ink hover:bg-muted/70"
                    >
                      Quem vai ({evento.confirmados ?? 0})
                    </button>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => abrirEditarEvento(evento)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => excluirEvento(evento)}
                    disabled={excluirEventoMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}

        {!eventosFuturos.length && !eventoFormOpen && (
          <p className="text-sm text-muted-foreground">Nenhum evento futuro cadastrado</p>
        )}
      </div>

      {eventosPassados.length > 0 && (
        <>
          <p className="mb-2 mt-5 text-sm font-semibold text-muted-foreground">Eventos passados</p>
          <div className="space-y-2 opacity-70">
            {eventosPassados.map((evento) => {
              const styles = eventoTipoStyles(evento.tipo);
              const Icon = styles.Icon;
              return (
                <Card key={evento.id} className="p-3">
                  <div className="flex items-center gap-3">
                    <Icon className={`h-4 w-4 ${styles.iconClass}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-primary">{evento.titulo}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(evento.inicio)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => excluirEvento(evento)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
      </>
      )}

      {!editing && tab === "chamada" && <ChamadaTab turmaId={turma.id} />}
      {!editing && tab === "cartas" && <CartasTab turmaId={turma.id} />}

      <ConfirmacoesEventoModal
        eventoId={confirmacoesEventoId}
        onClose={() => setConfirmacoesEventoId(null)}
      />

      {!editing && tab === "alunos" && (
      <>
      <div className="mb-3 mt-5 flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold text-ink">Elenco</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!alunos?.length}
          onClick={copyAlunos}
        >
          {copiedAlunos ? (
            <>
              <Check className="h-4 w-4" /> Copiado
            </>
          ) : (
            <>
              <ClipboardList className="h-4 w-4" /> Copiar lista
            </>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
        {alunos?.map((a) => {
          const nomeCompleto = [a.nome, a.sobrenome].filter(Boolean).join(" ");
          return (
            <JerseyTile
              key={a.id}
              nome={nomeCompleto}
              numero={a.numeroCamisa}
              posicao={a.posicao}
              status={a.statusFinanceiro}
              onClick={() => navigate(`/alunos/${a.id}`)}
            />
          );
        })}
      </div>
      <div>
        {alunos?.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-muted-foreground">Nenhum aluno nesta turma ainda. Compartilhe o código de convite.</p>
        )}
      </div>
      </>
      )}
    </AppShell>
  );
}
