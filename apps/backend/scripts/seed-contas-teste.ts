import "dotenv/config";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { passwordSchema } from "@athlon/shared-types";
import { pool } from "../src/config/database.js";

/**
 * Contas de teste (treinador e aluno). Cada uma só é tratada se a variável da sua senha
 * estiver definida (SEED_SENHA_TREINADOR_TESTE / SEED_SENHA_ALUNO_TESTE); sem elas não faz nada. Idempotente: cria a conta se faltar ou só redefine a senha.
 * Não envia e-mail e nunca derruba a subida da API (sai sempre com código 0).
 *
 * - Treinador: treinador@gmail.com. Se só existir professor@gmail.com, renomeia para treinador@.
 * - Aluno: aluno@gmail.com, já com e-mail verificado.
 * No fim, lista as contas do banco no log (sem senhas).
 */
const BCRYPT_ROUNDS = 12;
const TREINADOR = "treinador@gmail.com";
const PROFESSOR_ANTIGO = "professor@gmail.com";
const ALUNO = "aluno@gmail.com";

type U = { id: string; email: string; perfil: string };

async function porEmail(email: string) {
  const r = await pool.query<U>(`SELECT id, email, perfil FROM "Usuario" WHERE lower(email) = lower($1)`, [email]);
  return r.rows[0] ?? null;
}

async function definirSenha(id: string, hash: string, ts: string) {
  await pool.query(
    `UPDATE "Usuario" SET senha_hash = $2, ativo = true, email_verificado_em = COALESCE(email_verificado_em, $3), atualizado_em = $3 WHERE id = $1`,
    [id, hash, ts],
  );
}

async function treinador(hash: string, ts: string) {
  let u = await porEmail(TREINADOR);
  if (!u) {
    const antigo = await porEmail(PROFESSOR_ANTIGO);
    if (antigo?.perfil === "PROFESSOR") {
      await pool.query(`UPDATE "Usuario" SET email = $2, atualizado_em = $3 WHERE id = $1`, [antigo.id, TREINADOR, ts]);
      console.log(`[contas-teste] ${PROFESSOR_ANTIGO} renomeado para ${TREINADOR}`);
      u = { ...antigo, email: TREINADOR };
    }
  }
  if (u) {
    if (u.perfil !== "PROFESSOR") {
      console.log(`[contas-teste] ${TREINADOR} já existe com perfil ${u.perfil}; nada alterado`);
      return;
    }
    await definirSenha(u.id, hash, ts);
    const prof = await pool.query(`SELECT id FROM "Professor" WHERE usuario_id = $1`, [u.id]);
    if (!prof.rows[0]) {
      await pool.query(`INSERT INTO "Professor" (id, usuario_id, criado_em, atualizado_em) VALUES ($1, $2, $3, $3)`, [nanoid(), u.id, ts]);
    }
    console.log(`[contas-teste] ${TREINADOR}: senha redefinida`);
    return;
  }
  const usuarioId = nanoid();
  await pool.query(
    `INSERT INTO "Usuario" (id, email, nome, senha_hash, perfil, ativo, email_verificado_em, criado_em, atualizado_em)
     VALUES ($1, $2, 'Treinador Teste', $3, 'PROFESSOR', true, $4, $4, $4)`,
    [usuarioId, TREINADOR, hash, ts],
  );
  await pool.query(`INSERT INTO "Professor" (id, usuario_id, criado_em, atualizado_em) VALUES ($1, $2, $3, $3)`, [nanoid(), usuarioId, ts]);
  console.log(`[contas-teste] ${TREINADOR}: criado`);
}

async function aluno(hash: string, ts: string) {
  const u = await porEmail(ALUNO);
  if (u) {
    if (u.perfil !== "ALUNO") {
      console.log(`[contas-teste] ${ALUNO} já existe com perfil ${u.perfil}; nada alterado`);
      return;
    }
    await definirSenha(u.id, hash, ts);
    const a = await pool.query(`SELECT id FROM "Aluno" WHERE usuario_id = $1`, [u.id]);
    if (!a.rows[0]) {
      await pool.query(
        `INSERT INTO "Aluno" (id, usuario_id, nome, sobrenome, email, criado_em, atualizado_em) VALUES ($1, $2, 'Aluno', 'Teste', $3, $4, $4)`,
        [nanoid(), u.id, ALUNO, ts],
      );
    }
    console.log(`[contas-teste] ${ALUNO}: senha redefinida`);
    return;
  }
  const usuarioId = nanoid();
  await pool.query(
    `INSERT INTO "Usuario" (id, email, nome, senha_hash, perfil, ativo, email_verificado_em, criado_em, atualizado_em)
     VALUES ($1, $2, 'Aluno Teste', $3, 'ALUNO', true, $4, $4, $4)`,
    [usuarioId, ALUNO, hash, ts],
  );
  await pool.query(
    `INSERT INTO "Aluno" (id, usuario_id, nome, sobrenome, email, criado_em, atualizado_em) VALUES ($1, $2, 'Aluno', 'Teste', $3, $4, $4)`,
    [nanoid(), usuarioId, ALUNO, ts],
  );
  console.log(`[contas-teste] ${ALUNO}: criado`);
}

async function listar() {
  const r = await pool.query<{ nome: string; email: string; perfil: string; ativo: boolean; verificado: boolean; criado_em: Date }>(
    `SELECT nome, email, perfil, ativo, (email_verificado_em IS NOT NULL) AS verificado, criado_em
       FROM "Usuario" ORDER BY perfil, criado_em`,
  );
  console.log(`[contas-teste] contas no banco (${r.rows.length}):`);
  for (const u of r.rows) {
    console.log(
      `[contas-teste]   ${u.perfil} | ${u.email} | ${u.nome} | ativo=${u.ativo} | verificado=${u.verificado} | ${new Date(u.criado_em).toISOString().slice(0, 10)}`,
    );
  }
}

/** Hash da senha da variável, ou null se não definida ou fora da regra de login do app. */
async function hashDe(variavel: string) {
  const senha = process.env[variavel];
  if (!senha) return null;
  const ok = passwordSchema.safeParse(senha);
  if (!ok.success) {
    console.log(`[contas-teste] ${variavel} fora da regra de senha (${ok.error.issues[0]?.message}); conta ignorada`);
    return null;
  }
  return bcrypt.hash(senha, BCRYPT_ROUNDS);
}

async function main() {
  const hashTreinador = await hashDe("SEED_SENHA_TREINADOR_TESTE");
  const hashAluno = await hashDe("SEED_SENHA_ALUNO_TESTE");
  if (!hashTreinador && !hashAluno) return;
  const ts = new Date().toISOString();
  if (hashTreinador) await treinador(hashTreinador, ts);
  if (hashAluno) await aluno(hashAluno, ts);
  await listar();
}

main()
  .catch((e) => console.error("[contas-teste] erro:", e instanceof Error ? e.message : e))
  .finally(() => pool.end().catch(() => undefined));
