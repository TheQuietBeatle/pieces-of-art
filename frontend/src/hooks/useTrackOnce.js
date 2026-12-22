import { useEffect, useRef } from "react";

// Runs `track` one time per page visit, as soon as `ready` is true (e.g. products have loaded).
export function useTrackOnce(ready, track) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    track();
  });
}
