"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const HOLD_MS = 1750;
const FADE_MS = 550;

/** Splash de arranque estilo app movil: marca, respiracion y salida en cortina. */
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
      style={leaving ? { animation: `splash-out ${FADE_MS}ms cubic-bezier(0.4,0,1,1) forwards` } : undefined}
    >
      {/* Halo de fondo */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(31,143,77,.38),transparent_62%)] blur-2xl" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.03)_1px,transparent_1px)] bg-[size:34px_34px]" />

      <div className="relative flex flex-col items-center px-8">
        <div className="relative text-primary/70">
          <span className="aa-pulse-ring absolute inset-0 block rounded-full" />
          <div
            className="aa-float relative grid size-28 place-items-center overflow-hidden rounded-[28px] border border-white/15 bg-white/95 shadow-[0_18px_60px_rgba(31,143,77,.45)]"
            style={{ animation: "splash-logo .9s cubic-bezier(.22,1,.36,1) both, float 3.2s ease-in-out 1s infinite" }}
          >
            <Image src="/favicon.png" alt="" width={112} height={112} priority className="size-full object-cover" />
          </div>
        </div>

        <h1
          className="mt-7 font-heading text-3xl font-bold text-white"
          style={{ animation: "splash-word .8s cubic-bezier(.22,1,.36,1) .35s both" }}
        >
          CHAKANA
        </h1>

        <p
          className="mt-2 text-center text-[12px] leading-snug text-white/55"
          style={{ animation: "splash-word .8s cubic-bezier(.22,1,.36,1) .55s both" }}
        >
          Triaje visual de papa
        </p>

        <span
          className="mt-7 h-0.5 w-32 origin-left rounded-full bg-primary"
          style={{ animation: `splash-line ${HOLD_MS}ms cubic-bezier(.4,0,.2,1) both` }}
        />
      </div>
    </div>
  );
}
