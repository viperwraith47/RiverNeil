import { useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  ArrowBack,
  ArrowForward,
  Menu as MenuIcon,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import type { Channel } from "../lib/types";
import { SearchBar } from "./SearchBar";

interface TopBarProps {
  userEmail?: string | null;
  onSignOut: () => void;
  onSearch: (query: string) => void;
  onSelectArtist: (channel: Channel) => void;
  initialQuery: string;
  onOpenNav: () => void;
}

export function TopBar({
  userEmail,
  onSignOut,
  onSearch,
  onSelectArtist,
  initialQuery,
  onOpenNav,
}: TopBarProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const handleFocus = () => {
    if (location.pathname !== "/search") navigate("/search");
  };

  const handleSignOut = () => {
    setAnchorEl(null);
    onSignOut();
  };

  const initial = userEmail?.charAt(0).toUpperCase() ?? "?";

  return (
    <AppBar
      position="static"
      elevation={0}
      color="transparent"
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Toolbar sx={{ gap: 1, px: { xs: 1.5, sm: 2 } }}>
        {isMobile && (
          <IconButton
            edge="start"
            aria-label="Open navigation"
            onClick={onOpenNav}
          >
            <MenuIcon />
          </IconButton>
        )}
        <IconButton aria-label="Go back" onClick={() => navigate(-1)}>
          <ArrowBack />
        </IconButton>
        <IconButton aria-label="Go forward" onClick={() => navigate(1)}>
          <ArrowForward />
        </IconButton>
        <SearchBar
          onSearch={onSearch}
          onSelectArtist={onSelectArtist}
          initialQuery={initialQuery}
          onFocus={handleFocus}
        />
        <Box sx={{ width: 88, flexShrink: 0, display: { xs: "none", sm: "block" } }} />
        {userEmail && (
          <>
            <Tooltip title={userEmail}>
              <IconButton
                aria-label="Account menu"
                onClick={(event) => setAnchorEl(event.currentTarget)}
              >
                <Avatar
                  sx={{
                    width: 32,
                    height: 32,
                    bgcolor: "primary.main",
                    color: "background.default",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  {initial}
                </Avatar>
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
            >
              <MenuItem disabled>{userEmail}</MenuItem>
              <MenuItem onClick={() => setAnchorEl(null)}>Account</MenuItem>
              <MenuItem onClick={handleSignOut}>Sign out</MenuItem>
            </Menu>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}
