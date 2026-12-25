import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  adminUpdateAlunoSchema,
  adminUpdateProfessorSchema,
  type AdminAlunoDetalhe,
  type AdminProfessorDetalhe,
} from "@athlon/shared-types";
import type { ZodType } from "zod";
import { api, getErrorMessage } from "@/lib/api";
import { maskChavePix, maskCpf, maskRg, maskWhatsApp } from "@/lib/masks";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

function Campo({
  label,
  obrigatorio,
  erro,
  dica,
  children,
}: {
  label: string;
  obrigatorio?: boolean;
  erro?: string;
  dica?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">
        {label} {obrigatorio && <span className="text-destructive">*</span>}
      </label>
      {children}
      {erro && <p className="mt-1 text-sm text-destructive">{erro}</p>}
      {!erro && dica && <p className="mt-1 text-xs text-muted-foreground">{dica}</p>}
    </div>
  );
}

/** Valida com o mesmo schema da API e devolve o primeiro erro de cada campo. */
function validar<T>(schema: ZodType<T>, valores: unknown) {
  const r = schema.safeParse(valores);
  const erros: Record<string, string> = {};
  if (!r.success) {
    for (const issue of r.error.issues) {
      const campo = String(issue.path[0] ?? "");
      erros[campo] ??= issue.message;
    }
  }
  return { ok: r.success, dados: r.success ? r.data : null, erros };
}

function useSalvarCadastro(endpoint: string, chaveConsulta: unknown[], onClose: () => void) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [erro, setErro] = useState("");
  const salvar = useMutation({
    mutationFn: (dados: unknown) => api(endpoint, { method: "PATCH", body: JSON.stringify(dados) }),
    onSuccess: (atualizado) => {
      queryClient.setQueryData(chaveConsulta, atualizado);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast("Cadastro atualizado.", "success");
      onClose();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível salvar.")),
  });
  return { salvar, erro, setErro };
}

/** Admin corrige nome, e-mail de login e chave Pix do treinador. */
export function EditarProfessorModal({
  open,
  onClose,
  professor,
}: {
  open: boolean;
  onClose: () => void;
  professor: AdminProfessorDetalhe;
}) {
  const [form, setForm] = useState({ nome: "", email: "", chavePix: "" });
  const [tentou, setTentou] = useState(false);
  const { salvar, erro, setErro } = useSalvarCadastro(
    `/admin/professores/${professor.id}`,
    ["admin", "professor", professor.id],
    onClose,
  );

  useEffect(() => {
    if (!open) return;
    setForm({ nome: professor.nome, email: professor.email, chavePix: professor.chavePix ?? "" });
    setTentou(false);
    setErro("");
  }, [open, professor, setErro]);

  const v = validar(adminUpdateProfessorSchema, form);
  const emailMudou = form.email.trim().toLowerCase() !== professor.email.toLowerCase();

  return (
    <Modal open={open} onClose={onClose} title="Editar dados do treinador">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTentou(true);
          if (v.ok) salvar.mutate(v.dados);
        }}
      >
        <Campo label="Nome" obrigatorio erro={tentou ? v.erros.nome : undefined}>
          <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </Campo>
        <Campo
          label="E-mail de login"
          obrigatorio
          erro={tentou ? v.erros.email : undefined}
          dica={emailMudou ? "Ele passa a entrar com este e-mail, já confirmado." : undefined}
        >
          <Input
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Campo>
        <Campo label="Chave PIX" obrigatorio erro={tentou ? v.erros.chavePix : undefined}>
          <MaskedInput
            inputMode="text"
            autoComplete="off"
            mask={maskChavePix}
            value={form.chavePix}
            onChange={(chavePix) => setForm({ ...form, chavePix })}
          />
        </Campo>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="w-full" disabled={salvar.isPending}>
          {salvar.isPending ? "Salvando..." : "Salvar"}
        </Button>
      </form>
    </Modal>
  );
}

/** Admin corrige o cadastro do aluno; com conta no app, o e-mail é o do login. */
export function EditarAlunoModal({
  open,
  onClose,
  aluno,
}: {
  open: boolean;
  onClose: () => void;
  aluno: AdminAlunoDetalhe;
}) {
  const vazio = { nome: "", sobrenome: "", email: "", telefone: "", rg: "", cpf: "" };
  const [form, setForm] = useState(vazio);
  const [tentou, setTentou] = useState(false);
  const { salvar, erro, setErro } = useSalvarCadastro(
    `/admin/alunos/${aluno.id}`,
    ["admin", "aluno", aluno.id],
    onClose,
  );

  useEffect(() => {
    if (!open) return;
    setForm({
      nome: aluno.nome,
      sobrenome: aluno.sobrenome ?? "",
      email: aluno.email ?? "",
      telefone: aluno.telefone ? maskWhatsApp(aluno.telefone) : "",
      rg: aluno.rg ? maskRg(aluno.rg) : "",
      cpf: aluno.cpf ? maskCpf(aluno.cpf) : "",
    });
    setTentou(false);
    setErro("");
  }, [open, aluno, setErro]);

  const v = validar(adminUpdateAlunoSchema, form);
  const erroEmail = aluno.temConta && !form.email.trim() ? "Ele entra no app com o e-mail: não pode ficar vazio" : v.erros.email;
  const emailMudou = form.email.trim().toLowerCase() !== (aluno.email ?? "").toLowerCase();
  const set = (campo: keyof typeof vazio) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  return (
    <Modal open={open} onClose={onClose} title="Editar dados do aluno">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTentou(true);
          if (v.ok && !(aluno.temConta && !form.email.trim())) salvar.mutate(v.dados);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Nome" obrigatorio erro={tentou ? v.erros.nome : undefined}>
            <Input value={form.nome} onChange={(e) => set("nome")(e.target.value)} />
          </Campo>
          <Campo label="Sobrenome" erro={tentou ? v.erros.sobrenome : undefined}>
            <Input value={form.sobrenome} onChange={(e) => set("sobrenome")(e.target.value)} />
          </Campo>
        </div>
        <Campo
          label={aluno.temConta ? "E-mail de login" : "E-mail"}
          obrigatorio={aluno.temConta}
          erro={tentou ? erroEmail : undefined}
          dica={aluno.temConta && emailMudou ? "Ele passa a entrar com este e-mail, já confirmado." : undefined}
        >
          <Input type="email" autoComplete="off" value={form.email} onChange={(e) => set("email")(e.target.value)} />
        </Campo>
        <Campo label="WhatsApp" erro={tentou ? v.erros.telefone : undefined}>
          <MaskedInput inputMode="tel" mask={maskWhatsApp} value={form.telefone} onChange={set("telefone")} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="RG" erro={tentou ? v.erros.rg : undefined}>
            <MaskedInput inputMode="text" mask={maskRg} value={form.rg} onChange={set("rg")} />
          </Campo>
          <Campo label="CPF" erro={tentou ? v.erros.cpf : undefined}>
            <MaskedInput mask={maskCpf} value={form.cpf} onChange={set("cpf")} />
          </Campo>
        </div>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="w-full" disabled={salvar.isPending}>
          {salvar.isPending ? "Salvando..." : "Salvar"}
        </Button>
      </form>
    </Modal>
  );
}
