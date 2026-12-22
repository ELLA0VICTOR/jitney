import { seal } from "../../packages/core/src/seal.ts";

Object.assign(window, {
  sealInPage(roundKey: number[], market: string, buyer: string, answer: number) {
    const started = performance.now();
    const sealed = seal({ roundKey: Uint8Array.from(roundKey), market, buyer }, answer);
    return { point: [...sealed.point], hidden: [...sealed.hidden], ms: performance.now() - started };
  },
});
document.querySelector("#status")!.textContent = "Ready";
