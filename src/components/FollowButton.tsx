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
      sx={
        followed
          ? {
              borderColor: "divider",
              color: "text.primary",
              "&:hover": {
                borderColor: "divider",
                bgcolor: "action.hover",
              },
            }
          : {
              bgcolor: "primary.main",
              color: "background.default",
              "&:hover": {
                bgcolor: "primary.light",
              },
            }
      }
    >
      {followed ? "Following" : "Follow"}
    </Button>
  );
}
