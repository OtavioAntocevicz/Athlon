import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { formatCentavosInput, maskCurrencyBRL, parseReaisToCentavos } from "@/lib/masks";
import { cn } from "@/lib/cn";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ValorAlunoAlvo = {
  alunoId: string;
  alunoNome: string;
  turmaId: string;
  turmaNome: string;
  valorTurmaCentavos: number | null;
  valorCentavos: number | null;
  isento: boolean;
  motivo: string | null;
};

type Modo = "turma" | "proprio" | "isento";

/** Desconto, bolsa ou isenção do aluno numa turma. Vale da mensalidade em aberto em diante. */
export function ValorAlunoModal({ alvo, onClose }: { alvo: ValorAlunoAlvo | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [modo, setModo] = useState<Modo>("turma");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!alvo) return;
    setModo(alvo.isento ? "isento" : alvo.valorCentavos != null ? "proprio" : "turma");
    setValor(alvo.valorCentavos ? formatCentavosInput(alvo.valorCentavos) : "");
    setMotivo(alvo.motivo ?? "");
    setErro("");
  }, [alvo]);

  const salvar = useMutation({
    mutationFn: () =>
      api(`/turmas/${alvo!.turmaId}/alunos/${alvo!.alunoId}/valor`, {
        method: "PATCH",
        body: JSON.stringify({
          valorCentavos: modo === "proprio" ? parseReaisToCentavos(valor) : null,
          isento: modo === "isento",
          motivo: modo === "turma" ? null : motivo || null,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["aluno", alvo!.alunoId] });
      void queryClient.invalidateQueries({ queryKey: ["mensalidades"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível salvar.")),
  });

  const opcoes: { id: Modo; titulo: string; desc: string }[] = [
    {
      id: "turma",
      titulo: "Valor da turma",
      desc: alvo?.valorTurmaCentavos ? `${formatCurrency(alvo.valorTurmaCentavos)} por mês` : "Valor padrão",
    },
    { id: "proprio", titulo: "Valor próprio", desc: "Desconto, bolsa parcial ou valor de irmão" },
    { id: "isento", titulo: "Isento", desc: "Não gera mensalidade para este aluno" },
  ];

  return (
    <Modal open={!!alvo} onClose={onClose} title="Mensalidade do aluno">
      {alvo && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modo === "proprio" && !parseReaisToCentavos(valor)) {
              setErro("Informe o valor mensal.");
              return;
            }
            salvar.mutate();
          }}
        >
          <p className="text-sm text-muted-foreground">
            {alvo.alunoNome}, {alvo.turmaNome}. Vale para a mensalidade em aberto e as próximas.
          </p>
          <div className="space-y-2" role="radiogroup" aria-label="Tipo de valor">
            {opcoes.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={modo === o.id}
                onClick={() => setModo(o.id)}
                className={cn(
                  "flex w-full flex-col items-start rounded-[18px] px-4 py-3 text-left ring-[1.5px] ring-inset transition-colors",
                  modo === o.id ? "bg-[#FBEFC8] ring-accent" : "bg-white ring-line hover:bg-muted/40",
                )}
              >
                <span className="text-[15px] font-semibold text-ink">{o.titulo}</span>
                <span className="text-[13px] text-muted-foreground">{o.desc}</span>
              </button>
            ))}
          </div>
          {modo === "proprio" && (
            <div>
              <label htmlFor="valor-aluno" className="mb-1.5 block text-sm font-semibold text-ink">
                Valor mensal (R$)
              </label>
              <Input
                id="valor-aluno"
                inputMode="numeric"
                placeholder="60,00"
                value={valor}
                onChange={(e) => setValor(maskCurrencyBRL(e.target.value))}
              />
            </div>
          )}
          {modo !== "turma" && (
            <div>
              <label htmlFor="motivo-aluno" className="mb-1.5 block text-sm font-semibold text-ink">
                Motivo (opcional, só você vê)
              </label>
              <Input
                id="motivo-aluno"
                placeholder="Ex.: bolsa atleta, irmão"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>
          )}
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" variant="accent" size="lg" disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      )}
    </Modal>
  );
}
