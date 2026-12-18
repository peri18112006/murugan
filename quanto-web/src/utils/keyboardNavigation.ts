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
  'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"])',
  "select",
  ".quanto-select2-trigger",
  "textarea",
].join(", ");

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
  const focusTargetAttr =
    currentEl.getAttribute("data-focusonenter") || currentEl.getAttribute("focusonenter") || "";
  if (focusTargetAttr) {
    const scopeRoot = getActiveFormContainer(currentEl);
    const candidate =
      (scopeRoot.querySelector(`[data-focusid="${focusTargetAttr}"]`) as HTMLElement | null) ||
      (document.querySelector(`[data-focusid="${focusTargetAttr}"]`) as HTMLElement | null);
    if (candidate && candidate !== currentEl && isElementFocusable(candidate)) {
      candidate.focus();
      return true;
    }
  }

  const container = getActiveFormContainer(currentEl);
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_FIELD_SELECTOR)).filter(
    (el) => isElementFocusable(el)
  );
  const idx = candidates.indexOf(currentEl);
  if (idx >= 0 && idx + 1 < candidates.length) {
    const nextEl = candidates[idx + 1];
    nextEl.focus();
    return true;
  }

  // On final editable field: check explicit primary action button within container (focus only, do not submit unexpectedly)
  const submitBtn = Array.from(
    container.querySelectorAll<HTMLElement>('button[type="submit"], button.btn-primary, button.btn-success')
  ).find((btn) => isElementFocusable(btn));
  if (submitBtn) {
    submitBtn.focus();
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
