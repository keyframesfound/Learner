"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import LoadingScreen from "./LoadingScreen";

const HOLD_MS = 5000;

/**
 * The loading screen, guaranteed to be seen: Next only shows app/loading.tsx while
 * a server segment is streaming, which on a warm page is never. The veil therefore
 * owns the wait itself — it covers the first paint and every route change for a
 * full five seconds, and the CSS fades it even if JS never hydrates, so it can not
 * trap the page.
 */
export default function StartupVeil() {
  const pathname = usePathname();
  const [show, setShow] = useState(true);

  useEffect(() => {
    setShow(true);
    const t = window.setTimeout(() => setShow(false), HOLD_MS);
    return () => window.clearTimeout(t);
  }, [pathname]);

  if (!show) return null;
  return (
    <div className="startup-veil" aria-hidden="false" key={pathname}>
      <LoadingScreen />
    </div>
  );
}
