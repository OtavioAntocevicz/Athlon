import type { SaudeItem, SaudeSistema } from "@athlon/shared-types";

export type NivelSaude = "ok" | "atencao" | "falha" | "neutro";

export interface LinhaSaude {
  chave: string;
  titulo: string;
  nivel: NivelSaude;
  rotulo: string;
  detalhe: string;
  erro?: string;
}

const HORA = 60 * 60 * 1000;

function quando(iso: string, agora: Date): string {
  const min = Math.round((agora.getTime() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

/** Falhou por último (a falha é mais nova que o último sucesso)? */
function falhando(i: SaudeItem): boolean {
  if (!i.ultimaFalha || i.falhasSeguidas === 0) return false;
  return !i.ultimoOk || i.ultimaFalha > i.ultimoOk;
}

function linhaJob(
  chave: string,
  titulo: string,
  i: SaudeItem,
  agora: Date,
  atrasada: (ultimoOk: Date) => string | null,
): LinhaSaude {
  if (falhando(i)) {
    return {
      chave,
      titulo,
      nivel: "falha",
      rotulo: "Falhou",
      detalhe: `Última falha ${quando(i.ultimaFalha!, agora)}${i.falhasSeguidas > 1 ? ` (${i.falhasSeguidas} seguidas)` : ""}. Tenta de novo sozinha.`,
      erro: i.erro ?? undefined,
    };
  }
  if (!i.ultimoOk) {
    return { chave, titulo, nivel: "neutro", rotulo: "Sem registro", detalhe: "Ainda não rodou desde que o painel passou a acompanhar." };
  }
  const aviso = atrasada(new Date(i.ultimoOk));
  return {
    chave,
    titulo,
    nivel: aviso ? "atencao" : "ok",
    rotulo: aviso ? "Atrasada" : "Em dia",
    detalhe: aviso ?? `Rodou ${quando(i.ultimoOk, agora)}.`,
  };
}

export function avaliarSaude(s: SaudeSistema, sentrySite: boolean, agora = new Date()): LinhaSaude[] {
  const { itens } = s;
  const linhas: LinhaSaude[] = [
    linhaJob("job_diario", "Tarefa diária", itens.job_diario, agora, (ok) =>
      agora.getTime() - ok.getTime() > 36 * HORA
        ? `Última vez: ${quando(ok.toISOString(), agora)}. Ela roda quando a API acorda (alguém abre o app).`
        : null,
    ),
    linhaJob("job_mensal", "Tarefa do mês", itens.job_mensal, agora, (ok) =>
      ok.getFullYear() !== agora.getFullYear() || ok.getMonth() !== agora.getMonth()
        ? "As mensalidades deste mês ainda não foram geradas. Roda quando a API acorda."
        : null,
    ),
    linhaJob("job_avisos", "Avisos agendados", itens.job_avisos, agora, () => null),
  ];

  const email = itens.email;
  linhas.push(
    !s.email.configurado
      ? { chave: "email", titulo: "E-mails", nivel: "atencao", rotulo: "Desligado", detalhe: "Sem chave do Resend: recuperação de senha e convites não chegam por e-mail." }
      : falhando(email)
        ? { chave: "email", titulo: "E-mails", nivel: "falha", rotulo: "Falhou", detalhe: `Último envio com erro ${quando(email.ultimaFalha!, agora)}.`, erro: email.erro ?? undefined }
        : {
            chave: "email",
            titulo: "E-mails",
            nivel: email.ultimoOk ? "ok" : "neutro",
            rotulo: email.ultimoOk ? "Funcionando" : "Sem envios",
            detalhe: email.ultimoOk ? `Último envio ${quando(email.ultimoOk, agora)}.` : "Nenhum e-mail enviado desde que o painel passou a acompanhar.",
          },
  );

  const push = itens.push;
  const pessoas = `${s.push.usuarios} ${s.push.usuarios === 1 ? "pessoa" : "pessoas"} com notificação ligada (${s.push.dispositivos} ${s.push.dispositivos === 1 ? "aparelho" : "aparelhos"})`;
  linhas.push(
    !s.push.configurado
      ? { chave: "push", titulo: "Notificações no celular", nivel: "atencao", rotulo: "Desligado", detalhe: "Chaves VAPID ausentes: as notificações ficam só dentro do app." }
      : falhando(push)
        ? { chave: "push", titulo: "Notificações no celular", nivel: "atencao", rotulo: "Com falhas", detalhe: `${pessoas}. Último envio com erro ${quando(push.ultimaFalha!, agora)}.`, erro: push.erro ?? undefined }
        : { chave: "push", titulo: "Notificações no celular", nivel: "ok", rotulo: "Funcionando", detalhe: `${pessoas}.` },
  );

  const api = s.sentry.api;
  linhas.push({
    chave: "sentry",
    titulo: "Aviso de erros (Sentry)",
    nivel: api && sentrySite ? "ok" : "neutro",
    rotulo: api && sentrySite ? "Ligado" : api || sentrySite ? "Ligado em parte" : "Desligado",
    detalhe:
      api && sentrySite
        ? "Erros da API e do site chegam no Sentry."
        : `API: ${api ? "ligado" : "desligado (SENTRY_DSN no Railway)"}. Site: ${sentrySite ? "ligado" : "desligado (VITE_SENTRY_DSN na Vercel)"}.`,
  });

  return linhas;
}
