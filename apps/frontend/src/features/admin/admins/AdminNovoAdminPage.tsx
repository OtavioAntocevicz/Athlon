import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { createAdminSchema, type AdminConta, type CreateAdminInput } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageEnter } from "@/components/ui/page-enter";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { PermissoesAdmin, SoDono } from "./PermissoesAdmin";

export function AdminNovoAdminPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { dono } = useAdminAcesso();
  const [erro, setErro] = useState("");

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateAdminInput>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: { nome: "", email: "", senha: "", permissoes: [] },
  });

  const onSubmit = async (input: CreateAdminInput) => {
    setErro("");
    try {
      const criado = await api<AdminConta>("/admin/admins", { method: "POST", body: JSON.stringify(input) });
      await qc.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast(`${criado.nome} agora é admin`, "success");
      navigate(`/admin/administradores/${criado.id}`, { state: { criado: true } });
    } catch (e) {
      setErro(getErrorMessage(e, "Não foi possível criar o admin."));
    }
  };

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <button
          type="button"
          onClick={() => navigate("/admin/administradores")}
          className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>

        <PageHeader title="Novo admin" subtitle="Você define a senha inicial e envia para a pessoa" />

        {!dono ? (
          <SoDono />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0">
            <Card className="space-y-4 p-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Nome</label>
                <Input placeholder="Nome do admin" autoComplete="off" {...register("nome")} />
                {errors.nome && <p className="mt-1 text-sm text-destructive">{errors.nome.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">E-mail</label>
                <Input type="email" placeholder="admin@email.com" autoComplete="off" {...register("email")} />
                {errors.email && <p className="mt-1 text-sm text-destructive">{errors.email.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Senha inicial</label>
                <Input
                  type="password"
                  placeholder="Mínimo 8, com letras e números"
                  autoComplete="new-password"
                  {...register("senha")}
                />
                {errors.senha && <p className="mt-1 text-sm text-destructive">{errors.senha.message}</p>}
                <p className="mt-1 text-xs text-muted-foreground">
                  Ele entra pela tela de login do treinador e, no primeiro acesso, configura o autenticador (MFA).
                </p>
              </div>
            </Card>

            <div>
              <p className="mb-1 text-sm font-semibold text-ink">O que ele pode fazer</p>
              <p className="mb-3 text-xs text-muted-foreground">
                Sem nada marcado, ele só visualiza o painel, os treinadores, as turmas e os alunos.
              </p>
              <Controller
                name="permissoes"
                control={control}
                render={({ field }) => <PermissoesAdmin value={field.value} onChange={field.onChange} />}
              />

              {erro && <p className="mt-4 text-sm text-destructive">{erro}</p>}
              <Button type="submit" size="lg" className="mt-4 w-full" disabled={isSubmitting}>
                {isSubmitting ? "Criando..." : "Criar admin"}
              </Button>
            </div>
          </form>
        )}
      </PageEnter>
    </AdminShell>
  );
}
