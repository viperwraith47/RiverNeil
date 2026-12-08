import { useEffect, useRef } from "react";

export interface KeyboardShortcutHandlers {
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolume: (delta: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

const INTERACTIVE_TAGS = new Set([
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "BUTTON",
  "A",
]);

function isEditableTarget(target: Element | null): boolean {
  if (!target) {
    return false;
  }
  const element = target as HTMLElement;
  return (
    INTERACTIVE_TAGS.has(element.tagName) ||
    element.isContentEditable ||
    element.getAttribute("role") === "button"
  );
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const { code, altKey, ctrlKey, metaKey } = event;
      if (altKey || ctrlKey || metaKey) {
        return;
      }
      if (isEditableTarget(document.activeElement)) {
        return;
      }

      switch (code) {
        case "Space":
          event.preventDefault();
          handlersRef.current.onTogglePlay();
          break;
        case "ArrowRight":
          event.preventDefault();
          handlersRef.current.onSeek(10);
          break;
        case "ArrowLeft":
          event.preventDefault();
          handlersRef.current.onSeek(-10);
          break;
        case "ArrowUp":
          event.preventDefault();
          handlersRef.current.onVolume(5);
          break;
        case "ArrowDown":
          event.preventDefault();
          handlersRef.current.onVolume(-5);
          break;
        case "KeyN":
          handlersRef.current.onNext();
          break;
        case "KeyP":
          handlersRef.current.onPrevious();
          break;
        case "KeyS":
          handlersRef.current.onToggleShuffle();
          break;
        case "KeyR":
          handlersRef.current.onCycleRepeat();
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
}
