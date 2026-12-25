/**
 * Saúde do sistema: guarda o último sucesso e a última falha das tarefas automáticas,
 * dos e-mails e do push, para o painel de uso do admin mostrar.
 * Fica em ConfiguracaoPlataforma (chave "saude:<item>"), sem tabela nova.
 */
import type { ItemSaude, SaudeItem } from "@athlon/shared-types";
import { execute, query } from "./db.js";
import { capturarErro } from "./sentry.js";

const PREFIXO = "saude:";
/** Sucessos seguidos não precisam gravar no banco toda vez: no máximo a cada 10 min por item. */
const INTERVALO_OK_MS = 10 * 60 * 1000;

const estadoLocal = new Map<ItemSaude, { okGravadoEm: number; falhando: boolean }>();

function vazio(): SaudeItem {
  return { ultimoOk: null, ultimaFalha: null, erro: null, falhasSeguidas: 0 };
}

async function ler(item: ItemSaude): Promise<SaudeItem> {
  const rows = await query<{ valor: string | null }>(
    `SELECT valor FROM "ConfiguracaoPlataforma" WHERE chave = $1`,
    [PREFIXO + item],
  );
  try {
    return rows[0]?.valor ? { ...vazio(), ...JSON.parse(rows[0].valor) } : vazio();
  } catch {
    return vazio();
  }
}

async function gravar(item: ItemSaude, dados: SaudeItem) {
  await execute(
    `INSERT INTO "ConfiguracaoPlataforma" (chave, valor, atualizado_em)
     VALUES ($1, $2, NOW())
     ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = EXCLUDED.atualizado_em`,
    [PREFIXO + item, JSON.stringify(dados)],
  );
}

/** Mensagem curta, sem quebrar linha; o erro do provedor às vezes vem como JSON grande. */
function resumirErro(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/\s+/g, " ").slice(0, 300);
}

export async function registrarOk(item: ItemSaude): Promise<void> {
  const local = estadoLocal.get(item);
  const agora = Date.now();
  if (local && !local.falhando && agora - local.okGravadoEm < INTERVALO_OK_MS) return;
  try {
    const atual = await ler(item);
    await gravar(item, { ...atual, ultimoOk: new Date(agora).toISOString(), falhasSeguidas: 0 });
    estadoLocal.set(item, { okGravadoEm: agora, falhando: false });
  } catch (e) {
    console.error(`[saude] não gravou ${item}`, e);
  }
}

export async function registrarFalha(item: ItemSaude, err: unknown): Promise<void> {
  capturarErro(err, { saude: item });
  try {
    const atual = await ler(item);
    await gravar(item, {
      ...atual,
      ultimaFalha: new Date().toISOString(),
      erro: resumirErro(err),
      falhasSeguidas: atual.falhasSeguidas + 1,
    });
    estadoLocal.set(item, { okGravadoEm: 0, falhando: true });
  } catch (e) {
    console.error(`[saude] não gravou ${item}`, e);
  }
}

/** Roda uma tarefa registrando sucesso ou falha; repassa o erro para quem chamou. */
export async function monitorar<T>(item: ItemSaude, fn: () => Promise<T>): Promise<T> {
  try {
    const r = await fn();
    await registrarOk(item);
    return r;
  } catch (err) {
    await registrarFalha(item, err);
    throw err;
  }
}

export async function lerSaude(): Promise<Record<ItemSaude, SaudeItem>> {
  const rows = await query<{ chave: string; valor: string | null }>(
    `SELECT chave, valor FROM "ConfiguracaoPlataforma" WHERE chave LIKE 'saude:%'`,
  );
  const itens: ItemSaude[] = ["job_avisos", "job_diario", "job_mensal", "email", "push"];
  const out = Object.fromEntries(itens.map((i) => [i, vazio()])) as Record<ItemSaude, SaudeItem>;
  for (const r of rows) {
    const item = r.chave.slice(PREFIXO.length) as ItemSaude;
    if (!itens.includes(item) || !r.valor) continue;
    try {
      out[item] = { ...vazio(), ...JSON.parse(r.valor) };
    } catch {
      /* valor inválido: fica vazio */
    }
  }
  // Execuções de antes deste painel: a data já ficava nas chaves do catch-up.
  const antigas = await query<{ chave: string; em: Date | string }>(
    `SELECT chave, atualizado_em AS em FROM "ConfiguracaoPlataforma"
      WHERE chave IN ('job_diario_ultimo', 'job_mensal_ultimo') AND valor IS NOT NULL`,
  );
  for (const a of antigas) {
    const item: ItemSaude = a.chave === "job_diario_ultimo" ? "job_diario" : "job_mensal";
    out[item].ultimoOk ??= new Date(a.em).toISOString();
  }
  return out;
}
