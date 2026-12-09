import { useState } from "react";
import { DragIndicator, MoreHoriz } from "@mui/icons-material";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import BookmarkAddRounded from "@mui/icons-material/BookmarkAddRounded";
import QueueMusicRounded from "@mui/icons-material/QueueMusicRounded";
import { formatDuration } from "../lib/format";
import type { Video } from "../lib/types";
import { HeartButton } from "./HeartButton";
import { PlayingIndicator } from "./PlayingIndicator";

interface TrackListProps {
  videos: Video[];
  currentIndex?: number;
  showIndex?: boolean;
  onPlay: (index: number) => void;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
  onAddToQueue?: (video: Video) => void;
  onSaveToPlaylist?: (video: Video) => void;
}

interface SortableTrackProps {
  video: Video;
  index: number;
  showIndex: boolean;
  isCurrent: boolean;
  onPlay: (index: number) => void;
  onRemove: (index: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
  onAddToQueue?: (video: Video) => void;
  onSaveToPlaylist?: (video: Video) => void;
}

function SortableTrack({
  video,
  index,
  showIndex,
  isCurrent,
  onPlay,
  onRemove,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
  onAddToQueue,
  onSaveToPlaylist,
}: SortableTrackProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: video.id });
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const liked = isLiked?.(video.id) ?? false;

  return (
    <ListItem
      ref={setNodeRef}
      style={style}
      disablePadding
      sx={{
        borderRadius: 1,
        "&:hover": {
          bgcolor: isCurrent ? "rgba(224, 154, 62, 0.22)" : "action.hover",
        },
        ...(isCurrent ? { bgcolor: "action.selected" } : {}),
      }}
      secondaryAction={
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            "& .MuiIconButton-root": {
              borderRadius: "6px",
              "&:hover": {
                bgcolor: "action.hover",
              },
            },
          }}
        >
          {onAddToQueue && (
            <Tooltip title="Add to queue">
              <IconButton
                size="small"
                aria-label="Add to queue"
                onClick={() => onAddToQueue(video)}
              >
                <QueueMusicRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {onSaveToPlaylist && (
            <Tooltip title="Save to playlist">
              <IconButton
                size="small"
                aria-label="Save to playlist"
                onClick={() => onSaveToPlaylist(video)}
              >
                <BookmarkAddRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {onToggleLike && (
            <HeartButton video={video} liked={liked} onToggle={onToggleLike} />
          )}
          <IconButton
            size="small"
            onClick={(event) => setMenuAnchor(event.currentTarget)}
            aria-label={`More actions for ${video.title}`}
          >
            <MoreHoriz fontSize="small" />
          </IconButton>
        </Box>
      }
    >
      <IconButton
        {...attributes}
        {...listeners}
        size="small"
        aria-label={`Drag ${video.title} to reorder`}
        sx={{
          cursor: "grab",
          touchAction: "none",
          color: "text.secondary",
          ml: 0.5,
          "&:hover": {
            bgcolor: "action.hover",
            color: "text.primary",
          },
        }}
      >
        <DragIndicator fontSize="small" />
      </IconButton>
      {showIndex && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            width: 24,
            textAlign: "center",
            flexShrink: 0,
            display: { xs: "none", sm: "block" },
          }}
        >
          {index + 1}
        </Typography>
      )}
      <IconButton onClick={() => onPlay(index)} sx={{ p: 1 }}>
        <Avatar
          src={video.thumbnail}
          alt=""
          variant="rounded"
          sx={{ width: 40, height: 40, borderRadius: "6px" }}
        />
      </IconButton>
      <ListItemText
        primary={video.title}
        secondary={video.channel}
        slotProps={{
          primary: { variant: "body2", noWrap: true },
          secondary: { variant: "caption", noWrap: true },
        }}
        sx={{ minWidth: 0 }}
      />
      {typeof video.duration === "number" && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ flexShrink: 0, mr: 1, display: { xs: "none", sm: "block" } }}
        >
          {formatDuration(video.duration)}
        </Typography>
      )}
      {isCurrent && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            pr: 1,
          }}
        >
          <PlayingIndicator />
          <Typography
            variant="caption"
            color="primary"
            sx={{ whiteSpace: "nowrap" }}
          >
            Now playing
          </Typography>
        </Box>
      )}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
      >
        <MenuItem
          onClick={() => {
            onPlayNext(index);
            setMenuAnchor(null);
          }}
        >
          Play next
        </MenuItem>
        <MenuItem
          onClick={() => {
            onMoveToTop(index);
            setMenuAnchor(null);
          }}
        >
          Move to top
        </MenuItem>
        <MenuItem
          onClick={() => {
            onRemove(index);
            setMenuAnchor(null);
          }}
        >
          Remove
        </MenuItem>
      </Menu>
    </ListItem>
  );
}

export function TrackList({
  videos,
  currentIndex = -1,
  showIndex = false,
  onPlay,
  onRemove,
  onReorder,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
  onAddToQueue,
  onSaveToPlaylist,
}: TrackListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = videos.findIndex((item) => item.id === active.id);
    const to = videos.findIndex((item) => item.id === over.id);
    if (from >= 0 && to >= 0) onReorder(from, to);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={videos.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <List disablePadding>
          {videos.map((video, index) => (
            <SortableTrack
              key={video.id}
              video={video}
              index={index}
              showIndex={showIndex}
              isCurrent={index === currentIndex}
              onPlay={onPlay}
              onRemove={onRemove}
              onPlayNext={onPlayNext}
              onMoveToTop={onMoveToTop}
              onToggleLike={onToggleLike}
              isLiked={isLiked}
              onAddToQueue={onAddToQueue}
              onSaveToPlaylist={onSaveToPlaylist}
            />
          ))}
        </List>
      </SortableContext>
    </DndContext>
  );
}
