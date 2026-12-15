# RepoFlick

**Turn a GitHub list into a playlist of real project demos.**

Watch README videos, GIFs and screenshots without opening a tab for every project. RepoFlick runs on GitHub in Chrome and Edge 116+. No account, API key or companion service required.

[Download RepoFlick.zip](https://github.com/KennyLee91/RepoFlick/releases/latest/download/RepoFlick.zip) · [中文安装与使用说明](docs/使用说明.md)

![RepoFlick showing btop's README screenshot beside a searchable playlist](docs/preview.png)

Preview captured in Edge using [btop](https://github.com/aristocratos/btop) from [awesome-tuis](https://github.com/rothgar/awesome-tuis).

## Try it

1. Extract [RepoFlick.zip](https://github.com/KennyLee91/RepoFlick/releases/latest/download/RepoFlick.zip) or build from source.
2. Open `edge://extensions` or `chrome://extensions`, enable **Developer mode** and select **Load unpacked**. Choose the directory containing the built `content.js` and `manifest.json` files.
3. Open [awesome-tuis](https://github.com/rothgar/awesome-tuis), [Trending](https://github.com/trending) or a [repository search](https://github.com/search?q=terminal&type=repositories). Refresh any tabs that were open during installation.
4. Click **Demo mode** in the lower right corner. In awesome-tuis, press **/**, type **lazygit** and press **Enter** to watch its demo.

| Control | Action |
| --- | --- |
| / | Search the playlist by owner or project name. Enter jumps to the first match. |
| Wheel or ↑ / ↓ | Change project. Scrolling over the playlist scrolls the list. |
| ← / → | Browse media in the current README |
| Space | Pause or resume video, or freeze a GIF frame |
| S | Toggle a local bookmark |
| Enter | Open the public repository or reveal its name in blind mode |
| F | Toggle theater mode |
| Esc | Leave theater mode or close the player |

Blind mode masks names and stats in the interface. The original demo may still identify the project. Save a shortlist and revisit it in **Saved**.

## Scope and privacy

- Uses the current page of repository results, Trending, or a repository whose name contains `awesome`. Only direct GitHub repository links are collected from list entries, paragraphs and tables.
- On opening the player, RepoFlick fetches the selected public repository page without account credentials. It can preload the next project's metadata. It keeps up to 100 parsed results for 15 minutes within that tab.
- Media is loaded from GitHub and supported GitHub content hosts. External embeds, unlinked demos, private projects and some image formats may be skipped. Ranking is heuristic. Some projects have no playable preview.
- Bookmarks stay in the extension's local browser storage. No analytics, GitHub write operations, automatic stars or third-party backend. Use **View repo** to star a project on GitHub.
- This is an independent browser extension. Layout changes on GitHub may break extraction.

## Development

Use Node.js 22+ and npm. Run `npm ci`, then `npm run build` to create `dist/` and `RepoFlick.zip`. Load `dist/` in the browser.

`npm test` launches a fresh browser profile and runs local fixture tests with intercepted requests. `npm run test:live` adds network tests against public GitHub pages. Windows defaults to installed Edge. For Playwright Chromium, install the matching browser with `npx playwright-core install chromium` and set `BROWSER_CHANNEL=chromium`. Test screenshots go to `test/output/`.
