import { KeyboardArrowRight } from "@mui/icons-material";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { BROWSE_CATEGORIES } from "../lib/browse";
import type { BrowseRow, Video } from "../lib/types";
import { RecentlyPlayedRow } from "./RecentlyPlayedRow";
import { VideoCard } from "./VideoCard";

interface HomeViewProps {
  rows: BrowseRow[];
  loading: boolean;
  errors: Record<string, string>;
  onRetry: () => void;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onSeeAll: (category: string) => void;
  recentVideos?: Video[];
  recentLoading?: boolean;
  followedVideos?: Video[];
  followedLoading?: boolean;
  followedError?: string | null;
  onRefreshFollowed?: () => void;
}

function RowHeading({
  title,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
}) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        mb: 1,
      }}
    >
      <Typography variant="h6">{title}</Typography>
      {onSeeAll && (
        <Button
          size="small"
          endIcon={<KeyboardArrowRight />}
          onClick={onSeeAll}
          sx={{
            color: "text.secondary",
            "&:hover": {
              bgcolor: "action.hover",
              color: "text.primary",
            },
          }}
        >
          See all
        </Button>
      )}
    </Box>
  );
}

function SkeletonCard() {
  return (
    <Box data-testid="browse-skeleton" sx={{ width: 220, flexShrink: 0 }}>
      <Skeleton
        variant="rounded"
        sx={{ aspectRatio: "16 / 9", borderRadius: "14px" }}
      />
      <Skeleton variant="text" sx={{ mt: 1 }} />
      <Skeleton variant="text" width="60%" />
    </Box>
  );
}

export function HomeView({
  rows,
  loading,
  errors,
  onRetry,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
  onSeeAll,
  recentVideos = [],
  recentLoading = false,
  followedVideos = [],
  followedLoading = false,
  followedError = null,
  onRefreshFollowed,
}: HomeViewProps) {
  return (
    <Box>
      <RecentlyPlayedRow
        videos={recentVideos}
        loading={recentLoading}
        onPlay={onPlay}
        onAddToQueue={onAddToQueue}
        onSaveToPlaylist={onSaveToPlaylist}
        title="For you"
        cardWidth={260}
      />

      {(followedVideos.length > 0 || followedLoading || followedError) && (
        <Box data-testid="followed-artists-row" sx={{ mb: 4 }}>
          <RowHeading title="New from artists you follow" />
          {followedLoading ? (
            <Box sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 1 }}>
              {Array.from({ length: 6 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </Box>
          ) : followedError ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="body2" color="error">
                {followedError}
              </Typography>
              {onRefreshFollowed && (
                <Button size="small" onClick={onRefreshFollowed}>
                  Retry
                </Button>
              )}
            </Box>
          ) : followedVideos.length > 0 ? (
            <Box sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 1 }}>
              {followedVideos.map((video) => (
                <Box key={video.id} sx={{ width: 200, flexShrink: 0 }}>
                  <VideoCard
                    video={video}
                    onPlay={onPlay}
                    onAddToQueue={onAddToQueue}
                    onSaveToPlaylist={onSaveToPlaylist}
                  />
                </Box>
              ))}
            </Box>
          ) : null}
        </Box>
      )}

      {BROWSE_CATEGORIES.map((category) => {
        const row = rows.find(
          (candidate) => candidate.category === category.slug,
        );
        const error = errors[category.slug];

        return (
          <Box key={category.slug} sx={{ mb: 4 }}>
            <RowHeading
              title={category.title}
              onSeeAll={() => onSeeAll(category.slug)}
            />

            {loading ? (
              <Box
                sx={{
                  display: "flex",
                  gap: 2,
                  overflowX: "auto",
                  pb: 1,
                }}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <SkeletonCard key={index} />
                ))}
              </Box>
            ) : error ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography variant="body2" color="error">
                  {error}
                </Typography>
                <Button size="small" onClick={onRetry}>
                  Retry
                </Button>
              </Box>
            ) : row && row.videos.length > 0 ? (
              <Box
                sx={{
                  display: "flex",
                  gap: 2,
                  overflowX: "auto",
                  pb: 1,
                }}
              >
                {row.videos.map((video) => (
                  <Box key={video.id} sx={{ width: 220, flexShrink: 0 }}>
                    <VideoCard
                      video={video}
                      onPlay={onPlay}
                      onAddToQueue={onAddToQueue}
                      onSaveToPlaylist={onSaveToPlaylist}
                    />
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Nothing here yet.
              </Typography>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
