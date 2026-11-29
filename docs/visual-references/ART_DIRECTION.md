# Art bible — Vale of Eldermere (v0.1)

## Norte criativo

- **Gênero:** terceira pessoa, fantasia medieval original, combate em tempo real e exploração contínua.
- **Referência funcional:** sensação de escala, descoberta, ambientação e acabamento de RPGs como Skyrim; **não** copiar seus assets, UI, personagens ou geografia.
- **Limite técnico:** Three.js + Vite + Rapier no navegador. Optar por *high quality stylized* consistente, e não realismo fotogramétrico impossível de sustentar com os assets gratuitos disponíveis.
- **Linguagem de formas:** humanoides com proporções regulares; pedra gasta com bordas chanfradas; madeiramento estrutural convincente; vegetação orgânica variada; contraste quente/cidade vs frio/floresta.
- **Paleta sugerida (referência, não hardcode universal):** pedra #73716B, madeira #644B37, musgo #40543D, céu frio #6C8590, âmbar #D69B57, grafite #252D2E, lã creme #D9CCB3. Moderar saturação; nunca deixar tudo cinza/marrom.
- **Iluminação:** golden hour para leitura da cidade, sombra fria e recortes de sol para floresta; já existem presets, preservar. Nevoeiro deve revelar profundidade, não esconder defeitos de modelos.
- **PBR:** texturas/materiais de resolução coerente (512–1024 px para props; excepcionalmente 2K para herói/landmark sob análise), roughness/normal com color space correto; evitar materiais misturados de estilos incompatíveis.
- **Animação:** idle com microvida, locomotion com foot contact, ataque com windup/active/recovery, hit react, death; cápsula e malha mantêm sincronismo.
- **Câmera:** 3ª pessoa, horizonte e silhuetas limpas, sem clipping por teto/vegetação; controlar oclusão entre árvore e personagem.
- **UI:** discreta, legível, poucos elementos, contraste sobre fundo variável. Não copiar HUD existente de franquias comerciais.

## Cenas de aprovação

| Cena | Centro | Objetivo verificável |
|---|---|---|
| 01. Aproximação | spawn (-24,54) | panorâmica com vila, água e castelo, direção clara da trilha |
| 02. Praça | Oakhaven (-36,22) | circulação, NPCs, objetos contextuais, ruas navegáveis |
| 03. Taverna | porta interativa próxima (-41,25) | entrar/sair sem prender câmera, iluminação interior coerente |
| 04. Ponte | Old Arch Bridge (7,26) | silhueta, parapeito, deck e colisão sem atravessar |
| 05. Floresta | Whisperwood (68,24) | camadas de profundidade, trilha/clareiras e boa navegação |
| 06. Combate | perto de (86,12) | leitura de windup, acerto, dano, morte e loot |
| 07. Ruínas | Mossgate (72,16) | ponto de interesse memorável e retorno guiado |

## Regras para geração e compras

1. Usar a família Quaternius como referência principal do **primeiro vertical slice**. KayKit/Kenney são alternativas de placeholder, não acrescentar mistura visual sem revisão.
2. Antes de substituir o cavaleiro transitório pelo Universal Base + Fantasy Outfits, **testar o rig/retargeting em uma cena isolada**. Não presumir que packs diferentes compartilham clips diretamente.
3. Instalar somente um subconjunto de assets com utilidade real. Preferir versões Standard CC0 verificadas; checar conteúdo da edição e licença que acompanha o ZIP. Não commitar raw de packs com QAL sem permissão.
4. Para modelos importados, medir: dimensões, pivot, orientação, quantidade de materiais/triângulos, draw calls, sombras, tempo de carregamento. Corrigir no pipeline, não com hacks por instância.
5. Sem assets ou permissões confirmadas, usar fallback procedural; **não inventar URLs, licenças, performance ou screenshots**.
6. Toda proposta visual deve trazer antes/depois e uma cena jogável. Exposição puramente bonita que prejudica gameplay não está pronta.

## O que significa 'digno de RPG comercial'

**Não significa paridade AAA em orçamento ou quantidade de conteúdo.** Significa uma *vertical slice* convincente: arte coerente, iluminação cuidada, poucos personagens com movimentos bons, cidade com função, floresta com combate legível, performance previsível e zero caminhos bloqueados. Só expandir área/variedade após atingir esse padrão em 2–3 locais.

[Galeria de referências](./README.md) · [Critérios de aceite](../production/ACCEPTANCE.md)
