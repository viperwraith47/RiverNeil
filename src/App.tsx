import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { discoverVideos, fetchRelated, searchVideos } from "./api/youtube";
import { AuthModal } from "./components/AuthModal";
import { ArtistPage } from "./components/ArtistPage";
import { BrowseView } from "./components/BrowseView";
import { DiscoverPanel, type DiscoverState } from "./components/DiscoverPanel";
import { HomeView } from "./components/HomeView";
import { LikedSongsView } from "./components/LikedSongsView";
import { NowPlayingDialog } from "./components/NowPlayingDialog";
import { NowPlayingBar } from "./components/NowPlayingBar";
import { PlaylistsPanel } from "./components/PlaylistsPanel";
import { PlaylistDetail } from "./components/PlaylistDetail";
import { QueueDrawer } from "./components/QueueDrawer";
import { ResultsGrid, type SearchState } from "./components/ResultsGrid";
import { SaveToPlaylistDialog } from "./components/SaveToPlaylistDialog";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { UpNextStrip } from "./components/UpNextStrip";
import { useAuth } from "./hooks/useAuth";
import { useBrowse } from "./hooks/useBrowse";
import { useCloudPlaylists } from "./hooks/useCloudPlaylists";
import { useFollowedChannels } from "./hooks/useFollowedChannels";
import { useFollowedFeed } from "./hooks/useFollowedFeed";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useLikedSongs } from "./hooks/useLikedSongs";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useMediaSession } from "./hooks/useMediaSession";
import { useRecentlyPlayed } from "./hooks/useRecentlyPlayed";
import { useRelatedVideos } from "./hooks/useRelatedVideos";
import { useYoutubePlayer } from "./hooks/useYoutubePlayer";
import {
  EMPTY_QUEUE,
  autoplayQueue,
  currentVideo,
  enqueue,
  hasNext,
  hasPrevious,
  insertNext,
  moveBack,
  moveForward,
  moveToTop,
  playNext as playNextInQueue,
  playVideo as playVideoInQueue,
  reorder,
  removeAt,
  shuffleQueue,
} from "./lib/queue";
import { mergeLocalIntoCloud } from "./lib/sync";
import type {
  Channel,
  PlayerSettings,
  Playlist,
  QueueState,
  Video,
} from "./lib/types";

const EMPTY_SEARCH: SearchState = {
  query: "",
  results: [],
  loading: false,
  error: null,
};

const EMPTY_DISCOVER: DiscoverState = {
  results: [],
  loading: false,
  error: null,
};

const DEFAULT_SETTINGS: PlayerSettings = {
  shuffle: false,
  repeat: "off",
  autoplay: true,
};

