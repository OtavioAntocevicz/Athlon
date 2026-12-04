import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type ConfigPix = { chavePix: string | null; recebedor: string | null };

/** Pix do dono do ATHLON, exibido na tela de assinatura dos professores. */
export function AdminPixPlataformaSection() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data } = useQuery({
    queryKey: ["admin", "assinaturas", "config"],
    queryFn: () => api<ConfigPix>("/admin/assinaturas/config"),
  });
  const [chave, setChave] = useState("");
  const [recebedor, setRecebedor] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!data) return;
    setChave(data.chavePix ?? "");
    setRecebedor(data.recebedor ?? "");
  }, [data]);

  const salvar = useMutation({
    mutationFn: () =>
      api<ConfigPix>("/admin/assinaturas/config", {
        method: "PUT",
        body: JSON.stringify({ chavePix: chave || null, recebedor: recebedor || null }),
      }),
    onSuccess: (d) => {
      queryClient.setQueryData(["admin", "assinaturas", "config"], d);
      setErro("");
      toast("Pix salvo", "success");
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível salvar.")),
  });

  return (
    <section className="mt-6 rounded-3xl bg-white p-4" aria-labelledby="pix-plataforma">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-accent text-wood-dark">
          <Wallet className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id="pix-plataforma" className="text-[15px] font-semibold text-ink">
            Recebimento das assinaturas
          </h2>
          <p className="text-[13px] text-muted-foreground">Pix que os treinadores usam para pagar você.</p>
        </div>
      </div>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          salvar.mutate();
        }}
      >
        <div>
          <label htmlFor="pix-chave" className="mb-1.5 block text-sm font-semibold text-ink">
            Chave Pix
          </label>
          <Input id="pix-chave" value={chave} onChange={(e) => setChave(e.target.value)} placeholder="E-mail, CPF, CNPJ, telefone ou chave aleatória" />
        </div>
        <div>
          <label htmlFor="pix-recebedor" className="mb-1.5 block text-sm font-semibold text-ink">
            Nome do recebedor
          </label>
          <Input id="pix-recebedor" value={recebedor} onChange={(e) => setRecebedor(e.target.value)} placeholder="Como aparece no banco" />
        </div>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" variant="accent" disabled={salvar.isPending}>
          {salvar.isPending ? "Salvando..." : "Salvar Pix"}
        </Button>
      </form>
    </section>
  );
}
