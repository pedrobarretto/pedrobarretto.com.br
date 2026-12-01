import { Fragment } from "react";
import Link from "next/link";
import { ClockTheme } from "@/components/clock-theme";
import { LANG_NAMES, LANG_TAGS, POST_COPY, thoughtPath } from "@/lib/i18n";
import type { Thought } from "@/lib/thoughts";

const QUIET_LINK =
  "font-mono text-[13px] text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97] motion-reduce:transition-none";

type TopRowProps = {
  /** On a post page: its language, and the switch when it has translations. */
  post?: Pick<Thought, "slug" | "lang" | "languages">;
};

/**
 * The row that opens every writing page: the way home on the left, the
 * language switch (on translated posts) and the clock (which is also the theme
 * toggle) on the right.
 */
export function TopRow({ post }: TopRowProps) {
  const copy = POST_COPY[post?.lang ?? "en"];

  return (
    <header className="flex items-center justify-between gap-3">
      <Link href="/" className={`-m-2 p-2 ${QUIET_LINK}`}>
        {copy.back}
      </Link>
      <div className="flex items-center gap-5">
        {post && post.languages.length > 1 && (
          <LanguageSwitch post={post} label={copy.language} />
        )}
        <ClockTheme />
      </div>
    </header>
  );
}

/**
 * `en / pt`: the current language in full ink, the others as quiet links to
 * the same post. The scroll position is kept, so switching mid-read lands near
 * the same part of the text.
 */
function LanguageSwitch({
  post: { slug, lang, languages },
  label,
}: Required<TopRowProps> & { label: string }) {
  return (
    <nav aria-label={label} className="flex items-center font-mono text-[13px]">
      {languages.map((item, index) => (
        <Fragment key={item}>
          {index > 0 && (
            <span aria-hidden="true" className="px-1 text-faint">
              /
            </span>
          )}
          {item === lang ? (
            <span aria-current="page" className="text-foreground">
              {item}
            </span>
          ) : (
            <Link
              href={thoughtPath(slug, item)}
              hrefLang={LANG_TAGS[item]}
              lang={LANG_TAGS[item]}
              aria-label={LANG_NAMES[item]}
              scroll={false}
              className={`-m-1 p-1 ${QUIET_LINK}`}
            >
              {item}
            </Link>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
