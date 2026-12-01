"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ClockTheme } from "@/components/clock-theme";
import "./card.css";

const EMAIL = "pedro@wavyia.com.br";

const CONTACT_ROWS = [
  { label: "email", value: EMAIL },
  { label: "site", value: "pedrobarretto.com" },
  { label: "x", value: "@pedrobarretto_" },
  { label: "github", value: "pedrobarretto" },
] as const;

/** Degrees of tilt when the pointer is at the edge of the card. */
const MAX_TILT = { x: 12, y: 15 };
/** Where the card sits when nobody is touching it: rotateY -7deg, rotateX -3deg. */
const REST = { x: -7 / MAX_TILT.y, y: 3 / MAX_TILT.x };
/** Time constant of the chase: the card closes ~63% of the gap in this long. */
const SMOOTHING_MS = 150;
/** Closer than this to the target (in pointer units, -1..1) counts as arrived. */
const SETTLED = 0.001;
/** A press that travels further than this is a drag, not a flip. */
const DRAG_THRESHOLD_PX = 8;
const COPIED_MS = 1400;

const clampUnit = (value: number): number => Math.max(-1, Math.min(1, value));

function stagger(step: number): CSSProperties {
  return { "--stagger": step } as CSSProperties;
}

/** "HH:MM" in São Paulo, or null until mounted (the server can't know the minute). */
function useBrazilTime(): string | null {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    });
    const update = () => setTime(formatter.format(new Date()));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return time;
}

function Sheen() {
  return (
    <>
      <span className="bcard-holo" data-holo />
      <span className="bcard-glare" data-glare />
    </>
  );
}

