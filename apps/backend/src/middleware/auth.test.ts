/**
 * Regressão do bypass de MFA (PR #63): o token "MFA pendente", recebido só com a senha do admin,
 * não pode funcionar como sessão em nenhuma rota.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.DATABASE_URL ??= "postgresql://teste@localhost:5432/teste";
process.env.JWT_SECRET ??= "segredo-de-teste-com-mais-de-32-caracteres";
process.env.JWT_REFRESH_SECRET ??= "refresh-de-teste";

const { authenticate } = await import("./auth.js");
const { signAccessToken, signMfaDeviceToken, signMfaPendingToken, verifyMfaPendingToken } = await import(
  "../lib/jwt.js"
);
const { chaveIpEmail, chaveUsuarioOuIp } = await import("./rate-limit.js");

function chamar(token: string, via: "cookie" | "header" = "header") {
  const req = {
    cookies: via === "cookie" ? { athlon_access: token } : {},
    headers: via === "header" ? { authorization: `Bearer ${token}` } : {},
  } as unknown as Request;
  let erro: { statusCode?: number } | undefined;
  let chamou = false;
  authenticate(req, {} as Response, ((e?: unknown) => {
    chamou = true;
    erro = e as { statusCode?: number } | undefined;
  }) as NextFunction);
  assert.ok(chamou);
  return { req, status: erro?.statusCode ?? 200 };
}

test("token de sessão é aceito (header e cookie)", () => {
  const token = signAccessToken({ sub: "u1", email: "a@b.c", nome: "A", perfil: "ADM" });
  assert.equal(chamar(token).status, 200);
  assert.equal(chamar(token, "cookie").status, 200);
  assert.equal(chamar(token).req.user?.perfil, "ADM");
});

test("token MFA pendente (só a senha) não vale como sessão", () => {
  const pendente = signMfaPendingToken("admin-1");
  assert.equal(chamar(pendente).status, 401);
  assert.equal(chamar(pendente, "cookie").status, 401);
});

test("token de aparelho lembrado não vale como sessão", () => {
  assert.equal(chamar(signMfaDeviceToken("admin-1", "2026-01-01T00:00:00.000Z")).status, 401);
});

test("token de sessão não vale como MFA pendente", () => {
  const sessao = signAccessToken({ sub: "u1", email: "a@b.c", nome: "A", perfil: "ADM" });
  assert.throws(() => verifyMfaPendingToken(sessao));
});

test("limites contam por usuário logado, e não só pelo IP compartilhado da Vercel", () => {
  const tA = signAccessToken({ sub: "uA", email: "a@b.c", nome: "A", perfil: "ALUNO" });
  const tB = signAccessToken({ sub: "uB", email: "b@b.c", nome: "B", perfil: "ALUNO" });
  const req = (token?: string) =>
    ({ ip: "54.233.44.89", cookies: {}, headers: token ? { authorization: `Bearer ${token}` } : {} }) as unknown as Request;
  assert.equal(chaveUsuarioOuIp(req(tA)), "u:uA");
  assert.notEqual(chaveUsuarioOuIp(req(tA)), chaveUsuarioOuIp(req(tB)));
  assert.equal(chaveUsuarioOuIp(req()), "ip:54.233.44.89");
  assert.equal(chaveUsuarioOuIp(req(signMfaPendingToken("x"))), "ip:54.233.44.89");
});

test("login conta por IP + e-mail (sem diferenciar maiúsculas)", () => {
  const req = (body: unknown) => ({ ip: "54.233.44.89", body }) as unknown as Request;
  assert.equal(chaveIpEmail(req({ email: "Ana@x.com" })), chaveIpEmail(req({ email: " ana@x.com" })));
  assert.notEqual(chaveIpEmail(req({ email: "ana@x.com" })), chaveIpEmail(req({ email: "bia@x.com" })));
  assert.notEqual(chaveIpEmail(req({ token: "a".repeat(30) })), chaveIpEmail(req({ token: "b".repeat(30) })));
});
