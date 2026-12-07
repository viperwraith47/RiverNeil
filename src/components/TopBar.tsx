import { useState } from "react";
import type { FormEvent } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  TextField,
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
  Search,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";

interface TopBarProps {
  userEmail?: string | null;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onSearch: (query: string) => void;
  initialQuery: string;
  onOpenNav: () => void;
}

export function TopBar({
  userEmail,
  onSignOut,
  onOpenAuth,
  onSearch,
  initialQuery,
  onOpenNav,
}: TopBarProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState(initialQuery);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) onSearch(trimmed);
  };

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
        <Box
          component="form"
          role="search"
          sx={{ flex: 1, maxWidth: 480, ml: 2 }}
          onSubmit={handleSubmit}
        >
          <TextField
            size="small"
            fullWidth
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={handleFocus}
            placeholder="What do you want to play?"
            aria-label="Search YouTube"
            slotProps={{
              input: {
                startAdornment: <Search fontSize="small" />,
              },
            }}
          />
        </Box>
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
