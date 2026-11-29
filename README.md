# Astronomical

A daily space trivia game. Seven prompts a day, 25 seconds each. Any right answer counts, but rarer answers launch you farther from Earth.

## How it works

- `src/data/*.js` holds the prompts. Each prompt lists its accepted answers in six tiers:
  `o` Low Orbit (10), `j` Space Junk (15), `l` Lunar (30), `c` Comet (60), `d` Deep Space (85), `a` Astronomical (100, exactly one).
  Separate answers with `;` and alternate spellings with `/`.
- `src/engine.js` matches typed answers (typos, plurals, alternate names).
- `src/template.html` is the game page.
- `npm run build` writes the finished site to `public/`. Vercel runs this on every push.
- `npm run check` looks for duplicate answers, placeholders and incomplete sets.

## Run it locally

```
npm run build
npx serve public
```
