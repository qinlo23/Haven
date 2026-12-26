<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
const host = ref<HTMLDivElement>();
let dispose: () => void;
onMounted(async () => {
  if (
    !window.WebGL2RenderingContext ||
    !document.createElement("canvas").getContext("webgl2")
  )
    return;
  const { Application, Graphics } = await import("./pixi");
  if (!host.value) return;
  const app = new Application();
  await app.init({ resizeTo: host.value, backgroundAlpha: 0, antialias: true });
  dispose = () => app.destroy(true, { children: true });
  if (!host.value) {
    dispose();
    return;
  }
  host.value.append(app.canvas);
  app.ticker.maxFPS = 30;
  const particles = Array.from({ length: 28 }, (_, i) => {
    const g = new Graphics();
    const r = 5 + (i % 6) * 2;
    if (i % 2)
      g.circle(0, 0, r)
        .fill({ color: 0xffffff, alpha: 0.12 })
        .stroke({ color: 0xffffff, width: 1.3 })
        .circle(-r * 0.4, -r * 0.5, r * 0.16)
        .fill(0xffffff);
    else
      g.poly([
        0,
        -r,
        2,
        -2,
        r * 0.72,
        0,
        2,
        2,
        0,
        r,
        -2,
        2,
        -r * 0.72,
        0,
        -2,
        -2,
      ]).fill(0xffffff);
    return app.stage.addChild(g);
  });
  let t = 0;
  app.ticker.add((clock) => {
    t += clock.deltaMS / 1000;
    particles.forEach((g, i) => {
      const h = (i * 0.382 + t * 0.018) % 1;
      g.x =
        (0.5 + (i % 4 < 2 ? 1 : -1) * (0.21 + 0.28 * ((i * 0.71) % 1))) *
          app.screen.width +
        Math.sin(i + t) * 9;
      g.y = (1 - h) * app.screen.height;
      g.alpha = Math.sin(h * Math.PI) * (0.65 + 0.25 * Math.sin(i + t * 2));
    });
  });
});
onUnmounted(() => dispose?.());
</script>
<template>
  <div
    ref="host"
    style="position: absolute; inset: 0; pointer-events: none"
    aria-hidden="true"
  />
</template>
