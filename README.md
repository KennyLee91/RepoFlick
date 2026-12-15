<h1 align="center"><img src="docs/mark.svg" width="42" height="42" align="absmiddle" alt=""> RepoFlick</h1>

<p align="center"><strong>Turn a GitHub list into a playlist of real project demos.</strong><br>
Watch README videos, GIFs and screenshots without opening a tab for each repo.</p>

<p align="center"><a href="https://github.com/KennyLee91/RepoFlick/releases/latest/download/RepoFlick.zip"><strong>Download RepoFlick.zip</strong></a>　·　<a href="#install">Install</a>　·　<a href="docs/使用说明.md">简体中文</a>　·　<a href="https://github.com/KennyLee91/RepoFlick/releases/latest">Release notes</a></p>

![RepoFlick in Edge showing btop, finding lazygit, hiding stars in blind mode and revisiting saved demos](docs/demo.gif)

<sub>Recorded in Edge with <a href="https://github.com/aristocratos/btop">btop</a> and <a href="https://github.com/jesseduffield/lazygit">lazygit</a> from <a href="https://github.com/rothgar/awesome-tuis">awesome-tuis</a>. Load times shortened. <a href="docs/preview.png">Still image</a></sub>

## Install

**Chrome or Edge 116+ · No sign-in or API key required**

1. Download [RepoFlick.zip](https://github.com/KennyLee91/RepoFlick/releases/latest/download/RepoFlick.zip) and extract it into a folder you can keep. The automatic source archives require a build.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the folder containing both `manifest.json` and `content.js`. Refresh any GitHub tabs that were already open.

**Try it now** — Open [awesome-tuis](https://github.com/rothgar/awesome-tuis), click **Demo mode** in the lower right, press <kbd>/</kbd>, type `lazygit` and press <kbd>Enter</kbd>. You can also start from [Trending](https://github.com/trending) or [repository search results](https://github.com/search?q=terminal&type=repositories).

## Browse without losing your place

| To do this | Use |
| --- | --- |
| Move between projects | Scroll over the player or press ↑ / ↓ |
| Browse one project's screenshots and videos | ← / → |
| Search the playlist by owner or project | / then Enter |
| Pause video or freeze a GIF frame | Space |
| Save a project for later | S, then open **Saved** to revisit it |
| Reveal a hidden project or open its repository | Enter |
| Toggle theater mode or go back | F / Esc |

**Would you pick the same project without the star count?** Turn on **Blind mode**, save a few demos, then reveal your picks. Names and stats disappear from the player. The original footage can still contain clues.

## How it works

RepoFlick reads repository links on the current page. On Awesome lists it looks for direct GitHub links in list entries, tables and paragraphs on repositories with `awesome` in their name. Open the player and it reads a public README, prioritizing clips and GIFs while filtering out common badges and logos.

- **Network** — Repository pages are requested without account credentials. The next project's metadata may load ahead. Parsed results are cached in the tab for up to 15 minutes, with a limit of 100 entries.
- **Privacy** — No analytics or companion server. Bookmarks stay in extension storage. Saving never stars a repo on your behalf.
- **Limitations** — Media must be available through supported GitHub hosts. Private projects, third-party embeds and text-only READMEs may have no preview. Press ↓ to continue.

Found a demo we missed? [Open an issue](https://github.com/KennyLee91/RepoFlick/issues/new) with the public repo URL, the media you expected and your browser version.

## Build and test

Use Node.js 22+ and npm. Load the resulting `dist/` directory as an unpacked extension.

```sh
npm ci
npm run build
npm test
npm run test:live
```

The build also produces `RepoFlick.zip`. Tests run in a fresh browser profile with intercepted fixtures. The live suite adds checks against public GitHub pages. On Windows the tests use installed Edge by default. For Playwright Chromium, run `npx playwright-core install chromium` and set `BROWSER_CHANNEL=chromium`. Screenshots go to `test/output/`.
