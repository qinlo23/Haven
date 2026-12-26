import { onMounted, onUnmounted, watch, type Ref } from "vue";
import gsap from "gsap";
import { useCharacter } from "../stores/character";
export function useAnimation(root: Ref<SVGSVGElement | undefined>) {
  const ds = useCharacter();
  let ctx: gsap.Context | undefined;
  let action: gsap.core.Timeline | undefined;
  function start() {
    ctx?.revert();
    if (!root.value || !ds.animate) return;
    ctx = gsap.context(() => {
      function sway(
        target: string | SVGSVGElement,
        props: gsap.TweenVars,
        duration: number,
      ) {
        gsap.to(target, {
          ...props,
          duration,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }
      sway(root.value!, { y: -6 }, 2.2);
      sway(".body", { scaleY: 1.009, svgOrigin: "520 1390" }, 1.7);
      sway(".locks", { rotation: -1.1, svgOrigin: "209 665" }, 2.5);
      sway(".tail", { rotation: 2, svgOrigin: "898 982" }, 1.85);
      gsap.set(".eyes", { svgOrigin: "518 545" });
      gsap.set(".head", { svgOrigin: "518 740" });
      gsap
        .timeline({ repeat: -1, repeatDelay: 4.3, delay: 2.4 })
        .to(".closed", { opacity: 1, duration: 0.09, yoyo: true, repeat: 1 })
        .to(
          ".eyes",
          { scaleY: 0.04, duration: 0.09, yoyo: true, repeat: 1 },
          0,
        );
      gsap.timeline({ repeat: -1, repeatDelay: 12, delay: 7 }).to(".body", {
        rotation: -1.5,
        svgOrigin: "518 1300",
        duration: 0.55,
        yoyo: true,
        repeat: 1,
      });
    }, root.value);
  }
  function play() {
    action?.revert();
    if (!ds.animate || !root.value) return;
    const select = gsap.utils.selector(root.value);
    const t = (action = gsap.timeline());
    const head = select(".head");
    const back = { duration: 0.32, yoyo: true, repeat: 1, ease: "sine.inOut" };
    switch (ds.motion) {
      case "wave":
        t.to(select(".wave"), {
          rotation: -19,
          svgOrigin: "339 850",
          duration: 0.32,
        })
          .to(select(".wave"), {
            rotation: -2,
            repeat: 3,
            yoyo: true,
            duration: 0.16,
          })
          .to(select(".wave"), { rotation: 0, duration: 0.32 });
        break;
      case "nod":
        t.to(head, { ...back, y: 10, repeat: 3 });
        break;
      case "shake_head":
        t.to(head, { rotation: 2, duration: 0.18 })
          .to(head, { rotation: -2, duration: 0.28, repeat: 3, yoyo: true })
          .to(head, { rotation: 0, duration: 0.18 });
        break;
      case "tilt_head":
        t.to(head, { ...back, rotation: 3, duration: 0.6 });
        break;
      case "happy_jump":
        t.to(select(".head"), { ...back, y: -24, ease: "power2.out" });
        break;
      case "shy":
        t.to(head, { ...back, rotation: -3, y: 9, duration: 0.65 });
        break;
      case "surprised":
        t.to(head, { ...back, scale: 1.045, y: -7 });
        break;
    }
  }
  function look(e: PointerEvent) {
    if (!root.value || !ds.animate || e.pointerType === "touch") return;
    const x = ds.face === "thinking" ? 2 : (e.clientX / innerWidth - 0.5) * 7;
    const y = ds.face === "thinking" ? -3 : (e.clientY / innerHeight - 0.5) * 6;
    const select = gsap.utils.selector(root.value);

    gsap.to(select(".look"), {
      x,
      y,
      duration: 0.35,
      overwrite: "auto",
    });
  }
  onMounted(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      ds.animate = false;
    start();
    window.addEventListener("pointermove", look);
  });
  watch(
    () => ds.animate,
    () => {
      action?.revert();
      start();
    },
  );
  watch(() => ds.sequence, play);
  onUnmounted(() => {
    window.removeEventListener("pointermove", look);
    action?.revert();
    ctx?.revert();
  });
}
