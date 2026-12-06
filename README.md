# Elfos Demitidos — pacote para revisão de código

## O que é a fonte de verdade

O jogo **não tem build**. Ele é um único arquivo: **`src/elfos.html`**, com HTML, CSS e JavaScript juntos, além do modelo e da textura embutidos.
Esse arquivo é o que roda no link (artifact) e o que vai no `elfos-demitidos.html` baixado. Nesse caso, o "HTML compilado" é o próprio código-fonte.

O código foi escrito em estilo compacto: são 1.207 linhas físicas, muitas delas com centenas de caracteres. Para dar para ler, gerei:

| Arquivo | O que é |
|---|---|
| `src/legivel/game.js` | O mesmo JavaScript, só formatado com Prettier (~5.900 linhas). Modelo e textura trocados por referência. **Gerado; não editar.** |
| `src/legivel/index.html`, `style.css` | O HTML e o CSS separados, para leitura |
| `assets/elf_data.json` | Geometria do elfo (grupos, pivôs, UVs) que fica embutida no `ELF_DATA` |
| `assets/elf_texture.png` | Textura atual, embutida no `ELF_TEX` |
| `assets/model.obj`, `model_blockbench.fbx` | Exportações do Blockbench usadas para gerar o `ELF_DATA` |
| `diff_antes_da_fisica_para_atual.patch` | Diff (entre versões formatadas) desde antes de todo o trabalho de física do corpo até agora |
| `versoes/` | Instantâneos para comparar: antes da física, antes do cone, antes dos colliders de consulta |
| `CHANGELOG.md` | O que cada mudança pretendia fazer, em ordem |
| `tools/` | Servidor PeerJS local e os testes automatizados (Playwright) |
| `ferramentas_modelo/` | Scripts Python que convertem o FBX/OBJ do Blockbench em `ELF_DATA` |

Os números de linha abaixo se referem a `src/legivel/game.js`.

## Como rodar

- **Sozinho:** abrir `src/elfos.html` num navegador. Precisa de internet para carregar o three.js r128 (cdnjs) e o PeerJS 1.5.4 (unpkg).
- **Multiplayer e voz:** abrir o arquivo baixado, não o artifact, porque o sandbox do artifact bloqueia microfone e WebRTC. A conexão usa o servidor público do PeerJS. O código da sala vira o id do anfitrião.
- **Testes:** `tools/ps.js` sobe um PeerServer local em 127.0.0.1:9000. `tools/testes/mk.sh` gera `sp.html`: troca o CDN por arquivo local e expõe internals em `window.D`. Os scripts `.py` usam Playwright + Chrome headless com SwiftShader. Os caminhos estão fixos em `/home/claude/t/`, então precisam de ajuste para rodar em outra máquina.

## Mapa do código (`src/legivel/game.js`)

| Linha | Seção | Responsabilidade |
|---|---|---|
| ~1–120 | constantes, utilidades | Escala (1 unidade = 1 m), grade de 0,5 m, tipos de célula, `PLAYER` / `BLOCKSIGHT` |
| 123 | grade | `T()`, `blocked`, `moveEnt` (colisão círculo/grade **dos monstros**), `los`, BFS |
| 198 | interior | Planta procedural: corredor em cruz e cômodos com portas |
| 359 | móveis | Catálogo `FURN`, `placeFurn` (marca a grade e a altura `HG`), meshes |
| 674 | mapa | `build()`: vizinhança, 3 casas principais, caçamba, céu |
| 989 | presentes | `LOOT`, `makeItem`, `place`, `seedPresents` |
| 1069 | inimigos | Morador (visão em cone) e cachorro (audição), `addMon`, pathing BFS |
| 1191 / 1260 | som, microfone | Bipes e ruídos procedurais, captura de mic, noise gate com delay de 150 ms |
| 1438 | modelo do jogador | `ELF_DATA` / `ELF_TEX`, `makeElf()`: grupos, olhos, pupilas, pálpebras, nariz |
| 1582 | olhos | `eyeBrain`: prioridade ameaça > presente > colegas > sacadas; tamanho da pupila; piscar |
| 1759 | animação | `J` / `spr` (molas por articulação), `animElf`: **pose-alvo** procedural (andar, correr, engatinhar, pânico, emotes, caído) |
| 2042 | **collider do jogador** | `CONE`, `conePen`, `coneMove`: único bloqueio do jogador contra o mapa |
| 2115 | **corpo visual (PBD)** | `RIGDEF`, `DRIVE`, `DAMP`, `makeRig`, `rigTargets`, `rigStep`, `rigFeet` (passada), `rigDragPose`, `rigReach`, `rigApply` |
| 2931 | **colliders de consulta** | `BODYDEF`, `bodyBuild`, `bodyQuery`, `BODYQ` (overlap/ray/contatos): só leitura |
| 3137 | `rigUpdate` | Ordem por quadro: alvos → passada → obstáculos → passos PBD → estado → aplicar nos ossos → consulta |
| 3205 | estados do jogador | `rigSet`, `rigFall`, `rigWobble`, `rigBump`, `rigState` (máquina por tempo e eventos), `rigSpeed` |
| 3333 | debug F3 | Desenha cone, pontos, colliders, contatos e o painel de estado |
| 3578 | estado global | `G` (partida), `P` (jogador local), HUD, céu |
| 3716 / 3799 | caçamba, fluxo | Terminal (visão geral / controles / bestiário), `startNight`, `die`, `applyHurt` |
| 4088 | rede | PeerJS em estrela, lobby, mensagens, presentes em rede, `myState` / `onState` / `updateRemotes` |
| 4207 | voz | Chamadas WebRTC, PannerNode HRTF, oclusão por parede, reverb por convolução, grito |
| 5002 | loop | `update()`: entrada → movimento do cone → empurrão entre jogadores → monstros → câmera; `placeElf()`; `frame()` |
| 5767 / 5844 | entrada, menu | Teclado e mouse, pointer lock, menu em tela cheia |

