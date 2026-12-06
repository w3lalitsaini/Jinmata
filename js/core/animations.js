const prefersReducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const hasGSAP = typeof window !== "undefined" && typeof window.gsap !== "undefined";

if (hasGSAP && window.ScrollTrigger) {
  window.gsap.registerPlugin(window.ScrollTrigger);
}

const activeMarquees = new WeakMap();

export const Animations = {
  killScrollTriggers() {
    if (!hasGSAP || !window.ScrollTrigger) return;
    window.ScrollTrigger.getAll().forEach((st) => st.kill());
  },

  animateHero() {
    if (!hasGSAP || prefersReducedMotion) return;
    window.gsap.from(".gs-hero", {
      y: 28,
      opacity: 0,
      duration: 0.75,
      stagger: 0.12,
      ease: "power3.out",
      clearProps: "transform"
    });
  },

  animateView(el) {
    if (!hasGSAP || prefersReducedMotion || !el) return;
    window.gsap.fromTo(
      el,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "transform" }
    );
  },

  animateCards(selector) {
    if (!hasGSAP || prefersReducedMotion) return;
    const nodes = document.querySelectorAll(selector);
    if (!nodes.length) return;
    window.gsap.fromTo(
      nodes,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.4,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "transform"
      }
    );
  },

  setupMarquee(viewport, track, duration = 28) {
    if (!hasGSAP || prefersReducedMotion || !viewport || !track) return;
    const prev = activeMarquees.get(track);
    if (prev) prev.kill();

    window.gsap.set(track, { x: 0 });
    const tween = window.gsap.to(track, {
      xPercent: -50,
      duration,
      ease: "none",
      repeat: -1
    });
    activeMarquees.set(track, tween);
    viewport.onmouseenter = () => tween.pause();
    viewport.onmouseleave = () => tween.resume();
  },

  openDrawer(drawer, overlay) {
    overlay.classList.remove("hidden");
    drawer.classList.remove("hidden");
    if (!hasGSAP || prefersReducedMotion) return;
    window.gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.22 });
    window.gsap.fromTo(drawer, { x: "100%" }, { x: "0%", duration: 0.3, ease: "power3.out" });
  },

  closeDrawer(drawer, overlay) {
    if (!hasGSAP || prefersReducedMotion) {
      overlay.classList.add("hidden");
      drawer.classList.add("hidden");
      return;
    }
    window.gsap.to(overlay, { opacity: 0, duration: 0.2 });
    window.gsap.to(drawer, {
      x: "100%",
      duration: 0.25,
      ease: "power2.in",
      onComplete() {
        overlay.classList.add("hidden");
        drawer.classList.add("hidden");
      }
    });
  },

  showToast(el) {
    if (!hasGSAP || prefersReducedMotion) {
      setTimeout(() => el.remove(), 3200);
      return;
    }
    window.gsap.fromTo(el, { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25 });
    setTimeout(() => {
      window.gsap.to(el, {
        x: 30,
        opacity: 0,
        duration: 0.22,
        onComplete: () => el.remove()
      });
    }, 3000);
  }
};