function createPlaylistId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function shuffleVideos(videos: Video[]): Video[] {
  const copy = [...videos];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function reorderItems(items: Video[], from: number, to: number): Video[] {
  if (
    from === to ||
    from < 0 ||
    from >= items.length ||
    to < 0 ||
    to >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function BrowseRoute({
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: {
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}) {
  const { category } = useParams();
  return (
    <BrowseView
      category={category ?? ""}
      onPlay={onPlay}
      onAddToQueue={onAddToQueue}
      onSaveToPlaylist={onSaveToPlaylist}
    />
  );
}

function ArtistRoute({
  onPlay,
  onPlayAll,
  onAddToQueue,
  onSaveToPlaylist,
  onToggleFollow,
  isFollowing,
  isLiked,
  onToggleLike,
}: {
  onPlay: (video: Video) => void;
  onPlayAll: (videos: Video[]) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onToggleFollow: (channel: Channel) => void;
  isFollowing: (channelId: string) => boolean;
  isLiked: (videoId: string) => boolean;
  onToggleLike: (video: Video) => void;
}) {
  const { channelId } = useParams();
  return (
    <ArtistPage
      channelId={channelId ?? ""}
      onPlay={onPlay}
      onPlayAll={onPlayAll}
      onAddToQueue={onAddToQueue}
      onSaveToPlaylist={onSaveToPlaylist}
      onToggleFollow={onToggleFollow}
      isFollowing={channelId ? isFollowing(channelId) : false}
      isLiked={isLiked}
      onToggleLike={onToggleLike}
    />
  );
}

function PlaylistRoute({
  playlists,
  onPlay,
  onShuffle,
  onDelete,
  onRename,
  onReorder,
  onRemove,
  onAddSongs,
  onRequestLogin,
  onToggleLike,
  isLiked,
  onAddToQueue,
  onSaveToPlaylist,
}: {
  playlists: Playlist[];
  onPlay: (items: Video[], startIndex?: number) => void;
  onShuffle: (items: Video[]) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => Promise<void>;
  onReorder: (id: string, from: number, to: number) => void;
  onRemove: (id: string, index: number) => void;
  onAddSongs: (id: string, videos: Video[]) => void;
  onRequestLogin: () => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
  onAddToQueue?: (video: Video) => void;
  onSaveToPlaylist?: (video: Video) => void;
}) {
  const { id } = useParams();
  const playlist = id
    ? (playlists.find((candidate) => candidate.id === id) ?? null)
    : null;
  return (
    <PlaylistDetail
      playlist={playlist}
      loading={false}
      isOwner={Boolean(playlist)}
      onPlay={onPlay}
      onShuffle={onShuffle}
      onDelete={onDelete}
      onRename={onRename}
      onReorder={onReorder}
      onRemove={onRemove}
      onAddSongs={onAddSongs}
      onRequestLogin={onRequestLogin}
      onToggleLike={onToggleLike}
      isLiked={isLiked}
      onAddToQueue={onAddToQueue}
      onSaveToPlaylist={onSaveToPlaylist}
    />
  );
}

export function AppRoutes() {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const [queue, setQueue] = useLocalStorage<QueueState>("queue", EMPTY_QUEUE);
  const [settings, setSettings] = useLocalStorage<PlayerSettings>(
    "settings",
    DEFAULT_SETTINGS,
  );
  const safeSettings = useMemo(
    () => ({ ...DEFAULT_SETTINGS, ...settings }),
    [settings],
  );
  const queueRef = useRef(queue);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  const [localPlaylists, setLocalPlaylists] = useLocalStorage<Playlist[]>(
    "playlists",
    [],
  );
  const [discover, setDiscover] = useState<DiscoverState>(EMPTY_DISCOVER);
  const [queueOpen, setQueueOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [saveTarget, setSaveTarget] = useState<Video | null>(null);
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  const browse = useBrowse();
  const [volume, setVolumeState] = useState(80);
  const restoredRef = useRef(false);
  const discoverLoadedRef = useRef(false);
  const syncedRef = useRef(false);
  const prevUserIdRef = useRef<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const auth = useAuth();
  const cloud = useCloudPlaylists(auth.user);
  const { uploadPlaylist, refresh: refreshCloud } = cloud;
  const liked = useLikedSongs(auth.user);
  const recentlyPlayed = useRecentlyPlayed(auth.user);
  const followed = useFollowedChannels(auth.user);
  const followedChannels = useMemo(
    () => followed.channels,
    [followed.channels],
  );
  const followedFeed = useFollowedFeed(followedChannels);

  const cloudActive =
    auth.configured && !!auth.user && cloud.loaded && !cloud.error;
  const playlists = cloudActive ? cloud.playlists : localPlaylists;

  const cloudPlaylistsRef = useRef<Playlist[]>([]);
  useEffect(() => {
    cloudPlaylistsRef.current = cloud.playlists;
  }, [cloud.playlists]);

  // On sign-out, backfill the local cache with the last cloud state.
  useEffect(() => {
    const previous = prevUserIdRef.current;
    prevUserIdRef.current = auth.user?.id ?? null;
    if (previous && !auth.user) {
      setLocalPlaylists(cloudPlaylistsRef.current);
    }
  }, [auth.user, setLocalPlaylists]);

  // One-time per login: upload anonymous local playlists into the cloud.
  useEffect(() => {
    if (!auth.configured || !auth.user) {
      syncedRef.current = false;
      return;
    }
    if (!cloud.loaded || cloud.loading) return;
    if (syncedRef.current) return;
    syncedRef.current = true;

    const plan = mergeLocalIntoCloud(localPlaylists, cloud.playlists);
    if (plan.toCreate.length === 0) return;

    void (async () => {
      try {
        for (const playlist of plan.toCreate) {
          await uploadPlaylist(playlist);
        }
        await refreshCloud();
      } catch {
        // Best effort — errors surface via cloud.error in the playlists panel.
      }
    })();
  }, [
    auth.configured,
    auth.user,
    cloud.loaded,
    cloud.loading,
    cloud.playlists,
    localPlaylists,
    refreshCloud,
    uploadPlaylist,
  ]);

  const {
    ready: playerReady,
    status,
    currentTime,
    duration,
    playVideo,
    cueVideo,
    togglePlay,
    seekTo,
    setVolume: setPlayerVolume,
  } = useYoutubePlayer({
    containerRef: playerContainerRef,
    onEnded: handleEnded,
    onError: handlePlayerError,
  });

  useEffect(() => {
    if (playerReady) setPlayerVolume(volume);
  }, [playerReady, setPlayerVolume, volume]);

  function handleEnded() {
    const current = queueRef.current;
    const lastVideo = currentVideo(current);
    const next = moveForward(current, safeSettings.repeat);
    const video = currentVideo(next);
    setQueue(next);
    if (video) {
      void recentlyPlayed.recordPlay(video);
      playVideo(video);
      return;
    }
    if (!safeSettings.autoplay || !lastVideo) return;
    void (async () => {
      try {
        const relatedVideos = await fetchRelated(lastVideo.id, lastVideo.title);
        const updated = autoplayQueue(queueRef.current, relatedVideos);
        if (updated === queueRef.current) return;
        setQueue(updated);
        const first = currentVideo(updated);
        if (first) {
          void recentlyPlayed.recordPlay(first);
          playVideo(first);
        }
      } catch {
        // Autoplay is best-effort — skip silently on failure.
      }
    })();
  }

  function handlePlayerError() {
    // Something went wrong with the current video — skip to the next one.
    const next = moveForward(queueRef.current, safeSettings.repeat);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }

  useEffect(() => {
    if (!playerReady || restoredRef.current) return;
    const video = currentVideo(queue);
    if (video) cueVideo(video);
    restoredRef.current = true;
  }, [cueVideo, playerReady, queue]);

  const handleSearch = useCallback(async (query: string) => {
    setSearch({ query, results: [], loading: true, error: null });
    try {
      const results = await searchVideos(query);
      setSearch({ query, results, loading: false, error: null });
    } catch (error) {
      setSearch({
        query,
        results: [],
        loading: false,
        error:
          error instanceof Error ? error.message : "Search failed. Try again.",
      });
    }
  }, []);

  useEffect(() => {
    if (location.pathname !== "/discover" || discoverLoadedRef.current) return;
    discoverLoadedRef.current = true;
    setDiscover({ results: [], loading: true, error: null });
    void discoverVideos()
      .then((results) => setDiscover({ results, loading: false, error: null }))
      .catch((error) =>
        setDiscover({
          results: [],
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Discover failed. Try again.",
        }),
      );
  }, [location.pathname]);

  const handlePlayVideo = useCallback(
    (video: Video) => {
      const next = playVideoInQueue(queue, video);
      setQueue(next);
      void recentlyPlayed.recordPlay(video);
      playVideo(video);
    },
    [playVideo, queue, recentlyPlayed, setQueue],
  );

  const handleAddToQueue = useCallback(
    (video: Video) => {
      setQueue(enqueue(queue, video));
    },
    [queue, setQueue],
  );

  const handleNext = useCallback(() => {
    const next = moveForward(queue, safeSettings.repeat);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }, [playVideo, queue, setQueue, safeSettings.repeat]);

  const handlePrevious = useCallback(() => {
    const next = moveBack(queue);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }, [playVideo, queue, setQueue]);

  const handleToggleShuffle = useCallback(() => {
    const nextShuffle = !safeSettings.shuffle;
    setSettings({ ...safeSettings, shuffle: nextShuffle });
    if (nextShuffle) setQueue(shuffleQueue(queue));
  }, [queue, setQueue, setSettings, safeSettings]);

  const handleCycleRepeat = useCallback(() => {
    const nextRepeat =
      safeSettings.repeat === "off"
        ? "all"
        : safeSettings.repeat === "all"
          ? "one"
          : "off";
    setSettings({ ...safeSettings, repeat: nextRepeat });
  }, [safeSettings, setSettings]);

  const handleToggleAutoplay = useCallback(() => {
    setSettings({ ...safeSettings, autoplay: !safeSettings.autoplay });
  }, [safeSettings, setSettings]);

  const handlePlayNextVideo = useCallback(
    (nextVideo: Video) => {
      setQueue((current) => insertNext(current, nextVideo));
    },
    [setQueue],
  );

  const handleJumpTo = useCallback(
    (index: number) => {
      const video = queue.items[index];
      if (!video) return;
      setQueue({ ...queue, currentIndex: index });
      void recentlyPlayed.recordPlay(video);
      playVideo(video);
    },
    [playVideo, queue, recentlyPlayed, setQueue],
  );

  const handleRemoveAt = useCallback(
    (index: number) => {
      setQueue(removeAt(queue, index));
    },
    [queue, setQueue],
  );

  const handleReorder = useCallback(
    (from: number, to: number) => {
      setQueue((current) => reorder(current, from, to));
    },
    [setQueue],
  );

  const handlePlayNext = useCallback(
    (index: number) => {
      setQueue((current) => playNextInQueue(current, index));
    },
    [setQueue],
  );

  const handleMoveToTop = useCallback(
    (index: number) => {
      setQueue((current) => moveToTop(current, index));
    },
    [setQueue],
  );

  const handleVolumeChange = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(100, next));
    setVolumeState(clamped);
  }, []);

  const handleCreatePlaylist = useCallback(
    async (name: string): Promise<string | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      if (cloudActive) {
        return cloud.createPlaylist(trimmed);
      }

      const playlist: Playlist = {
        id: createPlaylistId(),
        name: trimmed,
        createdAt: Date.now(),
        items: [],
      };
      setLocalPlaylists([...localPlaylists, playlist]);
      return playlist.id;
    },
    [cloudActive, cloud, localPlaylists, setLocalPlaylists],
  );

  const handleDeletePlaylist = useCallback(
    async (id: string) => {
      if (cloudActive) {
        await cloud.deletePlaylist(id);
        return;
      }
      setLocalPlaylists(
        localPlaylists.filter((playlist) => playlist.id !== id),
      );
    },
    [cloudActive, cloud, localPlaylists, setLocalPlaylists],
  );

  const handleSaveToPlaylist = useCallback(
    async (playlistId: string, video: Video) => {
      if (cloudActive) {
        await cloud.saveToPlaylist(playlistId, video);
        return;
      }
      setLocalPlaylists(
        localPlaylists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist;
          if (playlist.items.some((item) => item.id === video.id))
            return playlist;
          return { ...playlist, items: [...playlist.items, video] };
        }),
      );
    },
    [cloudActive, cloud, localPlaylists, setLocalPlaylists],
  );

  const handleRenamePlaylist = useCallback(
    async (id: string, name: string) => {
      if (cloudActive) {
        await cloud.renamePlaylist(id, name);
        return;
      }
      setLocalPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === id ? { ...playlist, name } : playlist,
        ),
      );
    },
    [cloudActive, cloud, setLocalPlaylists],
  );

  const persistPlaylistItems = useCallback(
    (id: string, items: Video[]) => {
      if (cloudActive) {
        void cloud.replacePlaylistItems(id, items).catch(() => {});
        return;
      }
      setLocalPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === id ? { ...playlist, items } : playlist,
        ),
      );
    },
    [cloudActive, cloud, setLocalPlaylists],
  );

  const handleReorderPlaylist = useCallback(
    (id: string, from: number, to: number) => {
      const target = playlists.find((playlist) => playlist.id === id);
      if (!target) return;
      persistPlaylistItems(id, reorderItems(target.items, from, to));
    },
    [persistPlaylistItems, playlists],
  );

  const handleRemovePlaylistTrack = useCallback(
    (id: string, index: number) => {
      const target = playlists.find((playlist) => playlist.id === id);
      if (!target) return;
      persistPlaylistItems(
        id,
        target.items.filter((_, itemIndex) => itemIndex !== index),
      );
    },
    [persistPlaylistItems, playlists],
  );

  const handleAddSongsToPlaylist = useCallback(
    (id: string, videos: Video[]) => {
      if (cloudActive) {
        void cloud.appendToPlaylist(id, videos).catch(() => {});
        return;
      }
      setLocalPlaylists((current) =>
        current.map((playlist) => {
          if (playlist.id !== id) return playlist;
          const fresh = videos.filter(
            (video) => !playlist.items.some((item) => item.id === video.id),
          );
          if (fresh.length === 0) return playlist;
          return { ...playlist, items: [...playlist.items, ...fresh] };
        }),
      );
    },
    [cloudActive, cloud, setLocalPlaylists],
  );

  const handlePlayPlaylist = useCallback(
    (items: Video[], startIndex = 0) => {
      if (items.length === 0) return;
      const video = items[startIndex];
      if (!video) return;
      setQueue({ items, currentIndex: startIndex });
      void recentlyPlayed.recordPlay(video);
      playVideo(video);
    },
    [playVideo, recentlyPlayed, setQueue],
  );

  const video = currentVideo(queue);
  const related = useRelatedVideos(video);

  useKeyboardShortcuts({
    onTogglePlay: togglePlay,
    onPrevious: handlePrevious,
    onNext: handleNext,
    onSeek: seekTo,
    onVolume: (delta) => handleVolumeChange(volume + delta),
    onToggleShuffle: handleToggleShuffle,
    onCycleRepeat: handleCycleRepeat,
  });

  useMediaSession({
    video,
    status,
    handlers: {
      onTogglePlay: togglePlay,
      onPrevious: handlePrevious,
      onNext: handleNext,
      onSeek: seekTo,
    },
  });

  const handleOpenArtist = useCallback(
    (channel: Channel) => {
      navigate(`/artist/${channel.id}`);
    },
    [navigate],
  );

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  return (
    <div className="app">
      <div
        ref={playerContainerRef}
        className="youtube-player-host"
        aria-hidden="true"
      />

      <Box sx={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar
          playlists={playlists}
          followedChannels={followed.channels}
          onCreatePlaylist={handleCreatePlaylist}
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
        />

        <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
          <TopBar
            userEmail={auth.user?.email ?? null}
            onSignOut={() => void auth.signOut()}
            onOpenAuth={() => setAuthOpen(true)}
            onSearch={handleSearch}
            onSelectArtist={handleOpenArtist}
            initialQuery={search.query}
            onOpenNav={() => setMobileNavOpen(true)}
          />

          <Box
            sx={{
              px: { xs: 2, sm: 3 },
              pt: { xs: 2, sm: 4 },
              pb: "104px",
              maxWidth: 1240,
              mx: "auto",
            }}
          >
            <Routes>
              <Route
                path="/"
                element={
                  <HomeView
                    rows={browse.rows}
                    loading={browse.loading}
                    errors={browse.errors}
                    onRetry={browse.retry}
                    onPlay={handlePlayVideo}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                    onSeeAll={(category) => navigate(`/browse/${category}`)}
                    recentVideos={recentlyPlayed.recents}
                    recentLoading={recentlyPlayed.loading}
                    followedVideos={followedFeed.videos}
                    followedLoading={followedFeed.loading}
                    followedError={followedFeed.error}
                    onRefreshFollowed={followedFeed.refresh}
                  />
                }
              />
              <Route
                path="/search"
                element={
                  <ResultsGrid
                    search={search}
                    onPlay={handlePlayVideo}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                  />
                }
              />
              <Route
                path="/discover"
                element={
                  <DiscoverPanel
                    discover={discover}
                    onPlay={handlePlayVideo}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                  />
                }
              />
              <Route
                path="/browse/:category"
                element={
                  <BrowseRoute
                    onPlay={handlePlayVideo}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                  />
                }
              />
              <Route
                path="/artist/:channelId"
                element={
                  <ArtistRoute
                    onPlay={handlePlayVideo}
                    onPlayAll={handlePlayPlaylist}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                    onToggleFollow={(channel) =>
                      void followed.toggleFollow(channel)
                    }
                    isFollowing={followed.isFollowing}
                    isLiked={liked.isLiked}
                    onToggleLike={liked.toggleLiked}
                  />
                }
              />
              <Route
                path="/playlists"
                element={
                  <PlaylistsPanel
                    playlists={playlists}
                    onPlay={handlePlayPlaylist}
                    onDelete={handleDeletePlaylist}
                    onCreate={handleCreatePlaylist}
                    cloudSynced={cloudActive}
                    cloudError={cloudActive ? null : cloud.error}
                  />
                }
              />
              <Route
                path="/liked"
                element={
                  <LikedSongsView
                    videos={liked.likedSongs}
                    loading={liked.loading}
                    error={liked.error}
                    onPlay={handlePlayPlaylist}
                    onShuffle={(videos) =>
                      handlePlayPlaylist(shuffleVideos(videos))
                    }
                    onRemove={(video) => void liked.toggleLiked(video)}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                  />
                }
              />
              <Route
                path="/playlist/:id"
                element={
                  <PlaylistRoute
                    playlists={playlists}
                    onPlay={handlePlayPlaylist}
                    onShuffle={(videos) =>
                      handlePlayPlaylist(shuffleVideos(videos))
                    }
                    onDelete={handleDeletePlaylist}
                    onRename={handleRenamePlaylist}
                    onReorder={handleReorderPlaylist}
                    onRemove={handleRemovePlaylistTrack}
                    onAddSongs={handleAddSongsToPlaylist}
                    onRequestLogin={() => setAuthOpen(true)}
                    onToggleLike={liked.toggleLiked}
                    isLiked={liked.isLiked}
                    onAddToQueue={handleAddToQueue}
                    onSaveToPlaylist={setSaveTarget}
                  />
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Box>
        </Box>
      </Box>

      <NowPlayingBar
        video={video}
        status={status}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        hasPrevious={hasPrevious(queue)}
        hasNext={hasNext(queue)}
        shuffle={safeSettings.shuffle}
        repeat={safeSettings.repeat}
        onTogglePlay={togglePlay}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onSeek={seekTo}
        onVolume={handleVolumeChange}
        onOpenQueue={() => setQueueOpen(true)}
        onOpenNowPlaying={() => setNowPlayingOpen(true)}
        liked={video ? liked.isLiked(video.id) : false}
        onToggleLike={video ? liked.toggleLiked : undefined}
      />

      <UpNextStrip
        videos={related.videos}
        onPlayNext={handlePlayNextVideo}
        onAddToQueue={handleAddToQueue}
      />

      <QueueDrawer
        open={queueOpen}
        queue={queue}
        onClose={() => setQueueOpen(false)}
        onJumpTo={handleJumpTo}
        onRemove={handleRemoveAt}
        onClear={() => setQueue(EMPTY_QUEUE)}
        onReorder={handleReorder}
        onPlayNext={handlePlayNext}
        onMoveToTop={handleMoveToTop}
        onToggleLike={liked.toggleLiked}
        isLiked={liked.isLiked}
      />

      <NowPlayingDialog
        open={nowPlayingOpen}
        onClose={() => setNowPlayingOpen(false)}
        video={video}
        status={status}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        shuffle={safeSettings.shuffle}
        repeat={safeSettings.repeat}
        queue={queue}
        onTogglePlay={togglePlay}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onSeek={seekTo}
        onVolume={handleVolumeChange}
        onOpenQueue={() => {
          setNowPlayingOpen(false);
          setQueueOpen(true);
        }}
        onJumpTo={handleJumpTo}
        onRemove={handleRemoveAt}
        onReorder={handleReorder}
        onPlayNext={handlePlayNext}
        onMoveToTop={handleMoveToTop}
        relatedVideos={related.videos}
        relatedLoading={related.loading}
        autoplay={safeSettings.autoplay}
        onToggleAutoplay={handleToggleAutoplay}
        onPlayNextVideo={handlePlayNextVideo}
        onAddToQueue={handleAddToQueue}
        onToggleLike={liked.toggleLiked}
        isLiked={liked.isLiked}
      />

      <SaveToPlaylistDialog
        target={saveTarget}
        playlists={playlists}
        onClose={() => setSaveTarget(null)}
        onCreatePlaylist={handleCreatePlaylist}
        onSaveToPlaylist={handleSaveToPlaylist}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        userEmail={auth.user?.email ?? null}
        configured={auth.configured}
        requestOtp={auth.requestOtp}
        verifyOtp={auth.verifyOtp}
        signInWithGoogle={auth.signInWithGoogle}
        signOut={auth.signOut}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
