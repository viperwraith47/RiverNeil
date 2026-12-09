import { Delete, DragIndicator, MoreHoriz } from "@mui/icons-material";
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
import Typography from "@mui/material/Typography";
import { useState } from "react";
import type { QueueState, Video } from "../lib/types";
import { HeartButton } from "./HeartButton";
import { PlayingIndicator } from "./PlayingIndicator";

interface QueueListProps {
  queue: QueueState;
  onJumpTo: (index: number) => void;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
}

interface SortableQueueItemProps {
  video: Video;
  index: number;
  isCurrent: boolean;
  onJumpTo: (index: number) => void;
  onRemove: (index: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
}

function SortableQueueItem({
  video,
  index,
  isCurrent,
  onJumpTo,
  onRemove,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
}: SortableQueueItemProps) {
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
        bgcolor: isCurrent ? "action.selected" : "transparent",
        borderLeft: isCurrent ? 2 : 0,
        borderColor: "primary.main",
        pr: isCurrent ? 15 : 1,
        transition:
          "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms cubic-bezier(0.22, 1, 0.36, 1)",
        "&:hover": {
          bgcolor: isCurrent ? "action.selected" : "action.hover",
        },
      }}
      secondaryAction={
        <>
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
          <IconButton
            size="small"
            onClick={() => onRemove(index)}
            aria-label={`Remove ${video.title} from queue`}
          >
            <Delete fontSize="small" />
          </IconButton>
        </>
      }
    >
      <IconButton
        {...attributes}
        {...listeners}
        size="small"
        aria-label={`Drag ${video.title} to reorder`}
        sx={{ cursor: "grab", ml: 0.5 }}
      >
        <DragIndicator fontSize="small" />
      </IconButton>
      <IconButton onClick={() => onJumpTo(index)} sx={{ p: 1 }}>
        <Avatar
          src={video.thumbnail}
          alt=""
          variant="rounded"
          sx={{ width: 40, height: 40, borderRadius: 1 }}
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
            sx={{ whiteSpace: "nowrap", maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis" }}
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
          Remove from queue
        </MenuItem>
      </Menu>
    </ListItem>
  );
}

export function QueueList({
  queue,
  onJumpTo,
  onRemove,
  onReorder,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
}: QueueListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = queue.items.findIndex((item) => item.id === active.id);
    const to = queue.items.findIndex((item) => item.id === over.id);
    if (from >= 0 && to >= 0) onReorder(from, to);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={queue.items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <List disablePadding>
          {queue.items.map((video, index) => (
            <SortableQueueItem
              key={video.id}
              video={video}
              index={index}
              isCurrent={index === queue.currentIndex}
              onJumpTo={onJumpTo}
              onRemove={onRemove}
              onPlayNext={onPlayNext}
              onMoveToTop={onMoveToTop}
              onToggleLike={onToggleLike}
              isLiked={isLiked}
            />
          ))}
        </List>
      </SortableContext>
    </DndContext>
  );
}
