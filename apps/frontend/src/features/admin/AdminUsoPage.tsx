import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, HardDrive, RefreshCw } from "lucide-react";
import type { UsoInfra } from "@athlon/shared-types";
import { api, getErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageEnter } from "@/components/ui/page-enter";
import { QueryError } from "@/components/ui/query-error";
import { ListSkeleton } from "@/components/ui/skeleton";
import { SectionTitle, SheetList, SheetRow } from "@/components/ui/sheet-list";
import { Button } from "@/components/ui/button";
import { BarraUso, formatBytes, nivelUso, porcentagem } from "./uso";
import { SaudeSistemaSection } from "./SaudeSistemaSection";

const NOME_TABELA: Record<string, string> = {
  Usuario: "Contas",
  Aluno: "Alunos",
  Professor: "Treinadores",
  Turma: "Turmas",
  MatriculaTurma: "Matrículas",
  Pagamento: "Mensalidades",
  Comprovante: "Comprovantes",
  Notificacao: "Notificações",
  Dispositivo: "Dispositivos (push)",
  AvisoProfessor: "Avisos",
  Evento: "Eventos",
  Presenca: "Confirmações em jogos",
  ChamadaTreino: "Chamadas",
  ChamadaPresenca: "Presenças na chamada",
  Chamado: "Chamados",
  Sessao: "Sessões de login",
  AuditoriaAdmin: "Auditoria",
  CartaAvaliacao: "Cartas: avaliações",
  CartaVoto: "Cartas: votos",
  CartaVotacao: "Cartas: votações",
  CartaHistorico: "Cartas: histórico",
  CartaColegas: "Cartas: nota dos colegas",
  AssinaturaPagamento: "Assinaturas",
  AssinaturaComprovante: "Comprovantes de assinatura",
  _schema_migrations: "Controle de versões do banco",
};

const NOME_PASTA: Record<string, string> = {
  "comprovantes/": "Comprovantes",
  "turmas-fotos/": "Fotos das turmas",
};

function Resumo({
  icone: Icone,
  titulo,
  onde,
  bytes,
  limite,
  detalhe,
}: {
  icone: typeof Database;
  titulo: string;
  onde: string;
  bytes: number;
  limite: number;
  detalhe: string;
}) {
  const pct = porcentagem(bytes, limite);
  const n = nivelUso(pct);
  return (
    <div className="rounded-xl bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Icone className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold text-ink">{titulo}</p>
            <p className="text-[13px] text-muted-foreground">{onde}</p>
          </div>
        </div>
        <span className={cn("shrink-0 text-[13px] font-semibold", n.texto)}>{n.rotulo}</span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="num text-[36px] leading-none text-ink">{formatBytes(bytes)}</p>
        <p className="text-right text-[13px] text-muted-foreground">
          de <b className="text-ink">{formatBytes(limite)}</b>
          <br />
          {pct.toLocaleString("pt-BR")}% usado
        </p>
      </div>
      <BarraUso bytes={bytes} limite={limite} className="mt-3" />
      <p className="mt-2 text-[13px] text-muted-foreground">{detalhe}</p>
    </div>
  );
}

/** Quanto o banco (Railway) e os arquivos (Cloudflare R2) estão ocupando. */
export function AdminUsoPage() {
  const qc = useQueryClient();
  const [atualizando, setAtualizando] = useState(false);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "uso"],
    queryFn: () => api<UsoInfra>("/admin/uso"),
  });

  const atualizar = async () => {
    setAtualizando(true);
    try {
      qc.setQueryData(["admin", "uso"], await api<UsoInfra>("/admin/uso?atualizar=1"));
    } finally {
      setAtualizando(false);
    }
  };

  const tabelas = data?.banco.tabelas.slice(0, 10) ?? [];

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <PageHeader
          title="Uso do sistema"
          subtitle={data ? `Atualizado em ${formatDateTime(data.geradoEm)}` : "Saúde, banco de dados e arquivos"}
          action={
            <Button variant="outline" size="sm" onClick={() => void atualizar()} disabled={atualizando || isLoading}>
              <RefreshCw className={cn("h-4 w-4", atualizando && "animate-spin")} />
              Atualizar
            </Button>
          }
        />

        {isLoading && <ListSkeleton rows={2} rowClassName="h-40" />}
        {isError && (
          <QueryError
            message={getErrorMessage(error, "Não foi possível ler o uso agora.")}
            onRetry={() => void refetch()}
          />
        )}

        {data && (
          <div className="-mt-5 mb-6">
            <SaudeSistemaSection saude={data.saude} />
          </div>
        )}

        {data && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-6">
            <div>
              <Resumo
                icone={Database}
                titulo="Banco de dados"
                onde={`PostgreSQL ${data.banco.versao.split(" ")[0]} no Railway`}
                bytes={data.banco.bytes}
                limite={data.banco.limiteBytes}
                detalhe={`${data.banco.conexoes} ${data.banco.conexoes === 1 ? "conexão aberta" : "conexões abertas"} agora`}
              />
              <SectionTitle>O que ocupa o banco</SectionTitle>
              <SheetList>
                {tabelas.map((t) => (
                  <SheetRow
                    key={t.nome}
                    title={NOME_TABELA[t.nome] ?? t.nome}
                    subtitle={`${t.linhas.toLocaleString("pt-BR")} ${t.linhas === 1 ? "registro" : "registros"}`}
                    trail={<span className="text-[13px] font-semibold text-ink">{formatBytes(t.bytes)}</span>}
                  />
                ))}
              </SheetList>
            </div>

            <div className="mt-6 lg:mt-0">
              {data.arquivos ? (
                <>
                  <Resumo
                    icone={HardDrive}
                    titulo="Arquivos"
                    onde="Cloudflare R2"
                    bytes={data.arquivos.bytes}
                    limite={data.arquivos.limiteBytes}
                    detalhe={
                      data.arquivos.erro ??
                      `${data.arquivos.objetos.toLocaleString("pt-BR")} ${data.arquivos.objetos === 1 ? "arquivo" : "arquivos"}. Comprovantes são apagados depois de aprovados ou recusados.`
                    }
                  />
                  {data.arquivos.pastas.length > 0 && (
                    <>
                      <SectionTitle>O que ocupa os arquivos</SectionTitle>
                      <SheetList>
                        {data.arquivos.pastas.map((p) => (
                          <SheetRow
                            key={p.prefixo}
                            title={NOME_PASTA[p.prefixo] ?? p.prefixo}
                            subtitle={`${p.objetos.toLocaleString("pt-BR")} ${p.objetos === 1 ? "arquivo" : "arquivos"}`}
                            trail={<span className="text-[13px] font-semibold text-ink">{formatBytes(p.bytes)}</span>}
                          />
                        ))}
                      </SheetList>
                    </>
                  )}
                </>
              ) : (
                <div className="rounded-xl bg-white p-4 text-sm text-muted-foreground">
                  Armazenamento de arquivos (Cloudflare R2) não configurado nesta API.
                </div>
              )}

              <p className="mt-6 text-[13px] leading-relaxed text-muted-foreground">
                Limites usados no cálculo: o volume do banco no Railway (5 GB) e o plano gratuito do R2 (10 GB). Acima de
                70% a barra fica amarela e acima de 90%, vermelha. O banco ocupa um pouco mais no disco do que o
                número mostrado (arquivos internos do PostgreSQL).
              </p>
            </div>
          </div>
        )}
      </PageEnter>
    </AdminShell>
  );
}
