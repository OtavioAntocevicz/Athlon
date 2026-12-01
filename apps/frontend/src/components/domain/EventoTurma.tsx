import { Swords, Trophy } from "lucide-react";
import { TipoEvento } from "@athlon/shared-types";

export function labelTipoEvento(tipo: string): string {
  return tipo === TipoEvento.CAMPEONATO ? "Campeonato" : "Amistoso";
}

export function eventoTipoStyles(tipo: string) {
  if (tipo === TipoEvento.CAMPEONATO) {
    return {
      Icon: Trophy,
      badgeClass: "bg-[#DCE6F6] text-[#1D4E96]",
      cardClass: "bg-white",
      iconClass: "text-info",
    };
  }
  return {
    Icon: Swords,
    badgeClass: "bg-[#FBEFC8] text-[#6A4E00]",
    cardClass: "bg-white",
    iconClass: "text-accent-strong",
  };
}

export function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDatetimeLocalValue(value: string): string {
  return new Date(value).toISOString();
}
