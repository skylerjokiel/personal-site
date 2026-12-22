# skylerjokiel.com

Personal site: blog, projects and resume. Built with [Astro](https://astro.build), hosted on Vercel. It ships no JavaScript.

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

- **Projects:** one file each in `src/content/projects/`. `status` is `active`, `paused` or `done`. Active ones also show on the home page. Bump `updated` when you make progress.
- **Resume:** the page is `src/pages/resume.md` and the download is `public/skyler-jokiel-resume.pdf`. Update both together, along with `date` at the top of the page.
- **Look:** `src/style.css`.
- **Post images:** `public/images/posts/`.
