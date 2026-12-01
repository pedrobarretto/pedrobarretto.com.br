import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type FolderArtProps = {
  /** Without a source the shape still renders, as a quiet placeholder. */
  src?: string;
  alt: string;
  /** Short line shown in the step of the tab, e.g. "Nov 30 · 6 min". */
  info?: ReactNode;
  /** `tile` is the 5:4 card; `hero` is the wide version that opens a post. */
  variant?: "tile" | "hero";
  /** CSS object-position, to keep the subject of the artwork in frame. */
  position?: string;
  /** Passed to next/image: how wide the art renders at each breakpoint. */
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * The site's signature shape: artwork whose top edge steps up like a folder tab
 * (_/‾), with one line of info sitting in the step.
 *
 * Put `folder-hover` on the link or button that wraps it to get the hover lift
 * and the slow zoom. Needs <FolderClipDefs /> rendered once (it is, in the root
 * layout).
 */
export function FolderArt({
  src,
  alt,
  info,
  variant = "tile",
  position,
  sizes,
  priority,
  className,
}: FolderArtProps) {
  const hero = variant === "hero";

  return (
    <span
      className={cn(
        "relative block",
        hero ? "aspect-[32/15]" : "aspect-[5/4]",
        className,
      )}
    >
      {info && (
        // The step is 10% of the hero's height and 16.25% of the tile's — the
        // same numbers the clip paths below are drawn with.
        <span
          className={cn(
            "absolute left-[3px] top-0 flex items-center pb-[3px] font-mono whitespace-nowrap text-muted-foreground",
            hero ? "h-[10%] text-[11px]" : "h-[16.25%] text-[10.5px]",
          )}
        >
          <span>{info}</span>
        </span>
      )}
      <span className="folder-lift absolute inset-0">
        <span
          className={cn(
            "absolute inset-0 overflow-hidden bg-hairline",
            hero ? "folder-clip-wide" : "folder-clip",
          )}
        >
          {src && (
            <Image
              src={src}
              alt={alt}
              fill
              sizes={sizes}
              priority={priority}
              className="folder-img object-cover"
              style={position ? { objectPosition: position } : undefined}
            />
          )}
        </span>
      </span>
    </span>
  );
}

/**
 * The two clip shapes, in bounding-box units so they scale with the element.
 * `folder` was drawn on a 200×160 box, `folder-wide` on 640×300; the arcs are
 * elliptical on purpose, so the corners come out round at those proportions.
 *
 * Must stay rendered (never inside a `display: none` subtree), or every
 * element clipped by it disappears.
 */
export function FolderClipDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <clipPath id="folder" clipPathUnits="objectBoundingBox">
          <path d="M0 0.2375 A0.06 0.075 0 0 1 0.06 0.1625 L0.5 0.1625 C0.575 0.1625 0.575 0 0.65 0 L0.93 0 A0.07 0.0875 0 0 1 1 0.0875 L1 0.9125 A0.07 0.0875 0 0 1 0.93 1 L0.07 1 A0.07 0.0875 0 0 1 0 0.9125 Z" />
        </clipPath>
        <clipPath id="folder-wide" clipPathUnits="objectBoundingBox">
          <path d="M0 0.1533 A0.025 0.0533 0 0 1 0.025 0.1 L0.3 0.1 C0.345 0.1 0.345 0 0.39 0 L0.975 0 A0.025 0.0533 0 0 1 1 0.0533 L1 0.9467 A0.025 0.0533 0 0 1 0.975 1 L0.025 1 A0.025 0.0533 0 0 1 0 0.9467 Z" />
        </clipPath>
      </defs>
    </svg>
  );
}
