import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  GraduationCap,
  UserPlus,
  UserMinus,
  ArrowRightLeft,
  Unlock,
  KeyRound,
  Trash2,
  Pencil,
} from "lucide-react";
import { useState } from "react";
import { api, getErrorMessage } from "@/lib/api";
import type { AdminAlunoDetalhe, AdminMensalidadeAluno } from "@athlon/shared-types";
import { AdminShell } from "@/components/layout/AdminShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmExcluirModal } from "@/components/ui/confirm-excluir-modal";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageEnter } from "@/components/ui/page-enter";
import { formatCurrency, formatDate, formatMes, getInitials } from "@/lib/format";
import { maskCpf, maskRg, maskWhatsApp } from "@/lib/masks";
import type { StatusMensalidade } from "@athlon/shared-types";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { NovaSenhaModal } from "./NovaSenhaModal";
import { EditarAlunoModal } from "./EditarCadastroModal";
import { MensalidadeAdminModal } from "./MensalidadeAdminModal";

function DadoAluno({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-primary">{value}</p>
    </div>
  );
}

export function AdminAlunoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const acesso = useAdminAcesso();
  const queryClient = useQueryClient();
  const [excluirAberto, setExcluirAberto] = useState(false);
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [editarAberto, setEditarAberto] = useState(false);
  const [mensalidadeAberta, setMensalidadeAberta] = useState<AdminMensalidadeAluno | null>(null);
  const [erroExcluir, setErroExcluir] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "aluno", id],
    queryFn: () => api<AdminAlunoDetalhe>(`/admin/alunos/${id}`),
    enabled: !!id,
  });

  const excluirMutation = useMutation({
    mutationFn: () => api(`/admin/alunos/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      setExcluirAberto(false);
      navigate("/admin/alunos");
    },
    onError: (e) => setErroExcluir(getErrorMessage(e, "Erro ao excluir aluno")),
  });

  if (isLoading) {
    return (
      <AdminShell>
        <div className="mt-4 h-40 animate-pulse rounded-xl bg-muted" />
      </AdminShell>
    );
  }

  if (error || !data) {
    return (
      <AdminShell>
        <p className="pt-8 text-sm text-destructive">Aluno não encontrado</p>
        <Button className="mt-4" onClick={() => navigate(-1)}>
          Voltar
        </Button>
      </AdminShell>
    );
  }

  const nomeCompleto = [data.nome, data.sobrenome].filter(Boolean).join(" ");
  const telefoneFmt = data.telefone ? maskWhatsApp(data.telefone) : null;
  const rgFmt = data.rg ? maskRg(data.rg) : null;
  const cpfFmt = data.cpf ? maskCpf(data.cpf) : null;
  const temBloqueio = data.turmas.some((t) => t.bloqueadoInadimplencia);
  const semTurma = data.turmas.length === 0;
  const mostrarTurma = new Set(data.mensalidades.map((m) => m.turmaId)).size > 1;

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

        <div className="flex items-start gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-white ">
            {getInitials(nomeCompleto)}
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="text-xl font-bold leading-tight text-primary">{nomeCompleto}</h1>
            {data.email && (
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{data.email}</p>
            )}
          </div>
        </div>

        {acesso.pode("ALUNOS") && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditarAberto(true)}>
            <Pencil className="h-4 w-4" /> Editar dados
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/admin/edicao/matricular?alunoId=${data.id}`)}
          >
            <UserPlus className="h-4 w-4" /> Matricular
          </Button>
          {!semTurma && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/admin/edicao/remover?alunoId=${data.id}`)}
              >
                <UserMinus className="h-4 w-4" /> Remover
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/admin/edicao/trocar?alunoId=${data.id}`)}
              >
                <ArrowRightLeft className="h-4 w-4" /> Trocar
              </Button>
            </>
          )}
          {temBloqueio && (
            <Button size="sm" variant="outline" onClick={() => navigate("/admin/edicao/desbloquear")}>
              <Unlock className="h-4 w-4" /> Desbloquear
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setSenhaAberta(true)}>
            <KeyRound className="h-4 w-4" /> Nova senha
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              setErroExcluir("");
              setExcluirAberto(true);
            }}
          >
            <Trash2 className="h-4 w-4" /> Excluir conta
          </Button>
        </div>
        )}
        <NovaSenhaModal
          open={senhaAberta}
          onClose={() => setSenhaAberta(false)}
          endpoint={`/admin/alunos/${data.id}/senha`}
          nome={data.nome}
          aviso="Se o e-mail ainda não estava confirmado, fica confirmado."
        />
        <EditarAlunoModal open={editarAberto} onClose={() => setEditarAberto(false)} aluno={data} />
        <MensalidadeAdminModal
          mensalidade={mensalidadeAberta}
          alunoId={data.id}
          onClose={() => setMensalidadeAberta(null)}
        />

        <Card className="mt-5 space-y-4 p-4">
          <h2 className="font-semibold text-primary">Dados do aluno</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <DadoAluno label="Nome" value={data.nome} />
            <DadoAluno label="Sobrenome" value={data.sobrenome || null} />
            <DadoAluno label="E-mail" value={data.email} />
            <DadoAluno label="WhatsApp" value={telefoneFmt} />
            <DadoAluno label="RG" value={rgFmt} />
            <DadoAluno label="CPF" value={cpfFmt} />
            <DadoAluno
              label="Conta criada em"
              value={
                data.contaCriadaEm
                  ? formatDate(data.contaCriadaEm)
                  : "Sem conta de login"
              }
            />
            {!data.contaCriadaEm && (
              <DadoAluno label="Cadastro em" value={formatDate(data.criadoEm)} />
            )}
          </div>
        </Card>

        <h2 className="mb-3 mt-6 flex items-center gap-2 font-bold text-primary">
          <GraduationCap className="h-5 w-5" /> Turmas ({data.turmas.length})
        </h2>
        <div className="mb-6 space-y-2.5">
          {data.turmas.length === 0 ? (
            <Card className="space-y-3 p-4 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma turma</p>
              {acesso.pode("ALUNOS") && (
                <Button
                  size="sm"
                  onClick={() => navigate(`/admin/edicao/matricular?alunoId=${data.id}`)}
                >
                  <UserPlus className="h-4 w-4" /> Matricular agora
                </Button>
              )}
            </Card>
          ) : (
            data.turmas.map((t) => (
              <Card
                key={t.id}
                className="flex cursor-pointer items-center gap-3 p-3 active:scale-[0.99]"
                onClick={() => navigate(`/admin/turmas/${t.id}`)}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-primary">{t.nome}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.professorNome}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Entrou em {formatDate(t.matriculadoEm)} · Camisa{" "}
                    {t.numeroCamisa != null ? `#${t.numeroCamisa}` : "-"} · Posição{" "}
                    {t.posicao ?? "-"}
                    {t.bloqueadoInadimplencia ? " · Bloqueado" : ""}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Card>
            ))
          )}
        </div>

        <h2 className="mb-1 font-bold text-primary">Mensalidades</h2>
        {acesso.pode("ALUNOS") && data.mensalidades.length > 0 && (
          <p className="mb-3 text-xs text-muted-foreground">
            Toque numa mensalidade para marcar como paga, isentar, desfazer ou corrigir valor e vencimento.
          </p>
        )}
        {data.mensalidades.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma mensalidade no período</p>
        ) : (
          <div className="space-y-2.5">
            {data.mensalidades.map((m) => {
              const editavel = acesso.pode("ALUNOS");
              return (
                <Card
                  key={m.id}
                  className={`flex items-center justify-between gap-3 p-3 ${editavel ? "cursor-pointer active:scale-[0.99]" : ""}`}
                  onClick={editavel ? () => setMensalidadeAberta(m) : undefined}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary">{formatMes(m.mesReferencia)}</p>
                    {mostrarTurma ? (
                      <p className="truncate text-xs text-muted-foreground">{m.turmaNome}</p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {m.isentaPeloAdmin ? "Isenta pelo admin" : formatCurrency(m.valorCentavos)}
                      {m.vencimento ? ` · Venc. ${formatDate(m.vencimento)}` : ""}
                    </p>
                    {m.observacao && !m.isentaPeloAdmin && (
                      <p className="text-[11px] text-muted-foreground">{m.observacao}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <StatusBadge status={m.status as StatusMensalidade} />
                    {editavel && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </PageEnter>

      <ConfirmExcluirModal
        open={excluirAberto}
        onClose={() => {
          if (excluirMutation.isPending) return;
          setExcluirAberto(false);
          setErroExcluir("");
        }}
        title="Excluir aluno"
        description={
          <>
            <p>
              Excluir <strong>{nomeCompleto}</strong> remove permanentemente o
              cadastro, a conta de login (se existir), matrículas, mensalidades e
              comprovantes deste aluno.
            </p>
            <p className="mt-1">Esta ação não pode ser desfeita.</p>
          </>
        }
        confirmLabel="Excluir aluno permanentemente"
        isPending={excluirMutation.isPending}
        error={erroExcluir}
        onConfirm={() => excluirMutation.mutate()}
      />
    </AdminShell>
  );
}
