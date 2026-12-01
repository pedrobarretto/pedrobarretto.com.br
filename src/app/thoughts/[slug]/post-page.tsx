import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FolderArt } from "@/components/folder-art";
import { Markdown } from "@/components/markdown";
import { formatShortDate } from "@/lib/dates";
import { LANG_TAGS, POST_COPY, thoughtPath, type Lang } from "@/lib/i18n";
import { getAllThoughts, getThoughtBySlug } from "@/lib/thoughts";
import { TopRow } from "../top-row";
import { NarrationPlayer } from "./narration-player";
import "./prose.css";

const PROSE_ID = "post-body";
const OG_LOCALES = { en: "en_US", pt: "pt_BR" } satisfies Record<Lang, string>;

/** Posts that can be read in `lang`, as route params. */
export function postParams(lang: Lang) {
  return getAllThoughts()
    .filter((thought) => thought.languages.includes(lang))
    .map((thought) => ({ slug: thought.slug }));
}

/** The post's metadata, with every language it exists in as an alternate. */
export function postMetadata(slug: string, lang: Lang): Metadata {
  const thought = getThoughtBySlug(slug, lang);

  if (!thought) {
    return { title: "Post not found" };
  }

  const { title, description, date, cover, languages } = thought;

  return {
    title,
    description,
    alternates: {
      canonical: thoughtPath(slug, lang),
      languages: {
        ...Object.fromEntries(
          languages.map((item) => [LANG_TAGS[item], thoughtPath(slug, item)]),
        ),
        "x-default": thoughtPath(slug, "en"),
      },
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: thoughtPath(slug, lang),
      locale: OG_LOCALES[lang],
      publishedTime: date,
      images: cover ? [{ url: cover.src, alt: cover.alt }] : undefined,
    },
  };
}

type PostPageProps = {
  slug: string;
  lang: Lang;
};

/**
 * A post, in one of its languages. The English route and each translation's
 * route render this; everything the reader sees follows `lang`.
 */
export function PostPage({ slug, lang }: PostPageProps) {
  const thought = getThoughtBySlug(slug, lang);

  if (!thought) {
    notFound();
  }

  const copy = POST_COPY[lang];

  // Posts are listed newest first, so the one after this is the next older.
  // It is offered in this language when it has been translated.
  const thoughts = getAllThoughts();
  const older = thoughts[thoughts.findIndex((item) => item.slug === slug) + 1];
  const next =
    older && older.languages.includes(lang)
      ? (getThoughtBySlug(older.slug, lang) ?? older)
      : older;

  // "Nov 30, 2026 · 6 min read" where there is room, "Nov 30 · 6 min" on phones.
  const info = (
    <time dateTime={thought.date}>
      {formatShortDate(thought.date, lang)}
      <span className="max-[519px]:hidden">
        {copy.yearSeparator}
        {thought.date.slice(0, 4)}
      </span>
      {" · "}
      {thought.readingTimeMinutes} min
      <span className="max-[519px]:hidden">{copy.readSuffix}</span>
    </time>
  );

  return (
    <div className="min-h-screen bg-background">
      <main
        lang={LANG_TAGS[lang]}
        className="mx-auto max-w-[640px] px-4 pt-9 pb-20 min-[520px]:px-6 sm:pt-16"
      >
        <TopRow post={thought} />

        <article className="animate-enter">
          {thought.cover ? (
            <FolderArt
              variant="hero"
              src={thought.cover.src}
              alt={thought.cover.alt}
              position={thought.cover.position}
              info={info}
              sizes="(max-width: 640px) 100vw, 592px"
              priority
              className="mt-[22px]"
            />
          ) : (
            <p className="mt-8 font-mono text-[11px] text-muted-foreground tabular-nums">
              {info}
            </p>
          )}

          <h1
            className={`text-[28px] leading-[1.08] font-[650] tracking-[-0.032em] text-balance break-words min-[520px]:text-[34px] ${
              thought.cover ? "mt-7" : "mt-3"
            }`}
          >
            {thought.title}
          </h1>
          <p className="mt-3.5 text-lg leading-[1.55] tracking-[-0.006em] text-pretty">
            {thought.description}
          </p>

          {thought.narration && (
            <NarrationPlayer
              narration={thought.narration}
              proseId={PROSE_ID}
              lang={lang}
            />
          )}

          <Markdown
            id={PROSE_ID}
            content={thought.content}
            className="mt-[30px]"
          />

          {thought.cover?.credit && (
            <p className="mt-7 font-mono text-[10.5px] leading-[1.6] text-faint">
              {copy.cover}: {thought.cover.credit}
            </p>
          )}
        </article>

        {next && (
          <nav
            aria-label={copy.nextPost}
            className="mt-[34px] border-t border-hairline pt-6"
          >
            <Link
              href={thoughtPath(next.slug, next.lang)}
              lang={LANG_TAGS[next.lang]}
              className="folder-hover grid grid-cols-[108px_minmax(0,1fr)] items-center gap-4 transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none"
            >
              <FolderArt
                src={next.cover?.src}
                alt=""
                position={next.cover?.position}
                sizes="108px"
              />
              <span>
                <span className="block font-mono text-[10.5px] text-muted-foreground tabular-nums">
                  {copy.next} · {formatShortDate(next.date, lang)} ·{" "}
                  {next.readingTimeMinutes} min
                </span>
                <span className="mt-1 line-clamp-3 block text-[15.5px] leading-[1.3] font-[550] tracking-[-0.012em]">
                  {next.title}
                </span>
              </span>
            </Link>
          </nav>
        )}
      </main>
    </div>
  );
}
