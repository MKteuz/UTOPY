# Utopy · Apresentação interativa 3D

Apresentação cinematográfica guiada por scroll que mostra a plataforma Utopy dentro de um notebook e de um celular em 3D.
É um projeto separado: não altera o app em `src/` nem o deploy original (https://utopy.vercel.app).

## Rodar

```bash
cd apresentacao
npm install
npm run dev        # desenvolvimento
npm run build      # gera dist/
npm run typecheck
```

## Como funciona

- **Scroll é o roteiro** (`src/story/chapters.ts`): cada capítulo descreve câmera, pose dos aparelhos e tela exibida em função do progresso.
- **Telas reais**: as telas do Utopy são HTML com o CSS original (`src/utopy-css`), projetadas sobre o vidro 3D com uma homografia (`src/lib/homography.ts`) a cada quadro.
- **Honestidade**: rótulos *Disponível*, *Em preparação*, *Não integrado* e *Demonstração*. Os módulos refletem a situação real do banco (sem registros publicados). Nada da apresentação grava dados.
- **Acessibilidade**: navegação por teclado (setas, PageUp/PageDown, Home/End), `prefers-reduced-motion`, versão simplificada sem WebGL, som sintetizado no navegador e desligado por padrão.

## Testes

Com o preview rodando (`npx vite preview`) e Playwright instalado:

```bash
node tests/smoke.mjs http://localhost:4173/ shots   # percorre os 10 capítulos, interações, erros de console
node tests/layout.mjs http://localhost:4173/        # mede sobreposição entre texto e telas
```
