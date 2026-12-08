import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchBar } from "./SearchBar";

const suggestionBody = {
  videos: [
    {
      id: "v1",
      title: "Lofi Beats",
      channel: "Lofi Girl",
      thumbnail: "t1",
    },
  ],
  channels: [{ id: "ch1", title: "Lofi Girl Official", thumbnail: "t2" }],
};

function mockSuggestFetch() {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(suggestionBody), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderSearchBar(
  props: Partial<React.ComponentProps<typeof SearchBar>> = {},
) {
  const onSearch = vi.fn();
  const onSelectArtist = vi.fn();
  const utils = render(
    <SearchBar
      onSearch={onSearch}
      onSelectArtist={onSelectArtist}
      {...props}
    />,
  );
  return { onSearch, onSelectArtist, ...utils };
}

function seedHistory(entries: Array<{ query: string; at: number }>) {
  window.localStorage.setItem(
    "riverneil:searchHistory",
    JSON.stringify(entries),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("SearchBar", () => {
  it("submits the selected suggestion", async () => {
    mockSuggestFetch();
    const user = userEvent.setup();
    const { onSearch } = renderSearchBar();

    await user.type(screen.getByRole("combobox"), "lofi");
    await screen.findByText("Lofi Beats");
    await user.click(screen.getByText("Lofi Beats"));

    expect(onSearch).toHaveBeenCalledWith("Lofi Beats");
  });

  it("selecting an artist calls onSelectArtist", async () => {
    mockSuggestFetch();
    const user = userEvent.setup();
    const { onSelectArtist } = renderSearchBar();

    await user.type(screen.getByRole("combobox"), "lofi");
    await screen.findByText("Lofi Girl Official");
    await user.click(screen.getByText("Lofi Girl Official"));

    expect(onSelectArtist).toHaveBeenCalledWith({
      id: "ch1",
      title: "Lofi Girl Official",
      thumbnail: "t2",
    });
  });

  it("shows recent searches when empty", async () => {
    seedHistory([
      { query: "lofi", at: 1 },
      { query: "beach", at: 2 },
    ]);
    const user = userEvent.setup();
    renderSearchBar();

    await user.click(screen.getByRole("combobox"));
    expect(screen.getByText("lofi")).toBeInTheDocument();
    expect(screen.getByText("beach")).toBeInTheDocument();
  });

  it("clears history", async () => {
    seedHistory([{ query: "lofi", at: 1 }]);
    const user = userEvent.setup();
    renderSearchBar();

    await user.click(screen.getByRole("combobox"));
    await user.click(
      screen.getByRole("button", { name: "Clear search history" }),
    );

    expect(screen.queryByText("lofi")).not.toBeInTheDocument();
    await user.click(screen.getByRole("combobox"));
    expect(screen.queryByText("lofi")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(
        JSON.parse(
          window.localStorage.getItem("riverneil:searchHistory") ?? "[]",
        ),
      ).toEqual([]);
    });
  });

  it("debounces and shows suggestions", async () => {
    vi.useFakeTimers();
    const fetchMock = mockSuggestFetch();
    renderSearchBar();

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "lofi" },
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Lofi Beats")).toBeInTheDocument();
    expect(screen.getByText("Lofi Girl Official")).toBeInTheDocument();
  });
});