export function CardClient() {
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  /** Set by the tilt effect when a press turned into a drag, read by the click. */
  const draggedRef = useRef(false);
  const brazilTime = useBrazilTime();

  // Tilt and sheen. The card chases the pointer instead of snapping to it, the
  // styles are written straight to the DOM, and the frame loop only runs while
  // the card is still travelling.
  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;

    const holos = card.querySelectorAll<HTMLElement>("[data-holo]");
    const glares = card.querySelectorAll<HTMLElement>("[data-glare]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const target = { ...REST };
    const current = { ...REST };
    let frame: number | null = null;
    let lastFrameAt = 0;
    let press: { x: number; y: number } | null = null;

    const render = () => {
      card.style.transform = `rotateX(${(-current.y * MAX_TILT.x).toFixed(2)}deg) rotateY(${(current.x * MAX_TILT.y).toFixed(2)}deg)`;

      // The sheen sits 5%..95% across the face. The holo layer is 3x the face
      // and the glare 2x, hence the factors (percentages are of the layer).
      const sheenX = 50 + current.x * 45;
      const sheenY = 50 + current.y * 45;
      const holo = `translate(${((-sheenX * 2) / 3).toFixed(2)}%, ${((-sheenY * 2) / 3).toFixed(2)}%)`;
      const glare = `translate(${((sheenX - 50) / 2).toFixed(2)}%, ${((sheenY - 50) / 2).toFixed(2)}%)`;
      holos.forEach((element) => (element.style.transform = holo));
      glares.forEach((element) => (element.style.transform = glare));
    };

    const step = (now: number) => {
      // Exponential smoothing by elapsed time, so 60Hz and 120Hz feel the same.
      const blend = 1 - Math.exp(-(now - lastFrameAt) / SMOOTHING_MS);
      lastFrameAt = now;
      current.x += (target.x - current.x) * blend;
      current.y += (target.y - current.y) * blend;

      const settled =
        Math.abs(target.x - current.x) < SETTLED && Math.abs(target.y - current.y) < SETTLED;
      if (settled) {
        current.x = target.x;
        current.y = target.y;
      }
      render();
      frame = settled ? null : requestAnimationFrame(step);
    };

    const aim = (x: number, y: number) => {
      target.x = x;
      target.y = y;
      if (frame !== null) return;
      lastFrameAt = performance.now();
      frame = requestAnimationFrame(step);
    };

    // Measured from the stage's centre (where the card sits) rather than from
    // the card's own box, which changes shape as it tilts.
    const aimAtPointer = (event: PointerEvent) => {
      if (reducedMotion.matches) return;
      const rect = stage.getBoundingClientRect();
      aim(
        clampUnit((event.clientX - rect.left - rect.width / 2) / (card.offsetWidth / 2)),
        clampUnit((event.clientY - rect.top - rect.height / 2) / (card.offsetHeight / 2)),
      );
    };

    const onStageMove = (event: PointerEvent) => {
      // A finger only steers the card while it is dragging the card itself;
      // anywhere else on the stage it is scrolling the page.
      if (event.pointerType === "touch" && !press) return;
      if (
        press &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_THRESHOLD_PX
      ) {
        draggedRef.current = true;
      }
      aimAtPointer(event);
    };

    const onStageLeave = () => {
      if (!press) aim(REST.x, REST.y);
    };

    const onCardDown = (event: PointerEvent) => {
      press = { x: event.clientX, y: event.clientY };
      draggedRef.current = false;
      card.setPointerCapture(event.pointerId);
      aimAtPointer(event);
    };

    const onCardUp = (event: PointerEvent) => {
      if (!press) return;
      press = null;
      if (card.hasPointerCapture(event.pointerId)) card.releasePointerCapture(event.pointerId);
      // A mouse is still hovering and keeps steering; a lifted finger is gone.
      if (event.pointerType === "touch") aim(REST.x, REST.y);
    };

    stage.addEventListener("pointermove", onStageMove);
    stage.addEventListener("pointerleave", onStageLeave);
    card.addEventListener("pointerdown", onCardDown);
    card.addEventListener("pointerup", onCardUp);
    card.addEventListener("pointercancel", onCardUp);

    return () => {
      stage.removeEventListener("pointermove", onStageMove);
      stage.removeEventListener("pointerleave", onStageLeave);
      card.removeEventListener("pointerdown", onCardDown);
      card.removeEventListener("pointerup", onCardUp);
      card.removeEventListener("pointercancel", onCardUp);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const flip = () => setFlipped((value) => !value);

  // Fires for mouse clicks and taps only (the card is not a native button, so
  // the keyboard goes through handleKeyDown). A drag ends in a click too.
  const handleClick = () => {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    flip();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    // Space would otherwise scroll the page.
    event.preventDefault();
    if (!event.repeat) flip();
  };

  // No clipboard (insecure context, old browser, permission denied): open the
  // mail client instead, which is what the visitor was after anyway.
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[640px] px-6 py-16 sm:py-24">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← back
          </Link>
          <ClockTheme />
        </div>

        <div ref={stageRef} className="bcard-stage mt-6 animate-enter" style={stagger(0)}>
          <div
            ref={cardRef}
            role="button"
            tabIndex={0}
            aria-label={
              flipped
                ? "Pedro Barretto's business card, showing the back with a QR code. Flip to the front."
                : "Pedro Barretto's business card, showing the front. Flip to the QR code on the back."
            }
            data-flipped={flipped}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            className="bcard"
          >
            <div className="bcard-flip">
              <div className="bcard-face bcard-front">
                <div className="bcard-photo">
                  <Image src="/pedro.jpg" alt="" fill sizes="300px" priority draggable={false} />
                  {brazilTime && <span className="bcard-now">{brazilTime} in Brazil</span>}
                </div>
                <div className="bcard-name">Pedro Barretto</div>
                <div className="bcard-role">Software engineer · Founder of Wavy</div>
                <p className="bcard-line">
                  Building ChatDeIA: AI attendants that answer your customers on WhatsApp, 24/7.
                </p>
                <dl className="bcard-rows">
                  {CONTACT_ROWS.map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <Sheen />
              </div>

              <div className="bcard-face bcard-back">
                <div className="bcard-qr">
                  {/* A static SVG: nothing for the image optimizer to do. */}
                  <Image
                    src="/card-qr.svg"
                    alt=""
                    width={120}
                    height={120}
                    unoptimized
                    draggable={false}
                  />
                </div>
                <div className="bcard-role">Scan to save my contact</div>
                <Sheen />
              </div>
            </div>
          </div>
        </div>

        <div
          className="mt-2 flex flex-wrap justify-center gap-2.5 animate-enter"
          style={stagger(1)}
        >
          <a
            href="/pedro-barretto.vcf"
            download
            className="rounded-full bg-foreground px-4 py-[9px] text-[13px] font-medium text-background transition-transform duration-150 ease-out active:scale-[0.97]"
          >
            Save contact
          </a>
          <button
            type="button"
            onClick={copyEmail}
            aria-live="polite"
            className="min-w-[104px] cursor-pointer rounded-full px-4 py-[9px] text-center text-[13px] font-medium text-foreground shadow-ring transition-transform duration-150 ease-out active:scale-[0.97]"
          >
            {copied ? "Copied" : "Copy email"}
          </button>
        </div>
      </main>
    </div>
  );
}
