import React, { useEffect, useMemo, useRef, useState } from "react";
import { focusNextFormElement } from "../utils/keyboardNavigation";

export interface SearchableSelectOption {
  value: string | number;
  label: string;
}

interface SearchableSelect2Props {
  options: SearchableSelectOption[];
  value: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  focusId?: string;
  focusOnEnter?: string;
  ariaLabel?: string;
  onChange: (nextVal: string | number) => void;
  onKeyEnter?: (chosenVal: string | number) => boolean | void;
}

/**
 * Original Quanto-style Select2 searchable combobox with keyboard search,
 * Enter selection/focus progression, and Escape dropdown-first closing.
 */
export const SearchableSelect2: React.FC<SearchableSelect2Props> = ({
  options,
  value,
  placeholder = "-- Select --",
  disabled = false,
  className,
  style,
  focusId,
  focusOnEnter,
  ariaLabel,
  onChange,
  onKeyEnter,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const selectedOption = useMemo(
    () => options.find((o) => String(o.value) === String(value ?? "")),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, searchText]);

  useEffect(() => {
    if (!open) return;
    setActiveIdx(0);
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearchText("");
      }
    };
    const onEscCustom = () => {
      setOpen(false);
      setSearchText("");
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("quanto-close-dropdowns", onEscCustom);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("quanto-close-dropdowns", onEscCustom);
    };
  }, [open]);

  const commitSelection = (opt: SearchableSelectOption | null, moveNext: boolean) => {
    onChange(opt ? opt.value : "");
    setOpen(false);
    setSearchText("");
    window.setTimeout(() => {
      if (moveNext) {
        if (onKeyEnter && onKeyEnter(opt ? opt.value : value) === true) return;
        if (triggerRef.current) focusNextFormElement(triggerRef.current);
      } else {
        triggerRef.current?.focus();
      }
    }, 20);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => Math.min(Math.max(filteredOptions.length - 1, 0), prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const chosen = filteredOptions[activeIdx] || filteredOptions[0];
      if (chosen) {
        commitSelection(chosen, true);
      } else {
        setOpen(false);
        setSearchText("");
        if (triggerRef.current) focusNextFormElement(triggerRef.current);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setSearchText("");
      triggerRef.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
      setSearchText("");
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setSearchText("");
      return;
    }
    if (e.key === "ArrowDown" || e.key === " " || e.key === "F4") {
      e.preventDefault();
      setOpen((v) => !v);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (open) {
        const chosen = filteredOptions[activeIdx] || filteredOptions[0];
        if (chosen) commitSelection(chosen, true);
      } else if (triggerRef.current) {
        if (onKeyEnter && onKeyEnter(value) === true) return;
        focusNextFormElement(triggerRef.current);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={`quanto-select2-wrap select2-container select2-container--default ${open ? "select2-container--open" : ""}`}
      style={{ position: "relative", width: "100%", ...(style || {}) }}
    >
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        data-focusid={focusId}
        data-focusonenter={focusOnEnter}
        className={`quanto-select2-trigger form-control input-sm ${className || ""}`}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className={`quanto-select2-label ${selectedOption ? "" : "is-placeholder"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="quanto-select2-icons">
          {selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              title="Clear"
              className="quanto-select2-clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                triggerRef.current?.focus();
              }}
            >
              ×
            </span>
          )}
          <span className="quanto-select2-arrow">
            <i className={`fa ${open ? "fa-caret-up" : "fa-caret-down"}`} />
          </span>
        </span>
      </button>

      {open && (
        <div className="quanto-select2-dropdown select2-dropdown select2-dropdown--below" role="listbox">
          <div className="quanto-select2-search select2-search select2-search--dropdown">
            <input
              ref={searchInputRef}
              type="text"
              className="select2-search__field quanto-select2-search-input"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setActiveIdx(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search..."
              autoComplete="off"
            />
          </div>
          <ul className="quanto-select2-results select2-results__options">
            {filteredOptions.length === 0 ? (
              <li className="quanto-select2-empty">No matching results</li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value ?? "");
                const isHighlighted = idx === activeIdx;
                return (
                  <li
                    key={`${idx}-${String(opt.value)}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`quanto-select2-option ${isHighlighted ? "is-highlighted" : ""} ${isSelected ? "is-selected" : ""}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitSelection(opt, true);
                    }}
                  >
                    {opt.label}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
