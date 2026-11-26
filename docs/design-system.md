# Sistema de design

Referência viva: `/sistema-de-design` (ative com `NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM=true`).

## Identidade preservada
Paleta oliva/sálvia do protótipo (`--g950 … --danger`) mantida em `src/styles/tokens.css`. Componentes usam **apenas tokens semânticos**: `--background`, `--surface`, `--surface-raised`, `--surface-muted`, `--surface-sunken`, `--surface-inverse`, `--text-primary/secondary/muted/disabled`, `--border`, `--border-strong`, `--focus-ring`, `--primary(-hover/-foreground)`, `--accent(-soft)`, `--success/warning/danger/info(-soft)`, `--overlay`, `--shadow-*`, `--chart-*`.

## Alterações documentadas
- **Tema claro (novo):** papel quente `#ecebe5` / superfícies `#f9f8f4`; primário = `--g800` com texto `--m100`. Motivo: sálvia `#8EB69B` sobre fundo claro não atinge 3:1 de contraste de componente. No tema escuro o primário continua sálvia com `--on-sage`.
- `--text-muted` no claro `#5a625c` (≥ 5:1 sobre as superfícies). Verificado com axe (WCAG 2.2 AA) em 19 páginas, nos dois temas.

## Princípios aplicados das referências
Sidebar com itens em pílula e ícone em círculo (item ativo invertido); topo enxuto com tema e avisos; indicadores em blocos com ícone, valor e rótulo — **apenas com dados reais**; tabelas em linhas-barra discretas que viram cartões no celular; controles do quadro de componentes: botões pílula (primário preenchido, secundário em tom de superfície, contorno, discreto), campos pílula sem borda até o foco, abas segmentadas, tags com ponto, toggle, etapas numeradas. Nada de marcas, textos, números ou composição exata das referências foi copiado.

## Regras
- Raios: tag 8 · card 18 · painel 26 · controles em pílula.
- Profundidade por contraste de superfície; sombra só em camadas elevadas (diálogo, menu).
- Um painel escuro (`panel-inverse`) por tela, no máximo, para a ação mais importante.
- Ícones: família única em `src/components/ui/icon.tsx`, grade 24, traço 1.5.
- Estados de dados: `ok`, `empty` (“Sem registros”), `not_configured` (“Não integrado”), `unavailable`, `error`, carregando (skeleton). Zero real é exibido como `0`.
- Status nunca só por cor: toda tag tem texto.
- Movimento: 120–320 ms, `prefers-reduced-motion` respeitado.
- Tema: script inline antes da pintura aplica a preferência salva ou a do sistema; o botão salva a escolha manual.
