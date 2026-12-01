---
name: write-post
description: Turn Pedro's raw ideas (often a Portuguese/English voice-to-text dump) into a post for the Thoughts section of pedrobarretto.com, written in his voice, with a public-domain cover, Excalidraw sketches, fact-checking, a local preview and, once he approves, publishing and narration. Use when Pedro wants to write, draft, format or publish an article or post on the site.
---

# Writing a post

`content/thoughts/catch-the-wave.md` is the reference: Pedro read it and said he loved the writing. Read it before drafting and match it.

The mechanics (front matter fields, figures, pull quotes, narration) are in the "Writing a post" section of `CLAUDE.md`. This skill covers the voice and the workflow.

## The voice

The post is Pedro thinking out loud, cleaned up. It isn't an essay about him.

- **English**, first person, even when the input is Portuguese or mixed. Talk to Pedro in Portuguese.
- **Open with a scene or a hook in one line**, then the story. ("If I had to give a talk about this, I would start with a storm.") Never open with context-setting ("In today's world…").
- **Keep his ideas, his examples and his best lines.** Cut the repetition and the filler of speech, and keep his rhythm. Don't add claims or arguments he didn't make. If you write a bridge sentence, it must restate his point, not a new one.
- **Short paragraphs and plain words.** Contractions are fine. Use colons, not em dashes. No hype ("game-changer", "revolutionize"), no "delve", and don't pad a sentence into a list of three.
- **Keep the honesty.** If he says something might sound selfish, or he doesn't know what the lesson is, leave it in. It's what makes the post sound like him.
- **Ask the reader direct questions** where he does ("What are you going to do about it?").
- **Short, concrete H2s** that work as signposts ("So, Christmas", "The waves I missed"). Use 3 to 5 of them and don't put one before the opening.
- **Use a list only when he lists steps or actions**, and keep the items short.
- **One pull quote (`>`)** with the line most worth sharing. It may repeat a sentence from the text.
- **End small**: the personal lesson in one or two sentences. No call to action, no "thanks for reading".
- **Link his own projects inline** with one clause about what they are. Take names and URLs from `src/lib/projects.ts`.
- Aim for about 900 to 1,200 words (a 4 to 6 minute read).

Front matter:

- `title`: 2 to 4 words, sentence case ("Catch the wave").
- `description`: the thesis in one or two sentences. It is shown above the first paragraph, so the opening must not repeat it.
- `date`: today. `tags`: two or three, lowercase.

## Workflow

1. **Read the input for the thesis, the stories, his own examples and the lines to keep verbatim.** If the point is unclear, ask before writing.
2. **Fact-check** every date, name, place and event, and everything he asks you to double-check. Search the web. Fix what's wrong quietly in the text (for example, a venue *next to* the mall, not inside it). If something can't be verified, keep his own hedged wording ("by the looks of it") and list it in your reply.
3. **Write the post** at `content/thoughts/<slug>.md`. The slug is the title in kebab case.
4. **Cover**: see below.
5. **Sketches**: one or two Excalidraw drawings that carry the core idea (the chart he describes, the steps of the process). See [excalidraw.md](excalidraw.md). Put each one on its own line with a short caption: `![alt that describes the drawing](/thoughts/<slug>/name.svg "Caption")`.
6. **Check it**: `npm test`, `npm run build`, then `npx next start -p <port>` and open `/thoughts/<slug>` in a background preview tab. Look at the cover crop and the sketches in the dark theme. Close the tab and stop the server.
7. **Hand it over in Portuguese**: what the post covers, the cover and why, what you verified (with sources), and what you couldn't verify. **Do not publish until Pedro says so.**
8. **Publish** when he approves: commit the post and its `public/thoughts/<slug>/` folder, then push to `main`. Vercel deploys on push.
9. **Narrate** if he wants it (ask): `npm run narrate -- <slug>`. The ElevenLabs keys are in `.env.local`. It reads only the paragraphs (not headings, lists or the quote), takes a minute, and spends ElevenLabs credits on every run. Commit `narration.mp3` and `narration.json`. Run it again whenever the paragraphs change.
10. **Translate** to Portuguese if he wants it (ask): see below.

## The Portuguese version

`content/thoughts/catch-the-wave.pt.md` is the reference.

- **Brazilian Portuguese, same voice**: casual, first person, "você", "a gente" where it fits. Same paragraphs, headings, list, pull quote and links, in the same order. Don't add or drop ideas.
- **Front matter**: only `title`, `description`, `coverAlt` and `coverCredit` ("… Domínio público."). The date, cover and tags come from the original.
- **Dates and titles change between countries**: a film's Brazilian title and release date can differ from the US ones. Check them, or keep the wording vague ("estreia agora em dezembro").
- **Sketches**: copy each SVG to `public/thoughts/<slug>/pt/` and replace the text inside its `<text>` elements (the embedded Excalifont has the accents). Portuguese runs longer: render it (`qlmanage`, on a copy with a padded square `viewBox`) and nudge a label's group `translate(...)` when it hits an arrow or the edge. Point the pt markdown at the `pt/` copies.
- **Narration**: `npm run narrate -- <slug> --lang pt`, same voice. Commit the files in `pt/`.

## The cover

A public-domain artwork. Pedro doesn't want images everyone has already seen: he turned down Hokusai's *Great Wave* for that reason.

1. **Check `content/covers/` first.** It holds artworks he has saved for future posts, with ready-made front matter.
2. **Search museum open-access collections**, not Google:
   - The Met (CC0): `https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=<terms>&hasImages=true&isPublicDomain=true&limit=20`, then `/public/collection/v1/objects/<id>` for `primaryImage`, `objectURL` and the date.
   - The Smithsonian (Freer and others) through Wikimedia Commons files sourced from the museum. The Commons API is `action=query&prop=imageinfo&iiprop=url|size|extmetadata`. Check `LicenseShortName`.
   - The Art Institute of Chicago's API sits behind a Cloudflare challenge, so curl fails there.
   - Send a generic User-Agent, and put downloads in their own scratchpad folder.
3. **Bring 4 or 5 options.** Show them with `html_render` cropped the way the site crops them: 32:15 for the post hero and 5:4 for the card. Tell the story of each work in a few lines (who made it, what is behind it, how it connects to the post), with a source link. Recommend one. He chooses from the stories.
4. **Prepare it**: museum scans often have a black or paper border (the Met's *Northeaster* had about 20px of black on every side, and it showed up as bars on the live banner). Look at the full image, crop the border off the original with `sips -c <h> <w> --cropOffset <y> <x>` and leave a safety margin. Then `sips -s format jpeg -s formatOptions 72 -Z 1200 <in> --out public/thoughts/<slug>/cover.jpg` (around 200 to 450 KB). Set `coverPosition` so the subject survives both crops.
5. **Front matter**: `coverAlt` describes what the picture shows. `coverCredit` follows `"Artist, Title, year. Museum. Public domain."`, which the post shows at the bottom.
