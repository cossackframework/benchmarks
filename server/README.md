# Server

Five tests of the users app from [`../first-load`](../first-load): requests per second, cold start, what a reader sees in the browser, the `dev` command and the build.

## Run it

You need Linux, Node.js 24, pnpm 12, PHP 8.3 or later with PHP-FPM and OPcache, nginx, Composer, and the [FrankenPHP](https://frankenphp.dev) program saved as `server/laravel/frankenphp`.

```sh
cd server
pnpm install
pnpm exec playwright install chromium
pnpm run setup
pnpm run start
pnpm run requests
pnpm run browser
pnpm run dev
pnpm run builds
```

Run `builds` last, or run `setup` again after `dev`: `dev` deletes the builds. Results go to `results/`.

`SERVER_CORE`, `LOAD_CORES` and `BUILD_CORES` choose the CPU cores, `MACHINE` is a description of the computer for the results, `ROUNDS` and `SECONDS` the length, and `PHP_FPM` the PHP-FPM program. Every test runs in a network of its own (`isolated.sh`).

## The rules

- All JavaScript frameworks run in production on the same Node.js, not on Wrangler or another local copy of Cloudflare. Laravel runs on PHP.
- Each server gets one CPU core, the same one. The load comes from other cores.
- Every program gets the same small set of environment variables. Astro and Next.js act differently when they see a coding agent.
- The servers take turns in each round, and a result is the median of the rounds.
- `start`, `dev` and `builds` wait until the disk is quiet, and repeat a sample if another program kept it busy. `requests` repeats a sample if the server did not have its core to itself, or if that core was slow at the moment: `pace.mjs` times a fixed piece of work on it before and after.
- Before the load, a browser adds, changes and deletes users. The next page must have the changes, so nobody can answer with a stored copy. Each request reads `data/users.json`.
- No developer tools. Astro and Next.js have them on in `dev`, so we turned them off. Cossack has them off until you ask, and TanStack Start's empty starter has none.

## The tests

**`requests`**: after a warm-up of 20 seconds for each server, 32 open connections ask for the page as fast as they can. No compression. `perCpuSecond` divides by the CPU time that the server used, and `cpuShare` shows that the server was the limit. `plain-node` is Node.js with no framework, which reads the same file, as a ceiling.

**`start`**: from starting the program to the first complete page, asked for at once. `port` is when it accepts a connection, `says` is what it prints itself, and `afterRest` is the first page after two quiet seconds.

**`browser`**: Chromium opens the page of a warm server, on this computer (`desktop`) and with the limits that Lighthouse uses for a phone: 1.6 Mbit/s, 150 ms and a CPU four times slower (`phone`). Times are in milliseconds.

- `firstByte` is the time to first byte (TTFB). In `phone`, Chromium leaves its own network delay out of this number, so use the one in `desktop`.
- `firstPaint` and `largestPaint` are FCP and LCP. `works` is the first press on a Delete button that did something, and `blocked` is the time that scripts kept the page from answering.
- `answer` is when the row is gone.
- Every server is behind the same small proxy, which compresses for all of them, because only some compress by themselves.

**`dev`**: from the command to a Delete button that works in a browser, with no cache and again with it. `says` is the "ready" that the tool prints.

**`builds`**: the starter's own `build` script, with no cache and again with it, on eight cores. Next.js checks the types in its build and the others do not. `typesInside` is that part of its time.

## The servers

| Name | What it is |
| --- | --- |
| `cossack`, `astro-react`, `tanstack-start`, `next` | The apps of `../first-load`. All four move between pages in the browser: Astro needs its `<ClientRouter />` for that, so we turned it on |
| `next-dynamic` | Next.js without Cache Components, which its starter turns on. It makes the page in one piece |
| `laravel-fpm` | Laravel with Livewire on nginx and PHP-FPM, four workers, OPcache on |
| `laravel-octane` | The same app on Octane with FrankenPHP, four workers. It stays in memory, as the Node.js apps do |

Laravel's caches for configuration, routes and views are on. Its starter keeps sessions in a database. We keep them in a cookie, because no other app here uses a database. PHP answers in several processes, so a change to the file takes a lock.

## What it does not tell you

- The published results come from one computer: Intel Core i7-8700 (6 cores, 12 threads, 3.2 GHz), 48 GB DDR4-2133, Windows 11 Pro, and Ubuntu 26.04 in WSL2 with 23 GB of memory. It did little else at the time. `requests.json` has every round, so you can see how much they differ. Another processor gives other numbers.
- **It does not tell you how fast your app will be.** That depends on much more than the framework: the database and its queries, the runtime and its version, the server and how far it is from the reader, caching, images, and your own code. One slow query can cost more than every difference in these tables.
- This page has no database, so the framework is nearly all there is to measure. In a real app its share is smaller.
- The apps do not do the same work. Livewire starts a session and signs its state, and Next.js sends the page in two parts.
- The two Laravel servers have different versions of PHP. See `results/`.
- The page has no images, no fonts and little text, so FCP and LCP are the same here. On a real page, LCP is mostly your images.
- The two Next.js servers differ from visit to visit in `browser`. When we repeated the test, `works` on the phone was anywhere from 1.3 to 1.7 seconds, and the first paint of `next` on the desktop was either about 0.06 or about 0.35 seconds. So its medians can move between runs of the same version.
- One core says nothing about how well a server uses many.
- It says nothing about Cloudflare Workers, where Cossack also runs.
- We make Cossack, and we know it best. If we set up another framework badly, send us a better way.
