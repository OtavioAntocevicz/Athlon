import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Gift, Undo2 } from "lucide-react";
import type { AdminMensalidadeAcao, AdminMensalidadeAluno, StatusMensalidade } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { formatCentavosInput, maskCurrencyBRL, parseReaisToCentavos } from "@/lib/masks";
import { formatCurrency, formatMes } from "@/lib/format";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { useToast } from "@/components/ui/toast";

const MENSAGEM_ACAO: Record<AdminMensalidadeAcao, string> = {
  marcar_paga: "Mensalidade marcada como paga. O aluno foi avisado.",
  isentar: "Mensalidade isenta. O aluno foi avisado.",
  desfazer: "Pronto: a mensalidade voltou a ficar em aberto.",
};

/** Admin resolve uma mensalidade: paga, isenta, desfaz, ou muda valor e vencimento. */
export function MensalidadeAdminModal({
  mensalidade,
  alunoId,
  onClose,
}: {
  mensalidade: AdminMensalidadeAluno | null;
  alunoId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [valor, setValor] = useState("");
  const [vencimento, setVencimento] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!mensalidade) return;
    setValor(formatCentavosInput(mensalidade.valorCentavos));
    setVencimento(mensalidade.vencimento?.slice(0, 10) ?? "");
    setErro("");
  }, [mensalidade]);

  const atualizarTela = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "aluno", alunoId] });
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  const acao = useMutation({
    mutationFn: (a: AdminMensalidadeAcao) =>
      api(`/admin/mensalidades/${mensalidade!.id}/acao`, { method: "POST", body: JSON.stringify({ acao: a }) }),
    onSuccess: (_r, a) => {
      atualizarTela();
      toast(MENSAGEM_ACAO[a], "success");
      onClose();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível alterar a mensalidade.")),
  });

  const editar = useMutation({
    mutationFn: (dados: { valorCentavos?: number; vencimento?: string }) =>
      api(`/admin/mensalidades/${mensalidade!.id}`, { method: "PATCH", body: JSON.stringify(dados) }),
    onSuccess: () => {
      atualizarTela();
      toast("Mensalidade atualizada.", "success");
      onClose();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível salvar.")),
  });

  if (!mensalidade) return null;
  const m = mensalidade;
  const paga = m.status === "PAGO";
  const ocupado = acao.isPending || editar.isPending;

  const centavos = parseReaisToCentavos(valor);
  const mudouValor = !m.isentaPeloAdmin && centavos !== null && centavos !== m.valorCentavos;
  const mudouVencimento = Boolean(vencimento) && vencimento !== (m.vencimento?.slice(0, 10) ?? "");

  return (
    <Modal open onClose={onClose} title={`Mensalidade de ${formatMes(m.mesReferencia)}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-primary">{m.turmaNome}</p>
            <p className="text-xs text-muted-foreground">
              {m.isentaPeloAdmin ? "Isenta" : formatCurrency(m.valorCentavos)}
              {m.observacao && !m.isentaPeloAdmin ? ` · ${m.observacao}` : ""}
            </p>
          </div>
          <StatusBadge status={m.status as StatusMensalidade} />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {paga ? (
            <Button variant="outline" disabled={ocupado} onClick={() => acao.mutate("desfazer")} className="sm:col-span-2">
              <Undo2 className="h-4 w-4" />
              {m.isentaPeloAdmin ? "Desfazer isenção" : "Desfazer pagamento"}
            </Button>
          ) : (
            <>
              <Button disabled={ocupado} onClick={() => acao.mutate("marcar_paga")}>
                <CheckCircle2 className="h-4 w-4" /> Marcar como paga
              </Button>
              <Button variant="outline" disabled={ocupado} onClick={() => acao.mutate("isentar")}>
                <Gift className="h-4 w-4" /> Isentar este mês
              </Button>
            </>
          )}
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">
          {paga
            ? "A cobrança volta a ficar em aberto (atrasada, se o vencimento já passou)."
            : "Comprovante enviado deixa de valer. Isentar zera só esta mensalidade; dá para desfazer."}
        </p>

        <form
          className="space-y-3 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            editar.mutate({
              ...(mudouValor ? { valorCentavos: centavos! } : {}),
              ...(mudouVencimento ? { vencimento } : {}),
            });
          }}
        >
          <p className="text-sm font-semibold text-primary">Corrigir valor ou vencimento</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Valor (R$)</label>
              <MaskedInput mask={maskCurrencyBRL} value={valor} onChange={setValor} disabled={m.isentaPeloAdmin} />
              {m.isentaPeloAdmin && (
                <p className="mt-1 text-xs text-muted-foreground">Desfaça a isenção para mudar o valor.</p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Vencimento</label>
              <Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
            </div>
          </div>
          <Button type="submit" variant="outline" className="w-full" disabled={ocupado || (!mudouValor && !mudouVencimento)}>
            {editar.isPending ? "Salvando..." : "Salvar alteração"}
          </Button>
        </form>

        {erro && <p className="text-sm text-destructive">{erro}</p>}
      </div>
    </Modal>
  );
}
