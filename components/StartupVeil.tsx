"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "./LoadingScreen";

/* Strict mode mounts an effect twice and tears the first one down, so the second
   pass would otherwise see the session flag it just wrote and hide the veil at
   once. The flag is per document, not per effect run. */
let sessionChecked = false;
const HOLD_MS = 5000;

/**
 * The loading screen, guaranteed to be seen: Next only shows app/loading.tsx while
 * a server segment is streaming, which on a warm local page is never. This veil
 * covers the first paint of a session, then fades; the CSS fades it even if JS
 * never hydrates, so it can not trap the page. One session, not every route.
 * It holds for five seconds so the runners get a full lap of the plan.
 */
export default function StartupVeil() {
  const [show, setShow] = useState(true);

  useEffect(() => {
    if (!sessionChecked) {
      sessionChecked = true;
      try {
        if (sessionStorage.getItem("learner.veil")) {
          setShow(false);
          return;
        }
        sessionStorage.setItem("learner.veil", "1");
      } catch {
        /* private mode: still show it once per document */
      }
    }

    const t = window.setTimeout(() => setShow(false), HOLD_MS);
    return () => window.clearTimeout(t);
  }, []);

  if (!show) return null;
  return (
    <div className="startup-veil" aria-hidden="false">
      <LoadingScreen />
    </div>
  );
}
