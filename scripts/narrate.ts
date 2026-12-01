/*
 * Narrates a post with ElevenLabs:
 *
 *   npm run narrate -- <slug>
 *   npm run narrate -- <slug> --lang pt
 *
 * Reads content/thoughts/<slug>.md (or its <slug>.<lang>.md translation) and
 * writes, in public/thoughts/<slug>/ (or its <lang>/ folder), narration.mp3 and
 * narration.json (when each paragraph is read). The post page shows its player
 * as soon as both files exist. The multilingual model reads any language with
 * the same voice.
 *
 * Needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID, from the environment or
 * .env.local. Run it again whenever the post's paragraphs change.
 *
 * Node runs this file directly (type stripping), hence the relative imports
 * with a .ts extension.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { isLang, LANGS } from "../src/lib/i18n.ts";
import { getNarrationParagraphs } from "../src/lib/markdown.ts";
import { getThoughtBySlug, thoughtAssetsPath } from "../src/lib/thoughts.ts";
import type { NarrationTimings } from "../src/lib/thoughts.ts";

const API_URL = "https://api.elevenlabs.io/v1/text-to-speech";
const MODEL_ID = "eleven_multilingual_v2";
/** Constant bitrate, which is what lets a chunk's length be read off its size. */
const OUTPUT_FORMAT = "mp3_44100_128";
const BYTES_PER_SECOND = 128_000 / 8;
const MAX_REQUEST_CHARS = 4500;
/** What joins the paragraphs in the text sent to the API. */
const PARAGRAPH_BREAK = "\n\n";

/** Per-character timing, as returned under `alignment`. */
export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

type SpeechResponse = {
  audio_base64: string;
  alignment: Alignment | null;
};

type ParagraphTiming = NarrationTimings["paragraphs"][number];

/**
 * Groups paragraphs into requests of at most `maxChars`, never splitting one.
 * A single paragraph longer than the limit gets a request of its own.
 */
export function chunkParagraphs(paragraphs: string[], maxChars: number) {
  const chunks: string[][] = [];
  let size = 0;

  for (const paragraph of paragraphs) {
    const added = paragraph.length + PARAGRAPH_BREAK.length;
    const current = chunks.at(-1);
    if (current && size + added <= maxChars) {
      current.push(paragraph);
      size += added;
    } else {
      chunks.push([paragraph]);
      size = paragraph.length;
    }
  }

  return chunks;
}

/**
 * When each paragraph of one request starts and ends, given the alignment of
 * the text they were joined into. Walks the aligned characters by their own
 * length, so it holds whether the API counts an emoji as one character or two.
 */
export function getParagraphTimings(
  paragraphs: string[],
  alignment: Alignment,
): ParagraphTiming[] {
  const {
    characters,
    character_start_times_seconds: starts,
    character_end_times_seconds: ends,
  } = alignment;

  if (characters.join("") !== paragraphs.join(PARAGRAPH_BREAK)) {
    throw new Error("The alignment does not match the text that was sent.");
  }

  let index = 0;
  // Moves past `length` units of text and returns where that leaves the index.
  const advance = (length: number) => {
    for (let covered = 0; covered < length; index += 1) {
      covered += characters[index].length;
    }
    return index;
  };

  return paragraphs.map((paragraph) => {
    const first = index;
    const last = advance(paragraph.length) - 1;
    advance(Math.min(PARAGRAPH_BREAK.length, characters.length - index));
    return { start: starts[first], end: ends[last] };
  });
}

/**
 * Stitches the per-request results into one timeline: each request's times are
 * shifted by the length of the audio before it.
 */
export function mergeTimings(
  parts: { duration: number; paragraphs: ParagraphTiming[] }[],
): NarrationTimings {
  const round = (seconds: number) => Math.round(seconds * 1000) / 1000;
  let offset = 0;

  const paragraphs = parts.flatMap((part) => {
    const shifted = part.paragraphs.map(({ start, end }) => ({
      start: round(start + offset),
      end: round(end + offset),
    }));
    offset += part.duration;
    return shifted;
  });

  return { duration: round(offset), paragraphs };
}

async function requestSpeech(text: string, apiKey: string, voiceId: string) {
  const response = await fetch(
    `${API_URL}/${voiceId}/with-timestamps?output_format=${OUTPUT_FORMAT}`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: MODEL_ID }),
    },
  );

  if (!response.ok) {
    throw new Error(`ElevenLabs answered ${response.status}: ${await response.text()}`);
  }

  const { audio_base64, alignment }: SpeechResponse = await response.json();
  if (!alignment) {
    throw new Error("ElevenLabs returned audio without an alignment.");
  }

  return { audio: Buffer.from(audio_base64, "base64"), alignment };
}

async function main() {
  const {
    positionals: [slug],
    values: { lang = "en" },
  } = parseArgs({ allowPositionals: true, options: { lang: { type: "string" } } });
  if (!slug) throw new Error("Usage: npm run narrate -- <slug> [--lang pt]");
  if (!isLang(lang)) throw new Error(`--lang must be one of: ${LANGS.join(", ")}`);

  const { ELEVENLABS_API_KEY: apiKey, ELEVENLABS_VOICE_ID: voiceId } = process.env;
  if (!apiKey || !voiceId) {
    throw new Error(
      "Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (in .env.local or the environment) before narrating.",
    );
  }

  const thought = getThoughtBySlug(slug, lang);
  if (!thought) {
    const file = lang === "en" ? `${slug}.md` : `${slug}.${lang}.md`;
    throw new Error(`No post at content/thoughts/${file}`);
  }

  const paragraphs = getNarrationParagraphs(thought.content);
  if (paragraphs.length === 0) throw new Error("That post has no paragraphs to read.");

  const chunks = chunkParagraphs(paragraphs, MAX_REQUEST_CHARS);
  const audio: Buffer[] = [];
  const parts: Parameters<typeof mergeTimings>[0] = [];

  // One request at a time, in order: the audio is concatenated as it arrives.
  for (const [index, chunk] of chunks.entries()) {
    console.log(`Narrating part ${index + 1} of ${chunks.length}…`);
    const speech = await requestSpeech(chunk.join(PARAGRAPH_BREAK), apiKey, voiceId);
    audio.push(speech.audio);
    parts.push({
      duration: speech.audio.length / BYTES_PER_SECOND,
      paragraphs: getParagraphTimings(chunk, speech.alignment),
    });
  }

  const directory = path.join(
    process.cwd(),
    "public",
    thoughtAssetsPath(thought.slug, lang),
  );
  const timings = mergeTimings(parts);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "narration.mp3"), Buffer.concat(audio));
  fs.writeFileSync(
    path.join(directory, "narration.json"),
    `${JSON.stringify(timings, null, 2)}\n`,
  );

  console.log(
    `Wrote ${paragraphs.length} paragraphs, ${Math.round(timings.duration)}s, to ${path.relative(process.cwd(), directory)}`,
  );
}

// Only when run as a script: the tests import the pure functions above.
if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
