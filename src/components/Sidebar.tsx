import { useState } from "react";
import {
  Avatar,
  Box,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Add,
  Explore,
  Favorite,
  Home,
  LibraryMusic,
  MusicNote,
  Search,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { CreatePlaylistDialog } from "./CreatePlaylistDialog";
import type { Playlist } from "../lib/types";

export const SIDEBAR_WIDTH = 240;

interface SidebarProps {
  playlists: Playlist[];
  onCreatePlaylist: (name: string) => Promise<string | null>;
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { label: "Home", path: "/", icon: <Home /> },
  { label: "Search", path: "/search", icon: <Search /> },
  { label: "Discover", path: "/discover", icon: <Explore /> },
  { label: "Your Library", path: "/playlists", icon: <LibraryMusic /> },
  { label: "Liked Songs", path: "/liked", icon: <Favorite /> },
];

export function Sidebar({
  playlists,
  onCreatePlaylist,
  open,
  onClose,
}: SidebarProps) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("sm"));
  const navigate = useNavigate();
  const location = useLocation();
  const [createOpen, setCreateOpen] = useState(false);

  const content = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
        <Avatar sx={{ bgcolor: "primary.main", color: "black" }}>R</Avatar>
        <Typography variant="h6" noWrap>
          RiverNeil
        </Typography>
      </Box>
      <Divider />
      <List aria-label="Primary" sx={{ px: 1, py: 1 }}>
        {NAV_ITEMS.map((item) => (
          <ListItem key={item.label} disablePadding>
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => navigate(item.path)}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}
        <ListItem disablePadding>
          <ListItemButton onClick={() => setCreateOpen(true)}>
            <ListItemIcon>
              <Add />
            </ListItemIcon>
            <ListItemText primary="Create playlist" />
          </ListItemButton>
        </ListItem>
      </List>
      <Divider />
      <Box sx={{ px: 2, pt: 2, pb: 1 }}>
        <Typography variant="overline" color="text.secondary">
          Your Playlists
        </Typography>
      </Box>
      <List dense sx={{ px: 1, flex: 1, overflowY: "auto" }}>
        {playlists.map((playlist) => (
          <ListItem key={playlist.id} disablePadding>
            <ListItemButton
              onClick={() => navigate(`/playlist/${playlist.id}`)}
            >
              <ListItemIcon sx={{ minWidth: 34 }}>
                <MusicNote fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={playlist.name}
                secondary={`${playlist.items.length} ${
                  playlist.items.length === 1 ? "track" : "tracks"
                }`}
              />
            </ListItemButton>
          </ListItem>
        ))}
        {playlists.length === 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>
            No playlists yet.
          </Typography>
        )}
      </List>
      <CreatePlaylistDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={onCreatePlaylist}
      />
    </Box>
  );

  if (isDesktop) {
    return (
      <Drawer
        variant="permanent"
        open
        sx={{
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: SIDEBAR_WIDTH,
            boxSizing: "border-box",
          },
        }}
      >
        {content}
      </Drawer>
    );
  }

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      sx={{
        "& .MuiDrawer-paper": {
          width: SIDEBAR_WIDTH,
          boxSizing: "border-box",
        },
      }}
    >
      {content}
    </Drawer>
  );
}
