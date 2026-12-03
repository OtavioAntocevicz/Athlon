import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Archive, ArchiveRestore, Trash2, AlertTriangle } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { SheetList, SheetRow } from "@/components/ui/sheet-list";
import { useToast } from "@/components/ui/toast";

interface TurmaItem {
  id: string;
  nome: string;
  modalidade: string;
  totalAlunos: number;
  mensalidadeCentavos: number;
  arquivadaEm: string | null;
}

type Aba = "ativas" | "arquivadas";

export function GerirTurmasPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [aba, setAba] = useState<Aba>("ativas");
  const [selecionada, setSelecionada] = useState<TurmaItem | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [erro, setErro] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["turmas", aba],
    queryFn: () => api<TurmaItem[]>(aba === "arquivadas" ? "/turmas?arquivadas=1" : "/turmas"),
  });

  const fechar = () => {
    setSelecionada(null);
    setExcluindo(false);
    setConfirmText("");
    setErro("");
  };

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ["turmas"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const arquivar = useMutation({
    mutationFn: (t: TurmaItem) =>
      api(`/turmas/${t.id}/${t.arquivadaEm ? "desarquivar" : "arquivar"}`, { method: "POST" }),
    onSuccess: (_d, t) => {
      toast(t.arquivadaEm ? "Turma reativada" : "Turma arquivada", "success");
      invalidar();
      fechar();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível concluir.")),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => api(`/turmas/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast("Turma excluída", "success");
      invalidar();
      fechar();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível excluir.")),
  });

  const podeExcluir = confirmText.trim().toUpperCase() === "EXCLUIR";

  return (
    <AppShell>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-3 pr-4 text-sm font-semibold text-ink transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      <PageHeader
        title="Gerir turmas"
        subtitle="Arquive turmas que pararam. O histórico de pagamentos e presenças continua guardado."
      />

      <SegmentedTabs
        tabs={[
          { id: "ativas", label: "Ativas" },
          { id: "arquivadas", label: "Arquivadas" },
        ]}
        value={aba}
        onChange={setAba}
      />

      <div className="mt-4">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : !data?.length ? (
          <p className="rounded-xl bg-white px-4 py-8 text-center text-sm text-muted-foreground">
            {aba === "arquivadas" ? "Nenhuma turma arquivada." : "Nenhuma turma ativa."}
          </p>
        ) : (
          <SheetList>
            {data.map((t) => (
              <SheetRow
                key={t.id}
                title={t.nome}
                subtitle={`${t.totalAlunos} ${t.totalAlunos === 1 ? "aluno" : "alunos"}, ${formatCurrency(t.mensalidadeCentavos)}/mês`}
                onClick={() => setSelecionada(t)}
              />
            ))}
          </SheetList>
        )}
      </div>

      <Modal open={!!selecionada} onClose={fechar} title={selecionada?.nome ?? ""}>
        {selecionada && !excluindo && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {selecionada.arquivadaEm
                ? "Reativar volta a turma para as listas, aceita novos alunos pelo código e retoma as mensalidades."
                : "Arquivar tira a turma das listas, para de gerar mensalidades e fecha o código de convite. Nada é apagado: você pode reativar quando quiser."}
            </p>
            <Button
              variant="accent"
              size="lg"
              disabled={arquivar.isPending}
              onClick={() => arquivar.mutate(selecionada)}
            >
              {selecionada.arquivadaEm ? (
                <>
                  <ArchiveRestore className="h-5 w-5" /> Reativar turma
                </>
              ) : (
                <>
                  <Archive className="h-5 w-5" /> Arquivar turma
                </>
              )}
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate(`/turmas/${selecionada.id}`)}>
              Abrir turma
            </Button>
            <button
              type="button"
              onClick={() => setExcluindo(true)}
              className="mx-auto block pt-1 text-sm font-semibold text-destructive underline-offset-2 hover:underline"
            >
              Excluir permanentemente
            </button>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
          </div>
        )}

        {selecionada && excluindo && (
          <div className="space-y-4">
            <div className="flex gap-2.5 rounded-[18px] bg-[#F7DDD9] p-3.5 text-[#9B2A1F]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm">
                <b>Ação irreversível.</b> Apaga a turma com todas as mensalidades, comprovantes,
                presenças e matrículas. Se a turma só parou, prefira arquivar.
              </p>
            </div>
            <div>
              <label htmlFor="confirma-excluir" className="mb-1.5 block text-sm font-semibold text-ink">
                Digite EXCLUIR para confirmar
              </label>
              <Input
                id="confirma-excluir"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                autoComplete="off"
              />
            </div>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <div className="grid grid-cols-[1fr_1.4fr] gap-2.5">
              <Button variant="outline" size="lg" onClick={() => setExcluindo(false)}>
                Voltar
              </Button>
              <Button
                variant="destructive"
                size="lg"
                disabled={!podeExcluir || excluir.isPending}
                onClick={() => excluir.mutate(selecionada.id)}
              >
                <Trash2 className="h-4 w-4" />
                {excluir.isPending ? "Excluindo..." : "Excluir"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
