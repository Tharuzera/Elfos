# O que cada mudança pretendia fazer (física e animação do corpo, nesta sessão)

As mudanças estão em ordem. Para cada uma: o pedido, a intenção e como ficou.

## Antes desta fase (já existia)
- Jogo base: mapa, casas procedurais, presentes, scanner, monstros, caçamba com terminal, multiplayer PeerJS, voz por proximidade, modelo Blockbench, olhos e nariz.
- "Ragdoll" de pêndulo: o corpo inteiro tombava girando em torno dos pés, com molas aleatórias nos membros. Não colidia com nada.

## 1. Corpo físico (pedido: "o corpo devia reagir aos objetos", com a especificação em PDF)
- **Intenção:** um rig de partículas (PBD) dirigido pela pose animada, com estados lógicos separados da física e debug no F3.
- **Decisões do usuário:** solver próprio, móveis fixos, empurrão só passivo, sem dano de queda, com pulo, ragdoll em primeira pessoa.
- **Resultado:** 11 partículas e máquina de estados. Nesse momento a raiz seguia o quadril durante a queda (isso foi revertido depois, no passo 5).

## 2. Reação sem ragdoll (pedido: "mãos reagindo, cabeça batendo e virando", "esbarrar só pela velocidade", "suavizar")
- Cabeça e mãos ficaram com músculos mais moles, para mostrar a batida.
- Molas próprias da cabeça (virar, tombar, ir para trás).
- As mãos procuram superfícies próximas para apoiar.
- Cada elfo remoto ganhou uma cópia cosmética do corpo.
- O tranco passou a vir da velocidade relativa. Os limiares estão em `RIGLIM`.

## 3. Pés (pedido: "passinhos pra se ajustar", "andando as pernas ficam giradas", "rápido demais", "efeito mola")
- **Andando:** passada com o pé de apoio plantado, alternando os pés pela fase (`R.gph`). Quando a perna curta não alcança, o pé escorrega por igual.
- **Parado:** passos de ajuste, um pé por vez.
- **Perna só mexe o pé** (restrição unilateral), para não entortar o tronco.
- **Pé não cruza** para o lado do outro.
- **Molas da animação** perto do amortecimento crítico, para tirar o "boneco de painel".

## 4. Bug encontrado
- Numa edição, a linha que aplicava a física nos **braços** ficou dentro de um comentário `//`. Os braços ficaram sem física por algumas versões. Foi corrigido no passo 6.

## 5. Arquitetura de colisão (pedido detalhado do usuário: Gameplay Collider + Visual Body Colliders)
- **Cone** como único bloqueio do jogador. Antes era um círculo de 0,3 testado nos 4 cantos.
- Removidos os 4 caminhos em que o corpo visual influenciava o jogo:
  1. Impacto no corpo gerava desequilíbrio.
  2. Desequilíbrio reduzia a velocidade.
  3. A raiz seguia o quadril na queda.
  4. Um corpo empurrava o corpo do outro.
- **Queda:** o empurrão vai para o cone (`P.kbx`, `P.kbz`, com atrito), e o corpo caído segue o cone por uma corda de mão única.
- **Estados** passam a depender só de tempo e eventos.
- **Teste de prova:** `det.py`, com o corpo ligado e desligado.
- Arranque e freada de ~0,12 s, para tirar o balanço da cabeça ao parar.

## 6. Colliders das partes e suavização (pedido: "treme encostado na parede", "cápsulas um pouco maiores")
- **Colliders de consulta:** caixas na cabeça e no tronco, cápsulas de raio 0,12 nos braços e pernas. Só medem contato e geram eventos de encostar/soltar.
- **Reações visuais vindas das consultas:** a cabeça desvia e bate. Em pé, o corpo visual não colide mais com o mundo.
- **Animação pela velocidade real do cone:** empurrar a parede agora significa estar parado.
- **Suavização de saída** (slerp) nos ossos.
- **Aleatório visual separado** (`vrand`), para não consumir o `Math.random` do jogo.

## 7. Engatinhar, peso, passada e braços
- **Engatinhar (C):** tronco a ~65°, mãos e joelhos plantados, passada diagonal.
- **Peso:** a perna nunca encolhe visualmente. Se o peso desce, ela inclina.
- **Passada:** mais longa à frente, com 60% do ciclo em apoio.
- **Braços** seguem a fase dos pés, opostos a eles.

## 8. Ajustes de pedido
- Postura menos inclinada e braços menos para trás.
- Pernas retas depois de 2,5 s parado.
- Olhar ignora colegas depois de 30 s sem atividade.
- `insetUV` para a costura das bordas.
- Textura nova.
- Pálpebra em caixa, envolvendo a lente.

## 9. Pânico, arrastar e ragdoll mais suave
- **Bicho a menos de 10 m e à vista:** correndo, braços se debatem por cima da cabeça e ele olha para trás. Andando, mãos no peito tremendo. Passada mais alta. É só visual.
- **No chão o jogador se arrasta tonto** (`P.groggy`): ~1 m/s, direção oscilando por um relógio próprio. O corpo vira de bruços aos poucos só se houver **entrada** do jogador (`wantMove`), não por causa do empurrão da pancada.
- **Ragdoll:** braços e pernas abrem e fecham devagar. Suavização também no chão, mais amortecimento no ar, câmera do ragdoll mais lenta.
- **Passo:** sobe cedo e pousa macio (smootherstep); a perna estica no máximo 15%.
