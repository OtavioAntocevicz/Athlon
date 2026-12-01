/** "Bom dia" / "Boa tarde" / "Boa noite" pela hora local. */
export function saudacao(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** Ex.: "Terça, 1 de dezembro" */
export function dataPorExtenso(date = new Date()): string {
  const s = date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const semFeira = s.replace("-feira", "");
  return semFeira.charAt(0).toUpperCase() + semFeira.slice(1);
}
