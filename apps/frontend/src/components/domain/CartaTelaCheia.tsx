import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CartaFut, type CartaView } from "./CartaFut";

const FUNDO: Record<string, string> = {
  pedra: "radial-gradient(70% 55% at 50% 42%,#5E5852 0%,#1C1917 75%)",
  bronze: "radial-gradient(70% 55% at 50% 42%,#7E4A2A 0%,#1E120B 75%)",
  prata: "radial-gradient(70% 55% at 50% 42%,#7B838D 0%,#16191D 75%)",
  ouro: "radial-gradient(70% 55% at 50% 42%,#9C6E16 0%,#1E140A 75%)",
  rubi: "radial-gradient(70% 55% at 50% 42%,#8E0F2A 0%,#1A0509 75%)",
  pendente: "radial-gradient(70% 55% at 50% 42%,#4A2E20 0%,#1A100B 75%)",
};
const AURA: Record<string, string> = {
  pedra: "rgba(220,214,205,.35)",
  bronze: "rgba(227,174,132,.5)",
  prata: "rgba(235,240,246,.55)",
  ouro: "rgba(255,214,102,.7)",
  rubi: "rgba(255,92,120,.8)",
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
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ clipPath: "polygon(13% 0,87% 0,100% 6%,100% 86%,50% 100%,0 86%,0 6%)" }}>
            <div className="carta-brilho absolute -top-[10%] h-[120%] w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
          </div>
        </div>
      </div>

      <div className="carta-sobe mt-6 text-center text-white">
        {carta.tier && <p className="num text-3xl leading-none tracking-wide">{carta.tier.nome.toUpperCase()}</p>}
        {subtitulo && <p className="mt-1.5 text-sm text-white/75">{subtitulo}</p>}
        <p className="mt-3 text-xs text-white/55">Toque fora da carta para fechar</p>
      </div>
    </div>,
    document.body,
  );
}
