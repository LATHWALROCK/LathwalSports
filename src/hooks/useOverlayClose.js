import { useRef, useEffect } from "react";

/**
 * Drag-safe backdrop click handler:
 * Tracks where pointerdown started so selecting text inside a modal
 * and releasing outside the dialog never accidentally closes it.
 */
export function useOverlayClose(onClose, enabled = true) {
  const pointerStartedOnBackdrop = useRef(false);

  const onPointerDown = (e) => {
    pointerStartedOnBackdrop.current = e.target === e.currentTarget;
  };

  const onClick = (e) => {
    if (enabled && pointerStartedOnBackdrop.current && e.target === e.currentTarget) {
      onClose?.();
    }
    pointerStartedOnBackdrop.current = false;
  };

  return { onPointerDown, onClick };
}

/**
 * Nested Escape stack listener:
 * Only closes the topmost open overlay when Escape is pressed.
 */
export function useEscapeClose(isOpen, onClose, priority = 0) {
  useEffect(() => {
    if (!isOpen) return;

    const handler = (e) => {
      if (e.key === "Escape") {
        // Check if a higher-priority open overlay or dropdown already exists in DOM
        const openPopovers = document.querySelectorAll(".picklist-popover, .sel-menu");
        if (openPopovers.length > 0) return;

        if (priority < 230 && document.querySelector(".modal-overlay.sub-modal, .psn-drawer-backdrop--stacked")) {
          return;
        }
        if (priority < 220 && document.querySelector(".psn-drawer-backdrop")) {
          return;
        }
        if (priority < 200 && document.querySelector(".modal-overlay")) {
          return;
        }

        e.stopPropagation();
        onClose?.();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose, priority]);
}
