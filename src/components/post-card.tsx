import Link from "next/link";
import { FolderArt } from "@/components/folder-art";
import { formatShortDate } from "@/lib/dates";
import type { Thought } from "@/lib/thoughts";
import { cn } from "@/lib/utils";

type PostCardProps = {
  thought: Thought;
  /** Passed to next/image: how wide the card renders at each breakpoint. */
  sizes: string;
  className?: string;
};

/**
 * A post as an art tile: date and reading time in the step of the tab, title
 * underneath, nothing else. Used on the home page and the writing index.
 */
export function PostCard({ thought, sizes, className }: PostCardProps) {
  return (
    <Link
      href={`/thoughts/${thought.slug}`}
      className={cn(
        "folder-hover block min-w-0 transition-transform duration-150 ease-out active:scale-[0.98]",
        className,
      )}
    >
      <FolderArt
        src={thought.cover?.src}
        alt={thought.cover?.alt ?? ""}
        position={thought.cover?.position}
        sizes={sizes}
        info={`${formatShortDate(thought.date)} · ${thought.readingTimeMinutes} min`}
      />
      {/* No `block` here: line-clamp needs its own display value to truncate. */}
      <span className="mx-[3px] mt-2.5 line-clamp-2 text-sm leading-snug font-medium text-foreground">
        {thought.title}
      </span>
    </Link>
  );
}
