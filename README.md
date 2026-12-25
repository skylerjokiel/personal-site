# skylerjokiel.com

Personal site: blog, projects and resume. Built with [Astro](https://astro.build), hosted on Vercel. It looks like an early black-and-white computer and has two modes, which visitors on wide screens can switch between:

- **Desktop** opens everything in windows you can drag, close and reopen. It's the default on screens at least 1000 pixels wide.
- **Paper** is standard pages. Smaller screens always get it, and so does anyone without JavaScript. A note at the top (`src/components/DesktopNote.astro`) points visitors to Desktop mode, until they close it.

Every page is built once as a standard page. Desktop mode loads the same pages into windows.

```bash
npm install
npm run dev
```

## Editing

- **New post:** add `src/content/blog/my-post.md`. The file name becomes the URL, `/blog/my-post`.

  ```md
  ---
  title: My post
  date: 2026-12-22
  description: A line or two for Google, link previews and RSS.
  draft: true # optional, hides it from the live site
  ---
  ```

- **Something on another site,** such as an interview: write a short post about it and add `source` at the top with a `name` and `link`, as in `leaving-big-tech-for-a-startup.md`.
- **Books:** what I'm reading and have read are in `src/books.json`, one line per book. Finished books are grouped by topic, and a new topic there gets its own heading. Each title links to its Goodreads page by title and author. If one goes to the wrong place, add the right address as `link`. The shelves are drawn in `src/shelf.css`, and each book's look comes from its title. A recommendation list is a normal post with `books: true` at the top, so it shows on both the Blog and Books pages. The starter lists are drafts: fill one in, then remove `draft: true`.
- **Projects:** one file each in `src/content/projects/`. `summary` is the line on the home page. `status` is `active`, `paused` or `old`. Active ones also show on the home page. `icon` is for Desktop mode, where a project's icon opens its `link`: a GitHub repository shows its README in a window. To give a project its own page instead, add one in `src/pages/projects/` and set `page`. New icons go in `src/components/Art.astro`. Bump `updated` when you make progress.
- **Resume:** the page is `src/pages/resume.md` and the download is `public/skyler-jokiel-resume.pdf`. Update both together, along with `date` at the top of the page.
- **Google and link previews:** each page passes its title and description to `src/layouts/Base.astro`, which writes everything Google and chat apps read. The picture in a pasted link is drawn at each build by `src/preview.ts`, with the page's title in a window. Posts get theirs automatically. For any other new page, add a line to the list there, or it uses the home page's. See one at `/preview/home.png`.
- **AI agents:** `/llms.txt` tells them who I am and where everything is, and `/agents.md` is a copy. Both are made at each build by `src/agents.ts`, so new posts, projects and books show up by themselves. The lines about life outside work are written there, so keep them in step with the About page. Posts and the resume also come as plain text for agents, at the same address with `.md` on the end.
- **Look:** `src/style.css`. Window behavior is in `src/scripts/desktop.ts`, and the desktop's icons and first windows are in `src/components/Desktop.astro`.
- **Terminal:** its few commands are in `src/scripts/terminal.ts`. `ls` lists the desktop's icons. Posts can be opened by name too. `js` turns it into a JavaScript console (`src/scripts/console.ts`), left out of `help` on purpose. `touch notes.txt` and `echo "hello" > notes.txt` put files on the desktop, `run` runs the ones that end in `.js`, and `rm` deletes them. These are only in `help -all`.
- **GitHub window:** it opens with a copy saved in the site, then swaps in anything newer. The copy is taken from GitHub at each build, or from `src/profile.json` if GitHub doesn't answer. The contribution calendar comes from `api/contributions.js`, a small Vercel function whose result is kept for a day. The local view shows a copy from when it started. Pinned repositories are listed by hand in `src/profile.ts`.
- **LinkedIn window:** the text is in `src/components/LinkedIn.astro`. Update it along with the resume.
- **Sudoku:** the puzzles are at the top of `src/scripts/sudoku.ts`. A new one needs exactly one solution.
- **Doodle, the drawing window:** the code is in `src/doodle/`. `index.ts` has the tools and `picture.ts` draws the shapes. Lefty draws by writing a short list of shapes, such as `oval 80 60 30 20 gray`, so it needs no image model. `examples.js` has the drawings that teach the AI the format, which Lefty also uses when the AI can't be reached.
- **Notepad:** the code is in `src/notepad/`. It's a plain text page that visitors and Lefty both write in. Lefty puts anything longer than a sentence or two there, and can read and change what's in it. It never clears away a visitor's own words unless asked to. `files.ts` has the files on the desktop, from Lefty, from Save, or from `touch` and `echo` in the terminal. Each text file opens in a notepad of its own, with a Run button if it's a `.js` file. Save in Doodle and Notepad puts a file on the desktop too, with a name it comes up with: a note's first words, or what a drawing shows, which it asks the AI (`src/doodle/name.ts`). A saved drawing also becomes the wallpaper, and opens in a Doodle window of its own. Lefty can press Save too.
- **Lefty, the assistant:** a one-button mouse who lives on the desktop. The code is in `src/assistant/`: `character.ts` draws and animates, `index.ts` runs the balloon, `actions.ts` does things to the desktop, and `offline.ts` has the answers for when the AI can't be reached. `fonts.ts` finds any font by name, on the visitor's computer or else in Google Fonts, which is only contacted when someone asks for a font. Its Macintosh, NeXTSTEP, Windows XP and Matrix looks are in `themes/`, with the icons for Windows 95; the rest are in `assistant.css`. The personality is the `PROMPT` in `api/assistant.js`, a Vercel function that asks an AI model through [Vercel's AI Gateway](https://vercel.com/docs/ai-gateway). What Lefty may do is the list in `vocabulary.js`. For requests that nothing else there covers, the AI writes JavaScript. Lefty saves it as a file on the desktop, opens it in a notepad and runs it from the terminal. `code.ts` does the running: it stops endless loops, catches errors, and loads the page again if something important breaks. Every change is checked, and it only affects the visitor's own tab. Changes last through a refresh or a visit to Paper, until the visitor asks Lefty to reset the page or closes the tab (`src/scripts/session.ts`).
  - On Vercel it needs no key. The local view passes messages on to the address at the top of `src/local-ai.js`, so it needs no key either. To test changes to the AI itself, put `AI_GATEWAY_API_KEY=...` in a file called `.env`, which stays out of git, and restart.
  - The free credit is $5 a month, and a budget of the same size in Vercel's AI Gateway settings stops requests there. After that, Lefty uses the built-in answers until the next month.
  - `ASSISTANT_MODEL` picks a different model.
- **Visitor numbers:** they're in the Analytics tab of the project on Vercel, which counts visits, pages and referrers without cookies. The code is in `src/scripts/analytics.ts`. In Desktop mode, opening a page's window counts as a view of that page. The local view isn't counted.
- **Post images:** `public/images/posts/`.

## Publishing

- **Pushing to `main` publishes the site.** Vercel builds it and puts it on [skylerjokiel.com](https://skylerjokiel.com). If the build fails, the version that's already live stays up.
- **Any other branch gets its own preview address**, which Vercel adds to the pull request.
- **GitHub builds every push too** (`.github/workflows/build.yml`), so a broken change shows a red mark before it's merged.
