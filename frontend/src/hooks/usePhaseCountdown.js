import { useEffect, useState } from 'react';

/**
 * Countdown from backend phaseEndsAt only — no invented timers.
 */
export function usePhaseCountdown(phaseEndsAt, active) {
  const [secondsLeft, setSecondsLeft] = useState(null);

  useEffect(() => {
    if (!active || !phaseEndsAt) {
      setSecondsLeft(null);
      return undefined;
    }

    const ends = new Date(phaseEndsAt).getTime();
    if (!Number.isFinite(ends)) {
      setSecondsLeft(null);
      return undefined;
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      setSecondsLeft(left);
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [phaseEndsAt, active]);

  return secondsLeft;
}
