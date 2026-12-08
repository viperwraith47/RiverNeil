import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShareButton } from "./ShareButton";

const URL = "https://riverneil.pages.dev/playlist/abc";

describe("ShareButton", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the Web Share API when present", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      writable: true,
      value: share,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      writable: true,
      value: { writeText },
    });

    render(<ShareButton url={URL} />);
    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: URL }));
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies to the clipboard when Web Share is unavailable", async () => {
    Object.defineProperty(navigator, "share", { value: undefined });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      writable: true,
      value: { writeText },
    });
    const setTimeoutSpy = vi.spyOn(window, "setTimeout");

    render(<ShareButton url={URL} />);
    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(writeText).toHaveBeenCalledWith(URL);
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(setTimeoutSpy).toHaveBeenCalled();
  });
});
