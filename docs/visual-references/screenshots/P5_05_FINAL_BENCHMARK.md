# Final Visual & Performance Benchmark — Vale of Eldermere (P5-05 / P5-06)

- **Data:** 2026-11-30
- **Resolução:** 1280×720 (Chromium + Playwright ANGLE real GPU)
- **GPU WebGL:** ANGLE (AMD, AMD Radeon Graphics (radeonsi renoir ACO), OpenGL ES 3.2)
- **Erros de console:** 0

## 1. As 7 Cenas Hero Shots (Preset Medium, Golden Hour)

| Cena | Captura | Draw Calls | Triângulos | FPS | Avg / p95 | JS Heap |
|---|---|---:|---:|---:|---|---:|
| Mirante (Spawn) | [2026-11-30-final-01-mirante.png](./2026-11-30-final-01-mirante.png) | 1298 | 412808 | 60.4 | 16.56 ms / 19.8 ms | 41.1 MB |
| Oakhaven Praça | [2026-11-30-final-02-oakhaven-praca.png](./2026-11-30-final-02-oakhaven-praca.png) | 771 | 390840 | 60 | 16.67 ms / 18.9 ms | 38.2 MB |
| Taverna (Porta/Interior) | [2026-11-30-final-03-taverna.png](./2026-11-30-final-03-taverna.png) | 742 | 381315 | 60 | 16.65 ms / 18 ms | 46.7 MB |
| Old Arch Bridge | [2026-11-30-final-04-ponte.png](./2026-11-30-final-04-ponte.png) | 1101 | 460889 | 60.6 | 16.5 ms / 18.3 ms | 43.3 MB |
| Whisperwood Entrada | [2026-11-30-final-05-whisperwood.png](./2026-11-30-final-05-whisperwood.png) | 895 | 443084 | 60.2 | 16.61 ms / 18.6 ms | 41.7 MB |
| Mossgate Ruins | [2026-11-30-final-06-mossgate.png](./2026-11-30-final-06-mossgate.png) | 801 | 427325 | 60.3 | 16.58 ms / 18.9 ms | 39.1 MB |
| Combate (Glade 2 Pack) | [2026-11-30-final-07-combate.png](./2026-11-30-final-07-combate.png) | 905 | 442206 | 59.9 | 16.7 ms / 24.1 ms | 36.9 MB |

## 2. Matriz Low / Medium / High (Praça, Ponte, Whisperwood)

| Preset | Cena | Draw Calls | Triângulos | FPS | Avg / p95 |
|---|---|---:|---:|---:|---|
| Low | Oakhaven Praça | 359 | 212478 | 60.3 | 16.59 ms / 18 ms |
| Low | Old Arch Bridge | 351 | 211031 | 61 | 16.41 ms / 18.7 ms |
| Low | Whisperwood Entrada | 351 | 211031 | 61 | 16.4 ms / 24.9 ms |
| Medium | Oakhaven Praça | 941 | 409999 | 60.5 | 16.52 ms / 18.3 ms |
| Medium | Old Arch Bridge | 1101 | 460889 | 61.2 | 16.35 ms / 20.1 ms |
| Medium | Whisperwood Entrada | 895 | 443084 | 61.1 | 16.37 ms / 18.6 ms |
| High | Oakhaven Praça | 1096 | 521345 | 60.5 | 16.53 ms / 17.9 ms |
| High | Old Arch Bridge | 1171 | 524022 | 61.2 | 16.33 ms / 18.4 ms |
| High | Whisperwood Entrada | 1094 | 522470 | 61 | 16.4 ms / 18 ms |
