import "@ui-sdk/web/slider";
import "./theme.css";
import "./slider.css";
import { watchRoots } from "./define-slot";

type SliderElement = HTMLElement & {
  value: number | number[];
  api?: {
    setValue: (
      value: number | number[],
      options?: { reason?: string; event?: Event },
    ) => boolean;
    getValue: () => number | number[];
    focus: (thumb?: number) => void;
  };
};

type CollisionBehavior = "push" | "swap";
type CollisionResult = {
  value: number | number[];
  thumbIndex: number;
  didSwap: boolean;
};

function clampValue(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// Ported from Base UI 1.9.0 (MIT): slider/utils/resolveThumbCollision.mjs,
// slider/utils/getPushedThumbValues.mjs and roundValueToStep.mjs.
function getPushedThumbValues(
  values: readonly number[],
  index: number,
  nextValue: number,
  min: number,
  max: number,
  step: number,
  minStepsBetweenValues: number,
  initialValues?: readonly number[],
): number[] {
  const nextValues = values.slice();
  const minValueDifference = step * minStepsBetweenValues;
  const lastIndex = nextValues.length - 1;
  const baseInitialValues = initialValues ?? values;
  const indexMin = min + index * minValueDifference;
  const indexMax = max - (lastIndex - index) * minValueDifference;
  nextValues[index] = clampValue(nextValue, indexMin, indexMax);
  for (let i = index + 1; i <= lastIndex; i += 1) {
    const minAllowed = nextValues[i - 1] + minValueDifference;
    const maxAllowed = max - (lastIndex - i) * minValueDifference;
    const initialValue = baseInitialValues[i];
    let candidate = Math.max(nextValues[i], minAllowed);
    if (initialValue < candidate) {
      candidate = Math.max(initialValue, minAllowed);
    }
    nextValues[i] = clampValue(candidate, minAllowed, maxAllowed);
  }
  for (let i = index - 1; i >= 0; i -= 1) {
    const maxAllowed = nextValues[i + 1] - minValueDifference;
    const minAllowed = min + i * minValueDifference;
    const initialValue = baseInitialValues[i];
    let candidate = Math.min(nextValues[i], maxAllowed);
    if (initialValue > candidate) {
      candidate = Math.min(initialValue, maxAllowed);
    }
    nextValues[i] = clampValue(candidate, minAllowed, maxAllowed);
  }
  for (let i = 0; i <= lastIndex; i += 1) {
    nextValues[i] = Number(nextValues[i].toFixed(12));
  }
  return nextValues;
}

function resolveThumbCollision(
  behavior: CollisionBehavior,
  values: readonly number[],
  currentValues: readonly number[] | null | undefined,
  initialValues: readonly number[] | null | undefined,
  pressedIndex: number,
  nextValue: number,
  min: number,
  max: number,
  step: number,
  minStepsBetweenValues: number,
): CollisionResult {
  const activeValues = currentValues ?? values;
  const baselineValues = initialValues ?? values;
  const range = activeValues.length > 1;
  if (!range) {
    return { value: nextValue, thumbIndex: 0, didSwap: false };
  }
  const minValueDifference = step * minStepsBetweenValues;

  if (behavior === "push") {
    return {
      value: getPushedThumbValues(
        activeValues,
        pressedIndex,
        nextValue,
        min,
        max,
        step,
        minStepsBetweenValues,
      ),
      thumbIndex: pressedIndex,
      didSwap: false,
    };
  }

  const candidateValues = activeValues.slice();
  const previousNeighbor = candidateValues[pressedIndex - 1];
  const nextNeighbor = candidateValues[pressedIndex + 1];
  const lowerBound =
    previousNeighbor != null ? previousNeighbor + minValueDifference : min;
  const upperBound =
    nextNeighbor != null ? nextNeighbor - minValueDifference : max;
  const pressedValueAfterClamp = Number(
    clampValue(nextValue, lowerBound, upperBound).toFixed(12),
  );
  candidateValues[pressedIndex] = pressedValueAfterClamp;

  const pressedInitialValue = activeValues[pressedIndex];
  const epsilon = 1e-7;
  const movingForward = nextValue > pressedInitialValue;
  const movingBackward = nextValue < pressedInitialValue;
  const shouldSwapForward =
    movingForward &&
    nextNeighbor != null &&
    nextValue >= nextNeighbor - epsilon;
  const shouldSwapBackward =
    movingBackward &&
    previousNeighbor != null &&
    nextValue <= previousNeighbor + epsilon;
  if (!shouldSwapForward && !shouldSwapBackward) {
    return { value: candidateValues, thumbIndex: pressedIndex, didSwap: false };
  }
  const targetIndex = shouldSwapForward ? pressedIndex + 1 : pressedIndex - 1;
  const initialValuesForPush = candidateValues.map((_, index) => {
    if (index === pressedIndex) {
      return pressedValueAfterClamp;
    }
    const baseline = baselineValues[index];
    if (baseline != null) {
      return baseline;
    }
    return activeValues[index];
  });
  let nextValueForTarget = nextValue;
  if (shouldSwapForward) {
    nextValueForTarget = Math.max(nextValue, candidateValues[targetIndex]);
  } else {
    nextValueForTarget = Math.min(nextValue, candidateValues[targetIndex]);
  }
  const adjustedValues = getPushedThumbValues(
    candidateValues,
    targetIndex,
    nextValueForTarget,
    min,
    max,
    step,
    minStepsBetweenValues,
    initialValuesForPush,
  );
  const neighborIndex = shouldSwapForward ? targetIndex - 1 : targetIndex + 1;
  const previousValue = adjustedValues[neighborIndex - 1];
  const nextValueAfter = adjustedValues[neighborIndex + 1];
  let neighborLowerBound =
    previousValue != null ? previousValue + minValueDifference : min;
  neighborLowerBound = Math.max(
    neighborLowerBound,
    min + neighborIndex * minValueDifference,
  );
  let neighborUpperBound =
    nextValueAfter != null ? nextValueAfter - minValueDifference : max;
  neighborUpperBound = Math.min(
    neighborUpperBound,
    max - (adjustedValues.length - 1 - neighborIndex) * minValueDifference,
  );
  const restoredValue = clampValue(
    pressedValueAfterClamp,
    neighborLowerBound,
    neighborUpperBound,
  );
  adjustedValues[neighborIndex] = Number(restoredValue.toFixed(12));
  return { value: adjustedValues, thumbIndex: targetIndex, didSwap: true };
}

function validateMinimumDistance(
  values: number | number[],
  step: number,
  minStepsBetweenValues: number,
): boolean {
  if (!Array.isArray(values)) {
    return true;
  }
  const minDistance = step * minStepsBetweenValues;
  for (let i = 0; i < values.length - 1; i += 1) {
    if (!(Math.abs(values[i] - values[i + 1]) >= minDistance)) {
      return false;
    }
  }
  return true;
}

function getDecimalPrecision(num: number): number {
  if (num === 0) {
    return 0;
  }
  if (Math.abs(num) < 1) {
    const parts = num.toExponential().split("e-");
    const matissaDecimalPart = parts[0].split(".")[1];
    return (
      (matissaDecimalPart ? matissaDecimalPart.length : 0) +
      parseInt(parts[1], 10)
    );
  }
  const decimalPart = num.toString().split(".")[1];
  return decimalPart ? decimalPart.length : 0;
}

function roundValueToStep(value: number, step: number, min: number): number {
  const nearest = Math.round((value - min) / step) * step + min;
  return Number(
    nearest.toFixed(
      Math.max(getDecimalPrecision(step), getDecimalPrecision(min)),
    ),
  );
}

function thumbInputOf(thumb: HTMLElement): HTMLInputElement | null {
  return thumb.querySelector<HTMLInputElement>("input");
}

function thumbElementAt(
  slider: HTMLElement,
  index: number,
): HTMLElement | null {
  const thumbs = Array.from(
    slider.querySelectorAll<HTMLElement>("ui-slider-thumb"),
  );
  return (
    thumbs.find((thumb) => thumb.getAttribute("index") === String(index)) ??
    thumbs[index] ??
    null
  );
}

function thumbIndexOf(slider: HTMLElement, thumb: HTMLElement): number {
  const explicit = thumb.getAttribute("index");
  if (explicit !== null) return Number(explicit);
  return Array.from(
    slider.querySelectorAll<HTMLElement>("ui-slider-thumb"),
  ).indexOf(thumb);
}

// coss follows Base UI: the root's aria-label names every thumb that has no
// name of its own. UI SDK instead reads the name from the field label or
// from each thumb, so a root label alone would leave the thumbs unnamed by it.
function applyThumbNames(slider: HTMLElement): void {
  const rootLabel = slider.getAttribute("aria-label");
  slider.querySelectorAll<HTMLElement>("ui-slider-thumb").forEach((thumb) => {
    const input = thumbInputOf(thumb);
    if (!input) return;
    const ownLabel = thumb.getAttribute("aria-label");
    const ownLabelledBy = thumb.getAttribute("aria-labelledby");
    if (ownLabel) {
      if (input.getAttribute("aria-label") !== ownLabel) {
        input.setAttribute("aria-label", ownLabel);
      }
      return;
    }
    if (ownLabelledBy) {
      if (input.getAttribute("aria-labelledby") !== ownLabelledBy) {
        input.setAttribute("aria-labelledby", ownLabelledBy);
      }
      return;
    }
    if (rootLabel) {
      // Only the input is named: writing aria-label on the thumb element
      // makes UI SDK re-render the thumb, which clears it again.
      if (input.getAttribute("aria-label") !== rootLabel) {
        input.setAttribute("aria-label", rootLabel);
      }
      if (input.hasAttribute("aria-labelledby")) {
        input.removeAttribute("aria-labelledby");
      }
    }
  });
}

function numberOption(
  slider: HTMLElement,
  name: string,
  fallback: number,
): number {
  const parsed = Number.parseFloat(slider.getAttribute(name) ?? "");
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sliderSettings(el: HTMLElement): {
  min: number;
  max: number;
  step: number;
  minStepsBetweenThumbs: number;
} {
  const min = numberOption(el, "min", 0);
  const max = numberOption(el, "max", 100);
  const stepOption = numberOption(el, "step", 1);
  const step = stepOption > 0 ? stepOption : 1;
  const prop = (el as unknown as { minStepsBetweenThumbs?: unknown })
    .minStepsBetweenThumbs;
  const minStepsBetweenThumbs =
    typeof prop === "number" && Number.isFinite(prop)
      ? prop
      : numberOption(el, "min-steps-between-thumbs", 0);
  return { min, max, step, minStepsBetweenThumbs };
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  return (
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]))
  );
}

