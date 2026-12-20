# Proxy Print Sheet

Lay out proxy cards at true size (2.5 × 3.5 in) on Letter or A4 paper and save a print-ready PDF, plus make card assets (names, type lines, mana costs, rules text, P/T, symbols, flavor text) as transparent PNGs.

A single static page: `index.html`. Mana symbols load from Scryfall.

## Extending art with AI

In the Art swap tab, "Extend it with AI" paints new art past the edges when the art is a different shape than the art box (square Yu-Gi-Oh! art in a wide Magic box, or any art in a full-art box), so nothing gets cropped. It runs [LaMa](https://github.com/advimman/lama) (Apache-2.0, ONNX export from `Carve/LaMa-ONNX` on Hugging Face) in the browser with onnxruntime-web: WebGPU when available, otherwise WebAssembly. The 208 MB model downloads once and is kept in the browser's Cache Storage.

`commissions/ext/` holds art extended ahead of time for the commission cards, keyed by Yu-Gi-Oh! image id, so those load instantly.

Edits can be requested from the Edit with Claude tab.
