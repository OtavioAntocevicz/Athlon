import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { passwordSchema } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

/** Admin define a senha de alguém (treinador, aluno ou outro admin). As sessões da pessoa são encerradas. */
export function NovaSenhaModal({
  open,
  onClose,
  endpoint,
  nome,
  aviso,
}: {
  open: boolean;
  onClose: () => void;
  /** Ex.: `/admin/alunos/123/senha` */
  endpoint: string;
  nome: string;
  aviso?: string;
}) {
  const { toast } = useToast();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (open) {
      setSenha("");
      setErro("");
    }
  }, [open]);

  const salvar = useMutation({
    mutationFn: () => api(endpoint, { method: "POST", body: JSON.stringify({ senha }) }),
    onSuccess: () => {
      onClose();
      toast(`Senha nova salva. Envie para ${nome}.`, "success");
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível trocar a senha.")),
  });

  const valida = passwordSchema.safeParse(senha);

  return (
    <Modal open={open} onClose={onClose} title="Definir nova senha">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {nome} sai de todos os aparelhos e passa a entrar com a senha nova. {aviso}
        </p>
        <Input
          type="password"
          placeholder="Mínimo 8, com letras e números"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {senha && !valida.success && <p className="text-sm text-destructive">{valida.error.issues[0]?.message}</p>}
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button className="w-full" disabled={!valida.success || salvar.isPending} onClick={() => salvar.mutate()}>
          {salvar.isPending ? "Salvando..." : "Salvar senha"}
        </Button>
      </div>
    </Modal>
  );
}
