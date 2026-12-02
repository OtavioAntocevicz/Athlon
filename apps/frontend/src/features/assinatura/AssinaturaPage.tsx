import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, FileUp, Lock, LogOut } from "lucide-react";
import type { AssinaturaPagamentoResumo, MinhaAssinatura } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency, formatDate, formatMes } from "@/lib/format";
import { enviarComprovanteArquivo } from "@/lib/upload-comprovante";
import { copyTextWithToast } from "@/lib/copy-with-toast";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/ui/query-error";
import { CourtLines } from "@/components/ui/court-lines";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";
import { useToast } from "@/components/ui/toast";

const ABERTOS = ["ATRASADO", "RECUSADO", "PENDENTE", "EM_ANALISE"];

/** A cobrança em destaque: a mais antiga ainda não paga; senão, a do mês. */
function emFoco(pagamentos: AssinaturaPagamentoResumo[]) {
  const abertas = pagamentos
    .filter((p) => ABERTOS.includes(p.status))
    .sort((a, b) => String(a.mesReferencia).localeCompare(String(b.mesReferencia)));
  return abertas[0] ?? pagamentos[0] ?? null;
}

export function AssinaturaPage() {
  const { user, refreshUser, logout } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [erroUpload, setErroUpload] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["assinatura"],
    queryFn: () => api<MinhaAssinatura>("/assinatura"),
  });

  // Sincroniza o bloqueio guardado na sessão com o estado real.
  useEffect(() => {
    if (data && !!user?.assinaturaBloqueada !== data.bloqueada) {
      void refreshUser();
    }
  }, [data, user?.assinaturaBloqueada, refreshUser]);

  const foco = data ? emFoco(data.pagamentos) : null;

  const enviar = useMutation({
    mutationFn: (file: File) =>
      enviarComprovanteArquivo(
        file,
        `/assinatura/pagamentos/${foco!.id}/upload-url`,
        `/assinatura/pagamentos/${foco!.id}/comprovante`,
      ),
    onSuccess: () => {
      setErroUpload("");
      toast("Comprovante enviado", "success");
      void queryClient.invalidateQueries({ queryKey: ["assinatura"] });
    },
    onError: (e) => setErroUpload(getErrorMessage(e, "Não foi possível enviar o comprovante.")),
  });

  if (isLoading) {
    return (
      <AppShell showNav={!user?.assinaturaBloqueada}>
        <div className="space-y-3 pt-2">
          <div className="h-48 animate-pulse rounded-3xl bg-muted" />
          <div className="h-40 animate-pulse rounded-3xl bg-muted" />
        </div>
      </AppShell>
    );
  }

  if (isError || !data) {
    return (
      <AppShell showNav={!user?.assinaturaBloqueada}>
        <QueryError
          message={getErrorMessage(error, "Não foi possível carregar sua assinatura.")}
          onRetry={() => void refetch()}
        />
      </AppShell>
    );
  }

  const atrasadas = data.pagamentos.filter((p) => p.status === "ATRASADO").length;
  const podeEnviar = !!foco && ["PENDENTE", "ATRASADO", "RECUSADO"].includes(foco.status);
  const emDia = !foco || !ABERTOS.includes(foco.status);

  const titulo = data.bloqueada
    ? "Acesso bloqueado"
    : !data.configurada
      ? "Assinatura ativa"
      : emDia
        ? "Tudo em dia"
        : foco?.status === "EM_ANALISE"
          ? "Comprovante em análise"
          : foco?.status === "ATRASADO"
            ? "Assinatura em atraso"
            : "Próxima mensalidade";

  const subtitulo = data.bloqueada
    ? `Há ${atrasadas} mensalidades do ATHLON em atraso. Pague para liberar suas turmas. Seus alunos continuam usando o app normalmente.`
    : !data.configurada
      ? "Nenhuma cobrança configurada para a sua conta."
      : emDia
        ? "Obrigado! Sua assinatura do ATHLON está paga."
        : foco?.status === "EM_ANALISE"
          ? "Recebemos seu comprovante. Você recebe um aviso quando for confirmado."
          : foco?.status === "ATRASADO"
            ? `Com ${data.mesesParaBloqueio} mensalidades em atraso o acesso às turmas é bloqueado.`
            : foco?.vencimento
              ? `Vence em ${formatDate(foco.vencimento)}.`
              : "";

  return (
    <AppShell showNav={!data.bloqueada}>
      <section
        className={`relative overflow-hidden rounded-3xl px-5 py-5 ${data.bloqueada ? "bg-[#7A2318] text-white" : "bg-wood"}`}
      >
        <CourtLines variant="side" />
        <div className="relative">
          <p className="text-sm text-white/80">Assinatura ATHLON</p>
          <h1 className="num mt-1 flex items-center gap-2 text-[40px] leading-none">
            {data.bloqueada && <Lock className="h-8 w-8 shrink-0" aria-hidden />}
            {titulo}
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">{subtitulo}</p>
        </div>
      </section>

      {foco && !emDia && (
        <section aria-label="Mensalidade em aberto" className="mt-3.5 overflow-hidden rounded-3xl bg-white">
          <div className="flex flex-col gap-2 px-[18px] pb-4 pt-[18px]">
            <div className="flex items-center justify-between gap-3">
              <span className="truncate text-[15px] font-semibold text-ink">
                {foco.mesReferencia ? formatMes(foco.mesReferencia) : "Mensalidade"}
              </span>
              <StatusBadge status={foco.status} />
            </div>
            <span className="num text-[52px] leading-[0.95] text-ink">
              {formatCurrency(foco.valorCentavos)}
            </span>
            {foco.vencimento && (
              <span className="text-sm text-muted-foreground">Vencimento {formatDate(foco.vencimento)}</span>
            )}
            {foco.status === "RECUSADO" && foco.motivoRecusa && (
              <p className="rounded-[14px] bg-[#F7DDD9] px-3 py-2 text-sm text-[#9B2A1F]">
                Comprovante recusado: {foco.motivoRecusa}
              </p>
            )}
          </div>

          {podeEnviar && (
            <div className="flex flex-col gap-3 border-t border-dashed border-line px-[18px] pb-[18px] pt-3.5">
              {data.pix.chavePix ? (
                <>
                  <div className="min-w-0">
                    <p className="text-[13px] text-muted-foreground">
                      Chave Pix{data.pix.recebedor ? ` de ${data.pix.recebedor}` : ""}
                    </p>
                    <p className="break-all text-[15px] font-semibold text-ink">{data.pix.chavePix}</p>
                  </div>
                  <Button
                    variant="accent"
                    size="lg"
                    onClick={() => void copyTextWithToast(data.pix.chavePix!, toast, "Chave Pix copiada")}
                  >
                    <Copy className="h-[18px] w-[18px]" strokeWidth={2.4} /> Copiar chave Pix
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  A chave Pix ainda não foi informada. Fale com o suporte do ATHLON para pagar.
                </p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) enviar.mutate(file);
                }}
              />
              <Button
                variant="secondary"
                size="lg"
                disabled={enviar.isPending}
                onClick={() => fileRef.current?.click()}
              >
                <FileUp className="h-[18px] w-[18px]" />
                {enviar.isPending ? "Enviando..." : "Já paguei, enviar comprovante"}
              </Button>
              {erroUpload && <p className="text-sm text-destructive">{erroUpload}</p>}
            </div>
          )}
        </section>
      )}

      {data.configurada && data.valorCentavos != null && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white p-4">
            <p className="num text-[30px] leading-none text-primary">{formatCurrency(data.valorCentavos)}</p>
            <p className="mt-1 text-sm font-semibold text-ink">por mês</p>
          </div>
          <div className="rounded-xl bg-white p-4">
            <p className="num text-[30px] leading-none text-primary">Dia {data.diaVencimento}</p>
            <p className="mt-1 text-sm font-semibold text-ink">vencimento</p>
          </div>
        </div>
      )}

      {data.pagamentos.length > 0 && (
        <>
          <SectionTitle>Histórico</SectionTitle>
          <SheetList>
            {data.pagamentos.map((p) => (
              <SheetRow
                key={p.id}
                title={<span>{p.mesReferencia ? formatMes(p.mesReferencia) : "-"}</span>}
                subtitle={
                  p.status === "PAGO" && p.pagoEm
                    ? `Pago em ${formatDate(p.pagoEm)}`
                    : p.vencimento
                      ? `Vence em ${formatDate(p.vencimento)}`
                      : undefined
                }
                trail={
                  <span className="flex flex-col items-end gap-1">
                    <span className="num text-xl leading-none text-ink">{formatCurrency(p.valorCentavos)}</span>
                    <StatusBadge status={p.status} />
                  </span>
                }
              />
            ))}
          </SheetList>
        </>
      )}

      {data.bloqueada && (
        <Button variant="outline" size="lg" className="mt-6" onClick={() => void logout()}>
          <LogOut className="h-4 w-4" /> Sair
        </Button>
      )}
    </AppShell>
  );
}
