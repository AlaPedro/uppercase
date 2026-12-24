import { useEffect, useState } from "react";

const twoDigits = (n: number) => String(n).padStart(2, "0");

/** Tempo desde que apareceu na tela. Para zerar, monte de novo com outra `key`. */
export function Stopwatch() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - start) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <span
      role="timer"
      aria-label="Tempo cantando"
      className="font-mono text-xl tabular-nums"
    >
      {twoDigits(Math.floor(seconds / 60))}:{twoDigits(seconds % 60)}
    </span>
  );
}
