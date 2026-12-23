# First load

How much JavaScript does a browser download for one small page? This builds the same page with four frameworks and counts.

The page has a heading, three notes and a Like button. The server keeps the count, and the button calls it without a reload.

## Run it

You need Node.js 24 and pnpm 12.

```sh
cd first-load
pnpm install
pnpm exec playwright install chromium
pnpm run setup
pnpm run measure
```

`setup` installs each app from its lockfile and builds it. `measure` writes `results.json` and prints a table. It uses the ports 4711 to 4714.

## What it does

`measure.mjs` starts each production build, opens the page in Chromium with an empty cache, and adds up the script files. It compresses every file itself with gzip, level 9, so that a server's own settings make no difference. 1 KB is 1,000 bytes. Script inside the HTML is not in the number, but `htmlGzip` in the results includes it.

It stops with an error if the content is not in the HTML that the server sends, if the button reloads the page, if the server forgets the likes, or if two visits download different scripts.

## What is in here

- `apps/` holds the four projects. Each is the framework's own starter with our page in it.
- `changes/` holds what we wrote on top of each starter. The line counts come from these files.
- `results.json` holds the last result.

## What it does not tell you

- The numbers are nearly all the fixed cost of a framework. They say little about a large app.
- Next.js, TanStack Start and Cossack include a router for moving between pages. Astro does not.
- The Astro page uses React for the button, so that all four keep the count in a component. Astro does not need React for this, and a plain script is much lighter.
- It does not measure speed.
- We make Cossack. If one of these pages is not how you would write it, send us a better one.

## Licence

MIT, for what we wrote. The starters belong to their projects: Cossack, Next.js, TanStack and Astro, all MIT.
