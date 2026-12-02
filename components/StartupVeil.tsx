"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "./LoadingScreen";

/**
 * The loading screen, guaranteed to be seen: Next only shows app/loading.tsx while
 * a server segment is streaming, which on a warm local page is never. This veil
 * covers the first paint of a session, then fades; the CSS fades it even if JS
 * never hydrates, so it can not trap the page. One session, not every route.
 */
export default function StartupVeil() {
  const [show, setShow] = useState(true);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("learner.veil")) {
        setShow(false);
        return;
      }
      sessionStorage.setItem("learner.veil", "1");
    } catch {
      /* private mode: still show it once per document */
    }
    const t = window.setTimeout(() => setShow(false), 3600);
    return () => window.clearTimeout(t);
  }, []);

  if (!show) return null;
  return (
    <div className="startup-veil" aria-hidden="false">
      <LoadingScreen />
    </div>
  );
}
