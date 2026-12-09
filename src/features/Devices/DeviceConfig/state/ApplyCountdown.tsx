import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { deviceConfigMessages as msg } from "./deviceConfigMessages";
import { formatRemaining } from "./formatRemaining";

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

interface ApplyCountdownProps {
  lastSeenAt: string | null;
  nextPollAt: string;
  pollIntervalSeconds: number;
}

/**
 * Time left until the device contacts SEMS next and applies the activated config: the server's next_poll_at, which is
 * the last contact of the device plus its interval. The bar shows how much of that interval has passed. When the time
 * is up and the device didn't apply yet it just waits (polling continues); it never turns into an error.
 */
export default function ApplyCountdown({ lastSeenAt, nextPollAt, pollIntervalSeconds }: ApplyCountdownProps) {
  const now = useNow(1000);
  const nextPoll = new Date(nextPollAt).getTime();
  const remainingMs = nextPoll - now;
  const totalMs = Math.max(pollIntervalSeconds, 1) * 1000;
  const start = lastSeenAt ? new Date(lastSeenAt).getTime() : nextPoll - totalMs;
  const progress = Math.min(100, Math.max(0, ((now - start) / totalMs) * 100));
  const expired = remainingMs <= 0;
  const label = expired ? msg.countdown.waiting : msg.countdown.label(formatRemaining(remainingMs));

  return (
    <div className="space-y-1.5">
      <p className="text-sm">{label}</p>
      <Progress value={expired ? 100 : progress} aria-label={label} className="h-1.5 bg-blue-200" />
    </div>
  );
}
