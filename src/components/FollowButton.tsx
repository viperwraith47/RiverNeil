import Button from "@mui/material/Button";
import type { Channel } from "../lib/types";

interface FollowButtonProps {
  channel: Channel;
  followed: boolean;
  onToggle: (channel: Channel) => void;
  variant?: "contained" | "outlined";
}

export function FollowButton({
  channel,
  followed,
  onToggle,
  variant,
}: FollowButtonProps) {
  const resolvedVariant = variant ?? (followed ? "outlined" : "contained");

  return (
    <Button
      variant={resolvedVariant}
      aria-pressed={followed}
      onClick={() => onToggle(channel)}
    >
      {followed ? "Following" : "Follow"}
    </Button>
  );
}
