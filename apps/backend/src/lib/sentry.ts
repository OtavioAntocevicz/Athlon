/**
 * Sentry: avisa quando a API dá erro (500, falha de tarefa automática).
 * Só liga com SENTRY_DSN definida; sem ela, tudo aqui é inofensivo.
 * Não envia dados pessoais: cookies, cabeçalho de login e corpo das requisições são removidos.
 */
import * as Sentry from "@sentry/node";

const dsn = process.env.SENTRY_DSN?.trim();

function semEmail(texto: string | undefined) {
  return texto?.replace(/[^\s"'<>()=]+@[^\s"'<>()=]+/g, "[e-mail]");
}

export const sentryAtivo = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV || "development",
    release: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7),
    // Nada de dados pessoais: sem usuário automático, cookies, corpo das requisições ou query string.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: ["user-agent", "referer"] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0,
    // Quem decide o que é erro é o nosso error-handler: a captura automática do Express
    // mandaria também erros de validação (400).
    integrations: (padrao) => padrao.filter((i) => i.name !== "Express"),
    // Os logs do console trazem e-mails (seed, envio de e-mail): não viram histórico do erro.
    maxBreadcrumbs: 0,
    beforeSend(event) {
      for (const ex of event.exception?.values ?? []) ex.value = semEmail(ex.value);
      event.message = semEmail(event.message);
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        if (event.request.headers) {
          for (const h of Object.keys(event.request.headers)) {
            if (/^(cookie|authorization|x-cron-secret)$/i.test(h)) delete event.request.headers[h];
          }
        }
      }
      if (event.user) event.user = { id: event.user.id };
      return event;
    },
  });
  console.log("[sentry] Ligado");
}

/** Registra um erro inesperado no Sentry (sem efeito quando desligado). */
export function capturarErro(err: unknown, contexto?: Record<string, string>) {
  if (!sentryAtivo) return;
  Sentry.withScope((scope) => {
    if (contexto) for (const [k, v] of Object.entries(contexto)) scope.setTag(k, v);
    Sentry.captureException(err);
  });
}
