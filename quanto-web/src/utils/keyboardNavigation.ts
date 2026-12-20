/**
 * Application-wide Enter key focus progression & dropdown/modal keyboard helpers
 * matching original Quanto focusonenter / nextOnEnter / select2 directives.
 */

export function isElementFocusable(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if ((el as HTMLInputElement).disabled) return false;
  if (el.getAttribute("aria-disabled") === "true") return false;
  if ((el as HTMLInputElement).readOnly) return false;
  if (el.tabIndex < 0) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" && (el as HTMLInputElement).type?.toLowerCase() === "hidden") return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  if (el.offsetWidth === 0 && el.offsetHeight === 0 && el.getClientRects().length === 0) return false;
  if (el.closest(".ng-hide, [hidden], [aria-hidden='true'], [style*='display: none'], [style*='display:none']")) {
    return false;
  }
  return true;
}

const FOCUSABLE_FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"])',
  "select",
  ".quanto-select2-trigger",
  "textarea",
].join(", ");

export function focusAndShowCursor(el: HTMLElement): void {
  try {
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  } catch {
    // ignore
  }
  el.focus();
  const tag = el.tagName.toLowerCase();
  if (tag === "input") {
    const inp = el as HTMLInputElement;
    const t = (inp.type || "text").toLowerCase();
    if (["text", "number", "search", "tel", "email", "url", "password"].includes(t)) {
      try {
        inp.select();
      } catch {
        // number/email inputs in some browsers throw on setSelectionRange
      }
    }
  } else if (tag === "textarea") {
    try {
      (el as HTMLTextAreaElement).select();
    } catch {
      // ignore
    }
  }
}

export function getActiveFormContainer(currentEl: HTMLElement): HTMLElement {
  return (
    (currentEl.closest(".ngdialog-react-content") as HTMLElement | null) ||
    (currentEl.closest("form") as HTMLElement | null) ||
    (currentEl.closest(".box-body") as HTMLElement | null) ||
    (currentEl.closest(".content") as HTMLElement | null) ||
    document.body
  );
}

/**
 * Resolve explicit data-focusonenter target or advance to the next visible,
 * enabled form control in DOM order without submitting or clearing values.
 */
export function focusNextFormElement(currentEl: HTMLElement): boolean {
  const selectWrap = currentEl.closest(".quanto-select2-wrap");
  const normalizedEl =
    (selectWrap?.querySelector<HTMLElement>(".quanto-select2-trigger") as HTMLElement | null) ||
    currentEl;

  const container = getActiveFormContainer(normalizedEl);
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_FIELD_SELECTOR)).filter(
    (el) => isElementFocusable(el)
  );
  const curIdx = candidates.indexOf(normalizedEl);

  const focusTargetAttr =
    normalizedEl.getAttribute("data-focusonenter") || normalizedEl.getAttribute("focusonenter") || "";
  if (focusTargetAttr) {
    const candidate =
      (container.querySelector(`[data-focusid="${focusTargetAttr}"]`) as HTMLElement | null) ||
      (document.querySelector(`[data-focusid="${focusTargetAttr}"]`) as HTMLElement | null);
    if (candidate && candidate !== normalizedEl && isElementFocusable(candidate)) {
      // Prefer explicit target when it is forward in DOM order or outside current container list
      const candIdx = candidates.indexOf(candidate);
      if (candIdx < 0 || curIdx < 0 || candIdx > curIdx) {
        focusAndShowCursor(candidate);
        return true;
      }
    }
  }

  if (curIdx >= 0 && curIdx + 1 < candidates.length) {
    focusAndShowCursor(candidates[curIdx + 1]);
    return true;
  }

  // Fallback: if container had only 1 field or current wasn't found inside container, try visual/DOM next in .content
  if (container !== document.body) {
    const outer =
      (normalizedEl.closest(".content") as HTMLElement | null) || document.body;
    const outerCandidates = Array.from(outer.querySelectorAll<HTMLElement>(FOCUSABLE_FIELD_SELECTOR)).filter(
      (el) => isElementFocusable(el)
    );
    const outerIdx = outerCandidates.indexOf(normalizedEl);
    if (outerIdx >= 0 && outerIdx + 1 < outerCandidates.length) {
      focusAndShowCursor(outerCandidates[outerIdx + 1]);
      return true;
    }
  }

  // On final editable field: check explicit primary action button within container (focus only, do not submit unexpectedly)
  const submitBtn = Array.from(
    container.querySelectorAll<HTMLElement>('button[type="submit"], button.btn-primary, button.btn-success')
  ).find((btn) => isElementFocusable(btn));
  if (submitBtn) {
    focusAndShowCursor(submitBtn);
    return true;
  }

  return false;
}

export function hasOpenDropdownInDom(): boolean {
  if (document.querySelector(".quanto-select2-dropdown")) return true;
  if (document.querySelector(".lrinbox-daterange-popover")) return true;
  if (document.querySelector(".dropdown.user-menu.open")) return true;
  if (document.querySelector(".quanto-flyout-menu")) return true;
  return false;
}
