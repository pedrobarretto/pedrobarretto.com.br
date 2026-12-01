"use client";

import { ClockTheme } from "@/components/clock-theme";
import { ProjectCard } from "@/components/home/project-card";
import { MusicNoteEasterEgg } from "@/components/music-note-easter-egg";
import { PostCard } from "@/components/post-card";
import { FEATURED_PROJECT_COUNT, projects } from "@/lib/projects";
import type { Thought } from "@/lib/thoughts";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useId,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

type Social = {
  label: string;
  url: string;
  icon: string;
  // Dark marks on transparent backgrounds disappear on the dark theme
  darkInvert?: boolean;
};

const socials: Social[] = [
  {
    label: "X (Twitter)",
    url: "https://twitter.com/pedrobarretto_",
    icon: "/icons/x.png",
  },
  {
    label: "Email",
    url: "mailto:pedro@wavyia.com.br",
    icon: "/icons/gmail.png",
  },
  {
    label: "GitHub",
    url: "https://github.com/pedrobarretto",
    icon: "/icons/github.png",
    darkInvert: true,
  },
  {
    label: "LinkedIn",
    url: "https://linkedin.com/in/pedrobarretto",
    icon: "/icons/linkedin.png",
  },
];

/**
 * Inline link with the destination's favicon on its left — grayscale until
 * hovered. Kept on one line so the icon never wraps away from the label.
 */
function InlineLink({
  href,
  icon,
  invertOnLight = false,
  children,
}: {
  href: string;
  icon: string;
  // White marks on transparent backgrounds vanish on the light theme
  invertOnLight?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group whitespace-nowrap text-foreground"
    >
      <Image
        src={icon}
        alt=""
        width={16}
        height={16}
        className={cn(
          "mr-1.5 inline-block size-4 shrink-0 rounded-[4px] align-[-0.2em] transition-[filter,opacity] duration-300 sm:opacity-80 sm:grayscale sm:group-hover:opacity-100 sm:group-hover:grayscale-0",
          invertOnLight && "invert dark:invert-0",
        )}
      />
      <span className="underline decoration-muted-foreground/60 underline-offset-4 transition-colors duration-150 group-hover:decoration-foreground">
        {children}
      </span>
    </a>
  );
}

/** Label on the left, one quiet action on the right. */
function SectionHeader({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-baseline justify-between gap-4">
      <h2 className="text-[13px] font-medium text-muted-foreground">{title}</h2>
      {children}
    </div>
  );
}

const sectionActionClass =
  "text-[13px] text-muted-foreground transition-[color,scale] duration-150 ease-out hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100";

/** The newest posts as art tiles. Renders nothing until there is a post. */
function Writing({ posts }: { posts: Thought[] }) {
  if (posts.length === 0) return null;

  return (
    <section
      className="mb-[46px] animate-rise max-[520px]:mb-8"
      style={rise(170, 6)}
    >
      <SectionHeader title="Writing">
        <Link href="/thoughts" className={sectionActionClass}>
          All posts →
        </Link>
      </SectionHeader>
      <div className="home-rail home-rail-posts">
        {posts.map((post) => (
          <PostCard
            key={post.slug}
            thought={post}
            sizes="(max-width: 520px) 58vw, 187px"
          />
        ))}
      </div>
    </section>
  );
}

// Delay of each card revealed by "Show all": deliberately not uniform
const EXTRA_ENTER_DELAYS_MS = [0, 45, 80];

/**
 * Featured projects, with the rest behind "Show all". The extra cards are only
 * mounted while expanded: they animate in, and collapsing is instant.
 */
function Projects() {
  const [showAll, setShowAll] = useState(false);
  const gridId = useId();
  const featured = projects.slice(0, FEATURED_PROJECT_COUNT);
  const extras = projects.slice(FEATURED_PROJECT_COUNT);

  return (
    <section className="mb-11 animate-rise max-[520px]:mb-8" style={rise(250)}>
      <SectionHeader title="Projects">
        {extras.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            aria-expanded={showAll}
            aria-controls={gridId}
            className={cn(sectionActionClass, "cursor-pointer tabular-nums")}
          >
            {showAll ? "Show less" : `Show all ${projects.length}`}
          </button>
        )}
      </SectionHeader>
      <div id={gridId} className="home-rail home-rail-projects">
        {featured.map((project) => (
          <ProjectCard key={project.name} project={project} />
        ))}
        {showAll &&
          extras.map((project, index) => (
            <ProjectCard
              key={project.name}
              project={project}
              enterDelayMs={EXTRA_ENTER_DELAYS_MS.at(index) ?? 80}
            />
          ))}
      </div>
    </section>
  );
}

