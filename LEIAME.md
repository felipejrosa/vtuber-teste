# VTuber teste

Toco, um boneco de madeira em stop motion numa floresta em miniatura, que segue rosto, tronco, braços e mãos pela webcam ou por um vídeo gravado.

## Abrir
**Online:** https://felipejrosa.github.io/vtuber-teste/

**No PC:** Dê dois cliques em `Abrir VTuber.bat`, clique em **Ligar webcam** e olhe para a câmera por um segundo.

| Botão / tecla | O que faz |
|---|---|
| Calibrar / C | A posição atual vira o "olhar para a frente" |
| Usar vídeo | Segue uma pessoa num vídeo gravado |
| Carregar .vrm | Troca o boneco por um modelo do VRoid Studio (ou arraste o arquivo) |
| Corpo inteiro | Mostra os pés no chão da floresta |
| Ajustes | Boneco (Toco ou Faísca), stop motion (8, 6 ou 12 poses/s) ou liso, gráfico (retrô, extremo ou fino), violão, destro ou canhoto, ângulo da câmera, suavidade, fundo e cor |
| Gravar | Salva um .webm com a sua voz em Downloads |
| Esconder painel / H | Deixa só o personagem, para o OBS |
| Mouse | Gira e aproxima a câmera (na floresta, o giro é limitado) |

O vídeo é processado no próprio PC, nada é enviado. É preciso internet: os modelos de IA (Google MediaPipe) são baixados ao ligar a câmera.

## Visual retrô
Estilo PlayStation 1: a cena é desenhada com cerca de 240 linhas e ampliada em blocos, sem sombra dinâmica nem reflexo. O Toco tem cerca de 3 mil triângulos.

## Stop motion e boca
O corpo segura a pose e só troca quando o movimento vale a pena (8 vezes por segundo; 12 com violão). O queixo é um bloco solto, como o de um boneco de ventríloquo, e bate até 12 vezes por segundo em 4 aberturas. Se nada muda, a imagem não é redesenhada.

## Violão
No modo Automático, o violão aparece quando a câmera reconhece um. As duas mãos dão o ângulo do braço, a casa aproximada e a batida. Cada mão tem um detector próprio, com a imagem ampliada em volta do pulso. A posição dos dedos é comparada com 12 formas (C, G, D, Em, Am, E, A, Dm, F, Bm, B7, C7) e o boneco monta a mais parecida. É uma aproximação: formas iguais em cordas vizinhas (E e Am, F e Bm) se confundem. Enquadre da cabeça até a cintura, com as duas mãos visíveis.

## Google Meet
Dois cliques em `Toco no Meet.bat`: abre o Toco com a webcam ligada e o OBS com a câmera virtual. No Meet, escolha **OBS Virtual Camera** em Configurações > Vídeo. Na primeira vez, permita a câmera na janela do Toco. Num PC novo, instale o OBS e rode `meet/configurar-obs.ps1`.

## Publicar
`npm run publicar` gera o site e envia para o GitHub Pages (branch `gh-pages`).

## Usar no OBS
Fundo **Verde (OBS)**, tecla H, Captura de Janela no OBS e filtro Chroma Key. Para usar a floresta, basta capturar a janela.
Não minimize nem cubra a janela do Chrome: o navegador reduz o ritmo e o boneco trava.

## Onde mexer
- `src/toco.js`: o boneco de madeira (corpo, rosto, chapéu)
- `src/violao.js`: o violão
- `src/malha.js`: junta peças para desenhar mais rápido
- `src/acordes.js`: formas de acorde e comparação com a mão
- `src/materiais.js`: visual retrô (luz por vértice, vértices presos na grade, textura 32x32, cores pontilhadas)
- `src/floresta.js`: cenário pré-renderizado e sombra pontilhada; a imagem é `public/floresta.png`
- `src/boneco.js` e `src/rosto.js`: a raposa Faísca
- `src/suavizar.js`: filtro contra tremedeira
- `src/rig.js`: aplica a pose nos ossos
- `src/rastreador.js`: sensibilidade de piscada, sorriso etc.
- `src/detector.worker.js`: IA que lê a câmera
- `referencias/`: concept gerado no Leonardo
- `modelos/`: guarde aqui os seus `.vrm`

## Caminho para um VTuber completo
1. **Ideia**: personalidade, silhueta, 3 cores, expressões.
2. **Modelo**: VRoid Studio (humano estilo anime) ou Blender + VRM Add-on (qualquer criatura).
3. **Rastreio**: este app, ou Warudo / VSeeFace / VNyan / XR Animator.
4. **Live ou vídeo**: OBS Studio.

Licenças: three.js e three-vrm são MIT, MediaPipe é Apache 2.0. Warudo é grátis para uso pessoal; uso comercial é combinado com eles.
