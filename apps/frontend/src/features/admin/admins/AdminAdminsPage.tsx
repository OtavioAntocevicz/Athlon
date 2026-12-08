import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, ShieldCheck, Crown } from "lucide-react";
import type { AdminConta } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageEnter } from "@/components/ui/page-enter";
import { QueryError } from "@/components/ui/query-error";
import { ListSkeleton } from "@/components/ui/skeleton";
import { RowIcon, SheetList, SheetRow } from "@/components/ui/sheet-list";
import { Button } from "@/components/ui/button";
import { SoDono } from "./PermissoesAdmin";

export function resumoAdmin(a: AdminConta) {
  if (a.dono) return "Dono do sistema: acesso total";
  const partes = [
    a.ativo ? null : "Desativado",
    a.mfaAtivo ? null : "Autenticador ainda não configurado",
    a.permissoes.length === 0
      ? "Só visualiza"
      : `${a.permissoes.length} ${a.permissoes.length === 1 ? "permissão" : "permissões"}`,
  ].filter(Boolean);
  return partes.join(" · ");
}

/** Lista dos admins. Só o dono vê e gerencia. */
export function AdminAdminsPage() {
  const navigate = useNavigate();
  const { dono } = useAdminAcesso();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "admins"],
    queryFn: () => api<AdminConta[]>("/admin/admins"),
    enabled: dono,
  });

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <PageHeader
          title="Administradores"
          subtitle="Você é o dono: cria admins e escolhe o que cada um pode fazer"
          action={
            dono ? (
              <Button size="sm" onClick={() => navigate("/admin/administradores/novo")}>
                <Plus className="h-4 w-4" /> Novo admin
              </Button>
            ) : undefined
          }
        />

        {!dono && <SoDono />}
        {dono && isLoading && <ListSkeleton rows={2} rowClassName="h-[64px]" />}
        {dono && isError && (
          <QueryError message={getErrorMessage(error, "Não foi possível carregar os admins.")} onRetry={() => void refetch()} />
        )}

        {data && (
          <SheetList>
            {data.map((a) => (
              <SheetRow
                key={a.id}
                lead={<RowIcon icon={a.dono ? Crown : ShieldCheck} gold={a.dono} />}
                title={`${a.nome}${a.dono ? " (você)" : ""}`}
                subtitle={`${a.email} · ${resumoAdmin(a)}`}
                onClick={a.dono ? undefined : () => navigate(`/admin/administradores/${a.id}`)}
                chevron={!a.dono}
              />
            ))}
          </SheetList>
        )}

        {data && data.length === 1 && (
          <p className="mt-4 text-sm text-muted-foreground">
            Ainda não há outros admins. Um segundo admin também serve de reserva se você perder o acesso ao
            autenticador.
          </p>
        )}

        <p className="mt-6 text-[13px] leading-relaxed text-muted-foreground">
          Todo admin vê o painel, os treinadores, as turmas e os alunos. As permissões liberam o que ele pode mudar.
          Gerenciar admins é só seu, e a sua conta não pode ser excluída nem desativada.
        </p>
      </PageEnter>
    </AdminShell>
  );
}
