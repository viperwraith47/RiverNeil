import { describe, expect, it } from "vitest";
import { theme } from "./theme";

function relativeLuminance(hex: string): number {
  const channels = hex
    .replace("#", "")
    .match(/../g)!
    .map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x,
  );
  return (light + 0.05) / (dark + 0.05);
}

describe("theme", () => {
  it("defines the Spotify dark palette", () => {
    expect(theme.palette.background.default).toBe("#121212");
    expect(theme.palette.surface).toBe("#181818");
    expect(theme.palette.elevated).toBe("#282828");
    expect(theme.palette.brandDark).toBe("#191414");
    expect(theme.palette.text.primary).toBe("#ffffff");
    expect(theme.palette.text.secondary).toBe("#b3b3b3");
    expect(theme.palette.divider).toBe("rgba(255, 255, 255, 0.1)");
  });

  it("primary green is #1db954", () => {
    expect(theme.palette.primary.main.toLowerCase()).toBe("#1db954");
  });

  it("surface colors differ from background", () => {
    expect(theme.palette.surface).not.toBe(theme.palette.background.default);
    expect(theme.palette.elevated).not.toBe(theme.palette.surface);
  });

  it("sets a readable text color on dark background", () => {
    const ratio = contrastRatio(
      theme.palette.text.primary,
      theme.palette.background.default,
    );
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("defines typography variants", () => {
    expect(theme.typography.h5.fontSize).toBeDefined();
    expect(theme.typography.h6.fontSize).toBeDefined();
    expect(theme.typography.body2.fontSize).toBeDefined();
    expect(theme.typography.caption.fontSize).toBeDefined();
  });

  it("uses pill radii for buttons, chips, and inputs", () => {
    const button = theme.components?.MuiButton?.styleOverrides?.root;
    const chip = theme.components?.MuiChip?.styleOverrides?.root;
    const input = theme.components?.MuiOutlinedInput?.styleOverrides?.root;
    expect(button).toHaveProperty("borderRadius", 9999);
    expect(chip).toHaveProperty("borderRadius", 9999);
    expect(input).toHaveProperty("borderRadius", 9999);
  });

  it("styles tooltips dark without an arrow", () => {
    expect(theme.components?.MuiTooltip?.defaultProps).toHaveProperty(
      "arrow",
      false,
    );
    const tooltip = theme.components?.MuiTooltip?.styleOverrides?.tooltip;
    expect(tooltip).toHaveProperty("backgroundColor", "#282828");
  });
});
