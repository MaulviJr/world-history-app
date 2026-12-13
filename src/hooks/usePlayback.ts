import { useEffect, useRef, useState } from "react";

export function usePlayback(
  yearCE: number,
  setYearCE: React.Dispatch<React.SetStateAction<number>>,
  rangeEnd: number,
) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(2);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setYearCE((previous) => {
          if (previous >= rangeEnd) {
            setIsPlaying(false);
            return rangeEnd;
          }
          return previous + playbackSpeed;
        });
      }, 150);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, playbackSpeed, rangeEnd, setYearCE]);

  return { isPlaying, setIsPlaying, playbackSpeed, setPlaybackSpeed };
}
