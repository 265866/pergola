# Working on Pergola

Read [CONTRACT.md](CONTRACT.md) first. It has the rules every part follows, what each part does, and who
owns which files.

## This repository is public

Never name or describe a private project, host, person or account in code, comments, tests, the gallery,
commits or pull requests. Demo data is invented. Sample themes are named by color. Say what a rule is
for, not which app asked.

## Commands

- `bun run verify` runs every check at once. Run it before each commit that ends a piece of work.
- `bun run gallery` serves every part in every state.
- `bun test tests/unit/<folder>` runs one group's tests. `bun run test:browser` drives Chromium.
- `bun run test:popups` drives dialogs, menus, selects, comboboxes and toasts. `--browser firefox` or
  `webkit` picks another engine, and `--only <case>` one case.
- `bun run screenshots:update <Part>` saves new pictures for the parts named. **Look at them** before
  committing.
- `bun run static` writes `static.css` and `theme-init.js` again.
- `bun run format` fixes formatting. Use Bun, never npm or yarn.

## Adding or finishing a part

1. Read its section in CONTRACT.md and the types in its file. Keep the types. If one is wrong, fix it, its
   comment, the gallery and CONTRACT.md in the same commit.
2. Write the component. Remove the call to `stub()` or `notBuilt()`.
3. Put its styles in `src/<folder>/<Part>.css`, and import that once from the folder's `index.css`.
4. Show every state listed in the contract in `gallery/parts/<slug>.tsx`. A dialog, a menu or a whole frame
   gets `solo: true`.
5. Test what it does in `tests/unit/<folder>/<slug>.test.tsx`, by role and name. Test layout, real focus
   and anything a fake page cannot do in `tests/browser/<folder>.browser.ts`.
6. Save its pictures, look at all four of each, and run `bun run verify`.

A new part also goes in `contract/parts.ts`, in CONTRACT.md and in the folder's `index.ts`. Add one only
when two apps need it.

## What the checks hold you to

- `check:css`: the layer, the prefix, tokens for colors and type sizes, the breakpoints, one folder per
  class, no `!important`, no element selectors.
- `check:source`: `| undefined` on optional props, no imported CSS, no style tags, no fetching, no
  `Date.now()`, no dependency but React.
- `tests/browser/css.browser.ts`: `pergola-css` keeps every style a part needs. It finds classes by reading
  the source, so write each class name out whole.
- `tests/unit/engine.test.ts`: the package loads, and every built part draws, in an engine with no window,
  no timers and no `Intl`.
- `tests/browser/policy.browser.ts`: every state opens in both modes and both sizes with no policy error,
  no React warning, no outside request and no accessibility failure.
- `typecheck`: TypeScript 7 and 6, under the compiler settings of three kinds of app.
- `check:package`: installs from the archive GitHub would make, and builds with Bun and with Vite.

Never loosen a check to get past it. If a rule is wrong, change the rule on purpose, in its own commit.

## Style

- Comments say what the code cannot. No narration, no history.
- Text in the interface is short and plain. A button says what it does.
- Compare focus with `expectFocus()` from `tests/render.tsx`. Comparing two elements directly prints the
  whole page when it fails.
- Conventional Commits. Note every change an app can see in CHANGELOG.md. A renamed class, attribute, prop
  or token is such a change.
