import fs from "node:fs";
import path from "node:path";
import { LANGS, type Lang } from "./i18n.ts";

const THOUGHTS_DIR = path.join(process.cwd(), "content", "thoughts");
const PUBLIC_DIR = path.join(process.cwd(), "public");
const WORDS_PER_MINUTE = 200;
/** `<slug>.md`: an original post. Translations are `<slug>.<lang>.md` beside it. */
const ORIGINAL_FILE = /^[^.]+\.md$/;

/** Artwork shown on the post's card and at the top of the post. */
export type ThoughtCover = {
  /** Public path, e.g. `/thoughts/my-post/cover.jpg`. */
  src: string;
  alt: string;
  /** Attribution line shown at the end of the post. */
  credit?: string;
  /** CSS object-position that keeps the subject in frame when cropped. */
  position?: string;
};

export type Thought = {
  slug: string;
  /** The language this copy of the post is in. */
  lang: Lang;
  /** Every language the post can be read in, the original (`en`) first. */
  languages: Lang[];
  title: string;
  description: string;
  date: string;
  cover: ThoughtCover | null;
  tags: string[];
  readingTimeMinutes: number;
  readingTimeText: string;
  draft: boolean;
};

/**
 * What `npm run narrate -- <slug>` writes to
 * `public/thoughts/<slug>/narration.json`, next to `narration.mp3`.
 */
export type NarrationTimings = {
  /** Seconds. */
  duration: number;
  /** Entry `i` is when `<p data-p="i">` is read, in seconds. */
  paragraphs: { start: number; end: number }[];
};

export type ThoughtNarration = NarrationTimings & {
  /** Public path of the audio, e.g. `/thoughts/my-post/narration.mp3`. */
  src: string;
};

export type ThoughtWithContent = Thought & {
  content: string;
  narration: ThoughtNarration | null;
};

type FrontMatter = {
  title?: string;
  description?: string;
  date?: string;
  cover?: string;
  coverAlt?: string;
  coverCredit?: string;
  coverPosition?: string;
  tags?: string[] | string;
  draft?: boolean;
};

function isDirectoryMissing() {
  return !fs.existsSync(THOUGHTS_DIR);
}

function getThoughtFileNames() {
  if (isDirectoryMissing()) return [];
  return fs.readdirSync(THOUGHTS_DIR).filter((file) => ORIGINAL_FILE.test(file));
}

function thoughtFilePath(slug: string, lang: Lang) {
  return path.join(THOUGHTS_DIR, lang === "en" ? `${slug}.md` : `${slug}.${lang}.md`);
}

/**
 * Public folder of a post's files in one language: `/thoughts/<slug>` for the
 * original, `/thoughts/<slug>/<lang>` for a translation (its sketches and
 * narration). The cover is shared, so it stays in the original's folder.
 */
export function thoughtAssetsPath(slug: string, lang: Lang) {
  return lang === "en" ? `/thoughts/${slug}` : `/thoughts/${slug}/${lang}`;
}

function parseFrontMatter(raw: string): { data: FrontMatter; content: string } {
  if (!raw.startsWith("---")) {
    return { data: {}, content: raw.trim() };
  }

  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) {
    return { data: {}, content: raw.trim() };
  }

  const frontMatterText = match[1];
  const content = raw.slice(match[0].length).trim();
  const data: FrontMatter = {};
  const lines = frontMatterText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) continue;

    const keyMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyMatch) continue;

    const key = keyMatch[1];
    const rawValue = keyMatch[2].trim();

    const cleanValue = (value: string) =>
      value.trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");

    if (rawValue === "" && i + 1 < lines.length) {
      const listItems: string[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim().startsWith("- ")) {
        listItems.push(cleanValue(lines[j].trim().slice(2)));
        j += 1;
      }
      if (listItems.length > 0) {
        data[key as keyof FrontMatter] = listItems as never;
        i = j - 1;
        continue;
      }
    }

    if (rawValue.startsWith("[") && rawValue.endsWith("]")) {
      const items = rawValue
        .slice(1, -1)
        .split(",")
        .map((item) => cleanValue(item))
        .filter(Boolean);
      data[key as keyof FrontMatter] = items as never;
      continue;
    }

    if (rawValue === "true" || rawValue === "false") {
      data[key as keyof FrontMatter] = (rawValue === "true") as never;
      continue;
    }

    data[key as keyof FrontMatter] = cleanValue(rawValue) as never;
  }

  return { data, content };
}

