import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, X } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { formatCurrency, formatMes, formatDate } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { ComprovantePreview } from "@/components/domain/ComprovantePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import type { InadimplenciaPrevisao, StatusMensalidade } from "@athlon/shared-types";

interface ComprovanteDetail {
  id: string;
  alunoNome: string;
  turmaNome: string;
  mesReferencia: string;
  valorCentavos: number;
  vencimento: string | null;
  status: StatusMensalidade;
  enviadoEm: string;
  arquivoUrl: string;
  inadimplencia?: InadimplenciaPrevisao | null;
}

export function ComprovanteValidacaoPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [showRecusa, setShowRecusa] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["comprovante", id],
    queryFn: () => api<ComprovanteDetail>(`/comprovantes/${id}`),
    enabled: !!id,
  });

  const aprovar = useMutation({
    mutationFn: () => api(`/comprovantes/${id}/aprovar`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comprovantes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate("/comprovantes");
    },
  });

  const recusar = useMutation({
    mutationFn: () =>
      api(`/comprovantes/${id}/recusar`, {
        method: "POST",
        body: JSON.stringify({ motivo }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comprovantes"] });
      navigate("/comprovantes");
    },
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="h-60 animate-pulse rounded-xl bg-muted mt-4" />
      </AppShell>
    );
  }

  if (isError || !data) {
    return (
      <AppShell>
        <QueryError
          message={getErrorMessage(error, "Não foi possível carregar o comprovante.")}
          onRetry={() => void refetch()}
        />
      </AppShell>
    );
  }

  const initials = data.alunoNome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <AppShell>
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          onClick={() => navigate(-1)}
          aria-label="Voltar"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink hover:bg-muted"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <StatusBadge status={data.status} />
      </div>
      <h1 className="num mb-5 mt-3 text-[40px] leading-none text-ink">Validar comprovante</h1>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-4">
        <div className="rounded-3xl bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="num flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-wood text-xl text-accent">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold text-ink">{data.alunoNome}</p>
              <p className="truncate text-[13px] text-muted-foreground">
                {data.turmaNome}, enviado em {formatDate(data.enviadoEm)}
              </p>
            </div>
          </div>
          <div className="mt-4 overflow-hidden rounded-[18px] bg-background p-2">
            <ComprovantePreview url={data.arquivoUrl} />
          </div>
        </div>

        <div className="mt-3 lg:mt-0">
          <div className="divide-y divide-[#ECE8E3] rounded-3xl bg-white px-4">
            <div className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-muted-foreground">Mensalidade</span>
              <b className="text-right text-ink">{formatMes(data.mesReferencia)}</b>
            </div>
            <div className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-muted-foreground">Valor cobrado</span>
              <b className="num text-2xl leading-none text-ink">{formatCurrency(data.valorCentavos)}</b>
            </div>
            {data.vencimento && (
              <div className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="text-muted-foreground">Vencimento</span>
                <b className="text-ink">{formatDate(data.vencimento)}</b>
              </div>
            )}
          </div>

          {data.inadimplencia?.desbloquearaAoPagar && (
            <div className="mt-3 rounded-[18px] bg-[#FBEFC8] p-4 text-[#6A4E00]">
              <p className="text-sm font-semibold">Desbloqueio automático</p>
              <p className="mt-1 text-sm">
                Ao aprovar, <strong>{data.alunoNome}</strong> deixa de estar bloqueado por
                inadimplência nesta turma.
              </p>
            </div>
          )}

          {showRecusa ? (
            <div className="mt-4 space-y-3 rounded-3xl bg-white p-4">
              <label htmlFor="motivo-recusa" className="text-sm font-semibold text-ink">
                Motivo da recusa
              </label>
              <Input
                id="motivo-recusa"
                placeholder="Ex.: valor diferente da mensalidade"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
              <div className="grid grid-cols-[1fr_1.4fr] gap-2.5">
                <Button variant="outline" size="lg" onClick={() => setShowRecusa(false)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  size="lg"
                  disabled={recusar.isPending || motivo.length < 3}
                  onClick={() => recusar.mutate()}
                >
                  Confirmar recusa
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-[1fr_1.4fr] gap-2.5">
              <Button variant="destructive" size="lg" onClick={() => setShowRecusa(true)}>
                <X className="h-5 w-5" /> Recusar
              </Button>
              <Button
                variant="accent"
                size="lg"
                disabled={aprovar.isPending}
                onClick={() => aprovar.mutate()}
              >
                <Check className="h-5 w-5" strokeWidth={2.8} /> Aprovar
              </Button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
