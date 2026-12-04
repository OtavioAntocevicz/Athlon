import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export type CartaView = {
  nome: string;
  geral: number | null;
  tier: { key: string; nome: string } | null;
  posicao: { abbr: string; nome: string };
  atributos: Record<string, number> | null;
  variacao?: number;
};

type AtributoCfg = { key: string; abbr: string; nome: string };

/** `efeito`: carta especial com brilho nos números e luz de fogo oscilando por baixo (sem chamas). */
export type Tema = {
  bg: string; ink: string; sub: string; line: string; ring: string; avatar: string;
  efeito?: { brilho: string; fogo: string; fogo2: string; topo: string };
};

const TEMAS: Record<string, Tema> = {
  pedra: {
    bg: "linear-gradient(160deg,#C9C4BD 0%,#9A948C 50%,#6F6A64 100%)",
    ink: "#1F1C19", sub: "rgba(31,28,25,.7)", line: "rgba(31,28,25,.2)", ring: "rgba(31,28,25,.32)", avatar: "rgba(31,28,25,.1)",
  },
  bronze: {
    bg: "linear-gradient(160deg,#E3AE84 0%,#B97A4E 45%,#7E4A2A 100%)",
    ink: "#2A160B", sub: "rgba(42,22,11,.72)", line: "rgba(42,22,11,.22)", ring: "rgba(42,22,11,.35)", avatar: "rgba(42,22,11,.14)",
  },
  prata: {
    bg: "linear-gradient(160deg,#FFFFFF 0%,#D5D9DE 45%,#9AA1AA 100%)",
    ink: "#1F2328", sub: "rgba(31,35,40,.7)", line: "rgba(31,35,40,.2)", ring: "rgba(31,35,40,.32)", avatar: "rgba(31,35,40,.1)",
  },
  ouro: {
    bg: "linear-gradient(160deg,#FFF0B8 0%,#F0C552 40%,#B98424 100%)",
    ink: "#2E1C13", sub: "rgba(46,28,19,.72)", line: "rgba(46,28,19,.22)", ring: "rgba(46,28,19,.4)", avatar: "rgba(46,28,19,.12)",
  },
  rubi: {
    bg: "radial-gradient(130% 75% at 50% 112%,#6B0613 0%,#2A030A 42%,#0B0204 72%,#050102 100%)",
    ink: "#FF3347", sub: "rgba(255,92,104,.85)", line: "rgba(255,40,60,.42)", ring: "#FF2D42", avatar: "rgba(255,40,60,.1)",
    efeito: { brilho: "rgba(255,30,50,.85)", fogo: "rgba(255,45,30,.75)", fogo2: "rgba(255,120,40,.55)", topo: "rgba(255,40,60,.12)" },
  },
  pendente: {
    bg: "linear-gradient(160deg,#F3F2EF 0%,#E4DFD8 100%)",
    ink: "#6E625A", sub: "rgba(110,98,90,.8)", line: "rgba(110,98,90,.25)", ring: "rgba(110,98,90,.35)", avatar: "rgba(110,98,90,.1)",
  },
};

const TAMANHO = { sm: 7, md: 10, lg: 15, fluido: undefined } as const;

export const TEMA_CARTA = TEMAS;

const ESCUDO = "polygon(13% 0,87% 0,100% 6%,100% 86%,50% 100%,0 86%,0 6%)";

