# pagheli.github.io

Personal website of Pouya Agheli. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.

## Publish on GitHub Pages

- Create a public repository named `pagheli.github.io` (your GitHub username followed by `.github.io`).
- Push the contents of this folder to the `main` branch, including the empty `.nojekyll` file.
- In the repository, open Settings, then Pages, and set the source to "Deploy from a branch", branch `main`, folder `/ (root)`.
- The site goes live at `https://pagheli.github.io` within a minute or two.
- For a custom domain later, add a `CNAME` file containing the domain and set the DNS records GitHub lists on the Pages settings screen.

## Preview locally

The pages load their content from JSON with `fetch`, which browsers block for files opened straight from disk. Serve the folder instead:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Where the content lives

All content is in `data/`. Edit these files and push; no code changes are needed.

- `data/profile.json`: name, role, tagline, about text, research interests, social links. Set `photo` to an image path such as `assets/me.jpg` to replace the initials, `email` to show a mail button, and `cv` to a PDF path such as `assets/cv.pdf` to show a download button on the Resume page.
- `data/publications.json`: one entry per paper. `type` is `journal`, `conference`, `preprint` or `thesis` and decides the badge colour and filter. `volume`, `number` and `pages` are optional and appear in the venue line; `doi`, `arxiv` and `code` are optional and each adds a button. BibTeX is generated from the entry.
- `data/projects.json`: one entry per project. `status` is `active` or `done`; `featured: true` puts a project on the home page.
- `data/resume.json`: experience, education, skills and service. An empty `period` is hidden.
- `data/news.json`: the "Latest" feed on the home page, shown in file order.
- `data/posts.json`: blog index. The Blog tab appears only when this list is not empty.

## Writing a blog post

- Add a Markdown file to `posts/`, for example `posts/my-post.md`.
- Add an entry to `data/posts.json` with `slug`, `title`, `date` (YYYY-MM-DD), `summary`, `tags` and `"file": "posts/my-post.md"`.
- For an article hosted elsewhere, use `"url": "https://..."` instead of `file`.
- The post opens at `#post-<slug>`.

## Adding a new section

- Add a JSON file in `data/` and its name to the `names` list in `load()` in `assets/app.js`.
- Add an entry to `sections()` and a render function to `routes` in the same file.
- Icons are SVG symbols at the top of `index.html`; reuse one or add a new `<symbol>`.
