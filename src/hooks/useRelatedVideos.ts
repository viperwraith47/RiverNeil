import { useEffect, useState } from "react";
import { fetchRelated } from "../api/youtube";
import type { Video } from "../lib/types";

export interface RelatedVideosState {
  videos: Video[];
  loading: boolean;
}

const EMPTY_RELATED: RelatedVideosState = { videos: [], loading: false };

export function useRelatedVideos(video: Video | null): RelatedVideosState {
  const [state, setState] = useState<RelatedVideosState>(EMPTY_RELATED);

  useEffect(() => {
    if (!video) {
      setState(EMPTY_RELATED);
      return;
    }

    let cancelled = false;
    setState({ videos: [], loading: true });
    void fetchRelated(video.id, video.title)
      .then((videos) => {
        if (!cancelled) setState({ videos, loading: false });
      })
      .catch(() => {
        // Related suggestions are best-effort — fail silently.
        if (!cancelled) setState(EMPTY_RELATED);
      });

    return () => {
      cancelled = true;
    };
  }, [video]);

  return state;
}
