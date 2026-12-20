import { useState, useEffect, useRef, useMemo } from "react";

export function useTimer(durationMinutes, onExpire) {
  const initialSeconds = (Number(durationMinutes) || 0) * 60;
  const [timerState, setTimerState] = useState(() => ({
    duration: durationMinutes,
    seconds: initialSeconds,
  }));
  const intervalRef = useRef(null);

  const timeLeft = timerState.duration === durationMinutes ? timerState.seconds : initialSeconds;

  useEffect(() => {
    window.clearInterval(intervalRef.current);

    intervalRef.current = window.setInterval(() => {
      setTimerState((prev) => {
        const current = prev.duration === durationMinutes ? prev.seconds : initialSeconds;
        if (current <= 1) {
          window.clearInterval(intervalRef.current);
          if (onExpire) onExpire();
          return { duration: durationMinutes, seconds: 0 };
        }
        return { duration: durationMinutes, seconds: current - 1 };
      });
    }, 1000);

    return () => window.clearInterval(intervalRef.current);
  }, [durationMinutes, initialSeconds, onExpire]);

  const formatted = useMemo(() => {
    const h = Math.floor(timeLeft / 3600);
    const m = Math.floor((timeLeft % 3600) / 60);
    const s = timeLeft % 60;

    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [timeLeft]);

  return { timeLeft, formatted };
}
