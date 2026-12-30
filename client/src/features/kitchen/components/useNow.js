import { useEffect, useState } from 'react';

/** Current server time, updated every second, for running timers. */
export function useNow(offset = 0) {
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return time + offset;
}
