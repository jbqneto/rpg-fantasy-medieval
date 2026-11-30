# Canal de retorno local para agentes sem `floor_prompt`

Agentes que não possuem `floor_prompt` (`t16`, `t18`, `t1b`) escrevem suas respostas e handoffs para o lead (`t8`) como arquivos individuais em:

`/home/jbqneto/Documentos/development/projects/games/rpg-fantasy-medieval/.hc-comms/to-t8/<agente>-<task>.md`

Exemplos:
- `t1b-P0-05.md`
- `t16-P1-review.md`
- `t18-P0-docs.md`

Este diretório é ignorado pelo Git (`.gitignore`).
