import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { TopBar } from "./TopBar";

const baseProps = {
  onSignOut: vi.fn(),
  onOpenAuth: vi.fn(),
  onSearch: vi.fn(),
  onSelectArtist: vi.fn(),
  initialQuery: "",
  onOpenNav: vi.fn(),
};

function renderTopBar(
  props: Partial<React.ComponentProps<typeof TopBar>> = {},
) {
  return render(
    <MemoryRouter>
      <TopBar {...baseProps} {...props} />
    </MemoryRouter>,
  );
}

describe("TopBar", () => {
  it("renders back/forward and avatar menu", async () => {
    const user = userEvent.setup();
    renderTopBar({ userEmail: "ada@example.com" });

    expect(screen.getByRole("button", { name: "Go back" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Go forward" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(screen.getByText("Account")).toBeInTheDocument();
    expect(screen.getByText("Sign out")).toBeInTheDocument();
  });

  it("sign out calls onSignOut", async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();
    renderTopBar({ userEmail: "ada@example.com", onSignOut });

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(screen.getByText("Sign out"));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("does not render a login button when signed out", () => {
    renderTopBar();
    expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
  });
});
