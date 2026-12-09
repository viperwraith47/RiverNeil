import { useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Add,
  Explore,
  Favorite,
  Home,
  LibraryMusic,
  MenuOpen,
  MusicNote,
  PersonAddAlt1,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { CreatePlaylistDialog } from "./CreatePlaylistDialog";
import type { Channel, Playlist } from "../lib/types";

export const SIDEBAR_WIDTH = 240;

interface SidebarProps {
  playlists: Playlist[];
  followedChannels?: Channel[];
  onCreatePlaylist: (name: string) => Promise<string | null>;
  open: boolean;
  onClose: () => void;
  userEmail?: string | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

const NAV_ITEMS = [
  { label: "Home", path: "/", icon: <Home /> },
  { label: "Discover", path: "/discover", icon: <Explore /> },
  { label: "Your Library", path: "/playlists", icon: <LibraryMusic /> },
  { label: "Liked Songs", path: "/liked", icon: <Favorite /> },
];

export function Sidebar({
  playlists,
  followedChannels = [],
  onCreatePlaylist,
  open,
  onClose,
  userEmail,
  onOpenAuth,
  onSignOut,
}: SidebarProps) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("sm"));
  const navigate = useNavigate();
  const location = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [collapsed, setCollapsed] = useLocalStorage<boolean>(
    "sidebar-collapsed",
    false,
  );
  const shrink = collapsed && isDesktop;
  const drawerWidth = shrink ? 80 : SIDEBAR_WIDTH;

  const content = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box
        sx={{
          p: 1.5,
          display: "flex",
          alignItems: "center",
          gap: 1,
          justifyContent: shrink ? "center" : "flex-start",
        }}
      >
        <Avatar
          sx={{ bgcolor: "primary.main", color: "background.default", fontWeight: 800 }}
        >
          R
        </Avatar>
        {!shrink && (
          <Typography variant="h6" noWrap sx={{ fontWeight: 800, flex: 1 }}>
            RiverNeil
          </Typography>
        )}
        {!shrink && (
          <IconButton
            size="small"
            onClick={() => setCollapsed(true)}
            aria-label="Minimize sidebar"
          >
            <MenuOpen />
          </IconButton>
        )}
      </Box>
      {shrink && (
        <IconButton
          size="small"
          onClick={() => setCollapsed(false)}
          aria-label="Expand sidebar"
          sx={{ alignSelf: "center", mb: 0.5 }}
        >
          <MenuOpen sx={{ transform: "rotate(180deg)" }} />
        </IconButton>
      )}
      {!shrink && <Divider />}
      {!shrink && (
        <Box sx={{ px: 2.5, pt: 2, pb: 0.5 }}>
          <Typography variant="overline">Primary</Typography>
        </Box>
      )}
      <List aria-label="Primary" sx={{ px: 1, py: 0.5 }}>
        {NAV_ITEMS.map((item) => (
          <ListItem key={item.label} disablePadding>
            <Tooltip
              title={shrink ? item.label : ""}
              placement="right"
              arrow
            >
              <ListItemButton
                selected={location.pathname === item.path}
                onClick={() => navigate(item.path)}
                aria-label={item.label}
                sx={{
                  justifyContent: shrink ? "center" : "flex-start",
                  px: shrink ? 1 : 1.5,
                }}
              >
                <ListItemIcon sx={{ minWidth: shrink ? 40 : 56, justifyContent: "center" }}>
                  {item.icon}
                </ListItemIcon>
                {!shrink && <ListItemText primary={item.label} />}
              </ListItemButton>
            </Tooltip>
          </ListItem>
        ))}
        <ListItem disablePadding>
          <Tooltip title={shrink ? "Create playlist" : ""} placement="right" arrow>
            <ListItemButton
              onClick={() => setCreateOpen(true)}
              aria-label="Create playlist"
              sx={{
                justifyContent: shrink ? "center" : "flex-start",
                px: shrink ? 1 : 1.5,
              }}
            >
              <ListItemIcon sx={{ minWidth: shrink ? 40 : 56, justifyContent: "center" }}>
                <Add />
              </ListItemIcon>
              {!shrink && <ListItemText primary="Create playlist" />}
            </ListItemButton>
          </Tooltip>
        </ListItem>
      </List>
      {!shrink && <Divider />}
      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
        {shrink && (
          <Box sx={{ px: 1, pt: 1, pb: 0.5, textAlign: "center" }}>
            <Typography variant="overline">Library</Typography>
          </Box>
        )}
        {!shrink && (
          <Box sx={{ px: 2, pt: 2, pb: 1 }}>
            <Typography variant="overline" color="text.secondary">
              Your Playlists
            </Typography>
          </Box>
        )}
        <List dense sx={{ px: 1, display: shrink ? "none" : undefined }}>
          {playlists.map((playlist) => {
            const thumbnail = playlist.items[0]?.thumbnail ?? "";
            return (
              <ListItem key={playlist.id} disablePadding>
                <ListItemButton
                  onClick={() => navigate(`/playlist/${playlist.id}`)}
                >
                  <ListItemIcon sx={{ minWidth: 48 }}>
                    <Avatar
                      src={thumbnail || undefined}
                      alt=""
                      variant="rounded"
                      sx={{
                        width: 40,
                        height: 40,
                        borderRadius: 1,
                        bgcolor: "elevated",
                      }}
                    >
                      <MusicNote fontSize="small" />
                    </Avatar>
                  </ListItemIcon>
                  <ListItemText
                    primary={playlist.name}
                    secondary={`${playlist.items.length} ${
                      playlist.items.length === 1 ? "track" : "tracks"
                    }`}
                    slotProps={{
                      primary: { noWrap: true },
                      secondary: { noWrap: true, variant: "caption" },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
          {playlists.length === 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>
              No playlists yet.
            </Typography>
          )}
        </List>
        {followedChannels.length > 0 && !shrink && (
          <>
            <Box sx={{ px: 2, pt: 2, pb: 1 }}>
              <Typography variant="overline" color="text.secondary">
                Followed artists
              </Typography>
            </Box>
            <List dense sx={{ px: 1 }}>
              {followedChannels.map((channel) => (
                <ListItem key={channel.id} disablePadding>
                  <ListItemButton
                    onClick={() => navigate(`/artist/${channel.id}`)}
                  >
                    <ListItemIcon sx={{ minWidth: 34 }}>
                      <Avatar
                        src={channel.thumbnail}
                        alt=""
                        variant="rounded"
                        sx={{ width: 24, height: 24, borderRadius: 0.75 }}
                      />
                    </ListItemIcon>
                    <ListItemText
                      primary={channel.title}
                      slotProps={{
                        primary: { noWrap: true, variant: "body2" },
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </>
        )}
      </Box>
      <Box
        sx={{
          px: shrink ? 1 : 2,
          py: 1.5,
          borderTop: 1,
          borderColor: "divider",
          display: "flex",
          alignItems: "center",
          justifyContent: shrink ? "center" : "flex-start",
          gap: shrink ? 0 : 1.5,
        }}
      >
        {userEmail ? (
          <>
            <Tooltip title={shrink ? userEmail : ""} placement="right" arrow>
              <Avatar
                sx={{
                  width: 32,
                  height: 32,
                  bgcolor: "primary.main",
                  color: "background.default",
                  fontSize: 14,
                }}
              >
                {userEmail.charAt(0).toUpperCase()}
              </Avatar>
            </Tooltip>
            {!shrink && (
              <>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" noWrap>
                    {userEmail}
                  </Typography>
                </Box>
                {onSignOut && (
                  <Button size="small" onClick={onSignOut}>
                    Sign out
                  </Button>
                )}
              </>
            )}
          </>
        ) : shrink ? (
          <Tooltip title="Log in" placement="right" arrow>
            <IconButton size="small" onClick={onOpenAuth} aria-label="Log in">
              <PersonAddAlt1 />
            </IconButton>
          </Tooltip>
        ) : (
          <Button
            fullWidth
            variant="outlined"
            size="small"
            onClick={onOpenAuth}
          >
            Log in
          </Button>
        )}
      </Box>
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
          width: drawerWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
            transition: "width 200ms cubic-bezier(0.22, 1, 0.36, 1)",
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
