import { render, screen } from "@testing-library/react";
import { useTheme } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import AppProviders from "./AppProviders";

function Probe() {
  const theme = useTheme();
  return <div data-testid="probe">{theme.palette.primary.main}</div>;
}

describe("AppProviders", () => {
  it("renders children inside a ThemeProvider", () => {
    render(
      <AppProviders>
        <Probe />
      </AppProviders>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("#1db954");
  });

  it("applies CssBaseline", () => {
    render(
      <AppProviders>
        <div />
      </AppProviders>,
    );
    expect(getComputedStyle(document.body).margin).toBe("0px");
  });
});
