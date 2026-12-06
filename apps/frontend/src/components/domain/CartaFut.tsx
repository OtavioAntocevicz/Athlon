import { memo, type CSSProperties, type ReactNode } from "react";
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

/**
 * Cores da carta. `detalhe` pinta os ornamentos (rebites, losangos, raios).
 * `efeito`: carta especial com brilho nos números e luz de fogo oscilando por baixo (sem chamas).
 */
export type Tema = {
  bg: string; ink: string; sub: string; line: string; ring: string; avatar: string; detalhe?: string;
  efeito?: { brilho: string; fogo: string; fogo2: string; topo: string };
};

const TEMAS: Record<string, Tema> = {
  pedra: {
    bg: "linear-gradient(160deg,#C9C4BD 0%,#9A948C 50%,#6F6A64 100%)",
    ink: "#1F1C19", sub: "rgba(31,28,25,.7)", line: "rgba(31,28,25,.2)", ring: "rgba(31,28,25,.32)", avatar: "rgba(31,28,25,.1)",
  },
  bronze: {
    bg: "linear-gradient(160deg,#E8B58A 0%,#B97A4E 45%,#7A4527 100%)",
    ink: "#2A160B", sub: "rgba(42,22,11,.72)", line: "rgba(42,22,11,.22)", ring: "rgba(42,22,11,.42)", avatar: "rgba(42,22,11,.14)",
    detalhe: "#FFD9B5",
  },
  prata: {
    bg: "linear-gradient(160deg,#FFFFFF 0%,#D5D9DE 45%,#8E959F 100%)",
    ink: "#1F2328", sub: "rgba(31,35,40,.7)", line: "rgba(31,35,40,.2)", ring: "rgba(31,35,40,.4)", avatar: "rgba(31,35,40,.1)",
    detalhe: "#FFFFFF",
  },
  ouro: {
    bg: "linear-gradient(160deg,#FFF3C4 0%,#F2C752 38%,#C38E22 72%,#8C5E10 100%)",
    ink: "#2E1C13", sub: "rgba(46,28,19,.74)", line: "rgba(46,28,19,.24)", ring: "rgba(70,40,10,.55)", avatar: "rgba(46,28,19,.12)",
    detalhe: "#FFF8D6",
  },
  lenda: {
    bg: "linear-gradient(to top,#FFB21A 0%,#FF5A0A 22%,#C80A0A 48%,#3A0204 75%,#050101 100%)",
    ink: "#FFFFFF", sub: "#FFD9A8", line: "rgba(255,200,140,.45)", ring: "#FFB347", avatar: "rgba(0,0,0,.35)",
    detalhe: "#FFD27A",
    efeito: { brilho: "rgba(255,90,0,.95)", fogo: "rgba(255,220,90,.85)", fogo2: "rgba(255,255,200,.6)", topo: "rgba(0,0,0,.2)" },
  },
  pendente: {
    bg: "linear-gradient(160deg,#F3F2EF 0%,#E4DFD8 100%)",
    ink: "#6E625A", sub: "rgba(110,98,90,.8)", line: "rgba(110,98,90,.25)", ring: "rgba(110,98,90,.35)", avatar: "rgba(110,98,90,.1)",
  },
};

const TAMANHO = { sm: 7, md: 10, lg: 15, fluido: undefined } as const;

export const TEMA_CARTA = TEMAS;

/** Quanto mais alto o nível, mais trabalhada a carta (0 = Pedra ... 4 = Lenda). */
const NIVEL: Record<string, number> = { pedra: 0, bronze: 1, prata: 2, ouro: 3, lenda: 4 };

