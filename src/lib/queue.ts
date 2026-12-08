import type { QueueMode, QueueState, Video } from "./types";

export const EMPTY_QUEUE: QueueState = { items: [], currentIndex: -1 };

export function currentVideo(state: QueueState): Video | null {
  if (state.currentIndex < 0 || state.currentIndex >= state.items.length)
    return null;
  return state.items[state.currentIndex];
}

export function playVideo(state: QueueState, video: Video): QueueState {
  const existing = state.items.findIndex((item) => item.id === video.id);
  if (existing >= 0) {
    return { ...state, currentIndex: existing };
  }
  return { items: [...state.items, video], currentIndex: state.items.length };
}

export function enqueue(state: QueueState, video: Video): QueueState {
  if (state.items.some((item) => item.id === video.id)) return state;
  return { ...state, items: [...state.items, video] };
}

export function enqueueMany(state: QueueState, videos: Video[]): QueueState {
  const fresh = videos.filter(
    (video) => !state.items.some((item) => item.id === video.id),
  );
  if (fresh.length === 0) return state;
  return { ...state, items: [...state.items, ...fresh] };
}

export function insertNext(state: QueueState, video: Video): QueueState {
  if (state.items.some((item) => item.id === video.id)) return state;
  const position =
    state.currentIndex >= 0 ? state.currentIndex + 1 : state.items.length;
  const items = [...state.items];
  items.splice(position, 0, video);
  const currentIndex =
    state.currentIndex >= 0 && state.currentIndex >= position
      ? state.currentIndex + 1
      : state.currentIndex;
  return { items, currentIndex };
}

export function autoplayQueue(state: QueueState, videos: Video[]): QueueState {
  if (state.currentIndex !== -1 || videos.length === 0) return state;
  const next = enqueueMany(state, videos);
  if (next.items.length === state.items.length) return state;
  return { ...next, currentIndex: state.items.length };
}

export function moveForward(state: QueueState, repeat: QueueMode): QueueState {
  const { items, currentIndex } = state;
  if (items.length === 0) return state;
  if (repeat === "one") return state;
  if (currentIndex < 0) return { ...state, currentIndex: 0 };
  if (repeat === "all") {
    return { ...state, currentIndex: (currentIndex + 1) % items.length };
  }
  if (currentIndex >= items.length - 1) {
    return { ...state, currentIndex: -1 };
  }
  return { ...state, currentIndex: currentIndex + 1 };
}

export function moveBack(state: QueueState): QueueState {
  const { items, currentIndex } = state;
  if (items.length === 0) return state;
  if (currentIndex <= 0) {
    return { ...state, currentIndex: items.length - 1 };
  }
  return { ...state, currentIndex: currentIndex - 1 };
}

export function removeAt(state: QueueState, index: number): QueueState {
  if (index < 0 || index >= state.items.length) return state;
  const items = state.items.filter((_, i) => i !== index);
  if (items.length === 0) return EMPTY_QUEUE;
  let currentIndex = state.currentIndex;
  if (index === currentIndex) {
    currentIndex = Math.min(index, items.length - 1);
  } else if (index < currentIndex) {
    currentIndex -= 1;
  }
  return { items, currentIndex };
}

export function shuffleQueue(state: QueueState): QueueState {
  if (state.items.length <= 1) return state;
  const currentId =
    state.currentIndex >= 0 ? state.items[state.currentIndex].id : null;
  const shuffled = [...state.items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const currentIndex = currentId
    ? shuffled.findIndex((item) => item.id === currentId)
    : -1;
  return { items: shuffled, currentIndex };
}

export function hasPrevious(state: QueueState): boolean {
  return state.currentIndex > 0 && state.items.length > 1;
}

export function hasNext(state: QueueState): boolean {
  return state.currentIndex >= 0 && state.currentIndex < state.items.length - 1;
}

export function reorder(
  state: QueueState,
  from: number,
  to: number,
): QueueState {
  if (from === to) return state;
  if (from < 0 || from >= state.items.length) return state;
  if (to < 0 || to >= state.items.length) return state;
  const items = [...state.items];
  const [moved] = items.splice(from, 1);
  items.splice(to, 0, moved);
  let currentIndex = state.currentIndex;
  if (from === currentIndex) {
    currentIndex = to;
  } else if (from < currentIndex && to >= currentIndex) {
    currentIndex -= 1;
  } else if (from > currentIndex && to <= currentIndex) {
    currentIndex += 1;
  }
  return { items, currentIndex };
}

export function moveToTop(state: QueueState, index: number): QueueState {
  return reorder(state, index, 0);
}

export function playNext(state: QueueState, index: number): QueueState {
  const position =
    state.currentIndex >= 0 ? state.currentIndex + 1 : state.items.length - 1;
  return reorder(state, index, position);
}
