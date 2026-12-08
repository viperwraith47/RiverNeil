import { useState } from "react";
import {
  AppBar,
  Avatar,
  Button,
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
  Login,
  Menu as MenuIcon,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import type { Channel } from "../lib/types";
import { SearchBar } from "./SearchBar";

interface TopBarProps {
  userEmail?: string | null;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onSearch: (query: string) => void;
  onSelectArtist: (channel: Channel) => void;
  initialQuery: string;
  onOpenNav: () => void;
}

export function TopBar({
  userEmail,
  onSignOut,
  onOpenAuth,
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
      <Toolbar sx={{ gap: 1 }}>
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
        {userEmail ? (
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
                    color: "black",
                    fontSize: 14,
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
        ) : (
          <Button color="inherit" startIcon={<Login />} onClick={onOpenAuth}>
            Log in
          </Button>
        )}
      </Toolbar>
    </AppBar>
  );
}
