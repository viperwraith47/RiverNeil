import { Explore, Home, LibraryMusic, Search } from "@mui/icons-material";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useLocation, useNavigate } from "react-router-dom";

const TABS = [
  { label: "Home", path: "/", icon: <Home /> },
  { label: "Search", path: "/search", icon: <Search /> },
  { label: "Discover", path: "/discover", icon: <Explore /> },
  { label: "Library", path: "/playlists", icon: <LibraryMusic /> },
] as const;

function isActive(pathname: string, path: string): boolean {
  if (path === "/") return pathname === "/";
  if (path === "/playlists") return pathname.startsWith("/playlist");
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function MobileTabBar() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Box
      component="nav"
      aria-label="Primary tabs"
      sx={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        display: { xs: "flex", sm: "none" },
        bgcolor: "background.paper",
        borderTop: 1,
        borderColor: "divider",
        zIndex: 1200,
        height: "calc(56px + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {TABS.map((tab) => {
        const active = isActive(location.pathname, tab.path);
        return (
          <IconButton
            key={tab.path}
            onClick={() => navigate(tab.path)}
            aria-label={tab.label}
            aria-current={active ? "page" : undefined}
            disableRipple
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 56,
              borderRadius: 0,
              display: "flex",
              flexDirection: "column",
              gap: 0.25,
              color: active ? "primary.main" : "text.secondary",
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            {tab.icon}
            <Typography
              variant="caption"
              sx={{ fontSize: 10, fontWeight: active ? 700 : 500 }}
            >
              {tab.label}
            </Typography>
          </IconButton>
        );
      })}
    </Box>
  );
}
