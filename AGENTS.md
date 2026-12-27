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
  One file alone is `PERGOLA_BROWSER=1 bun test --timeout 30000 ./tests/browser/<file>`. With
  `PERGOLA_ENGINE=firefox` or `webkit` as well, the files `tabs`, `early`, `copy`, `later` and
  `toasting` run in that engine.
- `bun run test:popups` drives dialogs, menus, selects, comboboxes and toasts. `--browser firefox` or
  `webkit` picks another engine, and `--only <case>` one case.
- `bun run screenshots:update <Part>` saves new pictures for the parts named. **Look at them** before
  committing.
- `bun run static` writes `static.css` and `theme-init.js` again.
- `bun run count` prints the bytes and the counts that the budgets are about, for this or another checkout.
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
- `check:starters`: two brand new apps, from `bun init --react` and `create-vite`, follow the README with their own
  compiler settings. Both build without a warning and open in a browser, also from Bun's development server.
- `check:docs`: each block of README.md and LOADING.md does what it says, exactly as it is printed. A new block
  needs a step in `tools/check-docs.ts`.
- `check:source` also fails when two files import each other. Bun's development server then draws nothing.

Never loosen a check to get past it. If a rule is wrong, change the rule on purpose, in its own commit.

- `check:budgets`: the bytes of five apps, and what a start, a refresh, an hour and an opened menu make a page do.
  The limits are in `tools/budgets.ts`. `bun run count` prints the numbers of a checkout. Raise a limit only
  for something worth its cost, and say so in the commit.

## What keeps it fast

Know these before you change the files named.

- **Clock** (`src/provider/clock.ts`): one timer, for the next moment at which a text changes. A part that
  shows time gives `useClock` a `next` that is never later than its text's next change, and an `id` with
  all that `next` uses. A `next` that is late leaves an old text on the page.
- **Which answer wins** (`src/hooks/pollEntry.ts`): the rule is at the top of `PollEntry`. Whatever brings data in
  goes through `take`, and whatever makes old answers wrong through `outdate`. What is newer is told by
  `clock.exact()`, because `clock.get()` may be a second behind.
- **Open layers** (`src/provider/layers.ts`): one list holds the order of everything open. Escape, focus and
  what a dialog hides all read it, and none of them keeps an order of its own. What a dialog does when it
  opens happens in one effect, which depends on nothing that a redraw changes.
- **Small fonts** (`tools/build-fonts.py`, `fonts.css`): the browser tests turn hinting off, and people do not.
  `tests/browser/text.browser.ts` runs with it on, and measures the space between words and where a label sits
  in its button. Each font's name holds a hash, which the script writes.
- **Same objects** (`src/lib/keep.ts`): a poll's answer is made of the objects of the last one wherever they
  read the same. So `===` means "says the same", and nobody may change an answer or a row in place.
- **Row elements** (`src/table/DataTable.tsx`): a row, its state and `columns` stand for one React element,
  and React skips an element that it is given again. Whatever a row draws must come from those three or from
  a hook inside the row. A new field of `TableRowState` goes in `STATE`, and the types say so if it is missing.
- **The start** (`bench/apps/start.tsx`): the `start` budget counts what a drawn page does from its script to its
  data. Whatever a page does not need by then waits for its first use: the phone's menu is laid out when it is first
  opened (`data-menu-unused`), and `UpdatedAgo` makes the first use of `Intl` in idle time. `dates` is 0 while the
  data is drawn, and must stay so.
- **Links** (`src/layout/alike.ts`): an app writes its links anew each time, so `memo` compares what they say. It
  sees through plain records, lists and elements only, and takes the rest for new.
- **Anything that moves** makes the browser go through the whole page for each frame, as long as an
  IntersectionObserver watches something, and Chromium has one for links. Each placeholder adds to every such
  frame. Changing opacity alone does not start this. So a moving part shows only while it says something.
- **Settling** (`src/lib/settleRows.ts`): after a sort of more than 150 rows, those of that table that are out
  of view wait for idle time. They have to be back within a second of the first sort, because find and screen
  readers miss them.
- **Popups** (`src/controls/popup.tsx`): the highlight is an attribute that the code sets by hand, so moving
  through a list draws nothing. `watchPlace` follows a control that moves, with an IntersectionObserver. A
  press belongs to the popup it opened: `useRelease` lives and ends with that. It watches the list, and takes
  any change that this file does not make itself as the end of the press. A popup inside a dialog
  waits in `useAfterAround` until the dialog has opened, because React runs what is inside first.
- **`aria-modal`** (`src/controls/overDialog.ts`): it is set by hand and goes while something outside the
  dialog can be reached. Anything new that is drawn over a dialog calls `reachOverDialogs()`.
- **Early input** (`src/lib/hydrating.ts`): a field can be used before the script has come, and React tells
  nobody. A part with an `<input>` or a `<select>` calls `useEarly`. `tests/browser/early.browser.ts` has them
  all on one page, and also runs with `PERGOLA_ENGINE`.
- **Icons** (`src/lib/icons.tsx`): each call to `icon()` has `/* @__PURE__ */`, or Bun keeps icons that
  nothing draws.
- **`pergola-css`** (`src/build/css.ts`): it finds class names by reading the source, so write each out whole. In an
  app's file, every mention of an exported name counts. Too much is fine, too little is not.
- **Fonts** (`fonts.css`): another version of Inter or JetBrains Mono needs `tools/build-fonts.py` again, for
  the files and for the measures of the fonts drawn until they come.
- **Fingers** (`tests/browser/touch.browser.ts`): whatever answers to more than it draws keeps that room free, by a
  margin or by the padding of the part around it. The test looks at every state of every part, on a phone and on a
  wide touch screen, for two targets that share any.
- **One clipboard** (`src/hooks/useClipboard.ts`): `newest` counts every copy on the page. Whatever waits asks
  after each wait whether it still is the newest, before it writes, says or calls anything.
- **`drawPage`** (`src/build/page.tsx`): it turns `style` attributes into `data-pg-style`. Its script's hash is
  part of what an app puts in its policy, so a change to it is one an app can see. Each script gets a tag, React's
  first, because the browser takes input between two scripts and not between a script and its imports.

## Style

- Comments say what the code cannot. No narration, no history.
- Text in the interface is short and plain. A button says what it does.
- Compare focus with `expectFocus()` from `tests/render.tsx`. Comparing two elements directly prints the
  whole page when it fails.
- Conventional Commits. Note every change an app can see in CHANGELOG.md. A renamed class, attribute, prop
  or token is such a change.
