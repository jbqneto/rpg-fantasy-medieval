# Screenshots reais — evidência visual da vertical slice

Este diretório começa **sem capturas de gameplay**. Não usar previews de Quaternius, artes de referência ou imagens geradas para fingir que são screenshots do jogo.

O Hydrogen/QA deve capturar do **jogo em execução** 7 cenas mínimas, com navegador, GPU, preset, resolução e commit SHA documentados. Adicionar JPEG/WebP comprimidos de tamanho moderado após validação do proprietário.

Padrão de nome:

- `YYYYMMDD_p0_baseline_overlook_1080p_medium.webp`
- `YYYYMMDD_p2_oakhaven_square_1080p_medium.webp`
- `YYYYMMDD_p2_tavern_inside_1080p_medium.webp`
- `YYYYMMDD_p3_old_arch_bridge_1080p_medium.webp`
- `YYYYMMDD_p3_whisperwood_entry_1080p_medium.webp`
- `YYYYMMDD_p3_mossgate_combat_1080p_medium.webp`
- `YYYYMMDD_p5_enemy_telegraph_1080p_medium.webp`

Para cada captura, acrescentar na seção correspondente de `docs/production/progress/JOURNAL.jsonl` um link/commit e, quando possível, escrever um relatório `QA-YYYYMMDD.md` com hardware, resolução, FPS médio/p95, draw calls e observações. O snapshot de checkpoint deve apontar para relatório real.

Referências de comparação (não screenshots do jogo): [Galeria](../README.md). Gate: [ACCEPTANCE](../../production/ACCEPTANCE.md).
