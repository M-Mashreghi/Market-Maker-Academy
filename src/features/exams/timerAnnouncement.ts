/**
 * Screen-reader announcements for a countdown (TASK-5.3.5). A timer that is
 * read out every second is unusable, so only these moments are announced:
 * each whole minute, 30 seconds, 10 seconds, and time up. Pure: the caller
 * passes the previous and current remaining whole seconds.
 */
export function timerAnnouncement(
  previousSeconds: number,
  remainingSeconds: number,
): string | null {
  if (
    !Number.isFinite(previousSeconds) ||
    !Number.isFinite(remainingSeconds) ||
    remainingSeconds >= previousSeconds
  )
    return null;
  const crossed = (mark: number) =>
    previousSeconds > mark && remainingSeconds <= mark;
  if (crossed(0)) return "Time is up.";
  if (crossed(10)) return "10 seconds left.";
  if (crossed(30)) return "30 seconds left.";
  // The whole minute at or just above the remaining time.
  const minuteMark = Math.ceil(remainingSeconds / 60) * 60;
  if (minuteMark >= 60 && crossed(minuteMark)) {
    const minutes = minuteMark / 60;
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} left.`;
  }
  return null;
}

/** "m:ss" for a visible clock. */
export function clockText(remainingSeconds: number): string {
  const s = Math.max(0, Math.ceil(remainingSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
