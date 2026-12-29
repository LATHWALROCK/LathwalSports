import React, { useState, useRef, useEffect, useLayoutEffect, useId, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X, Minus } from "lucide-react";
import Logo from "./Logo";

/**
 * Obsidian Dark Select / Picklist component (MD Section 5D)
 * Replaces native <select> popups with custom dark option menu, keyboard navigation,
 * viewport-aware portal placement (never clipped inside scrollable modals),
 * and Escape isolation so Escape closes only the dropdown menu.
 */
export default function Picklist({
  id,
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  disabled = false,
  searchable = false,
  disableSearch = false,
  columns = 1,
  hideInitials = false,
  className = "",
  variant = "default", // "default" | "compact" | "modal" | "gold" | "silver"
  ariaLabel,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuPosition, setMenuPosition] = useState(null);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);
  const hasFocusedOnOpenRef = useRef(false);
  const autoId = useId();
  const selectId = id || autoId;

  const normalizedOptions = options.map((opt) => {
    if (typeof opt === "object" && opt !== null) {
      const val = opt.value !== undefined ? opt.value : opt._id || "";
      return {
        value: val,
        label: opt.label || opt.name || String(opt.value || ""),
        sub: opt.sub || "",
        logo: opt.logo || opt.imageUrl || null,
        icon: opt.icon || null,
        disabled: !!opt.disabled,
        fullWidth: !!opt.fullWidth,
        isNone: val === "",
      };
    }
    return {
      value: opt,
      label: String(opt),
      sub: "",
      logo: null,
      icon: null,
      disabled: false,
      fullWidth: false,
      isNone: opt === "",
    };
  });

  const selectedOption = normalizedOptions.find((opt) => String(opt.value) === String(value));
  const isGrid = columns > 1;
  const isSearchable = !disableSearch && (searchable || normalizedOptions.length > 6);
  const showSearchBox = isSearchable && normalizedOptions.length > 5;

  const filteredOptions = searchQuery.trim()
    ? normalizedOptions.filter(
        (opt) =>
          opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (opt.sub && opt.sub.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : normalizedOptions;

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 12;
    const gap = 6;
    const searchChrome = showSearchBox ? 44 : 0;

    const minPopoverW = columns >= 3 ? Math.max(260, columns * 66) : 210;
    const width = Math.min(Math.max(rect.width, minPopoverW), viewportW - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, viewportW - width - margin));

    const spaceBelow = viewportH - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;

    const availableSpace = Math.max(120, openUp ? spaceAbove : spaceBelow);
    const listMaxHeight = Math.min(260, Math.max(100, availableSpace - searchChrome - 10));

    setMenuPosition({
      left,
      width,
      openUp,
      top: openUp ? undefined : rect.bottom + gap,
      bottom: openUp ? viewportH - rect.top + gap : undefined,
      "--picklist-list-max": `${listMaxHeight}px`,
    });
  }, [showSearchBox, columns]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuPosition(null);
      return;
    }
    triggerRef.current?.scrollIntoView({ block: "nearest" });
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleReposition = (e) => {
      if (popoverRef.current && e?.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updateMenuPosition();
    };

    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    function handleClickOutside(e) {
      const inTrigger = containerRef.current && containerRef.current.contains(e.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!inTrigger && !inPopover) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Isolate Escape when dropdown is open so parent modals/drawers stay open
  useEffect(() => {
    if (!isOpen) return;
    function handleWindowEscape(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", handleWindowEscape, true);
    return () => window.removeEventListener("keydown", handleWindowEscape, true);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      setHighlightedIndex(-1);
    } else {
      hasFocusedOnOpenRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !menuPosition || !showSearchBox || hasFocusedOnOpenRef.current) return;
    hasFocusedOnOpenRef.current = true;
    searchInputRef.current?.focus({ preventScroll: true });
    const rafId = requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, menuPosition, showSearchBox]);

  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && listRef.current) {
      const el = listRef.current.children[highlightedIndex];
      if (el) el.scrollIntoView({ block: "nearest" });
    }
  }, [highlightedIndex, isOpen]);

  const handleSelect = (optVal, optDisabled) => {
    if (optDisabled) return;
    onChange(optVal);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        break;
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          const opt = filteredOptions[highlightedIndex];
          handleSelect(opt.value, opt.disabled);
        }
        break;
      case "Tab":
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  const getInitials = (text) => {
    const words = String(text || "").match(/[a-zA-Z0-9]+/g) || [];
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return "?";
  };

  const popoverNode =
    isOpen && menuPosition ? (
      <div
        ref={popoverRef}
        className={`picklist-popover sel-menu ${menuPosition.openUp ? "open-up" : ""}`}
        role="listbox"
        style={{
          left: `${menuPosition.left}px`,
          width: `${menuPosition.width}px`,
          top: menuPosition.top !== undefined ? `${menuPosition.top}px` : undefined,
          bottom: menuPosition.bottom !== undefined ? `${menuPosition.bottom}px` : undefined,
          "--picklist-list-max": menuPosition["--picklist-list-max"],
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {showSearchBox && (
          <div className="picklist-search-box">
            <Search size={14} className="search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              placeholder="Filter options..."
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHighlightedIndex(0);
              }}
              onClick={(e) => e.stopPropagation()}
            />
            {searchQuery ? (
              <button
                type="button"
                className="clear-search"
                onClick={() => setSearchQuery("")}
                title="Clear search"
              >
                <X size={12} />
              </button>
            ) : (
              <span className="picklist-count-pill">{filteredOptions.length}</span>
            )}
          </div>
        )}

        <div
          className={`picklist-options-list ${isGrid ? "is-grid" : ""}`}
          style={isGrid ? { "--picklist-cols": columns } : undefined}
          ref={listRef}
        >
          {filteredOptions.length === 0 ? (
            <div className={`picklist-empty ${isGrid ? "col-span-full" : ""}`}>
              No matching options
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const isHighlighted = idx === highlightedIndex;
              const isNone = opt.isNone;
              const isTileCell = isGrid && !opt.fullWidth;

              return (
                <div
                  key={`${opt.value}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  className={`picklist-option ${isNone ? "picklist-option-none" : ""} ${
                    isSelected ? "selected" : ""
                  } ${isHighlighted ? "highlighted" : ""} ${opt.disabled ? "disabled" : ""} ${
                    opt.fullWidth ? "is-full-row" : ""
                  } ${isTileCell ? "is-grid-tile" : ""}`}
                  onClick={() => handleSelect(opt.value, opt.disabled)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                >
                  <div className="picklist-option-left">
                    {!hideInitials && !isTileCell && (
                      isNone && !opt.logo ? (
                        <div className="picklist-none-crest">
                          <Minus size={12} strokeWidth={2.5} />
                        </div>
                      ) : opt.logo ? (
                        <Logo url={opt.logo} label={opt.label} size="xs" />
                      ) : (
                        <div className="picklist-initials-badge">{getInitials(opt.label)}</div>
                      )
                    )}
                    <span className="opt-label">{opt.label}</span>
                  </div>

                  {!isTileCell && (
                    <div className="picklist-option-right">
                      {opt.sub && <span className="opt-sub">{opt.sub}</span>}
                      {isSelected && (
                        <div className="picklist-check-badge">
                          <Check size={13} strokeWidth={2.8} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    ) : null;

  return (
    <div
      ref={containerRef}
      className={`picklist-wrap ${variant} ${className} ${disabled ? "disabled" : ""}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        className={`picklist-trigger ${isOpen ? "open" : ""} ${variant}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
      >
        <div className="picklist-trigger-content">
          {selectedOption ? (
            <>
              {!hideInitials && (
                selectedOption.isNone && !selectedOption.logo ? (
                  <span className="picklist-none-crest trigger-mini">
                    <Minus size={11} strokeWidth={2.5} />
                  </span>
                ) : selectedOption.logo ? (
                  <Logo url={selectedOption.logo} label={selectedOption.label} size="xs" />
                ) : (
                  <span className="picklist-initials-badge trigger-mini">
                    {getInitials(selectedOption.label)}
                  </span>
                )
              )}
              <span className="picklist-label">{selectedOption.label}</span>
              {selectedOption.sub && <span className="picklist-sub">{selectedOption.sub}</span>}
            </>
          ) : (
            <span className="picklist-placeholder">{placeholder}</span>
          )}
        </div>
        <ChevronDown size={15} className={`picklist-chevron ${isOpen ? "open" : ""}`} />
      </button>

      {popoverNode && createPortal(popoverNode, document.body)}
    </div>
  );
}
