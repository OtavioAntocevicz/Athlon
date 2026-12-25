import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  GraduationCap,
  Users,
  Copy,
  Check,
  ChevronRight,
  KeyRound,
  Pencil,
  Trash2,
  Mail,
} from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { api, getErrorMessage } from "@/lib/api";
import { maskChavePix } from "@/lib/masks";
import type { AdminProfessorConviteReenviado, AdminProfessorDetalhe } from "@athlon/shared-types";
import { AdminShell } from "@/components/layout/AdminShell";
import { AdminAssinaturaSection } from "./AdminAssinaturaSection";
import { MetricCard } from "@/components/domain/MetricCard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmExcluirModal } from "@/components/ui/confirm-excluir-modal";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageEnter } from "@/components/ui/page-enter";
import { formatDate, getInitials } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { StatusMensalidade } from "@athlon/shared-types";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { NovaSenhaModal } from "./NovaSenhaModal";
import { EditarProfessorModal } from "./EditarCadastroModal";

export function AdminProfessorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const acesso = useAdminAcesso();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [excluirAberto, setExcluirAberto] = useState(false);
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [editarAberto, setEditarAberto] = useState(false);
  const [erroExcluir, setErroExcluir] = useState("");
  const [conviteFeedback, setConviteFeedback] = useState<{
    tipo: "sucesso" | "aviso" | "erro";
    mensagem: string;
    link?: string;
  } | null>(null);

  useEffect(() => {
    const state = location.state as
      | { conviteEnviado?: boolean; conviteLink?: string }
      | null
      | undefined;

    if (!state) return;

    if (state.conviteEnviado) {
      setConviteFeedback({
        tipo: "sucesso",
        mensagem: "Convite enviado por e-mail para o treinador criar a senha.",
      });
    } else if (state.conviteLink) {
      setConviteFeedback({
        tipo: "aviso",
        mensagem: "E-mail indisponível. Use o link abaixo para o treinador criar a senha.",
        link: state.conviteLink,
      });
    } else {
      setConviteFeedback({
        tipo: "aviso",
        mensagem: "Treinador criado, mas o convite não foi enviado. Use “Reenviar convite”.",
      });
    }

    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "professor", id],
    queryFn: () => api<AdminProfessorDetalhe>(`/admin/professores/${id}`),
    enabled: !!id,
  });

  const statusMutation = useMutation({
    mutationFn: (ativo: boolean) =>
      api(`/admin/professores/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ ativo }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  const excluirMutation = useMutation({
    mutationFn: () => api(`/admin/professores/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      setExcluirAberto(false);
      navigate("/admin/professores");
    },
    onError: (e) => setErroExcluir(getErrorMessage(e, "Erro ao excluir treinador")),
  });

  const reenviarConviteMutation = useMutation({
    mutationFn: () =>
      api<AdminProfessorConviteReenviado>(`/admin/professores/${id}/reenviar-convite`, {
        method: "POST",
      }),
    onSuccess: (result) => {
      if (result.conviteLink) {
        setConviteFeedback({
          tipo: "aviso",
          mensagem: result.message,
          link: result.conviteLink,
        });
        return;
      }
      setConviteFeedback({
        tipo: result.message.includes("Não foi possível") ? "erro" : "sucesso",
        mensagem: result.message,
      });
    },
    onError: (e) =>
      setConviteFeedback({
        tipo: "erro",
        mensagem: getErrorMessage(e, "Erro ao reenviar convite"),
      }),
  });

  const copyCodigo = async (e: MouseEvent, turmaId: string, codigo: string) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(codigo);
    setCopiedId(turmaId);
    setTimeout(() => setCopiedId(null), 2000);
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
      <AdminShell showNav={false}>
        <p className="pt-8 text-sm text-destructive">
          {error instanceof Error ? error.message : "Treinador não encontrado"}
        </p>
        <Button className="mt-4" onClick={() => navigate("/admin/professores")}>
          Voltar
        </Button>
      </AdminShell>
    );
  }

  const toggleStatus = () => {
    const next = !data.ativo;
    const msg = next
      ? "Reativar este treinador?"
      : "Desativar este treinador? Ele não poderá mais entrar no app.";
    if (!window.confirm(msg)) return;
    statusMutation.mutate(next, {
      onError: (e) => alert(getErrorMessage(e, "Erro ao atualizar status")),
    });
  };

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <button
          type="button"
          onClick={() => navigate("/admin/professores")}
          className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>

        <div className="flex items-center gap-3.5">
          <div className="num flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-wood text-2xl text-accent">
            {getInitials(data.nome)}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="num break-words text-[32px] leading-none text-ink">{data.nome}</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">{data.email}</p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
              data.ativo ? "bg-[#DDEEE3] text-[#1D5E39]" : "bg-[#F7DDD9] text-[#9B2A1F]",
            )}
          >
            {data.ativo ? "Ativo" : "Inativo"}
          </span>
        </div>

        {acesso.pode("TREINADORES") && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditarAberto(true)}>
            <Pencil className="h-4 w-4" />
            Editar dados
          </Button>
          <Button variant="outline" size="sm" disabled={statusMutation.isPending} onClick={toggleStatus}>
            {data.ativo ? "Desativar" : "Reativar"}
          </Button>
          {data.ativo && (
            <Button
              variant="outline"
              size="sm"
              disabled={reenviarConviteMutation.isPending}
              onClick={() => reenviarConviteMutation.mutate()}
            >
              <Mail className="h-4 w-4" />
              {reenviarConviteMutation.isPending ? "Enviando..." : "Reenviar convite"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setSenhaAberta(true)}>
            <KeyRound className="h-4 w-4" />
            Nova senha
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              setErroExcluir("");
              setExcluirAberto(true);
            }}
          >
            <Trash2 className="h-4 w-4" />
            Excluir conta
          </Button>
        </div>
        )}
        <NovaSenhaModal
          open={senhaAberta}
          onClose={() => setSenhaAberta(false)}
          endpoint={`/admin/professores/${id}/senha`}
          nome={data.nome}
        />
        <EditarProfessorModal open={editarAberto} onClose={() => setEditarAberto(false)} professor={data} />

        {conviteFeedback && (
          <Card
            className={cn(
              "mt-4 space-y-2 p-4 text-sm",
              conviteFeedback.tipo === "sucesso" && "border-success/30 bg-success/5 text-success",
              conviteFeedback.tipo === "aviso" && "border-accent/30 bg-accent/5 text-primary",
              conviteFeedback.tipo === "erro" && "bg-[#F7DDD9] text-destructive",
            )}
          >
            <p>{conviteFeedback.mensagem}</p>
            {conviteFeedback.link && (
              <p className="break-all font-mono text-xs text-muted-foreground">
                {conviteFeedback.link}
              </p>
            )}
          </Card>
        )}

        <Card className="mt-4 space-y-2 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs text-muted-foreground">Chave PIX</p>
            <p className="max-w-[70%] break-all text-right text-sm font-medium text-primary">
              {data.chavePix ? maskChavePix(data.chavePix) : "-"}
            </p>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs text-muted-foreground">Cadastro</p>
            <p className="text-sm font-medium text-primary">{formatDate(data.criadoEm)}</p>
          </div>
        </Card>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <MetricCard title="Turmas" value={String(data.totalTurmas)} icon={GraduationCap} />
          <MetricCard title="Alunos" value={String(data.totalAlunos)} icon={Users} />
        </div>

        {acesso.pode("ASSINATURAS") && <AdminAssinaturaSection professorId={id!} />}

        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-primary">
            <GraduationCap className="h-5 w-5" /> Turmas ({data.turmas.length})
          </h2>
          {data.turmas.length === 0 ? (
            <Card className="p-4 text-center text-sm text-muted-foreground">
              Nenhuma turma cadastrada.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {data.turmas.map((t) => (
                <Card
                  key={t.id}
                  className="cursor-pointer p-3 active:scale-[0.99]"
                  onClick={() => navigate(`/admin/turmas/${t.id}`)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-primary">{t.nome}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {t.modalidade}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-primary">
                          <Users className="h-3 w-3" />
                          {t.totalAlunos} {t.totalAlunos === 1 ? "aluno" : "alunos"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        Criada em {formatDate(t.criadoEm)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <button
                        type="button"
                        onClick={(e) => copyCodigo(e, t.id, t.codigoConvite)}
                        className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-1.5 py-1 text-[11px] font-semibold text-accent-strong"
                        aria-label="Copiar código"
                      >
                        <span className="max-w-[5.5rem] truncate">{t.codigoConvite}</span>
                        {copiedId === t.id ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-primary">
            <Users className="h-5 w-5" /> Alunos ({data.alunos.length})
          </h2>
          {data.alunos.length === 0 ? (
            <Card className="p-4 text-center text-sm text-muted-foreground">
              Nenhum aluno matriculado.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {data.alunos.map((a) => (
                <Card
                  key={a.id}
                  className="flex cursor-pointer items-center gap-3 p-3 active:scale-[0.99]"
                  onClick={() => navigate(`/admin/alunos/${a.id}`)}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                    {getInitials(a.nome)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-primary">{a.nome}</p>
                    <span className="mt-1 inline-block max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-primary">
                      {a.turmas.map((t) => t.nome).join(", ") || "Sem turma"}
                    </span>
                  </div>
                  <StatusBadge status={a.statusFinanceiro as StatusMensalidade} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Card>
              ))}
            </div>
          )}
        </section>
      </PageEnter>

      <ConfirmExcluirModal
        open={excluirAberto}
        onClose={() => {
          if (excluirMutation.isPending) return;
          setExcluirAberto(false);
          setErroExcluir("");
        }}
        title="Excluir treinador"
        description={
          <>
            <p>
              Excluir <strong>{data.nome}</strong> remove permanentemente a conta de
              login e todas as turmas deste treinador (matrículas, mensalidades e
              comprovantes das turmas).
            </p>
            <p className="mt-1">
              Os alunos <strong>não</strong> são excluídos do sistema - apenas saem
              dessas turmas.
            </p>
            {data.totalTurmas > 0 && (
              <p className="mt-1 font-medium text-destructive">
                {data.totalTurmas}{" "}
                {data.totalTurmas === 1 ? "turma será excluída" : "turmas serão excluídas"}
                .
              </p>
            )}
          </>
        }
        confirmLabel="Excluir treinador permanentemente"
        isPending={excluirMutation.isPending}
        error={erroExcluir}
        onConfirm={() => excluirMutation.mutate()}
      />
    </AdminShell>
  );
}