// Contornos num quadro de 160 x 222 (proporção da carta). Cada nível ganha recortes a mais.
const FORMAS = [
  // Pedra: escudo simples, cantos arredondados
  "M10,0 H150 Q160,0 160,10 V188 L80,222 L0,188 V10 Q0,0 10,0 Z",
  // Bronze: ombros curvos e base arqueada
  "M18,0 H142 Q146,10 160,12 V186 Q122,206 80,222 Q38,206 0,186 V12 Q14,10 18,0 Z",
  // Prata: bico no topo
  "M0,16 Q14,14 20,4 H62 L80,0 L98,4 H140 Q146,14 160,16 V184 Q124,204 80,222 Q36,204 0,184 Z",
  // Ouro: coroa no topo e cintura nas laterais
  "M0,18 Q16,16 20,6 H54 L67,0 L80,7 L93,0 L106,6 H140 Q144,16 160,18 V94 Q153,107 160,120 V182 Q124,204 80,222 Q36,204 0,182 V120 Q7,107 0,94 Z",
  // Lenda: pontas no topo, nas laterais e na base
  "M0,24 L8,16 L14,2 L28,10 H52 L66,0 L80,12 L94,0 L108,10 H132 L146,2 L152,16 L160,24 V90 L152,105 L160,120 V178 L140,192 L80,222 L20,192 L0,178 V120 L8,105 L0,90 Z",
];

const mascaras = FORMAS.map((d) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 222' preserveAspectRatio='none'><path d='${d}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
});

/** Recorte da carta no formato do nível, para camadas por cima (ex.: brilho da tela cheia). */
export function mascaraCarta(tierKey: string | null | undefined): CSSProperties {
  const m = mascaras[NIVEL[tierKey ?? ""] ?? 0];
  return { maskImage: m, WebkitMaskImage: m, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" };
}

/** Contorno reduzido em torno do centro, para as bordas internas. */
const reduz = (s: number) => `translate(80 111) scale(${s}) translate(-80 -111)`;

function Losango({ x, y, r, cor }: { x: number; y: number; r: number; cor: string }) {
  return <path d={`M${x},${y - r} L${x + r * 0.7},${y} L${x},${y + r} L${x - r * 0.7},${y} Z`} fill={cor} />;
}

function Estrela({ x, y, r, cor }: { x: number; y: number; r: number; cor: string }) {
  const k = r * 0.22;
  return (
    <path
      d={`M${x},${y - r} L${x + k},${y - k} L${x + r},${y} L${x + k},${y + k} L${x},${y + r} L${x - k},${y + k} L${x - r},${y} L${x - k},${y - k} Z`}
      fill={cor}
    />
  );
}

/** Bordas e ornamentos desenhados por cima do fundo, atrás do conteúdo. */
function Ornamentos({ nivel, tema }: { nivel: number; tema: Tema }) {
  const d = FORMAS[nivel];
  const det = tema.detalhe ?? tema.ring;
  const partes: ReactNode[] = [];

  if (nivel >= 3) {
    // raios saindo de trás do avatar
    const cx = 112, cy = 52;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      partes.push(
        <line key={`r${i}`} x1={cx} y1={cy} x2={cx + Math.cos(a) * 140} y2={cy + Math.sin(a) * 140} stroke={det} strokeWidth={i % 2 ? 2 : 5} opacity={nivel >= 4 ? 0.1 : 0.16} />,
      );
    }
  }
  if (nivel >= 1) {
    // textura de linhas diagonais finas
    for (let i = -10; i < 20; i++) {
      partes.push(<line key={`t${i}`} x1={i * 14} y1={0} x2={i * 14 + 120} y2={222} stroke={det} strokeWidth={0.5} opacity={0.12} />);
    }
  }

  // contorno externo e borda interna (todos os níveis)
  partes.push(<path key="ext" d={d} fill="none" stroke={tema.ring} strokeWidth={nivel >= 3 ? 4 : 2.6} />);
  partes.push(<path key="int" d={d} transform={reduz(0.93)} fill="none" stroke={tema.ring} strokeWidth={nivel >= 2 ? 1.1 : 0.8} />);

  if (nivel >= 1) {
    // rebites nos cantos
    for (const [x, y] of [[16, 26], [144, 26], [16, 176], [144, 176]]) {
      partes.push(<circle key={`b${x}${y}`} cx={x} cy={y} r={1.9} fill={det} stroke={tema.ring} strokeWidth={0.6} />);
    }
  }
  if (nivel >= 2) {
    // segunda borda e losangos no topo e na base
    partes.push(<path key="int2" d={d} transform={reduz(0.885)} fill="none" stroke={det} strokeWidth={0.6} opacity={0.8} />);
    partes.push(<Losango key="lt" x={80} y={11} r={4.5} cor={det} />);
    partes.push(<Losango key="lb" x={80} y={205} r={4} cor={det} />);
  }
  if (nivel >= 3) {
    // arabescos nas cinturas laterais e brilhos
    partes.push(<path key="cl" d="M12,92 Q20,107 12,122 M16,98 Q22,107 16,116" fill="none" stroke={det} strokeWidth={1.2} />);
    partes.push(<path key="cr" d="M148,92 Q140,107 148,122 M144,98 Q138,107 144,116" fill="none" stroke={det} strokeWidth={1.2} />);
    partes.push(<Estrela key="e1" x={30} y={70} r={4} cor={det} />);
    partes.push(<Estrela key="e2" x={140} y={150} r={3} cor={det} />);
    partes.push(<Estrela key="e3" x={60} y={22} r={2.5} cor={det} />);
  }
  if (nivel >= 4) {
    // borda luminosa que percorre o contorno e asas de traços nas laterais
    partes.push(
      <path key="glow" d={d} fill="none" stroke={det} strokeWidth={3} opacity={0.9} filter="url(#lenda-glow)" />,
      <path key="wl" d="M4,96 L14,105 L4,114 M10,92 L20,105 L10,118" fill="none" stroke={det} strokeWidth={1.3} />,
      <path key="wr" d="M156,96 L146,105 L156,114 M150,92 L140,105 L150,118" fill="none" stroke={det} strokeWidth={1.3} />,
      <Losango key="lc1" x={66} y={6} r={3} cor={det} />,
      <Losango key="lc2" x={94} y={6} r={3} cor={det} />,
    );
  }

  return (
    <svg aria-hidden viewBox="0 0 160 222" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full">
      <defs>
        <filter id="lenda-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {partes}
    </svg>
  );
}

