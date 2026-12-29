// Drives the blueprint drawings: once a drawing enters the viewport it goes
// live (CSS swaps in the animated SVG), pauses when off-screen or the page
// is hidden, and updates the morph measurement labels from the animated
// anchor points.

export function initBlueprints(root: ParentNode = document): void {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  root.querySelectorAll<HTMLElement>("[data-blueprint]").forEach((drawing) => {
    if (drawing.dataset.blueprintInit === "true") return;
    drawing.dataset.blueprintInit = "true";

    let entered = false;
    let inView = false;
    let frame = 0;

    const animationSvg = (): SVGSVGElement | null =>
      drawing.querySelector<SVGSVGElement>(".bp-animation svg");

    const widthLabel = (): SVGTextElement | null => {
      const svg = animationSvg();
      return (
        svg?.querySelector<SVGTextElement>('text[x="284"][y="49"]') ?? null
      );
    };
    const heightLabel = (): SVGTextElement | null => {
      const svg = animationSvg();
      return (
        svg?.querySelector<SVGTextElement>('text[x="482"][y="207"]') ?? null
      );
    };

    function updateMeasurements(): void {
      const svg = animationSvg();
      const left = svg?.querySelector<SVGCircleElement>(
        '[data-anchor="left-bottom"]',
      );
      const right = svg?.querySelector<SVGCircleElement>(
        '[data-anchor="right-top"]',
      );
      const top = svg?.querySelector<SVGCircleElement>(
        '[data-anchor="top-left"]',
      );
      const bottom = svg?.querySelector<SVGCircleElement>(
        '[data-anchor="bottom-right"]',
      );
      const widthText = widthLabel();
      const heightText = heightLabel();
      if (left && right && top && bottom) {
        const width = `${Number(((right.cx.animVal.value - left.cx.animVal.value) / 40).toFixed(1))}u`;
        const height = `${Number(((bottom.cy.animVal.value - top.cy.animVal.value) / 40).toFixed(1))}u`;
        if (widthText && widthText.textContent !== width) {
          widthText.textContent = width;
        }
        if (heightText && heightText.textContent !== height) {
          heightText.textContent = height;
        }
      }
      if (isLive() && !isStopped()) {
        frame = requestAnimationFrame(updateMeasurements);
      }
    }

    const isLive = (): boolean =>
      entered && !reducedMotion.matches && drawing.hasAttribute("data-live");
    const isStopped = (): boolean => !inView || document.hidden || !isLive();

    const applyPause = (): void => {
      const svg = animationSvg();
      if (!svg) return;
      if (isStopped()) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };

    const ensureAnimated = async (): Promise<void> => {
      const slot = drawing.querySelector<HTMLElement>("[data-blueprint-src]");
      const src = slot?.dataset.blueprintSrc;
      if (!slot || !src || slot.childElementCount > 0) return;
      try {
        const response = await fetch(src);
        if (response.ok) slot.innerHTML = await response.text();
      } catch {
        // The static drawing stays visible.
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      inView = entry.isIntersecting;
      if (entry.isIntersecting && !entered) {
        entered = true;
        if (!reducedMotion.matches) {
          void ensureAnimated().then(() => {
            drawing.dataset.live = "";
            cancelAnimationFrame(frame);
            updateMeasurements();
            applyPause();
          });
          return;
        }
      }
      applyPause();
    });
    observer.observe(drawing);

    document.addEventListener("visibilitychange", applyPause);
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) {
        drawing.removeAttribute("data-live");
        applyPause();
      } else if (entered) {
        drawing.dataset.live = "";
        applyPause();
      }
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => initBlueprints());
} else {
  initBlueprints();
}
