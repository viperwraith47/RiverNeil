interface PlayingIndicatorProps {
  playing?: boolean;
}

export function PlayingIndicator({ playing = true }: PlayingIndicatorProps) {
  return (
    <span className={`eq ${playing ? "eq--playing" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
