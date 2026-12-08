import { useState } from "react";
import CheckRounded from "@mui/icons-material/CheckRounded";
import ShareRounded from "@mui/icons-material/ShareRounded";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";

interface ShareButtonProps {
  url: string;
  title?: string;
  size?: "small" | "medium";
}

const COPIED_DURATION_MS = 1600;

export function ShareButton({
  url,
  title = "RiverNeil",
  size = "small",
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // User dismissed the share sheet — do nothing.
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_DURATION_MS);
  }

  return (
    <Tooltip title={copied ? "Link copied" : "Share"}>
      <IconButton
        size={size}
        aria-label="Share"
        onClick={() => void handleShare()}
      >
        {copied ? (
          <CheckRounded fontSize="small" />
        ) : (
          <ShareRounded fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );
}
