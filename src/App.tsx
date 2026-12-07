import { useCallback, useEffect, useRef, useState } from "react";
import {
  Compass,
  Database,
  ListMusic,
  LogIn,
  Music2,
  Search as SearchIcon,
} from "lucide-react";
import { discoverVideos, isDemoMode, searchVideos } from "./api/youtube";
import { AuthModal } from "./components/AuthModal";
import { DiscoverPanel, type DiscoverState } from "./components/DiscoverPanel";
import { NowPlayingBar } from "./components/NowPlayingBar";
import { PlaylistsPanel } from "./components/PlaylistsPanel";
import { QueueDrawer } from "./components/QueueDrawer";
import { ResultsGrid, type SearchState } from "./components/ResultsGrid";
import { SaveToPlaylistDialog } from "./components/SaveToPlaylistDialog";
import { SearchBar } from "./components/SearchBar";
import { useAuth } from "./hooks/useAuth";
import { useCloudPlaylists } from "./hooks/useCloudPlaylists";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useYoutubePlayer } from "./hooks/useYoutubePlayer";
import {
  EMPTY_QUEUE,
  currentVideo,
  enqueue,
  hasNext,
  hasPrevious,
  moveBack,
  moveForward,
  playVideo as playVideoInQueue,
  removeAt,
  shuffleQueue,
} from "./lib/queue";
import { mergeLocalIntoCloud } from "./lib/sync";
import type { PlayerSettings, Playlist, QueueState, Video } from "./lib/types";

type View = "search" | "discover" | "playlists";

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

function createPlaylistId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const [queue, setQueue] = useLocalStorage<QueueState>("queue", EMPTY_QUEUE);
  const [settings, setSettings] = useLocalStorage<PlayerSettings>("settings", {
    shuffle: false,
    repeat: "off",
  });
  const [localPlaylists, setLocalPlaylists] = useLocalStorage<Playlist[]>(
    "playlists",
    [],
  );
  const [view, setView] = useState<View>("search");
  const [discover, setDiscover] = useState<DiscoverState>(EMPTY_DISCOVER);
  const [queueOpen, setQueueOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [saveTarget, setSaveTarget] = useState<Video | null>(null);
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  const restoredRef = useRef(false);
  const discoverLoadedRef = useRef(false);
  const syncedRef = useRef(false);
  const prevUserIdRef = useRef<string | null>(null);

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
    setVolume,
  } = useYoutubePlayer({
    containerRef: playerContainerRef,
    onEnded: handleEnded,
    onError: handlePlayerError,
  });

  function handleEnded() {
    const next = moveForward(queue, settings.repeat);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }

  function handlePlayerError() {
    // Something went wrong with the current video — skip to the next one.
    const next = moveForward(queue, settings.repeat);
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
    if (view !== "discover" || discoverLoadedRef.current) return;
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
  }, [view]);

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
    const next = moveForward(queue, settings.repeat);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }, [playVideo, queue, setQueue, settings.repeat]);

  const handlePrevious = useCallback(() => {
    const next = moveBack(queue);
    const video = currentVideo(next);
    setQueue(next);
    if (video) playVideo(video);
  }, [playVideo, queue, setQueue]);

  const handleToggleShuffle = useCallback(() => {
    const nextShuffle = !settings.shuffle;
    setSettings({ ...settings, shuffle: nextShuffle });
    if (nextShuffle) setQueue(shuffleQueue(queue));
  }, [queue, setQueue, setSettings, settings]);

  const handleCycleRepeat = useCallback(() => {
    const nextRepeat =
      settings.repeat === "off"
        ? "all"
        : settings.repeat === "all"
          ? "one"
          : "off";
    setSettings({ ...settings, repeat: nextRepeat });
  }, [setSettings, settings]);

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
  const userInitial = auth.user?.email?.charAt(0).toUpperCase() ?? "";

  return (
    <div className="app">
      <div
        ref={playerContainerRef}
        className="youtube-player-host"
        aria-hidden="true"
      />

      <header className="app__header">
        <div className="brand">
          <span className="brand__mark">
            <Music2 size={20} />
          </span>
          <span className="brand__name">RiverNeil</span>
        </div>
        <div className="app__search">
          <SearchBar onSearch={handleSearch} initialQuery={search.query} />
        </div>
        {isDemoMode && (
          <span
            className="demo-badge"
            title="No API key configured — searching the built-in demo catalog"
          >
            <Database size={12} /> demo mode
          </span>
        )}
        <nav className="tabs" aria-label="Primary">
          <button
            type="button"
            className={`tab ${view === "search" ? "tab--active" : ""}`}
            onClick={() => setView("search")}
          >
            <SearchIcon size={16} /> Search
          </button>
          <button
            type="button"
            className={`tab ${view === "discover" ? "tab--active" : ""}`}
            onClick={() => setView("discover")}
          >
            <Compass size={16} /> Discover
          </button>
          <button
            type="button"
            className={`tab ${view === "playlists" ? "tab--active" : ""}`}
            onClick={() => setView("playlists")}
          >
            <ListMusic size={16} /> Playlists
          </button>
          <button
            type="button"
            className={`tab ${auth.user ? "tab--active" : ""}`}
            onClick={() => setAuthOpen(true)}
          >
            {auth.user ? (
              <span className="user-chip">
                <span className="user-chip__dot">{userInitial}</span>
                <span className="user-chip__email">{auth.user.email}</span>
              </span>
            ) : (
              <>
                <LogIn size={16} /> Log in
              </>
            )}
          </button>
        </nav>
      </header>

      <main className="app__main">
        {view === "search" ? (
          <ResultsGrid
            search={search}
            onPlay={handlePlayVideo}
            onAddToQueue={handleAddToQueue}
            onSaveToPlaylist={setSaveTarget}
          />
        ) : view === "discover" ? (
          <DiscoverPanel
            discover={discover}
            onPlay={handlePlayVideo}
            onAddToQueue={handleAddToQueue}
            onSaveToPlaylist={setSaveTarget}
          />
        ) : (
          <PlaylistsPanel
            playlists={playlists}
            onPlay={handlePlayPlaylist}
            onDelete={handleDeletePlaylist}
            onCreate={handleCreatePlaylist}
            cloudSynced={cloudActive}
            cloudError={cloudActive ? null : cloud.error}
          />
        )}
      </main>

      <NowPlayingBar
        video={video}
        status={status}
        currentTime={currentTime}
        duration={duration}
        hasPrevious={hasPrevious(queue)}
        hasNext={hasNext(queue)}
        shuffle={settings.shuffle}
        repeat={settings.repeat}
        onTogglePlay={togglePlay}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onSeek={seekTo}
        onVolume={setVolume}
        onOpenQueue={() => setQueueOpen(true)}
      />

      <QueueDrawer
        open={queueOpen}
        queue={queue}
        onClose={() => setQueueOpen(false)}
        onJumpTo={handleJumpTo}
        onRemove={handleRemoveAt}
        onClear={() => setQueue(EMPTY_QUEUE)}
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
