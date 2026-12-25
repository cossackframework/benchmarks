# First load

How much JavaScript does a browser download for a small app, and how much code is the app? This builds the same app with four frameworks and counts. The tokens are counted for Laravel too.

The page shows 24 users from `data/users.json`. It reads the file for every request. One form adds a user or changes one, and each row has an Edit and a Delete button. The server checks the input, saves the file, and the table changes without a reload. A wrong address shows an error and keeps what you typed.

## Run it

You need Node.js 24 and pnpm 12.

```sh
cd first-load
pnpm install
pnpm exec playwright install chromium
pnpm run setup
pnpm run measure
pnpm run tokens
```

`setup` installs each app from its lockfile and builds it. `measure` writes `results.json` and prints a table. It uses the ports 4711 to 4714. `tokens` needs no build. It writes `tokens.json`.

## What it does

`measure.mjs` starts each production build, opens the page in Chromium with an empty cache, and adds up the script files. It compresses every file itself with gzip, level 9, so that a server's own settings make no difference. 1 KB is 1,000 bytes. Script inside the HTML is not in the number, but `htmlGzip` in the results includes it.

It stops with an error if the content is not in the HTML that the server sends, if adding, changing or deleting a user reloads the page or does not reach the file, if the server accepts a wrong address, or if two visits download different scripts. `users.mjs` has these steps and `users.json` the 24 users, which every app gets again before a test.

## What is in here

- `apps/` holds the four projects. Each is the framework's own starter with our page in it.
- `changes/` holds what we wrote on top of each starter. The tokens and lines come from these files and from `../server/changes/laravel.diff`.
- `results.json` and `tokens.json` hold the last results.

We removed the two Google fonts from the Next.js starter, because the other starters load none, and turned off the developer tools of Astro and Next.js. Neither changes the script that a visitor downloads.

## Tokens

A language model reads and writes code in tokens, so they are a rough measure of what it costs to let one write the app. `tokens.mjs` counts the lines that we added to each starter, with the tokenizer `o200k_base`. Other models split text in other ways, so their numbers differ.

- `storage` is the file that reads, checks and writes `users.json`. It is the same in the four JavaScript apps. Laravel has its own, and checks the input in the component.
- `page` is all the rest: the page, the form, the table and the way to the server.
- Settings do not count, and neither does the layout that `artisan livewire:layout` writes.
- We wrote each app by hand, in the way its documentation shows, and did not shorten names. The three React apps have the same markup. Lines are at most about 130 characters long.
- It is the size of the finished code. It is not what a coding agent spends: that also reads documentation, thinks, and corrects mistakes.

## What it does not tell you

- The numbers are nearly all the fixed cost of a framework. They say little about a large app.
- All four have a router that moves between pages in the browser. In Next.js, TanStack Start and Cossack it is always there. Astro has routes from files, and its router for the browser is one line, `<ClientRouter />`, which we added. Without it Astro loads each page whole, and the total was 72.5 KB when we measured it.
- Cossack's starter also turns on view transitions and a progress bar. We built it without them, and the script was about 20 bytes smaller, because their code is always there. So we left the starter as it is. Astro's router uses view transitions too.
- The Astro page uses React for the form and the table, so that all four keep them in a component. Astro does not need React for this, and a plain script is much lighter.
- It does not measure speed.
- We make Cossack. If one of these pages is not how you would write it, send us a better one.

## Licence

MIT, for what we wrote. The starters belong to their projects: Cossack, Next.js, TanStack and Astro, all MIT.
