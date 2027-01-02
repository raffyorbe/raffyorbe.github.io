# raffyorbe.com

My website, about my work in IT systems, operations and automation. It has case studies, stories, a For Recruiters page and AI Raffy, a chat that answers questions about my background and projects.

I built it with help from [Claude Code](https://claude.com/claude-code).

## The site

- Plain HTML, CSS and JavaScript, with no framework and no build step
- Carbon Design System's 2x grid, color tokens, icons and pictograms, with Google Sans Flex as the typeface
- A WebGL slash field behind the homepage's hero, with a still image where WebGL isn't available
- Hosted on GitHub Pages from `main`, so a push to `main` publishes it

| Path | What's there |
| --- | --- |
| `index.html` | Homepage |
| `case-studies/`, `stories/`, `for-recruiters/` | The other pages, each in its own folder |
| `404.html` | Shown for addresses that don't exist |
| `styles/index.css` | All of the site's styles |
| `styles/vendor/carbon-grid.css` | A saved copy of Carbon's 2x grid |
| `scripts/index.js` | The menu, the chat and the hero's slash field |
| `server/` | The chat server |

The header, chat panel and footer are copied into every page, so a change to one goes on all of them. When the CSS or JavaScript changes, bump the `?v=` stamp on every page so browsers fetch the new files.

To run it locally, serve the folder with any static server, such as `browser-sync start --server`.

## AI Raffy

The chat panel sends each question to a small Node and Express server on Render, which passes it to OpenAI's GPT-6 Luna along with a reference file about me. The conversation is kept in the browser tab's `sessionStorage`, and is gone once the tab closes.

The server:

- Keeps the OpenAI key and the reference file out of this repository and the browser
- Accepts browser requests only from this site and localhost
- Limits how many questions each visitor, and everyone together, can ask in 10 minutes
- Limits the length of questions, history and replies

To run it locally, add `OPENAI_API_KEY` to `server/.env` and the reference file at `references/ai-raffy.md`, then:

```bash
cd server
npm install
npm start
```
