import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { MobileTabBar } from "./MobileTabBar";

function renderWithRouter(initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <MobileTabBar />
    </MemoryRouter>,
  );
}

describe("MobileTabBar", () => {
  it("renders four primary tabs", () => {
    renderWithRouter();
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Discover" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Library" }),
    ).toBeInTheDocument();
  });

  it("marks the active route", () => {
    renderWithRouter("/search");
    expect(
      screen.getByRole("button", { name: "Search" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: "Home" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("navigates when a tab is clicked", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <MobileTabBar />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Discover" }));
    expect(
      screen.getByRole("button", { name: "Discover" }),
    ).toHaveAttribute("aria-current", "page");
  });
});
