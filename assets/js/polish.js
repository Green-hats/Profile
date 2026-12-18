/* Pointer-driven polish. Everything rests at its layout position; motion is
   opt-in on fine pointers and disabled when the visitor prefers reduced motion. */
(() => {
  "use strict";

  const root = document.documentElement;
  const gsap = window.gsap;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

  // Keep the static, pre-rendered wordmark as a no-JS fallback. Once the
  // ascii.rest banner has painted, hide the fallback with a class too
  // (the stylesheet also uses :has() for this).
  const banner = document.querySelector("ascii-banner");
  if (banner) {
    const mark = () => {
      if (banner.childElementCount > 0) root.classList.add("has-banner");
    };
    new MutationObserver(mark).observe(banner, { childList: true });
    mark();
  }

  if (!gsap || reduce.matches || !fine.matches) return;

  const stage = document.querySelector(".stage");
  const wordmark = document.querySelector(".ascii");
  const portrait = document.querySelector(".portrait");
  if (stage && wordmark && portrait) {
    const wx = gsap.quickTo(wordmark, "x", { duration: 0.55, ease: "power3.out" });
    const wy = gsap.quickTo(wordmark, "y", { duration: 0.55, ease: "power3.out" });
    const px = gsap.quickTo(portrait, "x", { duration: 0.65, ease: "power3.out" });
    const py = gsap.quickTo(portrait, "y", { duration: 0.65, ease: "power3.out" });

    stage.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const r = stage.getBoundingClientRect();
      const nx = (event.clientX - r.left) / r.width - 0.5;
      const ny = (event.clientY - r.top) / r.height - 0.5;
      wx(nx * -4);
      wy(ny * -3);
      px(nx * 7);
      py(ny * 5);
    });
    stage.addEventListener("pointerleave", () => {
      wx(0); wy(0); px(0); py(0);
    });
  }

  // Magnetic buttons: they lean gently toward the pointer, and settle back.
  for (const button of document.querySelectorAll(".actions .btn")) {
    const bx = gsap.quickTo(button, "x", { duration: 0.3, ease: "power3.out" });
    const by = gsap.quickTo(button, "y", { duration: 0.3, ease: "power3.out" });
    button.addEventListener("pointermove", (event) => {
      const rx = event.offsetX / button.offsetWidth - 0.5;
      const ry = event.offsetY / button.offsetHeight - 0.5;
      bx(rx * 6);
      by(ry * 4);
    });
    const settle = () => { bx(0); by(0); };
    button.addEventListener("pointerleave", settle);
    button.addEventListener("blur", settle);
  }
})();
