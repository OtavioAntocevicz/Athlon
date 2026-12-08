import { describe, expect, it } from "vitest";
import type { AuthUser } from "@athlon/shared-types";
import { adminPode } from "./admin-acesso";

const base: AuthUser = { id: "1", email: "a@x.com", nome: "A", perfil: "ADM" };

describe("adminPode", () => {
  it("dono pode tudo", () => {
    expect(adminPode({ ...base, admin: { dono: true, permissoes: [] } }, "ASSINATURAS")).toBe(true);
  });
  it("admin só pode o que foi marcado", () => {
    const u = { ...base, admin: { dono: false, permissoes: ["ALUNOS" as const] } };
    expect(adminPode(u, "ALUNOS")).toBe(true);
    expect(adminPode(u, "TREINADORES")).toBe(false);
  });
  it("sem acesso de admin não pode nada", () => {
    expect(adminPode({ ...base, perfil: "PROFESSOR" }, "ALUNOS")).toBe(false);
    expect(adminPode(null, "ALUNOS")).toBe(false);
  });
});
