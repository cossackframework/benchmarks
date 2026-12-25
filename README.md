# Cossack benchmarks

The measurements behind the comparison pages of [Cossack](https://github.com/cossackframework/cossack), with everything you need to repeat them.

The app is one page that manages users: a table of 24 rows from a `users.json` file, and a form to add, change and delete them. Every framework has the same page, the same rules for the input and the same file.

- [`first-load`](first-load): how much JavaScript a browser downloads for it with Cossack, Astro, TanStack Start and Next.js, and how many tokens of code we wrote, with Laravel too.
- [`server`](server): requests per second, cold start, rendering in the browser, the `dev` command and the build, for the same app, with Laravel too.

A benchmark does not say it all. How fast an app is depends on its database, runtime, hosting, caching and code, and often more on those than on the framework.

We make Cossack, so check our work. If something is unfair to another framework, open an issue or send a pull request.

MIT licensed. The starter projects belong to their own authors.
