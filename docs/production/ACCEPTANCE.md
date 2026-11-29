# Critérios de aceite e roteiro de teste — demo jogável

**Não declarar "concluído" por CI verde isolado.** Gráficos e interação necessitam **navegador WebGL real**, screenshots de gameplay e métricas medidas. O objetivo é um loop de 15–30 min estável e rejogável, não equivalência AAA em quantidade de conteúdo.

## Gates de qualidade obrigatórios

### Gate A — Build e integridade (automático)

- `bun install --frozen-lockfile` conclui numa cópia limpa.
- `bun run lint && bun run test && bun run build` passa. Atualizar testes existentes somente quando a regra mudar; novos testes apenas para regras essenciais e riscos críticos.
- `bun run assets:bootstrap` instala/verifica 18 assets; `node scripts/assets/inspect-glb.mjs` valida modelos de protagonista/inimigo; se fonte inacessível, documentar **bloqueio** e usar fallback, não forçar status done.
- Nenhuma falha de fetch GLB, erro no console, incompatibilidade Meshopt/GLTFLoader ou licença não revisada.
- CI do PR passa; artefato preview com assets reais é construído.
- Não armazenar secrets, dependências gigantes nem assets com redistribuição proibida no Git.

### Gate B — Cenário preservado e cidade funcional (manual)

- Spawn no mirante `(-24,54)` permite ver caminho, vila/lago/castelo; jogador atravessa até Oakhaven.
- Praça, 3 ruas, ~12–20 fachadas, pelo menos 3 NPCs e 2 diálogos, taverna com porta `E` e **um outro interior** acessível.
- Cidade não bloqueia saída para a ponte; portas/interiores não retêm câmera ou player após entrar/sair duas vezes.
- Manter bridge `(7,26)`, Mirror Tarn, Highspire Keep, Hollowdeep Cavern, Mossgate e Sunken Watch. Antes/depois do cenário do PR comparável.
- Texturas, paredes e telhados sem z-fighting óbvio, lacunas, flip normals ou UV destruído. Nenhum modelo atravessa ruas ou spawna sobre NPC.

### Gate C — Floresta e combate (manual + regra)

- Ponte → Whisperwood `(68,24)` → Mossgate `(72,16)`: percurso livre, sem teleport, 2–3 clareiras, 3–5 encounters, 2 arquétipos diferentes.
- Inimigos perseguem e colidem com obstáculos; não entram cidade safe-zone; não ficam presos indefinidamente; respeitam leash e death state.
- Ataque `F`/LMB, bloqueio `R`/RMB e esquiva `Q`: alcance/arco, stamina, tempo de hit/telegraph, hit reaction e invulnerabilidade válidos.
- Dois tipos derrotáveis, HP e loot corretos, partículas e som sincronizados, morte/respawn seguros; executar **3 vitórias + 3 derrotas**.
- Câmera não passa dentro de paredes/copas de árvores durante luta; pontes/declives não causam quedas inexplicáveis.

### Gate D — Missão, interface, save/load

- Ao menos uma missão: NPC cidade → floresta → derrotar/coletar → voltar NPC → recompensa; não se completa antes do objetivo.
- Objetivo legível na HUD (inclusive pausa/retorno); UI não perde captura de cursor em diálogos; sem ações após pause.
- Save versionado local guarda posição segura/quest/loot/vida; refresh e restart do browser não corrompem; dados antigos/corrompidos têm fallback.
- Entrega dupla, morte no meio da quest e spam de interação não duplicam recompensa nem travam o jogador.
- Um novo jogador consegue o ciclo completo sem ler docs técnicas.

### Gate E — Qualidade visual + performance

**Metas aspiracionais, mensuradas antes e depois**:

- Desktop classe média: tentar 60 FPS em 1080p preset medium; medir FPS médio e p95 de frame time (usar FPS 60 como alvo, não afirmá-lo sem hardware).
- Notebook iGPU preset low: tentar 30 FPS com densidade/sombras adaptadas; se não atingir, documentar gargalo e otimizar.
- Registrar GPU/CPU/browser/resolução/DPR/preset, draw calls, triângulos, downloads, JS heap quando disponível e 3 capturas por cena crítica.
- Pelo menos 7 capturas reais em `docs/visual-references/screenshots/`: mirante, praça, taverna, ponte, entrada da floresta, Mossgate e combate. Guardar hardware/data/preset no relatório; não gerar "screenshot" artificial e chamar de prova.
- Referência artística: silhuetas, luz, color grading, materiais e variedade coerentes em primeira e terceira pessoa; diferença visual verificável para baseline.

## Roteiro único de QA (executar e registrar)

1. Clone limpo → `bun install` → `bun run assets:bootstrap` → `bun run dev`.
2. Abrir 1080p, console e inspector; anotar GPU/preset e tempo inicial.
3. Mover da entrada para praça, acessar NPC, abrir/fechar taverna e entrar/sair, atravessar segundo interior.
4. Aceitar missão, cruzar ponte e entrar na floresta; verificar hit/block/dodge em esqueleto e segundo tipo.
5. Morrer, reaparecer e retomar missão; completar, saquear e regressar; diálogo final sem duplicar recompensa.
6. Salvar, dar refresh/reiniciar browser, recuperar quest/inventário e confirmar ausência de softlock.
7. Repetir percurso no preset low e no high; registrar p95/frames e screenshots. Não esconder erros com recortes de vídeo.
8. Revisar PR por módulos, comparar antes/depois, marcar bugs críticos como bloqueadores até correção.

## Evidência que todo agente entrega

```text
TASK ID:
COMMIT SHA / PR:
FILES CHANGED:
DEPENDENCIES SATISFIED:
COMMANDS EXECUTED (outputs resumidos):
BROWSER QA (cenário, navegador, GPU):
ASSET/LICENSE VERIFIED (se aplicável):
BEFORE / AFTER screenshots ou evidência que não se aplica:
PERFORMANCE (medida, não estimativa):
KNOWN LIMITATIONS / BLOCKERS:
NEXT RECOMMENDED TASK:
```

[Roadmap](./ROADMAP.md) · [Escopo](./WORLD_AND_GAMEPLAY.md) · [Protocolo Herdr](./ORCHESTRATION.md).
