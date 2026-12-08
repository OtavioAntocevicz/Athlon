import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, ShieldOff, Trash2 } from "lucide-react";
import {
  passwordSchema,
  type AdminConta,
  type PermissaoAdmin,
  type UpdateAdminInput,
} from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { formatDate } from "@/lib/format";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageEnter } from "@/components/ui/page-enter";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ConfirmExcluirModal } from "@/components/ui/confirm-excluir-modal";
import { QueryError } from "@/components/ui/query-error";
import { ListSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { PermissoesAdmin, SoDono } from "./PermissoesAdmin";

const mesmaLista = (a: PermissaoAdmin[], b: PermissaoAdmin[]) => a.length === b.length && a.every((p) => b.includes(p));

export function AdminAdminDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { dono } = useAdminAcesso();
  const criadoAgora = !!(location.state as { criado?: boolean } | null)?.criado;

  const { data: lista, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "admins"],
    queryFn: () => api<AdminConta[]>("/admin/admins"),
    enabled: dono,
  });
  const admin = lista?.find((a) => a.id === id);

  const [nome, setNome] = useState("");
  const [permissoes, setPermissoes] = useState<PermissaoAdmin[]>([]);
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [novaSenha, setNovaSenha] = useState("");
  const [mfaAberto, setMfaAberto] = useState(false);
  const [excluirAberto, setExcluirAberto] = useState(false);
  const [erroAcao, setErroAcao] = useState("");

  useEffect(() => {
    if (!admin) return;
    setNome(admin.nome);
    setPermissoes(admin.permissoes);
  }, [admin]);

  const atualizarLista = () => qc.invalidateQueries({ queryKey: ["admin", "admins"] });

  const salvar = useMutation({
    mutationFn: (body: UpdateAdminInput) =>
      api<AdminConta>(`/admin/admins/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: async (_d, body) => {
      await atualizarLista();
      toast(
        body.ativo === false ? "Admin desativado" : body.ativo === true ? "Admin reativado" : "Alterações salvas",
        "success",
      );
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível salvar."), "error"),
  });

  const trocarSenha = useMutation({
    mutationFn: () => api(`/admin/admins/${id}/senha`, { method: "POST", body: JSON.stringify({ senha: novaSenha }) }),
    onSuccess: () => {
      setSenhaAberta(false);
      setNovaSenha("");
      toast("Senha nova salva. Envie para o admin.", "success");
    },
    onError: (e) => setErroAcao(getErrorMessage(e, "Não foi possível trocar a senha.")),
  });

  const resetarMfa = useMutation({
    mutationFn: () => api(`/admin/admins/${id}/resetar-mfa`, { method: "POST" }),
    onSuccess: async () => {
      setMfaAberto(false);
      await atualizarLista();
      toast("Autenticador zerado. No próximo login ele configura de novo.", "success");
    },
    onError: (e) => setErroAcao(getErrorMessage(e, "Não foi possível zerar o autenticador.")),
  });

  const excluir = useMutation({
    mutationFn: () => api(`/admin/admins/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await atualizarLista();
      toast("Admin excluído", "success");
      navigate("/admin/administradores", { replace: true });
    },
    onError: (e) => setErroAcao(getErrorMessage(e, "Não foi possível excluir.")),
  });

  const senhaValida = passwordSchema.safeParse(novaSenha);
  const alterado = !!admin && (nome.trim() !== admin.nome || !mesmaLista(permissoes, admin.permissoes));

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <button
          type="button"
          onClick={() => navigate("/admin/administradores")}
          className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Administradores
        </button>

        {!dono && <SoDono />}
        {dono && isLoading && <ListSkeleton rows={2} rowClassName="h-24" />}
        {dono && isError && (
          <QueryError message={getErrorMessage(error, "Não foi possível carregar.")} onRetry={() => void refetch()} />
        )}
        {dono && lista && !admin && (
          <div className="rounded-xl bg-white p-4 text-sm text-muted-foreground">Administrador não encontrado.</div>
        )}
        {dono && admin?.dono && (
          <div className="rounded-xl bg-white p-4 text-sm text-muted-foreground">
            Esta é a conta do dono: acesso total e protegida contra exclusão.
          </div>
        )}

        {dono && admin && !admin.dono && (
          <>
            <PageHeader
              title={admin.nome}
              subtitle={`${admin.email} · admin desde ${formatDate(admin.criadoEm)}${admin.ativo ? "" : " · desativado"}`}
            />

            {criadoAgora && (
              <div className="mb-4 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-ink">
                Envie o e-mail e a senha inicial para {admin.nome}. Ele entra pela tela de login do treinador e, no
                primeiro acesso, configura o autenticador.
              </div>
            )}

            <div className="lg:grid lg:grid-cols-2 lg:gap-6">
              <div className="space-y-4">
                <Card className="space-y-3 p-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">Nome</label>
                    <Input value={nome} onChange={(e) => setNome(e.target.value)} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Autenticador (MFA):{" "}
                    <b className="text-ink">{admin.mfaAtivo ? "configurado" : "ainda não configurado"}</b>
                  </p>
                </Card>

                <Card className="space-y-2 p-4">
                  <p className="text-sm font-semibold text-ink">Acesso</p>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={salvar.isPending}
                    onClick={() => salvar.mutate({ ativo: !admin.ativo })}
                  >
                    <ShieldOff className="h-4 w-4" />
                    {admin.ativo ? "Desativar (bloqueia o login na hora)" : "Reativar"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      setErroAcao("");
                      setNovaSenha("");
                      setSenhaAberta(true);
                    }}
                  >
                    <KeyRound className="h-4 w-4" /> Definir nova senha
                  </Button>
                  {admin.mfaAtivo && (
                    <Button
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => {
                        setErroAcao("");
                        setMfaAberto(true);
                      }}
                    >
                      <ShieldOff className="h-4 w-4" /> Zerar autenticador (perdeu o celular)
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    className="w-full justify-start"
                    onClick={() => {
                      setErroAcao("");
                      setExcluirAberto(true);
                    }}
                  >
                    <Trash2 className="h-4 w-4" /> Excluir admin
                  </Button>
                </Card>
              </div>

              <div className="mt-6 lg:mt-0">
                <p className="mb-1 text-sm font-semibold text-ink">O que ele pode fazer</p>
                <p className="mb-3 text-xs text-muted-foreground">
                  Sem nada marcado, ele só visualiza o painel, os treinadores, as turmas e os alunos.
                </p>
                <PermissoesAdmin value={permissoes} onChange={setPermissoes} disabled={salvar.isPending} />
                <Button
                  size="lg"
                  className="mt-4 w-full"
                  disabled={!alterado || nome.trim().length < 2 || salvar.isPending}
                  onClick={() => salvar.mutate({ nome: nome.trim(), permissoes })}
                >
                  {salvar.isPending ? "Salvando..." : alterado ? "Salvar alterações" : "Sem alterações"}
                </Button>
              </div>
            </div>

            <Modal open={senhaAberta} onClose={() => setSenhaAberta(false)} title="Nova senha">
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  As sessões abertas de {admin.nome} são encerradas. Envie a senha nova para ele.
                </p>
                <Input
                  type="password"
                  placeholder="Mínimo 8, com letras e números"
                  autoComplete="new-password"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                />
                {novaSenha && !senhaValida.success && (
                  <p className="text-sm text-destructive">{senhaValida.error.issues[0]?.message}</p>
                )}
                {erroAcao && <p className="text-sm text-destructive">{erroAcao}</p>}
                <Button
                  className="w-full"
                  disabled={!senhaValida.success || trocarSenha.isPending}
                  onClick={() => trocarSenha.mutate()}
                >
                  {trocarSenha.isPending ? "Salvando..." : "Salvar senha"}
                </Button>
              </div>
            </Modal>

            <Modal open={mfaAberto} onClose={() => setMfaAberto(false)} title="Zerar autenticador?">
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  O autenticador e os códigos de backup de {admin.nome} deixam de valer e as sessões dele são
                  encerradas. No próximo login ele configura o autenticador de novo.
                </p>
                {erroAcao && <p className="text-sm text-destructive">{erroAcao}</p>}
                <Button className="w-full" disabled={resetarMfa.isPending} onClick={() => resetarMfa.mutate()}>
                  {resetarMfa.isPending ? "Zerando..." : "Zerar autenticador"}
                </Button>
              </div>
            </Modal>

            <ConfirmExcluirModal
              open={excluirAberto}
              onClose={() => setExcluirAberto(false)}
              title="Excluir admin?"
              description={
                <>
                  A conta de <b>{admin.nome}</b> é apagada. O histórico de ações dele continua na auditoria. Se quiser
                  só bloquear o acesso, use "Desativar".
                </>
              }
              confirmLabel="Excluir admin"
              isPending={excluir.isPending}
              error={erroAcao}
              onConfirm={() => excluir.mutate()}
            />
          </>
        )}
      </PageEnter>
    </AdminShell>
  );
}
