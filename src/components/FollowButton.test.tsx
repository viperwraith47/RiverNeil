import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Channel } from "../lib/types";
import { FollowButton } from "./FollowButton";

const CHANNEL: Channel = {
  id: "channel-1",
  title: "Lo-Fi Beats",
  thumbnail: "https://example.com/thumb.jpg",
};

describe("FollowButton", () => {
  it("renders Follow when not followed", () => {
    render(
      <FollowButton channel={CHANNEL} followed={false} onToggle={vi.fn()} />,
    );

    const button = screen.getByRole("button", { name: "Follow" });
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("renders Following when followed", () => {
    render(<FollowButton channel={CHANNEL} followed onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Following" });
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("calls onToggle with the channel on click", async () => {
    const onToggle = vi.fn();
    render(
      <FollowButton channel={CHANNEL} followed={false} onToggle={onToggle} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Follow" }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith(CHANNEL);
  });

  it("allows overriding the variant", () => {
    render(
      <FollowButton
        channel={CHANNEL}
        followed={false}
        onToggle={vi.fn()}
        variant="outlined"
      />,
    );

    expect(screen.getByRole("button", { name: "Follow" })).toHaveClass(
      "MuiButton-outlined",
    );
  });
});
