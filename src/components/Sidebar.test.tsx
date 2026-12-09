import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import type { Playlist } from "../lib/types";

const playlists: Playlist[] = [
  {
    id: "p1",
    name: "Chill Mix",
    createdAt: 1,
    items: [{ id: "v1", title: "Mellow", channel: "Ambient", thumbnail: "t1" }],
  },
  { id: "p2", name: "Focus", createdAt: 2, items: [] },
];

function renderSidebar(
  props: Partial<React.ComponentProps<typeof Sidebar>> = {},
) {
  return render(
    <MemoryRouter>
      <Sidebar
        playlists={playlists}
        onCreatePlaylist={vi.fn().mockResolvedValue("p-new")}
        open
        onClose={vi.fn()}
        {...props}
      />
    </MemoryRouter>,
  );
}

describe("Sidebar", () => {
  it("shows the user's playlists in the drawer", () => {
    renderSidebar();
    expect(screen.getByText("Your Playlists")).toBeInTheDocument();
    expect(screen.getByText("Chill Mix")).toBeInTheDocument();
    expect(screen.getByText("Focus")).toBeInTheDocument();
  });

  it("opens the temporary drawer on mobile", () => {
    renderSidebar();
    expect(
      document.body.querySelector(".MuiBackdrop-root"),
    ).toBeInTheDocument();
  });

  it("create playlist button opens the create dialog", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue("p-new");
    renderSidebar({ onCreatePlaylist: onCreate });

    await user.click(screen.getByRole("button", { name: /create playlist/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/playlist name/i), "Road Trip");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(onCreate).toHaveBeenCalledWith("Road Trip");
  });

  it("toggles the collapsed state via the minimize button", async () => {
    const user = userEvent.setup();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    renderSidebar();
    const minimize = screen.getByRole("button", { name: "Minimize sidebar" });
    await user.click(minimize);
    expect(
      screen.getByRole("button", { name: "Expand sidebar" }),
    ).toBeInTheDocument();
  });
});
