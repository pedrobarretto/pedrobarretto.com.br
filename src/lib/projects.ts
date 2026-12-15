export type Project = {
  name: string;
  /** One line; the card clamps it to two. */
  description: string;
  url: string;
  icon: string;
  /** Capture of the landing page (960×1168, top of page), shown as the card's "window". */
  preview: string;
  /** Brand colour the bottom of the card fades into. */
  tint: string;
  /** `scroll` pans the capture top to bottom on hover; `still` never moves. */
  previewMode: "scroll" | "still";
  /** CSS object-position of the capture at rest. Defaults to the top of the page. */
  previewPosition?: string;
  /** Same product in another language/domain. */
  alternate?: { label: string; url: string; lang: string; short: string };
};

/** The first N projects are always on the home page; the rest sit behind "Show all". */
export const FEATURED_PROJECT_COUNT = 4;

/** In display order. */
export const projects = [
  {
    name: "Time de Bots",
    description:
      "Skill packs that turn your AI agent into a team: one makes videos, the other runs the routine.",
    url: "https://timedebots.com.br",
    icon: "/icons/timedebots.png",
    preview: "/previews/timedebots.jpg",
    tint: "#2456ff",
    previewMode: "scroll",
  },
  {
    name: "ChatDeIA",
    description:
      "AI attendants that answer your customers on WhatsApp and your website, 24/7.",
    url: "https://chatde.ia.br",
    icon: "/icons/chatdeia.png",
    preview: "/previews/chatdeia.jpg",
    tint: "#16a34a",
    previewMode: "scroll",
  },
  {
    name: "Pokémon Survivors",
    description: "A free roguelite with Pokémon, right in the browser.",
    url: "https://pokemonsurvivors.com",
    icon: "/icons/pokemon-survivors.png",
    preview: "/previews/pokemon-survivors.jpg",
    tint: "#e0a100",
    // The landing is a single press-start screen: nothing to pan through.
    previewMode: "still",
    previewPosition: "50% 58%",
  },
  {
    name: "SharingMD",
    description:
      "A self-hosted MCP server to share memories, skills and MCPs across agents.",
    url: "https://sharingmd.com/",
    icon: "/icons/sharingmd.png",
    preview: "/previews/sharingmd.jpg",
    tint: "#ea4912",
    previewMode: "scroll",
  },
  {
    name: "Spotted Santa",
    description:
      "A security-camera video of Santa leaving presents in your living room.",
    url: "https://spottedsanta.com",
    icon: "/icons/spotted-santa.png",
    preview: "/previews/spotted-santa.jpg",
    tint: "#dc2626",
    previewMode: "scroll",
    alternate: {
      label: "Também em português: Noel no Flagra",
      url: "https://noelnoflagra.com.br",
      lang: "pt-BR",
      short: "PT",
    },
  },
  {
    name: "Diário da Pílula",
    description:
      "Birth control tracking that never lets a day slip. Built for Gianna.",
    url: "https://diariodapilula.com.br",
    icon: "/icons/diariodapilula.png",
    preview: "/previews/diariodapilula.jpg",
    tint: "#d6606a",
    previewMode: "scroll",
  },
  {
    name: "Pace",
    description: "A habit tracker for iOS that doesn't guilt-trip you.",
    url: "https://apps.apple.com/br/app/pace-build-habits-calmly/id6757363838",
    icon: "/icons/pace.png",
    preview: "/previews/pace.jpg",
    tint: "#22c55e",
    previewMode: "scroll",
  },
  {
    name: "SuaOraçãoDiária",
    description:
      "Create a daily prayer image and share it with the people you love.",
    url: "https://suaoracaodiaria.com.br",
    icon: "/icons/suaoracaodiaria.png",
    preview: "/previews/suaoracaodiaria.jpg",
    tint: "#c79a3b",
    previewMode: "scroll",
  },
  {
    name: "Codex Account Hub",
    description:
      "macOS menu bar app to switch Codex accounts without the logout dance.",
    url: "https://github.com/pedrobarretto/codex-account-hub",
    icon: "/icons/codex-account-hub.png",
    preview: "/previews/codex-account-hub.jpg",
    tint: "#7c8594",
    previewMode: "scroll",
  },
] as const satisfies readonly Project[];
