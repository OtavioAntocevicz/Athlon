import { useCallback, useEffect, useRef, useState, type KeyboardEvent as KE, type PointerEvent as PE } from "react";
import { createPortal } from "react-dom";
import { RotateCw, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { CartaFut, CartaVerso, mascaraCarta, type CartaView, type VersoCarta } from "./CartaFut";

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

const TAM_CARTA = "text-[min(4.6vw,2.5vh,26px)]";
const face = { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" } as const;

/** Giro da carta: arrastar gira (e inclina um pouco), soltar encaixa na frente ou no verso, tocar vira. */
function useGiro() {
  const [giro, setGiro] = useState({ y: 0, x: 0 });
  const [arrastando, setArrastando] = useState(false);
  const ini = useRef<{ px: number; py: number; y: number; t: number; lx: number; moveu: boolean; vx: number } | null>(null);

  const virar = useCallback((dir = 1) => setGiro((g) => ({ x: 0, y: Math.round(g.y / 180) * 180 + 180 * dir })), []);

  const onPointerDown = (e: PE<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    ini.current = { px: e.clientX, py: e.clientY, y: giro.y, t: performance.now(), lx: e.clientX, moveu: false, vx: 0 };
    setArrastando(true);
  };
  const onPointerMove = (e: PE<HTMLDivElement>) => {
    const s = ini.current;
    if (!s) return;
    const dx = e.clientX - s.px;
    const dy = e.clientY - s.py;
    if (Math.abs(dx) + Math.abs(dy) > 6) s.moveu = true;
    const agora = performance.now();
    s.vx = (e.clientX - s.lx) / Math.max(1, agora - s.t);
    s.lx = e.clientX;
    s.t = agora;
    setGiro({ y: s.y + dx * 0.6, x: Math.max(-18, Math.min(18, -dy * 0.25)) });
  };
  const onPointerUp = () => {
    const s = ini.current;
    ini.current = null;
    setArrastando(false);
    if (!s) return;
    if (!s.moveu) return virar(1);
    // um arrasto rápido continua girando um pouco antes de encaixar
    setGiro((g) => ({ x: 0, y: Math.round((g.y + s.vx * 160) / 180) * 180 }));
  };
  const onKeyDown = (e: KE<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
      e.preventDefault();
      virar(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      virar(-1);
    }
  };

  const verso = Math.abs(Math.round(giro.y / 180)) % 2 === 1;
  return { giro, arrastando, verso, virar, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown } };
}

/**
 * Carta grande com animação de revelação. Dá para girar arrastando ou virar tocando:
 * no verso ficam o nome, de onde vem o número, presença e evolução. Fecha no X ou no Esc.
 */
export function CartaTelaCheia({
  carta,
  atributos,
  subtitulo,
  verso,
  onClose,
}: {
  carta: CartaView | null;
  atributos: { key: string; abbr: string; nome: string }[];
  subtitulo?: string;
  verso?: VersoCarta;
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
  return createPortal(<Conteudo carta={carta} atributos={atributos} subtitulo={subtitulo} verso={verso} onClose={onClose} />, document.body);
}

function Conteudo({
  carta,
  atributos,
  subtitulo,
  verso,
  onClose,
}: {
  carta: CartaView;
  atributos: { key: string; abbr: string; nome: string }[];
  subtitulo?: string;
  verso?: VersoCarta;
  onClose: () => void;
}) {
  const tier = carta.tier?.key ?? "pendente";
  const { giro, arrastando, verso: noVerso, virar, handlers } = useGiro();
  const versoInfo: VersoCarta = verso ?? { posicao: carta.posicao.nome };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Carta de ${carta.nome}`}
      className="fixed inset-0 z-[120] flex select-none flex-col items-center justify-center overflow-hidden px-4"
      style={{ background: FUNDO[tier] ?? FUNDO.pendente }}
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
        className="absolute right-4 top-[calc(env(safe-area-inset-top,0px)+16px)] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="relative">
        <div
          aria-hidden
          className="carta-aura pointer-events-none absolute -inset-10 rounded-full blur-3xl"
          style={{ background: AURA[tier] ?? AURA.pendente }}
        />
        <div className="carta-revela relative" style={{ perspective: 1100 }}>
          <div className={cn("carta-flutua", arrastando && "[animation-play-state:paused]")} style={{ transformStyle: "preserve-3d" }}>
            <div
              role="button"
              tabIndex={0}
              aria-label={noVerso ? "Verso da carta. Toque para ver a frente." : "Frente da carta. Toque para ver o verso."}
              {...handlers}
              className={cn(
                "relative touch-none outline-none focus-visible:ring-4 focus-visible:ring-white/60",
                arrastando ? "cursor-grabbing" : "cursor-grab",
              )}
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${giro.x}deg) rotateY(${giro.y}deg)`,
                transition: arrastando ? "none" : "transform 0.75s cubic-bezier(0.2, 0.8, 0.2, 1)",
              }}
            >
              <div style={face} className="relative">
                <CartaFut carta={carta} atributos={atributos} size="fluido" className={TAM_CARTA} />
                <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={mascaraCarta(carta.tier?.key)}>
                  <div
                    className={cn(
                      "carta-brilho absolute -top-[10%] h-[120%] w-1/3 bg-gradient-to-r from-transparent to-transparent",
                      tier === "lenda" ? "via-[rgba(255,230,160,.5)]" : "via-white/60",
                    )}
                  />
                </div>
              </div>
              <div aria-hidden={!noVerso} className="absolute inset-0" style={{ ...face, transform: "rotateY(180deg)" }}>
                <CartaVerso carta={carta} verso={versoInfo} className={TAM_CARTA} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="carta-sobe mt-5 text-center text-white">
        {carta.tier && (
          <p
            className={cn("num text-3xl leading-none tracking-wide", tier === "lenda" && "text-[#FF8A1F]")}
            style={tier === "lenda" ? { textShadow: "0 0 14px rgba(255,90,10,.9)" } : undefined}
          >
            {carta.tier.nome.toUpperCase()}
          </p>
        )}
        {subtitulo && <p className="mt-1.5 text-sm text-white/75">{subtitulo}</p>}
        <button
          type="button"
          onClick={() => virar(1)}
          className="mx-auto mt-3 flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
        >
          <RotateCw className="h-4 w-4" />
          {noVerso ? "Ver a frente" : "Ver o verso"}
        </button>
        <p className="mt-2 text-xs text-white/55">Arraste a carta para girar</p>
      </div>
    </div>
  );
}
