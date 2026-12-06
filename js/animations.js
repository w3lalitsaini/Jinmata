(function () {
  if (typeof gsap === "undefined") {
    window.CafeAnimations = {
      initHero() {},
      animateView() {},
      animateCards() {},
      openDrawer(drawer, overlay) {
        overlay.classList.remove("hidden");
        drawer.classList.remove("hidden");
      },
      closeDrawer(drawer, overlay) {
        overlay.classList.add("hidden");
        drawer.classList.add("hidden");
      },
      setupMarquee() {},
      popBadge() {},
      showToast(el) {
        setTimeout(() => el.remove(), 3000);
      }
    };
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  const marqueeTweens = new WeakMap();

  window.CafeAnimations = {
    initHero() {
      gsap.from(".gs-hero", {
        y: 30,
        opacity: 0,
        duration: 0.8,
        stagger: 0.14,
        ease: "power3.out",
        clearProps: "transform"
      });

      gsap.from(".feature-card", {
        scrollTrigger: {
          trigger: ".features-section",
          start: "top 80%",
          once: true
        },
        y: 35,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: "power2.out",
        clearProps: "transform"
      });
    },

    animateView(viewEl) {
      if (!viewEl) return;
      gsap.fromTo(
        viewEl,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" }
      );
    },

    animateCards(selector) {
      const items = document.querySelectorAll(selector);
      if (!items.length) return;
      gsap.fromTo(
        items,
        { opacity: 0, y: 24, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          stagger: 0.06,
          ease: "power2.out",
          clearProps: "transform"
        }
      );
    },

    openDrawer(drawer, overlay) {
      overlay.classList.remove("hidden");
      drawer.classList.remove("hidden");
      gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.25 });
      gsap.fromTo(
        drawer,
        { x: "100%" },
        { x: "0%", duration: 0.35, ease: "power3.out" }
      );
    },

    closeDrawer(drawer, overlay) {
      gsap.to(overlay, { opacity: 0, duration: 0.22 });
      gsap.to(drawer, {
        x: "100%",
        duration: 0.28,
        ease: "power2.in",
        onComplete() {
          overlay.classList.add("hidden");
          drawer.classList.add("hidden");
        }
      });
    },

    setupMarquee(viewportEl, trackEl, durationSeconds) {
      if (!viewportEl || !trackEl) return;
      const existing = marqueeTweens.get(trackEl);
      if (existing) existing.kill();

      gsap.set(trackEl, { x: 0 });
      const tween = gsap.to(trackEl, {
        xPercent: -50,
        duration: durationSeconds || 28,
        ease: "none",
        repeat: -1
      });

      marqueeTweens.set(trackEl, tween);

      viewportEl.onmouseenter = () => tween.pause();
      viewportEl.onmouseleave = () => tween.resume();
    },

    popBadge(badgeEl) {
      if (!badgeEl) return;
      gsap.fromTo(
        badgeEl,
        { scale: 0.6 },
        { scale: 1, duration: 0.35, ease: "back.out(2)" }
      );
    },

    showToast(toastEl) {
      gsap.fromTo(
        toastEl,
        { x: 40, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.3, ease: "power2.out" }
      );
      setTimeout(() => {
        gsap.to(toastEl, {
          x: 40,
          opacity: 0,
          duration: 0.25,
          ease: "power2.in",
          onComplete: () => toastEl.remove()
        });
      }, 2800);
    }
  };
})();
