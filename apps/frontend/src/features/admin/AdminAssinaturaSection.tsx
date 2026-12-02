import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FileText, Lock, Pencil, Unlock, X } from "lucide-react";
import type { AssinaturaPagamentoResumo, FichaAssinaturaAdmin } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency, formatDate, formatMes } from "@/lib/format";
import { formatCentavosInput, maskCurrencyBRL, parseReaisToCentavos } from "@/lib/masks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { useToast } from "@/components/ui/toast";

const FORMAS = [
  { value: "PIX", label: "Pix" },
  { value: "TRANSFERENCIA", label: "Transferência" },
  { value: "DINHEIRO", label: "Dinheiro" },
  { value: "OUTRO", label: "Outro" },
] as const;

const selectCls =
  "flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm";

/** Ficha de cliente do professor: valor combinado, vencimento, cobranças e baixas. */
export function AdminAssinaturaSection({ professorId }: { professorId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const key = ["admin", "assinatura", professorId];
  const { data, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: () => api<FichaAssinaturaAdmin>(`/admin/assinaturas/professores/${professorId}`),
  });

  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [dia, setDia] = useState("10");
  const [inicio, setInicio] = useState("");
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState("");
  const [baixa, setBaixa] = useState<AssinaturaPagamentoResumo | null>(null);
  const [forma, setForma] = useState<string>("PIX");
  const [recusa, setRecusa] = useState<AssinaturaPagamentoResumo | null>(null);
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    if (!data) return;
    setValor(data.valorCentavos ? formatCentavosInput(data.valorCentavos) : "");
    setDia(String(data.diaVencimento ?? 10));
    setInicio(data.inicio ?? new Date().toISOString().slice(0, 10));
    setObs(data.observacoes ?? "");
    if (!data.configurada) setEditando(true);
  }, [data]);

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ["admin", "assinaturas", "resumo"] });
  };

  const salvar = useMutation({
    mutationFn: () =>
      api(`/admin/assinaturas/professores/${professorId}`, {
        method: "PUT",
        body: JSON.stringify({
          valorCentavos: parseReaisToCentavos(valor),
          diaVencimento: Number(dia),
          inicio: inicio || null,
          observacoes: obs || null,
        }),
      }),
    onSuccess: () => {
      setEditando(false);
      setErro("");
      toast("Assinatura salva", "success");
      invalidar();
    },
    onError: (e) => setErro(getErrorMessage(e, "Não foi possível salvar.")),
  });

  const marcarPago = useMutation({
    mutationFn: (p: AssinaturaPagamentoResumo) =>
      api(`/admin/assinaturas/pagamentos/${p.id}/marcar-pago`, {
        method: "POST",
        body: JSON.stringify({ formaPagamento: forma }),
      }),
    onSuccess: () => {
      setBaixa(null);
      toast("Pagamento registrado", "success");
      invalidar();
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível registrar."), "error"),
  });

  const recusar = useMutation({
    mutationFn: (p: AssinaturaPagamentoResumo) =>
      api(`/admin/assinaturas/pagamentos/${p.id}/recusar`, {
        method: "POST",
        body: JSON.stringify({ motivo }),
      }),
    onSuccess: () => {
      setRecusa(null);
      setMotivo("");
      toast("Comprovante recusado", "default");
      invalidar();
    },
    onError: (e) => toast(getErrorMessage(e, "Não foi possível recusar."), "error"),
  });

  const desbloquear = useMutation({
    mutationFn: () =>
      api<{ liberadaAte: string }>(`/admin/assinaturas/professores/${professorId}/desbloquear`, {
        method: "POST",
      }),
    onSuccess: (r) => {
      toast(`Acesso liberado até ${formatDate(r.liberadaAte)}`, "success");
      invalidar();
    },
  });

  if (isLoading) return <div className="mt-8 h-40 animate-pulse rounded-3xl bg-muted" />;
  if (error || !data) {
    return (
      <p className="mt-8 rounded-xl bg-[#F7DDD9] p-4 text-sm text-[#9B2A1F]">
        {getErrorMessage(error, "Não foi possível carregar a assinatura.")}
      </p>
    );
  }

  const atrasadas = data.pagamentos.filter((p) => p.status === "ATRASADO").length;

  return (
    <section className="mt-8" aria-labelledby="assinatura-titulo">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="assinatura-titulo" className="text-[17px] font-semibold text-ink">
          Assinatura do professor
        </h2>
        {data.configurada && !editando && (
          <Button variant="outline" size="sm" onClick={() => setEditando(true)}>
            <Pencil className="h-4 w-4" /> Editar
          </Button>
        )}
      </div>

      {data.bloqueada && (
        <div className="mb-3 rounded-xl bg-[#F7DDD9] p-4 text-[#9B2A1F]">
          <p className="flex items-start gap-2.5 text-sm">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <b>Acesso bloqueado</b> com {atrasadas} mensalidades em atraso. Os alunos dele continuam
              usando o app.
            </span>
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            disabled={desbloquear.isPending}
            onClick={() => desbloquear.mutate()}
          >
            <Unlock className="h-4 w-4" /> Liberar por 7 dias
          </Button>
        </div>
      )}
      {!data.bloqueada && data.liberadaAte && data.liberadaAte >= new Date().toISOString().slice(0, 10) && (
        <p className="mb-3 rounded-xl bg-[#FBEFC8] p-3 text-sm text-[#5A4200]">
          Acesso liberado manualmente até {formatDate(data.liberadaAte)}.
        </p>
      )}

      {editando ? (
        <form
          className="space-y-4 rounded-3xl bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!parseReaisToCentavos(valor)) {
              setErro("Informe o valor mensal combinado.");
              return;
            }
            salvar.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ass-valor" className="mb-1.5 block text-sm font-semibold text-ink">
                Valor mensal (R$)
              </label>
              <Input
                id="ass-valor"
                inputMode="numeric"
                placeholder="150,00"
                value={valor}
                onChange={(e) => setValor(maskCurrencyBRL(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="ass-dia" className="mb-1.5 block text-sm font-semibold text-ink">
                Dia do vencimento
              </label>
              <select id="ass-dia" className={selectCls} value={dia} onChange={(e) => setDia(e.target.value)}>
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Dia {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ass-inicio" className="mb-1.5 block text-sm font-semibold text-ink">
                Início da cobrança
              </label>
              <Input id="ass-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">
                Se o vencimento do mês já passou nessa data, a primeira cobrança fica para o mês seguinte.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ass-obs" className="mb-1.5 block text-sm font-semibold text-ink">
                Observações (só você vê)
              </label>
              <textarea
                id="ass-obs"
                rows={3}
                className="flex w-full rounded-lg border-[1.5px] border-line bg-white px-4 py-3 text-base text-ink focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm"
                placeholder="Quem indicou, combinados, número de turmas..."
                value={obs}
                onChange={(e) => setObs(e.target.value)}
              />
            </div>
          </div>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" variant="accent" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : data.configurada ? "Salvar alterações" : "Ativar cobrança"}
            </Button>
            {data.configurada && (
              <Button type="button" variant="outline" onClick={() => setEditando(false)}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white p-4">
            <p className="num text-[30px] leading-none text-primary">{formatCurrency(data.valorCentavos ?? 0)}</p>
            <p className="mt-1 text-sm font-semibold text-ink">por mês, dia {data.diaVencimento}</p>
          </div>
          <div className="rounded-xl bg-white p-4">
            <p className={`num text-[30px] leading-none ${atrasadas ? "text-destructive" : "text-success"}`}>
              {atrasadas}
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {atrasadas === 1 ? "mensalidade atrasada" : "mensalidades atrasadas"}
            </p>
          </div>
          {data.observacoes && (
            <p className="col-span-2 rounded-xl bg-white p-4 text-sm text-muted-foreground">{data.observacoes}</p>
          )}
        </div>
      )}

      {data.pagamentos.length > 0 && (
        <div className="mt-3 divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white">
          {data.pagamentos.map((p) => {
            const aberta = ["PENDENTE", "ATRASADO", "RECUSADO"].includes(p.status);
            return (
              <div key={p.id} className="px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[15px] font-semibold text-ink">
                    {p.mesReferencia ? formatMes(p.mesReferencia) : "-"}
                  </p>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <p className="min-w-0 text-[13px] text-muted-foreground">
                    {p.status === "PAGO" && p.pagoEm
                      ? `Pago em ${formatDate(p.pagoEm)}${p.formaPagamento ? `, ${FORMAS.find((f) => f.value === p.formaPagamento)?.label ?? p.formaPagamento}` : ""}`
                      : p.vencimento
                        ? `Vence em ${formatDate(p.vencimento)}`
                        : ""}
                  </p>
                  <span className="num shrink-0 text-xl leading-none text-ink">{formatCurrency(p.valorCentavos)}</span>
                </div>
                {p.status === "EM_ANALISE" && (
                  <div className="mt-3 flex w-full flex-wrap gap-2">
                    {p.comprovante?.arquivoUrl && (
                      <a
                        href={p.comprovante.arquivoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-2 rounded-full bg-muted px-4 text-sm font-semibold text-ink"
                      >
                        <FileText className="h-4 w-4" /> Ver comprovante
                      </a>
                    )}
                    <Button size="sm" variant="accent" onClick={() => { setForma("PIX"); setBaixa(p); }}>
                      <Check className="h-4 w-4" /> Aprovar
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRecusa(p)}>
                      <X className="h-4 w-4" /> Recusar
                    </Button>
                  </div>
                )}
                {aberta && (
                  <div className="mt-3 flex w-full">
                    <Button size="sm" variant="outline" onClick={() => { setForma("PIX"); setBaixa(p); }}>
                      Registrar pagamento
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!baixa} onClose={() => setBaixa(null)} title="Registrar pagamento">
        {baixa && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              <span>{baixa.mesReferencia ? formatMes(baixa.mesReferencia) : ""}</span>,{" "}
              {formatCurrency(baixa.valorCentavos)}. O professor recebe um aviso de pagamento confirmado.
            </p>
            <div>
              <label htmlFor="ass-forma" className="mb-1.5 block text-sm font-semibold text-ink">
                Forma de pagamento
              </label>
              <select id="ass-forma" className={selectCls} value={forma} onChange={(e) => setForma(e.target.value)}>
                {FORMAS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <Button variant="accent" size="lg" disabled={marcarPago.isPending} onClick={() => marcarPago.mutate(baixa)}>
              <Check className="h-5 w-5" /> Confirmar pagamento
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={!!recusa} onClose={() => setRecusa(null)} title="Recusar comprovante">
        {recusa && (
          <div className="space-y-4">
            <label htmlFor="ass-motivo" className="block text-sm font-semibold text-ink">
              Motivo (o professor vai ver)
            </label>
            <Input
              id="ass-motivo"
              placeholder="Ex.: valor diferente do combinado"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
            <Button
              variant="destructive"
              size="lg"
              disabled={recusar.isPending || motivo.trim().length < 3}
              onClick={() => recusar.mutate(recusa)}
            >
              Confirmar recusa
            </Button>
          </div>
        )}
      </Modal>
    </section>
  );
}