## Arquitetura do jogador (decidida nesta sessão)

```
entrada ──► cone (gameplay) ──► posição / bloqueio / trombada ──► estado lógico (tempo + eventos)
                 │                                                   │
                 └──► pose-alvo (animElf) ──► corpo visual PBD ◄─────┘ (força dos músculos por estado)
                                                   │
                                                   └──► ossos do modelo ──► colliders de consulta ──► reações visuais
```

- **Cone** (`CONE`: altura 0,95, raio 0,14→0,26): é a única coisa do jogador que bloqueia o movimento. Os monstros ainda usam `moveEnt` (círculo testado nos 4 cantos).
- **Corpo visual:** 11 partículas, PBD com sub-passos de ~1/120 s. Os músculos puxam cada partícula para a pose-alvo. Em pé, ele não colide com o mundo; só colide no ragdoll, por causa do chão. **Nunca escreve em `P`.**
- **Prova de separação:** `tools/testes/det.py` roda 575 quadros de entrada fixa com o corpo visual ligado e com `RIG.noSim=true`. A posição e o estado precisam sair idênticos. O resultado atual é diferença 0.
- **Estados:** `normal` → `instavel` → `caindo` → `ragdoll` → `recuperando`. Eles mudam só por tempo e por evento: trombada do cone, pancada, tecla X. No chão, o jogador se arrasta (`P.groggy`).

## Multiplayer (como está)

- **Topologia:** estrela via anfitrião, com mensagens JSON. O anfitrião repassa tudo.
- **Autoridade:**

| Quem | É autoridade sobre |
|---|---|
| Cada jogador | A própria posição e o próprio estado (`st` a ~15 Hz) |
| Anfitrião | Monstros (`mons`, ~10 Hz), hora (`time`), dano (`hit` enviado ao alvo), coleta (`pickReq` → `picked`) e depósito (`deposit` → `bank`) |

- **Mundo:** é gerado com a mesma seed em todos (`mulberry` substitui `Math.random` durante o `build` e o `seedPresents`). Os ids dos itens são sequenciais.
- **Corpo dos outros:** cada máquina simula localmente uma cópia cosmética do corpo de cada remoto, a partir do estado recebido. A pose física **não** é transmitida.

## Riscos e dívidas que eu mesmo sei que existem

Esta é uma autoavaliação para poupar tempo do revisor. Não é a revisão dele.

1. **Arquivo único com tudo global** (`P`, `G`, `RIG`, `NET`, `ELF`…) e linhas muito longas. Isso dificulta diff, revisão e testes isolados.
2. **Código morto:** `ragMe` e `startRag` (o ragdoll de pêndulo antigo) não são mais chamados. O ramo `E.rag` no `animElf` sobrou da mesma época.
3. **Duas colisões de mundo:** o cone para o jogador e `blocked`/`moveEnt` para monstros, itens e validação de spawn. A altura do chão também está duplicada (`onPorch` e `floorAt`).
4. **Determinismo parcial:** só o mundo é gerado com seed. A IA dos monstros e o gameplay usam `Math.random` global. O teste `det.py` prova a separação corpo/jogo, mas **não** prova determinismo entre máquinas.
5. **Rede sem validação:** o cliente manda a própria posição, sem checagem. Não há buffer de interpolação com timestamp (só suavização exponencial), nem reconciliação, nem compressão (JSON a 15 Hz). Se o anfitrião cair, a partida acaba.
6. **Presentes não são físicos:** o presente segurado é uma caixa presa ao torso (`ELF.hold`). Largar é teleportar para uma posição. Esta é a "etapa 5" do plano, que ainda não foi feita.
7. **Muitos números mágicos** na física visual (`DRIVE`, `DAMP`, limites, frequências), ajustados no olho em cima do feedback do usuário.
8. **Passo de tempo:** o `dt` é limitado a 0,05, então abaixo de 20 FPS o jogo roda em câmera lenta. Os sub-passos do PBD variam com o FPS (`n = ceil(dt*120)`).
9. **Os testes são scripts ad-hoc:** Playwright com caminhos fixos, sem runner nem CI. O headless roda a ~10 FPS, por isso os testes de física usam simulação de quadros fixos (sobrescrevem `requestAnimationFrame`).
10. **A linha nas bordas do modelo** (`insetUV`) não pôde ser verificada no ambiente de teste.
