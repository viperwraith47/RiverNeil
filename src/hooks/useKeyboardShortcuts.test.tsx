import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

function dispatchKey(code: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { code, cancelable: true });
  window.dispatchEvent(event);
  return event;
}

describe("useKeyboardShortcuts", () => {
  it("space toggles play", () => {
    const onTogglePlay = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        onTogglePlay,
        onPrevious: vi.fn(),
        onNext: vi.fn(),
        onSeek: vi.fn(),
        onVolume: vi.fn(),
        onToggleShuffle: vi.fn(),
        onCycleRepeat: vi.fn(),
      }),
    );

    const event = dispatchKey("Space");

    expect(onTogglePlay).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("does not hijack typing in inputs", () => {
    const onTogglePlay = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        onTogglePlay,
        onPrevious: vi.fn(),
        onNext: vi.fn(),
        onSeek: vi.fn(),
        onVolume: vi.fn(),
        onToggleShuffle: vi.fn(),
        onCycleRepeat: vi.fn(),
      }),
    );

    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();

    dispatchKey("Space");

    expect(onTogglePlay).not.toHaveBeenCalled();
    input.remove();
  });

  it("arrows seek when not typing", () => {
    const onSeek = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        onTogglePlay: vi.fn(),
        onPrevious: vi.fn(),
        onNext: vi.fn(),
        onSeek,
        onVolume: vi.fn(),
        onToggleShuffle: vi.fn(),
        onCycleRepeat: vi.fn(),
      }),
    );

    dispatchKey("ArrowRight");
    dispatchKey("ArrowLeft");

    expect(onSeek).toHaveBeenNthCalledWith(1, 10);
    expect(onSeek).toHaveBeenNthCalledWith(2, -10);
  });

  it("n/p skip tracks", () => {
    const onNext = vi.fn();
    const onPrevious = vi.fn();
    const onToggleShuffle = vi.fn();
    const onCycleRepeat = vi.fn();
    const onVolume = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        onTogglePlay: vi.fn(),
        onPrevious,
        onNext,
        onSeek: vi.fn(),
        onVolume,
        onToggleShuffle,
        onCycleRepeat,
      }),
    );

    dispatchKey("KeyN");
    expect(onNext).toHaveBeenCalledTimes(1);

    dispatchKey("KeyP");
    expect(onPrevious).toHaveBeenCalledTimes(1);

    dispatchKey("KeyS");
    expect(onToggleShuffle).toHaveBeenCalledTimes(1);

    dispatchKey("KeyR");
    expect(onCycleRepeat).toHaveBeenCalledTimes(1);

    dispatchKey("ArrowUp");
    expect(onVolume).toHaveBeenNthCalledWith(1, 5);

    dispatchKey("ArrowDown");
    expect(onVolume).toHaveBeenNthCalledWith(2, -5);
  });

  it("cleanup removes listener", () => {
    const onTogglePlay = vi.fn();
    const { unmount } = renderHook(() =>
      useKeyboardShortcuts({
        onTogglePlay,
        onPrevious: vi.fn(),
        onNext: vi.fn(),
        onSeek: vi.fn(),
        onVolume: vi.fn(),
        onToggleShuffle: vi.fn(),
        onCycleRepeat: vi.fn(),
      }),
    );

    dispatchKey("Space");
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    unmount();
    dispatchKey("Space");
    expect(onTogglePlay).toHaveBeenCalledTimes(1);
  });
});