// Mirrors UI SDK's source for a pointer event, for the manual valuecommit.
function pointerSource(event: PointerEvent): string {
  if (!event.isTrusted) return "programmatic";
  if (event.width === 0 && event.height === 0 && event.pressure === 0)
    return "virtual";
  if (
    event.pointerType === "mouse" &&
    event.width === 1 &&
    event.height === 1 &&
    event.pressure === 0 &&
    event.detail === 0
  ) {
    return "virtual";
  }
  if (
    event.pointerType === "touch" ||
    event.pointerType === "pen" ||
    event.pointerType === "mouse"
  ) {
    return event.pointerType;
  }
  return "mouse";
}

watchRoots("ui-slider", (el) => {
  const slider = el as SliderElement;
  Object.defineProperty(el, "thumbCollisionBehavior", {
    configurable: true,
    enumerable: true,
    get: () => el.getAttribute("thumb-collision-behavior") ?? undefined,
    set: (value: string | undefined) => {
      if (value === undefined) el.removeAttribute("thumb-collision-behavior");
      else el.setAttribute("thumb-collision-behavior", value);
    },
  });

  applyThumbNames(el);
  new MutationObserver(() => applyThumbNames(el)).observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-label", "aria-labelledby"],
  });

  let gestureActive = false;

  // UI SDK thumbs never pass each other, which is the "none" behaviour.
  // "push" (the default) and "swap" replace the drag with Base UI's
  // resolveThumbCollision; "none" and any other value stay fully native.
  el.addEventListener(
    "pointerdown",
    (event) => {
      if (!(event instanceof PointerEvent)) return;
      if (gestureActive) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const behaviorAttr = el.getAttribute("thumb-collision-behavior");
      if (
        behaviorAttr !== null &&
        behaviorAttr !== "push" &&
        behaviorAttr !== "swap"
      ) {
        return;
      }
      const behavior: CollisionBehavior =
        behaviorAttr === "swap" ? "swap" : "push";
      if (event.button !== 0 || event.defaultPrevented) return;
      if (
        !event.isPrimary &&
        event.pointerType !== "mouse" &&
        event.pointerType !== ""
      ) {
        return;
      }
      if (!slider.api) return;
      if (
        el.hasAttribute("data-disabled") ||
        el.hasAttribute("data-readonly") ||
        el.hasAttribute("disabled") ||
        el.hasAttribute("read-only")
      ) {
        return;
      }
      const control = el.querySelector<HTMLElement>("ui-slider-control");
      const track = el.querySelector<HTMLElement>("ui-slider-track");
      if (!control || !track) return;
      const path = event.composedPath();
      if (!path.includes(control)) return;
      const current = slider.api.getValue();
      const startValues = (
        Array.isArray(current) ? [...current] : [current]
      ).filter((value): value is number => typeof value === "number");
      if (startValues.length < 2) return;
      const thumbs = Array.from(
        el.querySelectorAll<HTMLElement>("ui-slider-thumb"),
      );
      if (thumbs.length < 2) return;
      const doc = el.ownerDocument;
      const view = doc.defaultView;
      if (!view) return;

      const vertical =
        (el.dataset.orientation ?? el.getAttribute("orientation")) ===
        "vertical";
      const edge = el.getAttribute("thumb-alignment") === "edge";
      const rtl = view.getComputedStyle(track).direction === "rtl";
      const axisPoint = (clientX: number, clientY: number): number =>
        vertical ? clientY : clientX;
      const midpointOf = (rect: DOMRect): number =>
        vertical ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2;

      const pressedThumb = path.find(
        (node): node is HTMLElement =>
          node instanceof HTMLElement &&
          node.localName === "ui-slider-thumb" &&
          el.contains(node),
      );
      let pressedIndex = -1;
      let centerOffset = 0;
      if (pressedThumb) {
        const ownIndex = thumbIndexOf(el, pressedThumb);
        if (ownIndex >= 0 && ownIndex < startValues.length) {
          pressedIndex = ownIndex;
          centerOffset =
            axisPoint(event.clientX, event.clientY) -
            midpointOf(pressedThumb.getBoundingClientRect());
          const { max } = sliderSettings(el);
          if (startValues[pressedIndex] === max) {
            let candidate = pressedIndex;
            while (candidate > 0 && startValues[candidate - 1] === max) {
              candidate -= 1;
            }
            pressedIndex = candidate;
          }
        }
      }
      const onThumb = pressedIndex >= 0;
      if (!onThumb) {
        let minDistance: number | undefined;
        thumbs.forEach((thumb) => {
          if (thumbInputOf(thumb)?.disabled) return;
          const distance = Math.abs(
            axisPoint(event.clientX, event.clientY) -
              midpointOf(thumb.getBoundingClientRect()),
          );
          if (minDistance === undefined || distance <= minDistance) {
            minDistance = distance;
            pressedIndex = thumbIndexOf(el, thumb);
          }
        });
        if (pressedIndex < 0 || pressedIndex >= startValues.length) return;
      }

      const sizingThumb =
        thumbElementAt(el, pressedIndex) ?? pressedThumb ?? null;
      const sizeRect = sizingThumb?.getBoundingClientRect();
      const insetHalf = edge
        ? ((vertical ? sizeRect?.height : sizeRect?.width) ?? 0) / 2
        : 0;

      const fingerValue = (clientX: number, clientY: number): number => {
        const { min, max, step } = sliderSettings(el);
        const rect = track.getBoundingClientRect();
        let top = rect.top;
        let left = rect.left;
        let width = rect.width;
        let height = rect.height;
        if (edge) {
          if (vertical) {
            top += insetHalf;
            height -= insetHalf * 2;
          } else {
            left += insetHalf;
            width -= insetHalf * 2;
          }
        }
        const fraction = vertical
          ? (top + height - clientY) / height
          : rtl
            ? (left + width - clientX) / width
            : (clientX - left) / width;
        const rescaled = Number.isFinite(fraction)
          ? clampValue(fraction, 0, 1)
          : 0;
        return clampValue(
          roundValueToStep(min + rescaled * (max - min), step, min),
          min,
          max,
        );
      };

      const focusThumb = (index: number): void => {
        const thumb = thumbElementAt(el, index);
        if (!thumb) return;
        thumbInputOf(thumb)?.focus({
          preventScroll: true,
          focusVisible: false,
        });
      };

      const dispatchInput = (): void => {
        queueMicrotask(() => {
          if (!el.isConnected) return;
          el.dispatchEvent(
            new Event("input", { bubbles: true, composed: true }),
          );
        });
      };

      const pressedValues = [...startValues];
      let latestValues = [...startValues];
      let activeIndex = pressedIndex;
      let reason: "track-press" | "drag" = "track-press";
      let lastAppliedEvent: PointerEvent = event;
      let lastPointerEvent: PointerEvent = event;
      let movedFar = false;
      const downX = event.clientX;
      const downY = event.clientY;
      let dragParts: HTMLElement[] = [];

      const markDragging = (): void => {
        dragParts.forEach((part) => part.removeAttribute("data-dragging"));
        dragParts = [];
        const indicator = el.querySelector<HTMLElement>("ui-slider-indicator");
        const valuePart = el.querySelector<HTMLElement>("ui-slider-value");
        const parts = [
          el,
          control,
          track,
          indicator,
          valuePart,
          thumbElementAt(el, activeIndex),
        ];
        parts.forEach((part) => {
          if (part) {
            part.setAttribute("data-dragging", "");
            dragParts.push(part);
          }
        });
      };
      const clearDraggingMark = (): void => {
        dragParts.forEach((part) => part.removeAttribute("data-dragging"));
        dragParts = [];
      };

      const swallowClick = (untilRelease: boolean): void => {
        const forget = (): void => {
          doc.removeEventListener("click", swallow, true);
          doc.removeEventListener("auxclick", swallow, true);
          doc.removeEventListener("pointerdown", onPress, true);
          if (untilRelease) {
            doc.removeEventListener("pointerup", onRelease, true);
            doc.removeEventListener("pointercancel", onRelease, true);
          }
        };
        const swallow = (clickEvent: Event): void => {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
          forget();
        };
        const onPress = (pressEvent: PointerEvent): void => {
          if (pressEvent.pointerId === event.pointerId) forget();
        };
        const onRelease = (releaseEvent: PointerEvent): void => {
          if (releaseEvent.pointerId === event.pointerId) {
            view.setTimeout(forget, 0);
          }
        };
        doc.addEventListener("click", swallow, true);
        doc.addEventListener("auxclick", swallow, true);
        doc.addEventListener("pointerdown", onPress, true);
        if (untilRelease) {
          doc.addEventListener("pointerup", onRelease, true);
          doc.addEventListener("pointercancel", onRelease, true);
        } else {
          view.setTimeout(forget, 0);
        }
      };

      const cleanup = (): void => {
        doc.removeEventListener("pointermove", onMove, true);
        doc.removeEventListener("pointerup", onUp, true);
        doc.removeEventListener("pointercancel", onUp, true);
        doc.removeEventListener("keydown", onEscape, true);
        view.removeEventListener("blur", onBlur);
        if (control.hasPointerCapture?.(event.pointerId)) {
          control.releasePointerCapture(event.pointerId);
        }
        gestureActive = false;
        clearDraggingMark();
      };

      const finish = (upEvent: PointerEvent): void => {
        cleanup();
        const current = slider.api?.getValue();
        const currentValues = (
          Array.isArray(current) ? current : [current]
        ).filter((value): value is number => typeof value === "number");
        if (!sameNumbers(currentValues, startValues)) {
          el.dispatchEvent(
            new CustomEvent("valuecommit", {
              detail: {
                value: current,
                reason,
                thumb: activeIndex,
                event: upEvent,
                source: pointerSource(upEvent),
              },
              composed: true,
            }),
          );
          queueMicrotask(() => {
            if (el.isConnected) {
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          });
        }
        if (movedFar) swallowClick(false);
      };

      const onEscape = (keyEvent: KeyboardEvent): void => {
        if (keyEvent.key !== "Escape") return;
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        const restoreReason = reason;
        const restoreEvent = lastAppliedEvent;
        cleanup();
        const applied =
          slider.api?.setValue([...startValues], {
            reason: restoreReason,
            event: restoreEvent,
          }) ?? false;
        if (applied) dispatchInput();
        if (movedFar) swallowClick(true);
      };

      const onUp = (upEvent: PointerEvent): void => {
        if (upEvent.pointerId === event.pointerId) finish(upEvent);
      };

      const onBlur = (): void => {
        finish(
          new PointerEvent("pointercancel", {
            pointerId: lastPointerEvent.pointerId,
            pointerType: lastPointerEvent.pointerType,
            isPrimary: lastPointerEvent.isPrimary,
            clientX: lastPointerEvent.clientX,
            clientY: lastPointerEvent.clientY,
          }),
        );
      };

      const applyFinger = (
        result: CollisionResult,
        applyReason: "track-press" | "drag",
        evt: PointerEvent,
        gate: boolean,
      ): boolean => {
        const nextValues = Array.isArray(result.value)
          ? result.value
          : [result.value];
        if (gate) {
          const { step, minStepsBetweenThumbs } = sliderSettings(el);
          if (
            !validateMinimumDistance(nextValues, step, minStepsBetweenThumbs)
          ) {
            return false;
          }
        }
        const applied =
          slider.api?.setValue([...nextValues], {
            reason: applyReason,
            event: evt,
          }) ?? false;
        if (applied) {
          latestValues = [...nextValues];
          lastAppliedEvent = evt;
          if (applyReason === "drag") reason = "drag";
          activeIndex = result.thumbIndex;
          if (result.didSwap) focusThumb(result.thumbIndex);
          dispatchInput();
          markDragging();
        }
        return applied;
      };

      const resolveFinger = (
        clientX: number,
        clientY: number,
      ): CollisionResult => {
        const { min, max, step, minStepsBetweenThumbs } = sliderSettings(el);
        const nextValue = fingerValue(
          clientX - centerOffset,
          clientY - centerOffset,
        );
        return resolveThumbCollision(
          behavior,
          latestValues,
          latestValues,
          pressedValues,
          activeIndex,
          nextValue,
          min,
          max,
          step,
          minStepsBetweenThumbs,
        );
      };

      const onMove = (moveEvent: PointerEvent): void => {
        if (moveEvent.pointerId !== event.pointerId) return;
        lastPointerEvent = moveEvent;
        if (
          Math.abs(moveEvent.clientX - downX) >= 3 ||
          Math.abs(moveEvent.clientY - downY) >= 3
        ) {
          movedFar = true;
        }
        if (moveEvent.pointerType === "mouse" && moveEvent.buttons === 0) {
          finish(moveEvent);
          return;
        }
        applyFinger(
          resolveFinger(moveEvent.clientX, moveEvent.clientY),
          "drag",
          moveEvent,
          true,
        );
      };

      event.preventDefault();
      event.stopPropagation();
      gestureActive = true;

      const initialResult = resolveFinger(event.clientX, event.clientY);
      focusThumb(initialResult.thumbIndex);
      if (!onThumb) {
        applyFinger(initialResult, "track-press", event, false);
      }
      markDragging();

      try {
        control.setPointerCapture(event.pointerId);
      } catch {
        // Pointer already gone; document listeners still track the drag.
      }
      doc.addEventListener("pointermove", onMove, true);
      doc.addEventListener("pointerup", onUp, true);
      doc.addEventListener("pointercancel", onUp, true);
      doc.addEventListener("keydown", onEscape, true);
      view.addEventListener("blur", onBlur);
    },
    true,
  );
});
