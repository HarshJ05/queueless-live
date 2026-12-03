"use client";
import { useEffect, useState } from "react";

/** Subscribe to a Server-Sent Events channel. Returns whether the connection is up. */
export function useLive<T>(url: string, event: string, onData: (d: T) => void) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const es = new EventSource(url);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false); // the browser reconnects on its own
    const h = (e: MessageEvent) => onData(JSON.parse(e.data));
    es.addEventListener(event, h);
    return () => { es.removeEventListener(event, h); es.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, event]);
  return live;
}
