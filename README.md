# skylerjokiel.com

Personal site: blog, projects and resume. Built with [Astro](https://astro.build), hosted on Vercel. It looks like an early black-and-white computer and has two modes, which visitors on wide screens can switch between:

- **Window mode** opens everything in windows you can drag, close and reopen. It's the default on screens at least 1000 pixels wide.
- **Traditional mode** is standard pages. Smaller screens always get it, and so does anyone without JavaScript.

Every page is built once as a standard page. Window mode loads the same pages into windows.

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
  description: Optional, used in search results and RSS.
  draft: true # optional, hides it from the live site
  ---
  ```

- **Projects:** one file each in `src/content/projects/`. `summary` is the line on the home page. `status` is `active`, `paused` or `old`. Active ones also show on the home page. Bump `updated` when you make progress.
- **Resume:** the page is `src/pages/resume.md` and the download is `public/skyler-jokiel-resume.pdf`. Update both together, along with `date` at the top of the page.
- **Look:** `src/style.css`. Window behavior is in `src/scripts/desktop.ts`, and the desktop's icons and first windows are in `src/components/Desktop.astro`.
- **Terminal:** its few commands are in `src/scripts/terminal.ts`. `ls` lists the desktop's icons. Posts can be opened by name too.
- **GitHub window:** repositories and followers load live. The contribution calendar comes from `api/contributions.js`, a small Vercel function whose result is kept for a day. The local view shows a copy from when it started. Pinned repositories are listed by hand in `src/scripts/github.ts`.
- **LinkedIn window:** the text is in `src/components/LinkedIn.astro`. Update it along with the resume.
- **Sudoku:** the puzzles are at the top of `src/scripts/sudoku.ts`. A new one needs exactly one solution.
- **Post images:** `public/images/posts/`.
