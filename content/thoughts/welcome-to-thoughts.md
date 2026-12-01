---
title: "Welcome to Thoughts"
description: "A short intro to the new Thoughts section and how to add posts."
date: "2026-02-03"
cover: "/thoughts/welcome-to-thoughts/cover.jpg"
coverAlt: "Woman Reading a Letter, by Gabriël Metsu"
coverCredit: "Gabriël Metsu, Woman Reading a Letter, c. 1665. Public domain."
coverPosition: "40% 44%"
tags: ["meta", "site"]
---

This is where I'll share ideas about software, product, and life. The posts here are just markdown files, so adding a new one is as easy as dropping a `.md` file into `content/thoughts`.

## Why this exists

I wanted a calm place to write. No feeds, no distractions—just the ideas.

## How to add a new post

1. Create `content/thoughts/my-new-post.md`. The file name is the URL.
2. Put the cover and any images in `public/thoughts/my-new-post/`.
3. Write. The title comes from the front matter, so start with the first paragraph.

```md
---
title: "My new post"
description: "One or two sentences. They open the post."
date: "2026-02-10"
cover: "/thoughts/my-new-post/cover.jpg"
coverAlt: "What the artwork shows"
coverCredit: "Artist, Title, year. Public domain."
coverPosition: "50% 30%"
---

Start writing here.

![What the photo shows](/thoughts/my-new-post/photo.jpg "A caption, shown under it")

![How it works](/thoughts/my-new-post/sketch.svg "An Excalidraw export")

> One line worth pulling out.
```

An image on its own line becomes a figure, and the text in quotes is its caption. Sketches are SVGs exported from Excalidraw with a transparent background, so they follow the theme at night.

## Reading it aloud

```sh
npm run narrate -- my-new-post
```

That sends the paragraphs to ElevenLabs and saves `narration.mp3` and `narration.json` next to the cover. A post with both files gets a player, and the paragraph being read lights up.