function iniciais(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function nomeCurto(nome: string) {
  const p = nome.split(" ").filter(Boolean);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : (p[0] ?? "");
}

/**
 * Carta estilo FUT. Tudo é medido em `em`, então `size` escala a carta inteira.
 * Sem avaliação vira uma carta "aguardando"; com o geral oculto pelo treinador mostra só o nível.
 */
export function CartaFut({
  carta,
  atributos,
  size = "md",
  className,
  tema: temaFixo,
}: {
  carta: CartaView;
  atributos: AtributoCfg[];
  size?: keyof typeof TAMANHO;
  className?: string;
  /** Força um tema (prévias). */
  tema?: Tema;
}) {
  const pendente = !carta.tier;
  const tema = temaFixo ?? TEMAS[carta.tier?.key ?? "pendente"] ?? TEMAS.pendente;
  const oculto = !pendente && carta.geral == null;
  const v = carta.variacao ?? 0;
  const fx = pendente ? undefined : tema.efeito;

  const style: CSSProperties = {
    fontSize: TAMANHO[size],
    background: tema.bg,
    color: tema.ink,
    clipPath: ESCUDO,
    WebkitClipPath: ESCUDO,
  };

  const label = pendente
    ? `Carta de ${carta.nome}: aguardando avaliação do treinador`
    : `Carta de ${carta.nome}: ${oculto ? "" : `geral ${carta.geral}, `}${carta.posicao.nome}, nível ${carta.tier!.nome}`;

  return (
    <div
      role="img"
      aria-label={label}
      className={cn("relative isolate flex aspect-[0.72] w-[16em] shrink-0 flex-col px-[1.5em] pb-[2.4em] pt-[1.3em]", className)}
      style={style}
    >
      {/* brilho e linhas de quadra; no Rubi, luz de fogo oscilando por baixo */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {fx ? (
          <>
            <div
              className="carta-fogo absolute -bottom-[18%] left-[-10%] h-[70%] w-[120%] rounded-full blur-[1.4em]"
              style={{ background: `radial-gradient(closest-side,${fx.fogo},transparent)` }}
            />
            <div
              className="carta-fogo-2 absolute -bottom-[8%] left-[15%] h-[45%] w-[70%] rounded-full blur-[1.2em]"
              style={{ background: `radial-gradient(closest-side,${fx.fogo2},transparent)` }}
            />
            <div className="absolute inset-x-0 top-0 h-[45%]" style={{ background: `linear-gradient(to bottom,${fx.topo},transparent)` }} />
          </>
        ) : (
          <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/25 to-transparent" />
        )}
        <div className="absolute left-1/2 top-[8%] h-[46%] w-px" style={{ background: tema.line }} />
        <div className="absolute -right-[3em] top-[2em] h-[9em] w-[9em] rounded-full border-[0.12em]" style={{ borderColor: tema.line }} />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-[0.35em] -z-10"
        style={{ clipPath: ESCUDO, WebkitClipPath: ESCUDO, boxShadow: `inset 0 0 0 0.09em ${tema.ring}` }}
      />

      <div className="flex flex-1 items-start justify-between">
        <div className="flex flex-col items-center leading-none">
          <span
            className="num text-[3.6em] leading-[0.85]"
            style={fx ? { textShadow: `0 0 0.18em ${fx.brilho}, 0 0 0.5em ${fx.brilho}` } : undefined}
          >{pendente || oculto ? "?" : carta.geral}</span>
          <span className="mt-[0.25em] text-[0.95em] font-bold tracking-wide" style={{ color: tema.sub }}>
            {carta.posicao.abbr}
          </span>
          {!pendente && v !== 0 && (
            <span
              className="mt-[0.3em] rounded-full px-[0.45em] py-[0.1em] text-[0.8em] font-bold"
              style={{ background: v > 0 ? "rgba(46,125,79,.9)" : "rgba(192,57,43,.9)", color: "#fff" }}
            >
              {v > 0 ? "▲" : "▼"}
              {oculto ? "" : Math.abs(v)}
            </span>
          )}
        </div>
        <div
          className="mt-[0.3em] grid h-[6.2em] w-[6.2em] place-items-center rounded-full border-[0.14em]"
          style={{
            background: tema.avatar,
            borderColor: tema.ring,
            boxShadow: fx ? `0 0 0.6em ${fx.brilho}, inset 0 0 0.5em ${fx.brilho}` : undefined,
          }}
        >
          <span
            className="num text-[2.4em] leading-none"
            style={fx ? { textShadow: `0 0 0.25em ${fx.brilho}` } : undefined}
          >{iniciais(carta.nome)}</span>
        </div>
      </div>

      <div
        className="truncate border-b pb-[0.35em] pt-[0.5em] text-center text-[1.15em] font-bold"
        style={{ borderColor: tema.line }}
      >
        {nomeCurto(carta.nome)}
      </div>

      <div className="mx-auto mt-[0.6em] grid w-full grid-cols-2 gap-x-[1.2em] gap-y-[0.25em]">
        {atributos.map((a) => (
          <div key={a.key} className="flex items-baseline justify-center gap-[0.35em]">
            <b className="num w-[1.5em] text-right text-[1.35em] leading-none">
              {carta.atributos && !oculto ? carta.atributos[a.key] : "–"}
            </b>
            <span className="w-[2.4em] text-[0.85em] font-semibold" style={{ color: tema.sub }}>
              {a.abbr}
            </span>
          </div>
        ))}
      </div>

      <div
        className="mt-auto pt-[0.5em] text-center text-[0.8em] font-bold uppercase tracking-[0.14em]"
        style={fx ? { color: tema.ink, textShadow: `0 0 0.4em ${fx.brilho}` } : { color: tema.sub }}
      >
        {pendente ? "Aguardando avaliação" : carta.tier!.nome}
      </div>
    </div>
  );
}
