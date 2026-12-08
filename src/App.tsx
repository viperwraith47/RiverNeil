import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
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
import { NowPlayingDialog } from "./components/NowPlayingDialog";
import { NowPlayingBar } from "./components/NowPlayingBar";
import { PlaylistsPanel } from "./components/PlaylistsPanel";
import { QueueDrawer } from "./components/QueueDrawer";
import { ResultsGrid, type SearchState } from "./components/ResultsGrid";
import { SaveToPlaylistDialog } from "./components/SaveToPlaylistDialog";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { UpNextStrip } from "./components/UpNextStrip";
import { useAuth } from "./hooks/useAuth";
import { useBrowse } from "./hooks/useBrowse";
import { useCloudPlaylists } from "./hooks/useCloudPlaylists";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useMediaSession } from "./hooks/useMediaSession";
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

function FeatureStub({ title, note }: { title: string; note: string }) {
  return (
    <Box sx={{ textAlign: "center", py: 12 }}>
      <Typography variant="h5">{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {note}
      </Typography>
    </Box>
  );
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
}: {
  onPlay: (video: Video) => void;
  onPlayAll: (videos: Video[]) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}) {
  const { channelId } = useParams();
  return (
    <ArtistPage
      channelId={channelId ?? ""}
      onPlay={onPlay}
      onPlayAll={onPlayAll}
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
      playVideo(video);
      return;
    }
    if (!safeSettings.autoplay || !lastVideo) return;
    void (async () => {
      try {
        const relatedVideos = await fetchRelated(lastVideo.id);
        const updated = autoplayQueue(queueRef.current, relatedVideos);
        if (updated === queueRef.current) return;
        setQueue(updated);
        const first = currentVideo(updated);
        if (first) playVideo(first);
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
      playVideo(video);
    },
    [playVideo, queue, setQueue],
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
      playVideo(video);
    },
    [playVideo, queue, setQueue],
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

  const handlePlayPlaylist = useCallback(
    (items: Video[], startIndex = 0) => {
      if (items.length === 0) return;
      const video = items[startIndex];
      if (!video) return;
      setQueue({ items, currentIndex: startIndex });
      playVideo(video);
    },
    [playVideo, setQueue],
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
                  <FeatureStub
                    title="Liked Songs"
                    note="Coming with F12 — heart any track to build your library."
                  />
                }
              />
              <Route
                path="/playlist/:id"
                element={
                  <FeatureStub
                    title="Playlist"
                    note="Playlist pages arrive with F14."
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
