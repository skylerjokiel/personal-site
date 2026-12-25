# Instructions for coding agents

This is skylerjokiel.com, Skyler Jokiel's personal site: an Astro site on Vercel that looks like an early black-and-white Macintosh. `README.md` says where everything lives and how to edit each part. Read the entry for the part you're changing, and update it when your change makes it wrong.

## Rules

- **Pushing to `main` publishes the site.** Work on a branch, and merge only when Skyler has said to publish that change. This includes fixes.
- **Push finished work, not every commit.** Each push to any branch uses up one of a limited number of Vercel deployments a day. After a merge, check that Vercel published it.
- **This repository is public.** Keep keys, Skyler's phone number and personal email address out of it, including the resume PDF. Keys go in `.env`, which git ignores.
- **Don't make up facts about Skyler,** in text on the site or in what Lefty knows. Ask instead.
- **Avoid new dependencies.** The site has three and no UI framework: use Astro components, plain TypeScript and plain CSS.

## Commands

Needs Node 24.

```bash
npm install
npm run dev      # http://localhost:4321, drafts included
npm run build    # the only automatic check, also run by GitHub on every push
npm run preview  # the built site
```

There are no tests or linter, and the build doesn't check types, so look at your change in a browser:

- **Both modes.** Desktop mode needs a window at least 1000 pixels wide. Paper mode is everything narrower, and the switch is in the menu.
- **The built site too, if you touched CSS.** The build loads stylesheets in a different order from `npm run dev`, so rules of equal weight can win in one and lose in the other.

## Things that catch people out

- **Every page is used twice.** Paper shows it as a page, and Desktop loads its `main` into a window. Desktop's own windows and icons are in `src/components/Desktop.astro`, inside a `<template>` that `src/scripts/desktop.ts` puts on the page.
- **About is written twice.** `src/components/About.astro` is the bulletin board in Desktop, and `src/pages/about.astro` is the plain page in Paper. Keep their facts in step.
- **Styles are shared.** Search all of `src` for a class name before you add it. After changing `src/style.css`, look at About in Desktop mode, which is the easiest to break, and at Lefty's themes in `src/assistant/themes/`.
- **What visitors change stays in their own tab.** It goes through `src/scripts/session.ts` and must survive a refresh and a switch to Paper. "Reset" must undo it.
- **Lefty's abilities are spread over several files.** A new action needs its name in `src/assistant/vocabulary.js`, the code in `actions.ts` and a line in the `PROMPT` in `api/assistant.js`. If it should work without the AI, it also needs an entry in `offline.ts`.
- **`npm run dev` uses the live site's AI** unless `.env` has a key, so changes to `api/assistant.js` don't show up there. The README says how to test them.
- **AI requests cost money** and share a small monthly credit with visitors. Test with a few messages, not a loop.

## Style

- **Look:** black, white and gray, with pixel art, Chicago for titles and Helvetica for text. Keep it minimal. Apart from photos and screenshots, color belongs only in Lefty's themes and effects.
- **Words on the site:** plain, short and friendly.
- **Code:** match the file you're in. Comments are full sentences that explain why, not what.
- **Commits:** one short sentence that starts with a verb, such as "Add a copy button to the notepad".
