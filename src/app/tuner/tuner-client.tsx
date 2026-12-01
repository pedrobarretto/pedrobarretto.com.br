"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Metronome } from "@/components/metronome";
import { cn } from "@/lib/utils";
import { Tuner } from "./tuner";

/** Set once the intro has played on this device. The joke is only funny the first time. */
const INTRO_SEEN_KEY = "tuner-intro-seen";

/** Storage throws in private windows and when site data is blocked; then the intro just plays. */
function introSeen(): boolean {
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberIntro() {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Nowhere to remember it: it plays again next time.
  }
}

/**
 * The opening joke. It renders as a plain cover first and only starts once it
 * knows this device hasn't seen it; otherwise it steps aside at once.
 */
function Intro({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (introSeen() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone();
      return;
    }
    const timers = [
      window.setTimeout(() => setStep(1), 120),
      window.setTimeout(() => setStep(2), 900),
      window.setTimeout(() => setStep(3), 2100),
      window.setTimeout(() => setStep(4), 3300),
      window.setTimeout(onDone, 3700),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [onDone]);

  const line = (visible: boolean) =>
    cn(
      "transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
      visible ? "opacity-100 translate-y-0 blur-0" : "opacity-0 translate-y-2 blur-[3px]",
    );

  return (
    <button
      type="button"
      onClick={onDone}
      aria-label="Skip"
      className={cn(
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 bg-background px-8 text-center transition-opacity duration-400",
        step >= 4 ? "opacity-0" : "opacity-100",
      )}
    >
      <span className={cn("block font-mono text-sm text-muted-foreground", line(step >= 1))}>
        hmm.
      </span>
      <span
        className={cn(
          "block max-w-[26rem] text-lg leading-relaxed text-foreground",
          line(step >= 2),
        )}
      >
        so that whole “every software engineer is a failed musician” thing is true, am I right?
      </span>
      <span
        className={cn(
          "block max-w-[26rem] text-lg leading-relaxed text-muted-foreground",
          line(step >= 3),
        )}
      >
        relax. I built you a tuner.
      </span>
      <span
        className={cn(
          "absolute bottom-10 font-mono text-xs text-muted-foreground/60",
          line(step >= 2),
        )}
      >
        tap to skip
      </span>
    </button>
  );
}

export function TunerClient({ showIntro }: { showIntro: boolean }) {
  const [introVisible, setIntroVisible] = useState(showIntro);

  // Recorded when the intro ends, not when it starts, so one cut short by a
  // reload (or by React mounting twice in development) still gets to play.
  const dismissIntro = useCallback(() => {
    rememberIntro();
    setIntroVisible(false);
    window.history.replaceState(null, "", "/tuner");
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {introVisible && <Intro onDone={dismissIntro} />}

      <main className="mx-auto max-w-[640px] px-6 py-16 sm:py-24">
        <Link
          href="/"
          className="font-mono text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground"
        >
          ← back
        </Link>

        <header className="mt-10 animate-enter">
          <h1 className="text-2xl font-bold tracking-[-0.024em] text-foreground">Guitar tuner</h1>
        </header>

        <Tuner />

        <div className="mt-8 animate-enter" style={{ animationDelay: "140ms" }}>
          <Metronome />
        </div>
      </main>
    </div>
  );
}
