/**
 * Copia as fotos de turma do bucket principal (R2_BUCKET) para o bucket público de fotos
 * (R2_FOTOS_BUCKET) e atualiza Turma.foto_url para R2_FOTOS_PUBLIC_BASE_URL.
 *
 * Depois disso o bucket principal (comprovantes de Pix) pode ter o acesso público desligado.
 *
 *   pnpm --filter @athlon/backend migrar:fotos-bucket            # só mostra o que faria
 *   pnpm --filter @athlon/backend migrar:fotos-bucket --aplicar  # copia e atualiza o banco
 *
 * Idempotente: fotos que já apontam para o bucket novo são ignoradas. Não apaga nada do bucket antigo.
 */
import "dotenv/config";
import { CopyObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { pool } from "../src/config/database.js";
import { env } from "../src/config/env.js";

const aplicar = process.argv.includes("--aplicar");

async function main() {
  const base = env.r2FotosPublicBaseUrl?.replace(/\/$/, "");
  if (!process.env.R2_FOTOS_BUCKET || !process.env.R2_FOTOS_PUBLIC_BASE_URL || !base) {
    throw new Error("Defina R2_FOTOS_BUCKET e R2_FOTOS_PUBLIC_BASE_URL antes de migrar");
  }
  if (env.r2FotosBucket === env.r2Bucket) {
    throw new Error("R2_FOTOS_BUCKET é o mesmo bucket de R2_BUCKET; nada a migrar");
  }
  if (!env.r2AccountId || !env.r2AccessKeyId || !env.r2SecretAccessKey) {
    throw new Error("Credenciais do R2 ausentes");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.r2AccessKeyId, secretAccessKey: env.r2SecretAccessKey },
  });

  const { rows } = await pool.query<{ id: string; foto_url: string }>(
    `SELECT id, foto_url FROM "Turma" WHERE foto_url IS NOT NULL AND foto_url <> ''`,
  );

  let migradas = 0;
  let ignoradas = 0;
  for (const t of rows) {
    if (t.foto_url.startsWith(`${base}/`)) {
      ignoradas++;
      continue;
    }
    const idx = t.foto_url.split("?")[0].indexOf("turmas-fotos/");
    const key = idx === -1 ? null : t.foto_url.split("?")[0].slice(idx);
    if (!key || key.includes("..")) {
      console.warn(`[fotos] turma ${t.id}: foto fora do storage, mantida como está`);
      ignoradas++;
      continue;
    }
    const novaUrl = `${base}/${key}`;
    console.log(`[fotos] turma ${t.id}: ${key}${aplicar ? "" : " (simulação)"}`);
    if (aplicar) {
      await client.send(
        new CopyObjectCommand({
          Bucket: env.r2FotosBucket,
          Key: key,
          CopySource: `${env.r2Bucket}/${key}`,
        }),
      );
      await pool.query(`UPDATE "Turma" SET foto_url = $1 WHERE id = $2 AND foto_url = $3`, [
        novaUrl,
        t.id,
        t.foto_url,
      ]);
    }
    migradas++;
  }

  console.log(
    `[fotos] ${aplicar ? "migradas" : "a migrar"}: ${migradas}; ignoradas: ${ignoradas}` +
      (aplicar ? "" : " - rode de novo com --aplicar para gravar"),
  );
}

main()
  .catch((e) => {
    console.error("[fotos] erro:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