/**
 * Ponto de luz que percorre a borda da Lenda. Fica num SVG separado e sem filtro:
 * a animação só redesenha esta camada, não os ornamentos nem o brilho (que tem filtro).
 */
function BordaCorrendo({ nivel }: { nivel: number }) {
  const d = FORMAS[nivel];
  return (
    <svg aria-hidden viewBox="0 0 160 222" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full will-change-transform">
      <g transform={reduz(0.93)} fill="none" strokeLinecap="round">
        <path className="carta-borda" d={d} stroke="rgba(255,220,150,.45)" strokeWidth={4} pathLength={100} strokeDasharray="12 88" />
        <path className="carta-borda" d={d} stroke="#FFFFFF" strokeWidth={1.4} pathLength={100} strokeDasharray="12 88" />
      </g>
    </svg>
  );
}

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
 * O formato e os ornamentos crescem com o nível. Sem avaliação vira uma carta "aguardando";
 * com o geral oculto pelo treinador mostra só o nível.
 */
export const CartaFut = memo(function CartaFut({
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
  const nivel = pendente ? 0 : (NIVEL[carta.tier!.key] ?? 0);
  const oculto = !pendente && carta.geral == null;
  const v = carta.variacao ?? 0;
  const fx = pendente ? undefined : tema.efeito;

  const style: CSSProperties = {
    fontSize: TAMANHO[size],
    background: tema.bg,
    color: tema.ink,
    ...mascaraCarta(pendente ? null : carta.tier!.key),
  };

  const label = pendente
    ? `Carta de ${carta.nome}: aguardando avaliação do treinador`
    : `Carta de ${carta.nome}: ${oculto ? "" : `geral ${carta.geral}, `}${carta.posicao.nome}, nível ${carta.tier!.nome}`;

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative isolate flex aspect-[0.72] w-[16em] shrink-0 flex-col px-[1.5em] pb-[2.5em]",
        // os níveis com recorte no topo precisam de mais respiro em cima
        nivel >= 2 ? "pt-[2em]" : "pt-[1.5em]",
        className,
      )}
      style={style}
    >
      {/* brilho e linha de quadra; na Lenda, luz de fogo oscilando por baixo */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {fx ? (
          <>
            <div
              className="carta-fogo absolute -bottom-[22%] left-[-15%] h-[78%] w-[130%] will-change-[transform,opacity]"
              style={{ background: `radial-gradient(closest-side,${fx.fogo},transparent)` }}
            />
            <div
              className="carta-fogo-2 absolute -bottom-[12%] left-[10%] h-[52%] w-[80%] will-change-[transform,opacity]"
              style={{ background: `radial-gradient(closest-side,${fx.fogo2},transparent)` }}
            />
            <div className="absolute inset-x-0 top-0 h-[45%]" style={{ background: `linear-gradient(to bottom,${fx.topo},transparent)` }} />
          </>
        ) : (
          <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/25 to-transparent" />
        )}
        <div className="absolute left-1/2 top-[9%] h-[44%] w-px" style={{ background: tema.line }} />
      </div>
      <Ornamentos nivel={nivel} tema={tema} />
      {nivel >= 4 && <BordaCorrendo nivel={nivel} />}

      <div className="flex flex-1 items-start justify-between">
        <div className="flex flex-col items-center leading-none">
          <span
            className="num text-[3.6em] leading-[0.85]"
            style={fx ? { textShadow: `0 0 0.18em ${fx.brilho}, 0 0 0.5em ${fx.brilho}` } : undefined}
          >
            {pendente || oculto ? "?" : carta.geral}
          </span>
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
          className="mt-[0.2em] grid h-[6.2em] w-[6.2em] place-items-center rounded-full border-[0.14em]"
          style={{
            background: tema.avatar,
            borderColor: tema.ring,
            boxShadow: fx
              ? `0 0 0.6em ${fx.brilho}, inset 0 0 0.5em ${fx.brilho}`
              : nivel >= 2
                ? `0 0 0 0.18em ${tema.detalhe ?? tema.ring}55`
                : undefined,
          }}
        >
          <span className="num text-[2.4em] leading-none" style={fx ? { textShadow: `0 0 0.25em ${fx.brilho}` } : undefined}>
            {iniciais(carta.nome)}
          </span>
        </div>
      </div>

      <div className="truncate border-b pb-[0.35em] pt-[0.5em] text-center text-[1.15em] font-bold" style={{ borderColor: tema.line }}>
        {nomeCurto(carta.nome)}
      </div>

      <div className="mx-auto mt-[0.6em] grid w-full grid-cols-2 gap-x-[1.2em] gap-y-[0.25em]">
        {atributos.map((a) => (
          <div key={a.key} className="flex items-baseline justify-center gap-[0.35em]">
            <b className="num w-[1.5em] text-right text-[1.35em] leading-none">
              {carta.atributos && !oculto ? carta.atributos[a.key] : "-"}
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
});

/** Informações do verso da carta. Campos ausentes somem do verso. */
export type VersoCarta = {
  posicao: string;
  turma?: string;
  partes?: { treinador: number; colegas: number | null; presenca: number } | null;
  presenca?: { presentes: number; total: number };
  rodadasColegas?: number;
  historico?: number[];
  ranking?: { posicao: number; total: number | null } | null;
  avaliadaEm?: string | null;
};

const sinal = (n: number) => (n > 0 ? `+${n}` : String(n));

function Linha({ rotulo, dica, valor, cor }: { rotulo: string; dica?: string; valor: string; cor: string }) {
  return (
    <div className="flex items-center justify-between gap-[0.6em] py-[0.18em]">
      <span className="min-w-0">
        <span className="block text-[0.9em] font-bold leading-tight">{rotulo}</span>
        {dica && (
          <span className="block truncate text-[0.72em] font-semibold leading-tight" style={{ color: cor }}>
            {dica}
          </span>
        )}
      </span>
      <b className="num shrink-0 text-[1.5em] leading-none">{valor}</b>
    </div>
  );
}

function Evolucao({ valores, cor }: { valores: number[]; cor: string }) {
  const v = valores.slice(-10);
  const min = Math.min(...v) - 2;
  const max = Math.max(...v) + 2;
  const pts = v.map((g, i) => `${(i / (v.length - 1)) * 100},${30 - ((g - min) / (max - min || 1)) * 26 - 2}`);
  const [ux, uy] = pts[pts.length - 1].split(",");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-[1.9em] w-full overflow-visible" aria-hidden>
      <polyline points={pts.join(" ")} fill="none" stroke={cor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={ux} cy={uy} r={2.4} fill={cor} />
    </svg>
  );
}

/**
 * Verso da carta: o mesmo formato e acabamento do nível, com o nome, de onde vem o número,
 * a presença e a evolução. Medido em `em`, como a frente.
 */
export const CartaVerso = memo(function CartaVerso({
  carta,
  verso,
  className,
  tema: temaFixo,
}: {
  carta: CartaView;
  verso: VersoCarta;
  className?: string;
  tema?: Tema;
}) {
  const pendente = !carta.tier;
  const tema = temaFixo ?? TEMAS[carta.tier?.key ?? "pendente"] ?? TEMAS.pendente;
  const nivel = pendente ? 0 : (NIVEL[carta.tier!.key] ?? 0);
  const fx = pendente ? undefined : tema.efeito;
  const p = verso.partes;
  const pres = verso.presenca;
  const rodadas = verso.rodadasColegas ?? 0;

  return (
    <div
      className={cn(
        "relative isolate flex aspect-[0.72] w-[16em] shrink-0 flex-col pb-[3em]",
        // Ouro e Lenda têm enfeites nas laterais: o texto fica mais para dentro
        nivel >= 3 ? "px-[2.3em]" : "px-[1.7em]",
        nivel >= 2 ? "pt-[2.1em]" : "pt-[1.6em]",
        className,
      )}
      style={{ background: tema.bg, color: tema.ink, ...mascaraCarta(pendente ? null : carta.tier!.key) }}
    >
      {/* véu escuro/claro para a leitura no verso */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: fx ? "rgba(0,0,0,.38)" : "rgba(255,255,255,.12)" }} />
      <Ornamentos nivel={nivel} tema={tema} />

      <p className="num text-center text-[0.9em] tracking-[0.3em]" style={{ color: tema.sub }}>
        ATHLON
      </p>
      <p
        className="mt-[0.3em] line-clamp-2 text-center text-[1.2em] font-bold leading-tight"
        style={fx ? { textShadow: `0 0 0.4em ${fx.brilho}` } : undefined}
      >
        {carta.nome}
      </p>
      <p className="mt-[0.15em] truncate text-center text-[0.8em] font-semibold" style={{ color: tema.sub }}>
        {[verso.posicao, verso.turma].filter(Boolean).join(" · ")}
      </p>

      <div className="mt-[0.5em] border-t" style={{ borderColor: tema.line }} />

      {pendente ? (
        <p className="my-auto text-center text-[0.95em] font-semibold" style={{ color: tema.sub }}>
          O treinador ainda vai avaliar você. Depois disso, sua carta aparece aqui.
        </p>
      ) : p ? (
        <div className="mt-[0.3em]">
          <Linha rotulo="Treinador" dica="60% da carta" valor={String(p.treinador)} cor={tema.sub} />
          <Linha
            rotulo="Colegas"
            dica={p.colegas == null ? "Sem votação ainda" : `40%, ${rodadas} ${rodadas === 1 ? "votação" : "votações"}`}
            valor={p.colegas == null ? "-" : String(p.colegas)}
            cor={tema.sub}
          />
          <Linha
            rotulo="Presença"
            dica={pres && pres.total ? `${pres.presentes} de ${pres.total} treinos (30 dias)` : "Poucos treinos ainda"}
            valor={sinal(p.presenca)}
            cor={tema.sub}
          />
        </div>
      ) : (
        <p className="my-auto text-center text-[0.95em] font-semibold" style={{ color: tema.sub }}>
          O treinador mostra só o nível nesta turma. Você é {carta.tier!.nome}.
        </p>
      )}

      {!pendente && verso.historico && verso.historico.length >= 2 && (
        <div className="mt-[0.4em]">
          <p className="text-[0.7em] font-bold uppercase tracking-[0.12em]" style={{ color: tema.sub }}>
            Evolução
          </p>
          <Evolucao valores={verso.historico} cor={tema.ink} />
        </div>
      )}

      <div className="mt-auto pt-[0.4em] text-center text-[0.68em] font-bold leading-snug" style={{ color: tema.sub }}>
        {verso.ranking && (
          <p className="whitespace-nowrap">
            {verso.ranking.posicao}º{verso.ranking.total ? ` de ${verso.ranking.total}` : ""} na turma
          </p>
        )}
        {verso.avaliadaEm && <p className="whitespace-nowrap">Avaliada em {verso.avaliadaEm}</p>}
      </div>
    </div>
  );
});
