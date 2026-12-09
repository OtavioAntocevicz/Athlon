import assert from "node:assert/strict";
import { test } from "node:test";
import { isAccessTokenPayload } from "./token-payload.js";

test("isAccessTokenPayload aceita token de sessão", () => {
  assert.equal(isAccessTokenPayload({ sub: "u1", email: "a@b.c", nome: "A", perfil: "PROFESSOR", professorId: "p1" }), true);
  assert.equal(isAccessTokenPayload({ sub: "u1", perfil: "ADM" }), true);
});

test("isAccessTokenPayload rejeita token de MFA pendente (só senha, sem código)", () => {
  assert.equal(isAccessTokenPayload({ sub: "u1", purpose: "mfa_pending" }), false);
});

test("isAccessTokenPayload rejeita token de aparelho lembrado", () => {
  assert.equal(isAccessTokenPayload({ sub: "u1", purpose: "mfa_device", mfa: "2026-01-01" }), false);
});

test("isAccessTokenPayload rejeita payload sem perfil válido", () => {
  assert.equal(isAccessTokenPayload({ sub: "u1" }), false);
  assert.equal(isAccessTokenPayload({ sub: "u1", perfil: "ROOT" }), false);
  assert.equal(isAccessTokenPayload({ sub: "", perfil: "ADM" }), false);
  assert.equal(isAccessTokenPayload({ sub: "u1", perfil: "ADM", purpose: "mfa_pending" }), false);
  assert.equal(isAccessTokenPayload(null), false);
  assert.equal(isAccessTokenPayload("token"), false);
});
