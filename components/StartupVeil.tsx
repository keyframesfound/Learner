"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "./LoadingScreen";

const HOLD_MS = 5000;

/**
 * The loading screen, guaranteed to be seen: Next only shows app/loading.tsx while
 * a server segment is streaming, which on a warm page is never. The veil therefore
 * owns the wait itself — five seconds on a document load (a refresh, or the first
 * visit of the tab), and nothing on a client-side navigation, where the layout is
 * already mounted and there is nothing to wait for. The CSS fades it even if JS
 * never hydrates, so it can not trap the page.
 */
export default function StartupVeil() {
  const [show, setShow] = useState(true);

  useEffect(() => {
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
