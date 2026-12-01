import type { Metadata } from "next";
import { PostCard } from "@/components/post-card";
import { getAllThoughts } from "@/lib/thoughts";
import { TopRow } from "./top-row";

const DESCRIPTION = "Notes on software, product, and whatever I am building.";

export const metadata: Metadata = {
  title: "Writing",
  description: DESCRIPTION,
  alternates: {
    types: { "application/rss+xml": "/thoughts/feed.xml" },
  },
};

export default function ThoughtsPage() {
  const thoughts = getAllThoughts();

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[640px] px-4 pt-9 pb-20 min-[520px]:px-6 sm:pt-16">
        <TopRow />

        <div className="animate-enter">
          <h1 className="mt-9 text-[28px] leading-[1.08] font-[650] tracking-[-0.032em] min-[520px]:text-[34px]">
            Writing
          </h1>
          <p className="mt-3 text-pretty text-muted-foreground">{DESCRIPTION}</p>

          {thoughts.length === 0 ? (
            <p className="mt-10 text-sm text-faint">
              Nothing published yet. The first post is on its way.
            </p>
          ) : (
            <div className="mt-10 grid grid-cols-2 items-start gap-x-4 gap-y-7 min-[520px]:grid-cols-3">
              {thoughts.map((thought) => (
                <PostCard
                  key={thought.slug}
                  thought={thought}
                  sizes="(max-width: 519px) 50vw, 190px"
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