function BrazilTime() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  // Reserve the line's height before mount to avoid layout shift
  if (!now) {
    return <p className="h-5" aria-hidden />;
  }

  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    }).format(now),
  );
  const flavor =
    hour >= 23 || hour < 5
      ? " — I should be asleep."
      : hour < 7
        ? " — the coffee is fresh."
        : ".";

  return (
    <p className="leading-5">
      It&apos;s <span className="tabular-nums">{time}</span> for me in Brazil
      {flavor}
    </p>
  );
}

/**
 * Inline variables for `.animate-rise`: when the element enters and how far it
 * travels. No travel means it only fades.
 */
function rise(delayMs: number, travelPx = 0) {
  return { "--d": `${delayMs}ms`, "--y": `${travelPx}px` } as CSSProperties;
}

export default function HomeClient({ posts }: { posts: Thought[] }) {
  useEffect(() => {
    console.log("%chey, fellow dev 👋", "font-size:14px;font-weight:600;");
    console.log(
      "Try dragging the clock in the top-right corner — you can scrub through the day.\n" +
        "And if you still remember the Konami code… it works here. (↑ ↑ ↓ ↓ ← → ← → B A)\n" +
        "There's also a guitar tuner hiding next to the clock. Bring an instrument.\n" +
        "And if you drag that clock past 04:40, listen. (A = 440)",
    );
  }, []);

  // The entrance is choreographed: the header leads and travels furthest, each
  // block after it starts later and moves less, the last two only fade.
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[640px] px-6 py-16 sm:py-24">
        <header
          className="flex items-center justify-between gap-3 animate-rise"
          style={rise(0, 12)}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/card"
              aria-label="Business card"
              className="shrink-0 overflow-hidden rounded-[10px] bg-hairline transition-transform duration-150 ease-out active:scale-[0.94] motion-reduce:active:scale-100"
            >
              <Image
                src="/pedro.jpg"
                alt=""
                width={34}
                height={34}
                priority
                className="size-[34px] object-cover"
              />
            </Link>
            <h1 className="truncate text-[22px] font-bold tracking-[-0.022em] text-foreground">
              Pedro Barretto
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <MusicNoteEasterEgg />
            <ClockTheme />
          </div>
        </header>

        <p
          className="mt-5 mb-10 text-[15px] leading-[1.65] text-muted-foreground animate-rise"
          style={rise(90, 8)}
        >
          Software engineer in Brazil, working remotely for{" "}
          <InlineLink
            href="https://ingenious.agency/"
            icon="/icons/ingenious.png"
          >
            Ingenious Agency
          </InlineLink>
          , doing AI consulting for{" "}
          <InlineLink
            href="https://www.poscontrole.com.br/"
            icon="/icons/poscontrole.png"
            invertOnLight
          >
            POS Controle
          </InlineLink>{" "}
          and founder of{" "}
          <InlineLink href="https://wavyia.com.br/" icon="/icons/wavy.png">
            Wavy
          </InlineLink>
          . Nights and weekends, I ship my own things: AI attendants on
          WhatsApp, a calm habit tracker, small tools that scratch my own itch.
        </p>

        <Writing posts={posts} />
        <Projects />

        <footer
          className="flex flex-wrap items-center justify-between gap-3.5 text-[13px] text-muted-foreground animate-rise"
          style={rise(320)}
        >
          <BrazilTime />
          <div className="flex items-center gap-[18px]">
            {socials.map((social) => (
              <a
                key={social.label}
                href={social.url}
                {...(social.url.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                aria-label={social.label}
                title={social.label}
                className="shrink-0 transition-transform duration-150 ease-out active:scale-95 motion-reduce:active:scale-100"
              >
                <Image
                  src={social.icon}
                  alt=""
                  width={20}
                  height={20}
                  className={cn(
                    "size-5 rounded-[5px] transition-[filter,opacity] duration-300 sm:opacity-70 sm:grayscale sm:hover:opacity-100 sm:hover:grayscale-0",
                    social.darkInvert && "dark:invert",
                  )}
                />
              </a>
            ))}
          </div>
        </footer>
      </main>
    </div>
  );
}