function estimateReadingTime(text: string) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[#>*_~`-]/g, " ");

  const words = cleaned.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));

  return {
    minutes,
    text: `${minutes} min read`,
  };
}

function formatSlug(fileName: string) {
  return fileName.replace(/\.md$/, "");
}

function normalizeTags(tags?: string[] | string) {
  if (!tags) return [];
  const list = Array.isArray(tags) ? tags : tags.split(",");
  return list.map((tag) => tag.trim()).filter(Boolean);
}

function isPublished(thought: Thought) {
  if (!thought.draft) return true;
  return process.env.NODE_ENV !== "production";
}

function parseDateInput(date: string) {
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const value = new Date(Date.UTC(year, month - 1, day));
    return { value, isDateOnly: true };
  }

  const value = new Date(date);
  if (Number.isNaN(value.getTime())) {
    return { value: null, isDateOnly: false };
  }

  return { value, isDateOnly: false };
}

function getDateValue(date: string) {
  const { value } = parseDateInput(date);
  return value ? value.getTime() : 0;
}

/** A post is narrated when both files exist; otherwise the page shows no player. */
function readNarration(slug: string, lang: Lang): ThoughtNarration | null {
  const assets = thoughtAssetsPath(slug, lang);
  const directory = path.join(PUBLIC_DIR, assets);
  const timingsPath = path.join(directory, "narration.json");

  if (
    !fs.existsSync(timingsPath) ||
    !fs.existsSync(path.join(directory, "narration.mp3"))
  ) {
    return null;
  }

  const timings: NarrationTimings = JSON.parse(
    fs.readFileSync(timingsPath, "utf8"),
  );

  return { ...timings, src: `${assets}/narration.mp3` };
}

function readThoughtFile(slug: string, lang: Lang) {
  const fullPath = thoughtFilePath(slug, lang);
  if (!fs.existsSync(fullPath)) return null;
  return { fullPath, ...parseFrontMatter(fs.readFileSync(fullPath, "utf8")) };
}

/**
 * Reads one post from disk, in one language. The metadata and the body come
 * back separately so the listing can keep the former without carrying every
 * post's text around.
 *
 * A translation's front matter only needs what reads differently (title,
 * description, coverAlt…): the rest (date, cover, tags, draft) comes from the
 * original.
 */
function loadThought(
  slug: string,
  lang: Lang,
): { thought: Thought; content: string } | null {
  const safeSlug = slug.replace(/[^\w-]/g, "");
  const original = readThoughtFile(safeSlug, "en");
  const translation = lang === "en" ? original : readThoughtFile(safeSlug, lang);

  if (!original || !translation) {
    return null;
  }

  const { fullPath, content } = translation;
  const data: FrontMatter = { ...original.data, ...translation.data };

  if (!data.title || !data.description || !data.date) {
    throw new Error(`Missing required front matter in ${fullPath}`);
  }

  const readingTime = estimateReadingTime(content);
  const thought: Thought = {
    slug: safeSlug,
    lang,
    languages: LANGS.filter((item) => fs.existsSync(thoughtFilePath(safeSlug, item))),
    title: data.title,
    description: data.description,
    date: data.date,
    cover: data.cover
      ? {
          src: data.cover,
          alt: data.coverAlt ?? "",
          credit: data.coverCredit,
          position: data.coverPosition,
        }
      : null,
    tags: normalizeTags(data.tags),
    readingTimeMinutes: readingTime.minutes,
    readingTimeText: readingTime.text,
    draft: Boolean(data.draft),
  };

  return { thought, content };
}

export function getThoughtBySlug(
  slug: string,
  lang: Lang = "en",
): ThoughtWithContent | null {
  const loaded = loadThought(slug, lang);
  if (!loaded) return null;

  const { thought, content } = loaded;
  return { ...thought, content, narration: readNarration(thought.slug, lang) };
}

/** Every published post, newest first, in English (the original). */
export function getAllThoughts(): Thought[] {
  return getThoughtFileNames()
    .flatMap((file) => loadThought(formatSlug(file), "en")?.thought ?? [])
    .filter(isPublished)
    .sort((a, b) => getDateValue(b.date) - getDateValue(a.date));
}
