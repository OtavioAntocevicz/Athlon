/**
 * Sentry no site: avisa quando a tela quebra no aparelho de alguém.
 * Só liga com VITE_SENTRY_DSN definida no build (Vercel). Sem ela, nada é carregado:
 * o SDK vem por import dinâmico, então não pesa no app de quem não usa.
 */
type SentryModule = typeof import("./sentry-sdk");

const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();

export const sentrySiteAtivo = Boolean(dsn);

let sentry: Promise<SentryModule> | null = null;

export function iniciarSentry() {
  if (!dsn || sentry) return;
  sentry = import("./sentry-sdk").then((S) => {
    S.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_VERSION as string | undefined,
      tracesSampleRate: 0,
      // Nada de dados pessoais: sem usuário, cookies, corpo ou query string (links de senha têm token).
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      ignoreErrors: [
        "ResizeObserver loop",
        "Failed to fetch dynamically imported module",
        "Importing a module script failed",
      ],
      // Histórico de navegação sem query string e sem o que foi escrito no console.
      beforeBreadcrumb(b) {
        if (b.category === "console") return null;
        for (const k of ["url", "from", "to"]) {
          if (typeof b.data?.[k] === "string") b.data[k] = b.data[k].split("?")[0];
        }
        return b;
      },
      beforeSend(event) {
        if (event.request?.url) event.request.url = event.request.url.split("?")[0];
        delete event.user;
        return event;
      },
    });
    return S;
  });
  // Bloqueador de anúncio ou falta de rede: o app segue sem o Sentry.
  sentry.catch(() => undefined);
}

/** Erro de tela pego por um ErrorBoundary (os erros soltos o SDK já pega sozinho). */
export function capturarErroTela(error: unknown) {
  if (!sentry) return;
  void sentry.then((S) => S.captureException(error)).catch(() => undefined);
}
