import { ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import type { SaudeSistema, UsoInfra } from "@athlon/shared-types";
import { lerSaude } from "./saude.js";
import { sentryAtivo } from "./sentry.js";
import { env } from "../config/env.js";
import { query, queryOne } from "./db.js";

/** Railway e Cloudflare contam em unidades decimais (1 GB = 1000 MB). */
const MB = 1000 * 1000;
/** Volume do Postgres no Railway (5 GB hoje). Ajustável por variável se o plano mudar. */
const LIMITE_BANCO = Number(process.env.USO_LIMITE_BANCO_MB || 5000) * MB;
/** Plano gratuito do R2: 10 GB. */
const LIMITE_ARQUIVOS = Number(process.env.USO_LIMITE_ARQUIVOS_MB || 10000) * MB;
/** Listar o bucket custa operações no R2: guarda o resultado por 10 minutos. */
const CACHE_MS = 10 * 60 * 1000;

let cache: { em: number; dados: UsoInfra } | null = null;

async function usoBanco(): Promise<UsoInfra["banco"]> {
  const [tamanho, tabelas, conexoes, versao] = await Promise.all([
    queryOne<{ bytes: string }>(`SELECT pg_database_size(current_database())::text AS bytes`),
    query<{ nome: string; bytes: string; linhas: string }>(
      `SELECT c.relname AS nome,
              pg_total_relation_size(c.oid)::text AS bytes,
              COALESCE(s.n_live_tup, 0)::text AS linhas
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
        WHERE c.relkind = 'r' AND n.nspname = 'public'
        ORDER BY pg_total_relation_size(c.oid) DESC`,
    ),
    queryOne<{ n: string }>(
      `SELECT count(*)::text AS n FROM pg_stat_activity WHERE datname = current_database()`,
    ),
    queryOne<{ v: string }>(`SELECT current_setting('server_version') AS v`),
  ]);
  return {
    bytes: Number(tamanho.bytes),
    limiteBytes: LIMITE_BANCO,
    tabelas: tabelas.map((t) => ({ nome: t.nome, bytes: Number(t.bytes), linhas: Number(t.linhas) })),
    conexoes: Number(conexoes.n),
    versao: versao.v,
  };
}

async function usoArquivos(): Promise<UsoInfra["arquivos"]> {
  if (!env.r2AccountId || !env.r2AccessKeyId || !env.r2SecretAccessKey) return null;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.r2AccessKeyId, secretAccessKey: env.r2SecretAccessKey },
  });
  const pastas = new Map<string, { bytes: number; objetos: number }>();
  let bytes = 0;
  let objetos = 0;
  // Com o bucket de fotos separado, soma os dois (sem contar duas vezes quando é o mesmo).
  const buckets = [...new Set([env.r2Bucket, env.r2FotosBucket])];
  try {
    for (const bucket of buckets) {
      let token: string | undefined;
      do {
        const r = await client.send(
          new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token, MaxKeys: 1000 }),
        );
        for (const o of r.Contents ?? []) {
          const tam = o.Size ?? 0;
          const prefixo = o.Key?.includes("/") ? `${o.Key.split("/")[0]}/` : "(raiz)";
          const p = pastas.get(prefixo) ?? { bytes: 0, objetos: 0 };
          p.bytes += tam;
          p.objetos += 1;
          pastas.set(prefixo, p);
          bytes += tam;
          objetos += 1;
        }
        token = r.IsTruncated ? r.NextContinuationToken : undefined;
      } while (token);
    }
  } catch (e) {
    console.error("[uso-infra] R2", e);
    return { bytes: 0, limiteBytes: LIMITE_ARQUIVOS, objetos: 0, pastas: [], erro: "Não foi possível ler o armazenamento agora." };
  }
  return {
    bytes,
    limiteBytes: LIMITE_ARQUIVOS,
    objetos,
    pastas: [...pastas.entries()]
      .map(([prefixo, v]) => ({ prefixo, ...v }))
      .sort((a, b) => b.bytes - a.bytes),
  };
}

/** Saúde do sistema: leitura barata, sempre atual (fora do cache do uso). */
async function saudeSistema(): Promise<SaudeSistema> {
  const [itens, push] = await Promise.all([
    lerSaude(),
    queryOne<{ usuarios: string; dispositivos: string }>(
      `SELECT count(DISTINCT usuario_id)::text AS usuarios, count(*)::text AS dispositivos
         FROM "Dispositivo" WHERE push_provider = 'WEB'`,
    ),
  ]);
  return {
    itens,
    push: {
      usuarios: Number(push.usuarios),
      dispositivos: Number(push.dispositivos),
      configurado: Boolean(env.vapidPublicKey && env.vapidPrivateKey),
    },
    email: { configurado: Boolean(env.resendApiKey) },
    sentry: { api: sentryAtivo },
  };
}

export async function getUsoInfra(forcar = false): Promise<UsoInfra> {
  // "Atualizar" no painel ignora o cache, mas no máximo uma vez por minuto.
  const validade = forcar ? 60 * 1000 : CACHE_MS;
  const saude = await saudeSistema();
  if (cache && Date.now() - cache.em < validade) return { ...cache.dados, saude };
  const [banco, arquivos] = await Promise.all([usoBanco(), usoArquivos()]);
  const dados: UsoInfra = { geradoEm: new Date().toISOString(), banco, arquivos, saude };
  cache = { em: Date.now(), dados };
  return dados;
}
