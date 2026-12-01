# Guia visual — ATHLON (V3 Clube)

Referência rápida para manter consistência no PWA (`apps/frontend`). Tokens em `apps/frontend/tailwind.config.js`.

A ideia: o marrom e o dourado da logo viram uma **quadra de madeira com as linhas pintadas**. Números aparecem como placar; alunos aparecem como camisas do elenco.

## Cores

| Token | Valor | Uso |
|-------|-------|-----|
| `background` | `#F3F2EF` | Fundo geral (piso claro) |
| `ink` | `#24160F` | Texto principal |
| `primary` / `wood` | `#4A2E20` | Madeira: blocos de destaque, botão principal |
| `wood-dark` | `#2E1C13` | Menu flutuante, toasts |
| `accent` | `#E8B84A` | Linha dourada: só no que pede ação (Aprovar, Copiar Pix, aba ativa) |
| `accent-strong` | `#8A5A12` | Links e texto dourado sobre fundo claro |
| `muted` / `muted-foreground` | `#ECE8E3` / `#6E625A` | Chips, textos secundários |
| `line` | `#D8D2CB` | Bordas de campos e botões contornados |
| `success` / `info` / `destructive` | `#2E7D4F` / `#2F64B8` / `#C0392B` | Pago / em análise / atrasado |

## Tipografia

- **Big Shoulders** (classe `num`): títulos de página (`PageHeader`) e números de placar.
- **Inter**: todo o resto. Campos com 16px no celular (evita zoom no iOS).

## Peças da V3

| Peça | Arquivo | Quando usar |
|------|---------|-------------|
| `bg-wood` + `CourtLines` | `styles/globals.css`, `components/ui/court-lines.tsx` | Um bloco de destaque por tela (hero, carteirinha, resumo do caixa) |
| `DockNav` | `components/layout/DockNav.tsx` | Menu flutuante de todos os perfis |
| `SheetList` / `SheetRow` / `RowIcon` / `SectionTitle` | `components/ui/sheet-list.tsx` | Listas contínuas com divisórias (no lugar de vários cards soltos) |
| `JerseyTile` | `components/domain/JerseyTile.tsx` | Aluno no elenco: número da camisa, posição e situação |
| `StatusBadge` | `components/domain/StatusBadge.tsx` | Situação da mensalidade |
| `Button` | `components/ui/button.tsx` | Pílula; `primary` (madeira), `accent` (dourado), `outline`, `secondary`, `destructive` |

## Layout e responsividade

- Celular primeiro: `max-w-mobile` (430px); `AppShell` abre para `sm:max-w-xl lg:max-w-2xl`, `AdminShell` até `lg:max-w-5xl` com duas colunas no início.
- Conteúdo com `pb-32` para não ficar sob o menu flutuante.
- Raios: campos 14px, cards 20px (`rounded-xl`), blocos de destaque 24px (`rounded-3xl`), botões pílula.
- Sem sombras em cards; separação por tom de fundo.

## Componentes padrão

| Componente | Quando usar |
|------------|-------------|
| `PageHeader` | Título + subtítulo de tela (aceita `action`) |
| `PageEnter` | Entrada suave após carregar |
| `EmptyState` | Lista vazia com CTA |
| `ListSkeleton` | Loading de listas |
| `QueryError` | Falha de API com retry |
| `SegmentedTabs` | Abas locais em pílula (ex.: turma) |
| `OtpInput` | Códigos de 6 dígitos |
| `Toast` | Feedback de cópia / sucesso |

## Padrão de lista (admin e app)

1. `useQuery` com `isLoading`, `isError`, `error`, `refetch`
2. Loading → `ListSkeleton`
3. Erro → `QueryError`
4. Vazio → `EmptyState`
5. Dados → cards ou grid `lg:grid-cols-2` no admin
