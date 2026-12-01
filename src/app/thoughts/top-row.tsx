import Link from "next/link";
import { ClockTheme } from "@/components/clock-theme";

/**
 * The row that opens every writing page: the way home on the left, the clock
 * (which is also the theme toggle) on the right.
 */
export function TopRow() {
  return (
    <header className="flex items-center justify-between gap-3">
      <Link
        href="/"
        className="-m-2 p-2 font-mono text-[13px] text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] motion-reduce:transition-none"
      >
        ← back
      </Link>
      <ClockTheme />
    </header>
  );
}
