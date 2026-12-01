/*
 * The languages a post can be read in. English is the original and lives at
 * the unprefixed URL; a translation lives under `/<lang>/thoughts/<slug>`.
 *
 * No imports on purpose: scripts/narrate.ts loads this file straight from Node,
 * and client components read the copy below.
 */

export const LANGS = ["en", "pt"] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

/** BCP 47 tags, for `lang`, `hreflang` and Intl. */
export const LANG_TAGS = { en: "en", pt: "pt-BR" } satisfies Record<Lang, string>;

/** Each language in its own words: the accessible name of the switch's links. */
export const LANG_NAMES = { en: "English", pt: "Português" } satisfies Record<
  Lang,
  string
>;

export function thoughtPath(slug: string, lang: Lang) {
  return lang === "en" ? `/thoughts/${slug}` : `/${lang}/thoughts/${slug}`;
}

const en = {
  back: "← back",
  language: "Language",
  /** Follows the reading time; hidden on phones ("6 min"). */
  readSuffix: " read",
  /** Between the short date and the year; hidden on phones. */
  yearSeparator: ", ",
  cover: "Cover",
  next: "Next",
  nextPost: "Next post",
  listen: "Listen to this post",
  play: "Play narration",
  pause: "Pause narration",
  position: "Narration position",
  of: "of",
  speed: "Playback speed",
  changeSpeed: "Change speed",
};

/** The interface text around a post, in the post's language. */
export const POST_COPY: Record<Lang, typeof en> = {
  en,
  pt: {
    back: "← voltar",
    language: "Idioma",
    readSuffix: " de leitura",
    yearSeparator: " ",
    cover: "Capa",
    next: "Próximo",
    nextPost: "Próximo post",
    listen: "Ouça este post",
    play: "Tocar narração",
    pause: "Pausar narração",
    position: "Posição da narração",
    of: "de",
    speed: "Velocidade",
    changeSpeed: "Mudar velocidade",
  },
};
