import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { CartaFut, mascaraCarta, type CartaView } from "./CartaFut";

const FUNDO: Record<string, string> = {
  pedra: "radial-gradient(70% 55% at 50% 42%,#5E5852 0%,#1C1917 75%)",
  bronze: "radial-gradient(70% 55% at 50% 42%,#7E4A2A 0%,#1E120B 75%)",
  prata: "radial-gradient(70% 55% at 50% 42%,#7B838D 0%,#16191D 75%)",
  ouro: "radial-gradient(70% 55% at 50% 42%,#9C6E16 0%,#1E140A 75%)",
  lenda: "radial-gradient(80% 60% at 50% 70%,#4A1202 0%,#100301 60%,#000 100%)",
  pendente: "radial-gradient(70% 55% at 50% 42%,#4A2E20 0%,#1A100B 75%)",
};
const AURA: Record<string, string> = {
  pedra: "rgba(220,214,205,.35)",
  bronze: "rgba(227,174,132,.5)",
  prata: "rgba(235,240,246,.55)",
  ouro: "rgba(255,214,102,.7)",
  lenda: "rgba(255,90,10,.85)",
  pendente: "rgba(232,184,74,.3)",
};

/** Carta grande, centralizada, com animação de revelação. Fecha no X, no Esc ou tocando fora. */
export function CartaTelaCheia({
  carta,
  atributos,
  subtitulo,
  onClose,
}: {
  carta: CartaView | null;
  atributos: { key: string; abbr: string; nome: string }[];
  subtitulo?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!carta) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [carta, onClose]);

  if (!carta) return null;
  const tier = carta.tier?.key ?? "pendente";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Carta de ${carta.nome}`}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden px-4"
      style={{ background: FUNDO[tier] ?? FUNDO.pendente }}
      onClick={onClose}
    >
      {tier === "lenda" && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="carta-fogo absolute -bottom-[25%] left-1/2 h-[75%] w-[140%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,90,10,.85),transparent)] blur-3xl" />
          <div className="carta-fogo-2 absolute -bottom-[10%] left-[5%] h-[50%] w-[55%] rounded-full bg-[radial-gradient(closest-side,rgba(255,200,60,.6),transparent)] blur-3xl" />
          <div className="carta-fogo-3 absolute -bottom-[12%] right-0 h-[55%] w-[60%] rounded-full bg-[radial-gradient(closest-side,rgba(230,30,10,.7),transparent)] blur-3xl" />
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="absolute right-4 top-[calc(env(safe-area-inset-top,0px)+16px)] flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <div
          aria-hidden
          className="carta-aura pointer-events-none absolute -inset-10 rounded-full blur-3xl"
          style={{ background: AURA[tier] ?? AURA.pendente }}
        />
        <div className="carta-revela relative">
          <CartaFut
            carta={carta}
            atributos={atributos}
            size="fluido"
            className="text-[min(4.6vw,2.6vh,26px)]"
          />
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={mascaraCarta(carta.tier?.key)}>
            <div className={cn(
                "carta-brilho absolute -top-[10%] h-[120%] w-1/3 bg-gradient-to-r from-transparent to-transparent",
                tier === "lenda" ? "via-[rgba(255,230,160,.5)]" : "via-white/60",
              )} />
          </div>
        </div>
      </div>

      <div className="carta-sobe mt-6 text-center text-white">
        {carta.tier && (
          <p
            className={cn("num text-3xl leading-none tracking-wide", tier === "lenda" && "text-[#FF8A1F]")}
            style={tier === "lenda" ? { textShadow: "0 0 14px rgba(255,90,10,.9)" } : undefined}
          >
            {carta.tier.nome.toUpperCase()}
          </p>
        )}
        {subtitulo && <p className="mt-1.5 text-sm text-white/75">{subtitulo}</p>}
        <p className="mt-3 text-xs text-white/55">Toque fora da carta para fechar</p>
      </div>
    </div>,
    document.body,
  );
}
