"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const HOLD_MS = 700;
const FADE_MS = 300;

/**
 * Splash de arranque estilo app movil. Se mantiene deliberadamente barato:
 * solo transform y opacity, sin filtros ni blur, para que no trabe en el arranque.
 */
export function SplashScreen() {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => setLeaving(true), HOLD_MS);
    const goneTimer = window.setTimeout(() => setGone(true), HOLD_MS + FADE_MS);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(goneTimer);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[200] grid place-items-center overflow-hidden bg-[#0d1f14]"
      style={leaving ? { animation: `splash-out ${FADE_MS}ms ease-in forwards` } : undefined}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(31,143,77,.32),transparent_65%)]" />

      <div className="relative flex flex-col items-center px-8">
        <div
          className="grid size-24 place-items-center overflow-hidden rounded-[26px] border border-white/15 bg-white/95 shadow-[0_18px_48px_rgba(31,143,77,.4)]"
          style={{ animation: "splash-logo .5s cubic-bezier(.22,1,.36,1) both" }}
        >
          <Image src="/logo-splash.png" alt="" width={96} height={96} priority className="size-full object-cover" />
        </div>

        <h1
          className="mt-6 font-heading text-3xl font-bold text-white"
          style={{ animation: "splash-word .45s cubic-bezier(.22,1,.36,1) .15s both" }}
        >
          CHAKANA
        </h1>

        <span
          className="mt-5 h-0.5 w-28 origin-left rounded-full bg-primary"
          style={{ animation: `splash-line ${HOLD_MS}ms cubic-bezier(.4,0,.2,1) both` }}
        />
      </div>
    </div>
  );
}
