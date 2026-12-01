import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FolderArt } from "@/components/folder-art";
import { Markdown } from "@/components/markdown";
import { formatShortDate } from "@/lib/dates";
import { getAllThoughts, getThoughtBySlug } from "@/lib/thoughts";
import { TopRow } from "../top-row";
import { NarrationPlayer } from "./narration-player";
import "./prose.css";

const PROSE_ID = "post-body";

type ThoughtPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return getAllThoughts().map((thought) => ({ slug: thought.slug }));
}

export async function generateMetadata({
  params,
}: ThoughtPageProps): Promise<Metadata> {
  const { slug } = await params;
  const thought = getThoughtBySlug(slug);

  if (!thought) {
    return { title: "Post not found" };
  }

  const { title, description, date, cover } = thought;

  return {
    title,
    description,
    openGraph: {
      type: "article",
      title,
      description,
      url: `/thoughts/${slug}`,
      publishedTime: date,
      images: cover ? [{ url: cover.src, alt: cover.alt }] : undefined,
    },
  };
}

export default async function ThoughtPage({ params }: ThoughtPageProps) {
  const { slug } = await params;
  const thought = getThoughtBySlug(slug);

  if (!thought) {
    notFound();
  }

  // Posts are listed newest first, so the one after this is the next older.
  const thoughts = getAllThoughts();
  const next = thoughts[thoughts.findIndex((item) => item.slug === slug) + 1];

  // "Nov 30, 2026 · 6 min read" where there is room, "Nov 30 · 6 min" on phones.
  const info = (
    <time dateTime={thought.date}>
      {formatShortDate(thought.date)}
      <span className="max-[519px]:hidden">, {thought.date.slice(0, 4)}</span>
      {" · "}
      {thought.readingTimeMinutes} min
      <span className="max-[519px]:hidden"> read</span>
    </time>
  );

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[640px] px-4 pt-9 pb-20 min-[520px]:px-6 sm:pt-16">
        <TopRow />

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
            <NarrationPlayer narration={thought.narration} proseId={PROSE_ID} />
          )}

          <Markdown
            id={PROSE_ID}
            content={thought.content}
            className="mt-[30px]"
          />

          {thought.cover?.credit && (
            <p className="mt-7 font-mono text-[10.5px] leading-[1.6] text-faint">
              Cover: {thought.cover.credit}
            </p>
          )}
        </article>

        {next && (
          <nav
            aria-label="Next post"
            className="mt-[34px] border-t border-hairline pt-6"
          >
            <Link
              href={`/thoughts/${next.slug}`}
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
                  Next · {formatShortDate(next.date)} · {next.readingTimeMinutes}{" "}
                  min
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
