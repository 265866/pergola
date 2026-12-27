# Contract for the first release

This file is what five build groups code against, without talking to each other. It says who owns which
files, what every part does, and how conflicting needs were settled.

**The props are in the source.** Each part already has its file, with exported names, full types and a
comment on every prop. That file is the contract for its API. This document adds what types cannot say:
states, keys and focus, phone behavior, class names and reasons. Where the two disagree, the types win,
and the group that finds it fixes this file in the same commit.

- `bun run stubs` lists what is not built. A part is built when its files no longer call `stub()` or
  `notBuilt()`.
- `contract/parts.ts` is the same list for tools and tests.
- Parts marked "(built)" exist, with tests and gallery pages. Extend them. Do not replace them.

## Groups and files

| Group                           | Owns                                                                                                                                    | Parts to build                                                                                                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Layout and navigation        | `src/layout/`, `src/provider/labels/layout.ts`, `tests/unit/layout/`, `tests/browser/layout.browser.ts`, `gallery/example/shell.tsx`    | PageHeader (the title block), RouteFocus, Breadcrumbs, Tabs, SettingsLayout, SignInScreen                                                                                                         |
| B. Status, sections and content | `src/content/`, `src/provider/labels/content.ts`, `tests/unit/content/`, `tests/browser/content.browser.ts`, `gallery/example/needs.ts` | Card, Headline, NeedsYouList, StatusLabel, StatusDot, SeverityTag, Badge, Callout, EmptyState, ErrorState, StatTiles, KeyValue, MetaRow, Timeline, ListRow, CodeText, Collapsible, Progress/Meter |
| C. Tables                       | `src/table/`, `src/provider/labels/table.ts`, `tests/unit/table/`, `tests/browser/table.browser.ts`, `gallery/example/columns.tsx`      | DataTable, FilterBar, SearchField, Pagination/LoadMore                                                                                                                                            |
| D. Controls                     | `src/controls/`, `src/provider/labels/controls.ts`, `tests/unit/controls/`, `tests/browser/controls.browser.ts`                         | Menu, Dialog, ConfirmDialog, Toast, FormField, TextField, NumberField, Select, Combobox, Switch, SegmentedControl, SettingRow, SaveBar, CopyButton, ShortcutSheet                                 |
| E. Hooks, formatting and time   | `src/hooks/`, `src/provider/labels/hooks.ts`, `tests/unit/hooks/`, `tests/browser/hooks.browser.ts`                                     | usePoll, useClipboard, useUnsavedGuard, useShortcuts, the format helpers, RelativeTime, UpdatedAgo, Countdown                                                                                     |

A group also owns `gallery/parts/<slug>.tsx` and `tests/screenshots/<slug>/` for each of its parts. The
slug is in `contract/parts.ts`.

**The base** belongs to nobody while groups work: files in the root, `contract/`, `tools/`, `src/lib/`,
`src/provider/` except the label files, `src/theme/`, the rest of `gallery/` and `tests/`, and
`gallery/parts/Example.tsx`. If a part cannot be built without changing one of these, or without
changing another group's props, say so in the report instead of doing it.

- `static.css` is generated. If it conflicts, run `bun run static` again and take the result.
- A new icon goes in `src/<folder>/icons.tsx`, in the style of `src/lib/icons.tsx`, and is not exported.
- A new label goes in the group's own file. No key may appear in two of them.
- A new stylesheet is `src/<folder>/<Part>.css`, imported once from that folder's `index.css`.

### Using another group's part

Import it from its file, such as `../controls/Menu`, and use only its public props. It may still be a
stub, which draws a dashed box with its name, so a test looks for a role or a name only of its own
part. Hooks and format helpers that are not built throw. Until group E lands, a group that needs one
tests its own logic with a passed-in value and lists the wait in its report.

| Part                                | Needs                                                      |
| ----------------------------------- | ---------------------------------------------------------- |
| PageHeader                          | Menu (D) through `#late/menu`, MetaRow (B)                 |
| PageStrip (built)                   | Breadcrumbs (A), UpdatedAgo (E)                            |
| SignInScreen                        | Callout (B)                                                |
| SettingsLayout                      | nothing                                                    |
| NeedsYouList                        | SeverityTag (B), `confirm` (D), RelativeTime (E)           |
| Timeline                            | RelativeTime, `dayKey`, `formatDate` (E)                   |
| KeyValue, CodeBlock                 | CopyButton (D)                                             |
| DataTable                           | NativeSelect (D) to sort cards, EmptyState, ErrorState (B) |
| SearchField                         | useShortcuts (E), Keys (D) for the hint                    |
| CopyButton                          | useClipboard (E)                                           |
| ConfirmDialog                       | KeyValue, Callout (B)                                      |
| ShortcutSheet                       | useShortcutList (E)                                        |
| useUnsavedGuard                     | `confirm` (D)                                              |
| RelativeTime, UpdatedAgo, Countdown | the format helpers (E)                                     |

### Running text

`pg-prose` in `static.css` styles plain elements that have no class, for documentation made by hand or from Markdown.
It is the one exception to rules 1 and 2 below, in a file of its own, `prose.css`. It reaches only what is
inside it, and nothing that has a class. `styles.css` does not have it: a page of the app has the parts.

## Rules for every part

1. **CSS.** Every rule is in `@layer pergola`, on classes with the `pg-` prefix, in the part's own
   stylesheet. Only tokens for colors and type sizes. A component never imports CSS or adds a style tag.
2. **Every element a part draws has a `pg-` class.** The reset in `base.css` reaches only those.
3. **Variants are data attributes**, such as `data-tone="danger"`, not more classes. An app may target
   a class and its attributes, so both are public. Rename them only in a release that says so.
4. **Nothing touches the browser when a module loads or when it renders on a server.** Read `window` in
   effects, event handlers and store snapshots. No part uses `Intl` except through group E.
5. **No layout by hook.** Both forms are in the markup and CSS picks one, or one element is rearranged.
   A page drawn on a server must be right on the first paint.
   What somebody types or chooses there before the script has come reaches the app as the page is taken
   over, through the same callback as later. A field that was left by then commits. `useEarly` does it.
6. **Links go through `Link`.** It uses the app's component inside the app and a plain anchor elsewhere.
7. **Time comes from `useNow()` or a `now` prop.** Never `Date.now()`.
8. **Text from the app goes through `useText()`**, `aria-label` and `title` included. Ids come from
   `useId()`, never from text.
9. **The library's own words are labels.** No English in a component.
10. **Optional props end in `| undefined`.** Apps with `exactOptionalPropertyTypes` need it.
11. **Blocked is not gone.** Busy and disabled controls use `aria-disabled` and keep focus. A reason is
    written on the page. A tooltip is never the only place for a fact.
12. **Fingers.** Anything pressed answers to 44px where the pointer is coarse, and shares none of that room with
    anything else: a margin or the part around it keeps it free. Only in the folded sidebar, the app's icon and the
    handle beside it have 40px each, because the page begins 81px from the edge. Inputs use `--pg-fs-input`, which is
    16px there. Nothing makes the page scroll sideways at 320px.
13. **Popups** are built on `src/controls/popup.tsx`, use the `--pg-z-*` tokens and carry `pg-` classes.
    A key pressed in a popup closes only the top layer.
14. **Text is never cut unless a prop asks for it.** Addresses, hashes and keys are never shortened,
    recased, regrouped or linked, and no rule may match them through `code`, `td`, `dd` or `[title]`.
15. **Motion** uses `--pg-press` and `--pg-move`, which reduced motion turns off.
16. **Two breakpoints**, 768px and 1192px. 1024px is only for `phoneBelow`. Parts inside a page follow
    the width of `@container pg-content`, not the window.
17. **No `:has()`.** With one anywhere, Chromium checks it for every text that comes or goes. `check:css` refuses it.
    A part sets an attribute, or styles what is inside of it. What the frame says to the whole page is on `<html>`:
    `data-pg-top` for a top bar, `data-pg-bar` and `data-pg-menu` with the width below which the phone's bar or open menu
    counts, and `data-pg-tabs` for tabs that stay, until those have measured themselves. `AppShell` sets them, and
    `drawPage` for the first paint. With several shells it is the widest that counts, and each takes back only its own.
18. **Late parts.** What few pages need is behind `#late/…`, which package.json points at `src/late/whole`, for a build
    that has it from the start, or at `src/late/fetched`, which fetches it. Vite's production build takes the second, and
    everything else the first. Never write `import()` anywhere else.
19. **No dependency but React.** The library owns its popups: focus, placement, keys and typing ahead for
    Dialog, ConfirmDialog, Menu, Select and Combobox are in `popup.tsx`, `press.ts`, `focus.ts` and `overDialog.ts`.
    Everything else is plain HTML. `bun run test:popups` holds them to the ARIA patterns by keyboard,
    pointer, touch and accessibility tree. `verify` runs it in Chromium. After a change to a popup, run it
    with `--browser firefox` and `--browser webkit` too.

## Colors and sizes

`theme.css` holds every token. An app sets only the six theme variables, on an unlayered `:root`.
Shades are worked out on the root, so setting `--pg-page` on an element lower down does not change them.

| Use           | Tokens                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Theme         | `--pg-accent`, `--pg-on-accent`, `--pg-secondary`, `--pg-on-secondary`, `--pg-page`, `--pg-surface`                                                    |
| Text          | `--pg-text`, `--pg-text-muted`, `--pg-text-faint`                                                                                                      |
| Accent shades | `--pg-accent-hover`, `-soft` (a selected row), `-border`, `--pg-focus`                                                                                 |
| Fills         | `--pg-band` (a group's line), `--pg-hover`, `--pg-fill` (chips, placeholders), `--pg-surface-hover` (in menus)                                         |
| Lines         | `--pg-line` (between rows), `--pg-line-strong` (frames), `--pg-line-hover`, `--pg-input-border` (3:1)                                                  |
| Status        | `--pg-ok`, `-warning`, `-danger`, `-info`, `-neutral`, each with `-text`, `-soft` and `-border`                                                        |
| Filled danger | `--pg-danger-fill`, `--pg-danger-fill-hover`, `--pg-on-danger`                                                                                         |
| Switch        | `--pg-track-off`, `--pg-thumb`; on is the accent with a thumb of `--pg-on-accent`                                                                      |
| Charts        | `--pg-chart-1`, `-2` for one or two series, `--pg-series-1` to `-8` for categories                                                                     |
| Type          | `--pg-fs-tag`, `-small`, `-caption`, `-meta`, `-table`, `-body`, `-input`, `-title`, `-headline`, `-stat`, `-page`                                     |
| Frame         | `--pg-strip-height`, `--pg-phone-bar-height`, `--pg-banner-height`, `--pg-tabs-height`, `--pg-save-bar-height`, `--pg-sticky-top`, `--pg-bottom-inset` |

- Faint text never sits on `--pg-surface-hover`. The theme check does not cover that pair.
- Anything sticky inside a page uses `top: var(--pg-sticky-top)`. Anything fixed at the bottom uses
  `bottom: var(--pg-bottom-inset)`.
- `info` follows the secondary color. It is neutral in the base and stands out in an app that sets one.

## Settled across parts

| Conflict                                 | Choice                                                               | Why                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Five status tones, or more for one app   | Five. A meaning of the app's own is a `color` prop                   | A sixth shared tone would mean something only in one app                |
| What scrolls                             | The window. The sidebar and a `scroll="self"` rail may scroll inside | Back, sticky heads and jumps to a line all read the window              |
| Disabled buttons                         | `aria-disabled`, never `disabled`                                    | Focus must survive a button that becomes blocked while it has focus     |
| Tabs as links, or as tabs                | Links when they have addresses, a tab list when they do not          | Both are in use, and each is right for its case                         |
| Where a blocked reason goes              | On the page, by the control                                          | Phones have no hover                                                    |
| Number fields that clamp                 | Never. Text in, text out, with a message                             | A clamp saves a value nobody typed                                      |
| Confirm by callback or by promise        | One dialog, both ways                                                | Some apps ask from outside React                                        |
| Dialog closes on an outside press        | Off for `Dialog`, on for `ConfirmDialog`                             | A form's text is lost easily; a question costs nothing to ask again     |
| Toasts at the top or bottom on a phone   | Under the page strip                                                 | At the bottom they cover dialog buttons, the save bar and the phone bar |
| Browser pickers or popups                | The browser's on touch, a popup elsewhere, and a prop to fix it      | Phone pickers are easier; popups show richer options                    |
| Danger callouts announce                 | Danger interrupts, the rest is silent, and `announce` changes either | Text that is simply on the page should not be read out of turn          |
| Dates and units                          | Provider settings                                                    | Apps differ in clock, zone and kB or KB                                 |
| Media queries on a server: false or null | False, or whatever the second argument says                          | Most apps want a boolean, one wants to draw both                        |
| Table cards at 720 or 1192px             | The table's own width, per table, from a fixed list                  | CSS alone can do it, so a server's page is right at once                |
| Sort control on phones                   | In the table, not the filter bar                                     | It then always shows the sort a header set                              |

## A. Layout and navigation

### AppShell (built)

- **States:** sidebar or `layout="topbar"`; banner; menu open; phone bar, menu or neither.
- **Keys and focus:** Control+B or Command+B folds the sidebar, except in an editor. The open menu takes
  focus, keeps Tab inside, closes on Escape, on a link and on the scrim, and gives focus back.
- **Phone:** up to five links make a bottom bar, more make a slide-out menu, none makes neither.
  `phoneItems` replaces the bar's links. Below `phoneBelow`, 768 or 1024. Until the menu is first opened,
  `data-menu-unused` keeps the browser from laying out what is in it.
- **Top bar:** it stays on phones and has no menu, so `phoneNav="menu"` is the same as "none" there. The
  page strip is left out when it could only repeat the page's name.
- **Links:** `nav` and `phoneItems` may be written anew each time. A link that says the same, its icon
  included, is not drawn again. So replace a link that changed, and never change one in place.
- **Classes:** `pg-shell`, `pg-shell-banner`, `pg-shell-main`, `pg-shell-scrim`.
- **Settled:** the menu is the sidebar itself, moved by CSS, so half-typed text in it survives.
  A signed-out app draws `SignInScreen` without a shell. A page with two sizes of phone tokens is not
  offered: with `phoneBelow={1024}` the frame changes at 1024 and type sizes still change at 768.

### Sidebar (built)

- **States:** 200px, 52px with icons only, current link, parent of the current link, badges.
- **Keys and focus:** plain links with `aria-current="page"` on exactly one. When folded, a tooltip shows
  the label on hover and on focus. Anything in a slot with `data-tip="text"` gets the same tooltip.
- **Without an icon:** the folded sidebar shows the first two letters of the label.
- **Current link:** the longest matching address among `href` and `matches`, or the item with
  `current`. The root matches only itself. Addresses in the hash work.
- **Phone:** 44px rows, and always unfolded.
- **Classes:** `pg-sidebar` and `pg-sidebar-*`, `pg-brand*`, `pg-nav*`.
- **Not a component of its own:** it needs the shell's state, so `AppShell` takes its props. The width is
  200px in every app.

### SidebarSlot (built)

- `sidebarTop` does not scroll, `sidebarBody` scrolls with or instead of the links, `sidebarFooter` sits
  above the version. The function form gets `{ collapsed }`.
- The library adds no text styles, cuts nothing and hides nothing in a slot.
- **Phone:** slots are in the menu. In bar mode the app opens the menu with `useAppShell()` or an item
  with `opensMenu`. What must always be seen goes in `phoneStatus`, which the strip shows.

### NavBadge (built)

- A count hides at 0. Text such as "100+" shows as it is. A dot always shows, also on the current link.
- On a phone the menu's button adds up what the links show: every count and alert, and each dot that is red or
  yellow. A link that shows none of these stands for the links under it. It has the worst of their tones. Its name reads their labels, or how many need attention when all of them
  do. `attention` on `AppShell` gives another number, and 0 hides it.
- It is hidden from screen readers. The link reads its `label` after its own name.
- **Classes:** `pg-nav-badge`, `pg-nav-dot`, `pg-nav-dot-text`, `pg-nav-dot-mark`.

### PhoneNav (built)

- Drawn by `AppShell`. An item with `opensMenu` is a button, lit while no other item is current. With a
  `shortLabel` it shows that word, and `label` stays its name: "Storage" for "More pages, showing Storage".
- `Page` has `hidePhoneBar` for one page that needs the whole screen.
- **Classes:** `pg-phone-bar`, `pg-phone-bar-item`, `-icon`, `-label`, `-badge`.

### PageHeader (built)

- **Page:** strip, then one main heading, tabs, rail and content. With a `headline`, the headline is the
  h1. Without one, `PageHeader` is. It sets the window's title. `notice` is under the title and above the
  tabs, for a callout that belongs to all of them.
- **Strip:** crumbs or the page's name, then `stripEnd`, the updated time and Refresh. Refresh stays
  focused while busy, and a rejected promise is announced. A press while a read runs is kept, and reads once more
  after it: that read may have begun before what the reader wants to see. Newer data ends that failure, whoever read it.
  A kept press is for one page and one function: with another `title` or another `onRefresh` it is dropped, and a failure
  is said only on the page that it is of. So give the same function each time, as `reload` of `usePoll` is. One written
  anew at each drawing loses the press. Until something has loaded, it says "Loading" while a read runs. It sticks under the banner.
- **PageHeader states:** title only; count; status; one line of facts; one to many actions; actions that
  are busy or blocked; `end` content; a title that wraps anywhere.
- **The menu** is there from the start, or fetched later where the build makes files, as "Late parts" says. Its button is
  the same either way. Pressed too early, it opens once the menu has come. When that cannot be fetched, a message says
  so and offers to load the page again, the app's error report hears of it, and another press tries again.
- **Strip on a phone:** the age and Refresh take what they need. The name and the status each get what they need of the
  rest, and half of it when both are too long. A `StatusLabel` is then cut with an ellipsis.
- **Actions:** on a desktop up to three are buttons and the rest are in a menu. Buttons keep the order
  the app gives. The `primary` one and those marked `keep` are chosen first. `danger` ones always go to
  the menu when it exists, last. An action with a `disabledReason` shows it under the button, or in the
  menu row.
- **Phone:** the `primary` action stays, with up to two marked `keep`. The rest move into the menu. A
  page's only action stays a button, because a menu of one thing saves no space. With nothing but the menu left, it
  stands beside the title's first line. A short title shares its
  line with the buttons. The strip shows the name, or Back.
- **Count and status** follow the title's last word, outside the heading, so its name is only the title.
- **Keys and focus:** the h1 has `tabIndex={-1}` and no focus ring, so `ref` and `RouteFocus` can focus
  it. `Page` passes `titleRef` and `icon` on.
- **Tabs** in a page are outside `pg-page-lead`. A sticky element stays only as long as the box around
  it, so that box has to be the whole page.
- **Classes:** `pg-page*`, `pg-strip*`, and `pg-page-header`, `-main`, `-icon`, `-text`, `-line`, `-title`,
  `-count`, `-status`, `-meta`, `-actions`, `-action`, `-end`.
- **Settled:** an app with no page-wide refresh leaves `updatedAt` and `onRefresh` out, and the strip has
  no stamp.

### RightRail (built)

- One element. From 1192px it is a 344px column; below that it sits right after the headline or title.
  Reading order never changes, and state inside survives.
- `scroll="self"` keeps it in view with its own scrolling, and goes back to the top for a new `subject`.
- **Classes:** `pg-rail`, `pg-rail-inside`.
- **Settled:** a rail is one block. An app whose second block belongs further down in narrow windows
  asks `useMediaQuery(RAIL_QUERY)`, and puts that block in the rail or in the page's content.

### SkipLink/RouteFocus (built)

- **SkipLink:** `AppShell` draws it. It focuses the content by script and leaves the address alone, because it may be a route.
- **RouteFocus:** when `path` changes, waits up to one second for a visible h1 inside `#pg-main`, focuses
  it without scrolling, and announces `document.title` in a polite region. If no h1 comes, it focuses
  the content. It does nothing on first load, while a layer is open, or once the reader or the page has
  moved focus to something else on the new page. Put it in `overlays` or in the shell's children, never
  outside: the shell tells it about focus that only came back from the phone menu.
- **Old pages that stay:** a router may keep the old page until the new one has its data. A heading that
  is the same element with the same words is taken only at the end of the second. When the heading that
  has focus is replaced within that second, focus goes to the new one.
- **Tabs with addresses:** the reader stays on the tab they pressed, and the page does not scroll. Only
  the title is announced.
- **Classes:** `pg-skip-link`, `pg-sr-only` for the region.

### Breadcrumbs (built)

- **States:** pages, or a file `path` in the code font with slashes; with or without a copy button.
- A `<nav>` with a list. The last item has `aria-current="page"` and no link. When space runs out, the
  last item is cut first, with its full text in the tooltip. A path wraps and is never cut, because its
  end is what matters and a phone has no tooltip.
- **Phone:** the strip hides them. Used elsewhere, links are 44px tall.
- **Classes:** `pg-crumbs`, `pg-crumbs-list`, `pg-crumbs-item`, `pg-crumb`, `pg-crumb-separator`.
  `data-look`.

### Tabs (built)

- **States:** current, count, badge, dirty, disabled with a reason, stuck.
- **With addresses:** a `<nav>` of links with `aria-current="page"` and `scroll="keep"`. Tab moves through
  them. **Without:** `tablist`, `tab` and `tabpanel`, one Tab stop, Left and Right move and choose, Home
  and End jump, disabled tabs are reached but not chosen.
- **Disabled:** the reason is in the tab's name, and shows under it on hover, on focus and after a press.
  Among links, a disabled one is a button.
- The current tab scrolls into view on change and on resize. A fade shows that there is more, and the
  wheel moves along the line until its end.
- `sticky` puts them under the strip, and `stuckLead` shows only then, except on phones, where the strip
  already says it. The bar publishes its height as `--pg-tabs-height`, which `--pg-sticky-top` includes,
  so a table head sticks under the tabs without knowing about them. One sticky bar on a page at most.
- **Phone:** one line that scrolls, 44px. `overflow="wrap"` for an app that must show all of them.
- **Classes:** `pg-tabs`, `-list`, `-item`, `-lead`, `-reason`, `-group`, `pg-tab`, `-icon`, `-label`,
  `-count`, `-dirty`, `-panel`. `data-overflow`, `data-sticky`, `data-stuck`, `data-more`.
- **Settled:** keys such as `[` and `]` belong to the app, through `useShortcuts`.

### SettingsLayout (built)

- **States:** with or without a list of pages; one column (720px at most) or cards in two.
- The list is a `<nav>` with the current page marked, chosen the way the sidebar does. Pages under a page
  are always listed.
- The list is beside the content from 720px of its own width. What is inside follows the width that is
  left, because the content is a `pg-content` container of its own.
- **Phone:** all pages stay visible, as wrapped links above the content. Never a hidden sideways list.
- **Classes:** `pg-settings`, `-frame`, `-nav`, `-group`, `-group-title`, `-list`, `-item`, `-link`, `-icon`,
  `-label`, `-content`. `data-content`.

### SignInScreen (built)

- **States:** form, busy, error, notice, waiting, a button alone such as "Try again", and a message with
  no form at all.
- `onSubmit` runs in a real `<form>` and awaits. What it throws shows as an alert, and focus goes to the
  first field with its text selected, unless the reader has typed or left the place meanwhile, also for a moment. The next try takes the alert away. A `<main>` with the title as h1. It sets the window's title,
  which `documentTitle` replaces.
- **Phone:** the card fills the width without a frame, and starts at the top, clear of the keyboard.
- **Classes:** `pg-sign-in`, `pg-sign-in-card`, `-brand`, `-mark`, `-name`, `-title`, `-body`, `-form`,
  `-waiting`, `-footer`. These, with `pg-button`, `pg-field*`, `pg-text-field*` and `pg-callout`, are what
  a static page uses with `static.css`, so they must work without JavaScript and without any inline
  style. A browser test serves such a page under a policy that allows one inlined stylesheet.
- **Settled:** it knows nothing about tokens, names or passwords. The app gives the fields.

### ThemeSwitch (built)

- `button` steps through the choices. `icons` and `labels` are a radio group.
- **Classes:** `pg-theme-switch`, `pg-theme-switch-choice`, `pg-theme-switch-input`.

## B. Status, sections and content

- **Whole-row links:** a card, row, tile or timeline item with one link puts `pg-cover` on the link, which
  then answers for all of `pg-cover-host`. The link keeps its short name, and other links, buttons and
  fields inside sit above it. An app may use the two classes on its own markup.
- **Tones:** `data-tone` sets `--pg-tone`, `-text`, `-soft` and `-border` once, in `Tone.css`. `Callout`
  has its own copy, because it is part of `static.css`.
- **Headings** that take focus from script, here and in Group A, draw no focus ring. They are not controls.

### Section (built)

- **States:** content; first load; first load failed; refresh failed over old data; stale; not loaded;
  empty.
- An error is an alert. Content is never replaced by a failure, which then says "Could not refresh" and marks it
  as stale, also in a section without a title. A `null`, `false` or empty list is no
  content.
- **Phone:** the action wraps under the title.
- **Classes:** `pg-section` and `pg-section-*`. `data-frame` is on the body.
- **Settled:** the frame clips with `overflow: clip`, so a sticky table head inside still works. One title
  style everywhere, instead of a second, smaller one for panels.

### Card

- **States:** plain, raised, busy, a whole-card link.
- With `href`, the title holds the anchor and covers the card, and controls inside sit above it.
- It never clips its content, because menus and sticky heads live inside. `min-width: 0`.
- `data-` attributes pass through to its element.
- **Phone:** 12px of space inside. `bleed` drops the side borders and the corners.
- **Classes:** `pg-card`, `pg-card-head`, `-icon`, `-title`, `-subtitle`, `-end`, `-body`, `-footer`.
- **Settled:** `Section` has its title outside and handles loading. `Card` has its title inside and does
  not.

### Headline

- **States:** good, warning, problem, idle, unknown, loading, stale, and an error with Retry.
- Each state has its own icon and color, and the words say it too. `loading` keeps the height of a title
  and a detail line. An error keeps the last title and marks it stale. With no last title, the state is
  `unknown`.
- Parts are separated by a dot that never starts a line. A part with `onToggle` is a button with
  `aria-pressed`, inside the heading, underlined in its own state's color, or in a `color` of the app's own.
- The h1 has `tabIndex={-1}`, so `RouteFocus` can focus it.
- **Phone:** a tinted card in the state's color, 18px title, the action under the text. Good and idle
  have no tint.
- **Classes:** `pg-headline`, `-icon`, `-title`, `-part`, `-detail`, `-eyebrow`, `-action`.

### NeedsYouList

- **States:** items, empty, first load, failed, stale; per item idle, running, done, failed.
- A section with a count colored by the worst severity. `blocking` gets a primary button, the rest a
  secondary one. The app sorts. The list never does.
- A run's result stays for ten minutes after it came, also when its item has gone, and then takes the
  focus the button had, unless the reader has moved on. Each result is announced politely, once. A failure shows under its item, with the button ready again.
- An item that the app drops while its action runs, or at once as it starts, stays until the result takes its
  place, and does not count. If the action fails, the item stays with the reason and its button for ten more
  minutes, keeps the focus, and counts again.
  If an item comes back later, it does not show the result of the last time.
- Without a `severity` an item has no tag, and its tone is neutral.
- **Phone:** title, tag, age and the short label. The detail is behind the first row's toggle for all but
  the first item.
- What it announced stays in the page for a screen reader, and is formatted anew with each draw. So text that the app
  begins to hide goes there too. It is empty then, because in other words it would be read out again.
- A first load draws two items as tall as real ones. An empty list that refreshes keeps its calm line, and
  one that never loaded does not say that nothing waits.
- **Classes:** `pg-needs`, `pg-needs-count`, `pg-needs-item`, `-icon`, `-head`, `-title`, `-code`,
  `-detail`, `-note`, `-action`, `-result`, `-rest`, `-calm`.
- **Settled:** results live in `useNeedsYouRuns()` above the list, because a fix removes its own item.
  Pinning an item to other content on the page is not offered yet.

### StatusLabel

- **States:** five tones in four looks. `auto` is quiet for `ok` and `neutral`, and a pill for the rest.
- Never wraps unless asked. Digits are even. Case is kept as given. It has no live region. The app adds
  one where a change must be heard.
- **Classes:** `pg-status`, `pg-status-dot`, `pg-status-text`. `data-tone`, `data-look`.
- **Settled:** the approved table uses `look="dot"`, where every row has a status. Everywhere else `auto`
  keeps pills for problems.

### StatusDot

- **States:** solid, ring, halo, pulse, two sizes.
- With `label` it is an `img` with that name. Without, it is hidden. `pulse` stops with reduced motion.
- `color` is set through a custom property, so a chain or a brand keeps its own color.
- **Classes:** `pg-dot`.

### SeverityTag

- Nine severities on four tones, in `SEVERITY_TONE`. Words come from labels.
- **Classes:** `pg-severity`.
- **Settled:** a whole sentence with an icon is a `Callout` with `look="line"`, not a long tag. An accent
  line on an alert's row comes from the row.

### Badge

- **States:** neutral, toned, colored, outline, mono; link; toggle.
- A toggle is a button with `aria-pressed`. A link and a toggle answer to 44px, and are drawn at 18px. On touch a line
  of them is 44px tall, and each at least as wide.
- **Classes:** `pg-badge`.

### Callout

- **States:** five tones, a `color` of the app's own, `block` and `line`, solid, with an action, dismissible.
- `announce="now"` is `role="alert"`, `soon` is `role="status"`, `off` has no role. Drawing it again with
  the same text must not announce it again. The role is on the callout itself, with `aria-atomic="false"`,
  so a button in it that turns busy does not repeat the message. It can take focus from script.
- Never cuts text. Unbroken codes wrap.
- **Phone:** the action goes under the text.
- **Classes:** `pg-callout`, `-icon`, `-title`, `-body`, `-action`.

### EmptyState

- **States:** nothing yet, no match, not loaded; `line`, `panel`, `page`.
- `page` makes the title an h1. `no-match` is announced politely when it appears.
- **Classes:** `pg-empty`, `-icon`, `-title`, `-body`, `-action`.

### ErrorState

- **States:** with Retry, retrying, without; `line`, `panel`, `page`; a note instead of Retry.
- `role="alert"` around the title and the message. The note and the buttons are outside it, so a countdown
  in the note is silent. The message wraps and is never cut. Retry only when it can help, which the app
  decides.
- `ErrorBoundary` shows a page-sized one, with Retry as reset. It resets when `resetKey` changes.
- **Classes:** `pg-error`, `-title`, `-message`, `-note`, `-action`.

### Skeleton (built)

- Invisible for 150ms, then still or pulsing. Always hidden from screen readers.
- **Classes:** `pg-skeleton`, `pg-skeleton-lines`.

### Spinner (built)

- With a label it is a `status`. Without, decoration. Slower with reduced motion, never stopped.
- **Classes:** `pg-spinner`, `pg-spinner-box`, `pg-spinner-label`. The `pg-spin` animation is shared.

### StatTiles

- **States:** value, unit, delta, tone, note, chart, loading, unknown; a link tile.
- A `<dl>` with each tile a `<div>`. The label comes first. An unknown value is a dash, never 0. While
  loading, the real label stays, and a `note`, null included, keeps its line.
- Columns follow the container: all, then half, then two. Fewer tiles than columns share the width. A chart
  leaves under 480px.
- **Classes:** `pg-stats`, `pg-stat`, `-label`, `-value`, `-unit`, `-delta`, `-note`, `-chart`.
- **Settled:** both the joined tiles and a frameless `inline` form, because one app's rules forbid boxes.

### KeyValue

- **States:** rows, grid, ends; mono, tone, note, action, strong, wide; no value.
- A real `<dl>`. In `rows` the label column fits the longest label, from 76 to 160px. Values wrap
  anywhere. Null, undefined and "" show a dash. 0 and false are written out.
- In `ends` the label gives way first, so an amount stays whole.
- **Phone:** `rows` puts the label above the value under 420px of container. `ends` stays on one line.
- **Classes:** `pg-kv`, `pg-kv-row`, `-label`, `-value`, `-note`, `-action`.
- **Settled:** for facts only. Lists that a person signs stay in the app.

### MetaRow

- A dot between items that never starts or ends a line. Children stay as they are.
- **Classes:** `pg-meta`, `pg-meta-item`.

### Timeline

- **States:** ages, times or both; day headings with counts; detail, end, more, link, muted, selected.
- An `<ol>` whose time column is as wide as the longest time. A day is a heading over a list of its own.
  An item is a link or opens, not both. New items at the top move no focus and are
  not announced.
- `dateAfter` says when an age becomes a date, here and in `NeedsYouList`. `false` always counts on.
- **Phone:** the end goes under the title. A row with `href` is one target.
- **Classes:** `pg-timeline`, `pg-timeline-day`, `-item`, `-time`, `-mark`, `-title`, `-detail`, `-end`.

### ListRow

- **States:** plain, link, expandable, selected, muted, fresh.
- A `<ul>`. With `href`, the title holds the anchor and covers the row, and actions sit above it. With
  `more`, the title is a button with `aria-expanded`, and actions stay outside it.
- **Phone:** detail and tags wrap under the title, `end` stays beside it, rows are at least 44px.
- **Classes:** `pg-list`, `pg-row`, `-start`, `-title`, `-detail`, `-end`, `-actions`, `-more`, `-below`.
- **Settled:** a row that is both a link and expandable is not offered. Rows with columns are a table.

### CodeText

- **States:** plain, chip, muted; wrap, nowrap, middle; a block with a title and a copy button.
- No ligatures. `middle` cuts only when it does not fit. CSS decides that, so nothing is measured. The page
  holds the full text for screen readers and copying, and so does the tooltip. Text with markup in it
  wraps instead.
- `CodeBlock` keeps spaces, scrolls past `maxHeight`, takes focus when it scrolls, and applies `redact`
  before showing or copying. `CodeSpans` reads backticks and nothing else.
- **Classes:** `pg-code`, `pg-code-block`, `-head`, `-body`.

### Collapsible

- **States:** row, text; open, closed; with actions.
- A button with `aria-expanded` and `aria-controls`. Actions are beside it, never inside. Closed content
  is not in the page unless `keepMounted`, which hides it with `hidden`.
- `LineClamp` shows its button only when text is hidden, or while it is open, and measures again on resize.
- **Classes:** `pg-collapsible`, `-head`, `-toggle`, `-body`, `pg-clamp`.
- **Settled:** remembering what is open belongs to the app, through `open` and `onOpenChange`.

### Progress/Meter

- **Progress:** `progressbar`, with a moving bar when nobody knows how far.
- **Meter:** `role="meter"` with a name and the value in words. Unknown draws an empty track and says so.
  The order of `thresholds` tells which end is bad. Parts have a legend in text and are not told apart by
  color alone. A full bar is never green by itself.
- **Classes:** `pg-progress`, `pg-meter`, `-head`, `-track`, `-fill`, `-part`, `-marker`, `-note`.

## C. Tables, filters, search and pages

### DataTable (built)

- **Markup:** a real `<table>` with a caption and `<th scope>`. The first column is the row header. Roles
  are written out, because CSS changes how every part is displayed. All rows and group lines are in one
  `<tbody>`, each once, keyed by `rowKey`. So nothing remounts when the layout, the sort or the data
  changes, or when a row moves to another group.
- **Layout:** each row is a grid, and custom properties on the table hold the columns. So a width is a
  length, a percentage or a share such as `2fr`, never `auto`. Give `actions` a width that fits its
  buttons. Columns without a width share the rest. One with a share keeps 72px, and the others give way.
- **States:** rows, groups, first load, failed, failed over old rows, stale, nothing yet, no match; per
  row selected, muted, fresh, edited, removed with Undo, a line below. Groups fold, and a folded group's
  rows are not in the page.
- **Sort:** the whole header cell is a button, or a link with `sortHref`. The first click uses the
  column's direction, the next turns it around. `aria-sort` is on the header. Blanks are last both ways,
  and equal rows keep their order. The app holds the sort. Groups stay in order, and rows sort inside
  them. Text is compared without case, accents or the browser's locale, so a server agrees. Digits in it
  count as a number, so "disk-9" comes before "disk-10". Give numbers with a fraction as numbers.
- **Row links:** the first cell holds the anchor and covers the row. Links and buttons in other cells sit
  above it. Do not wrap a row in a click handler. In a linked row, tooltips show only on its controls,
  because the link is over the rest.
- **Narrow:** columns of priority 4, 3 and 2 leave under 960, 760 and 600px of the table's own width.
  Under `cardsBelow` each row is a card: `card.line` and `card.side` place the cells, all columns are
  back, and a sort menu, which is the browser's own picker, stands above the rows. Two columns never share a place: the second gets its own
  line. All of it is container queries, with no measuring.
  `cardColumns="fit"` puts as many cards beside each other as have 300px each. They read from left to right, are as
  tall as their neighbors, and a group's line, or a row with a line `below`, takes the whole width.
- **Around a cell:** `before` is an icon in front, and `under` a quieter line below. They may come and go without the
  cell losing its focus or what is typed in it. In the first column both are
  outside the link, so its name is only what `cell` gives. The link still covers the row.
- **Sideways:** `cardsBelow={false}` scrolls, with an edge that shows there is more and a region that takes
  focus only while there is. Its header does not stay in view, because the table scrolls by itself.
- **Sizes:** 36 or 28px rows, 30px group lines. Rows grow for cells that wrap. On touch, rows are 44px.
- **Keys and focus:** Tab goes through controls in reading order. Focus and selected text survive a
  refresh. When a row swaps its cells for an editor or for Undo, or back, focus moves to the row's link
  or first control, unless the app put it elsewhere.
- **Many rows:** a row is drawn again only when what it holds, its state or `columns` has changed. So
  keep `columns` the same between renders, and never change a row in place.
- **More than 150 rows of one line each:** after a sort, a search or a first draw, the rows in view
  come first and the rest while the browser is idle, in a few slices. `data-settling` is on
  the table until then. It is over within a second, and at once in a tab that is hidden, because the
  browser's find and screen readers miss rows that wait.
- **Classes:** `pg-table`, `pg-table-box`, `-head`, `-sort`, `-group`, `-row`, `-cell`, `-link`, `-below`,
  `-sort-menu`, `-state`. `data-kind`, `data-priority`, `data-line`, `data-side`.
- **Settled:** no virtual rows, because the browser's find must reach every one. No copy of a row for
  phones. Selection, totals, sub-groups and a layer over the rows come with the app that needs them. The
  names `selection` and `totals` are kept for that.
- **Text in cells:** one line, cut with an ellipsis, except `code`, `actions` and `wrap`. The full text
  goes in the tooltip only for plain strings, and a card always shows all of it.

### FilterBar (built)

- **States:** search, filters, an active count with Clear, a result count, a main action.
- A `<search>` with a name. The result is a polite status, read out once it has stayed the same for a
  moment. While there is nothing to say, give `result=""`: it takes no room, and the next words are read out. After Clear, focus goes to the bar, because a field would open a phone's keyboard.
- **Phone:** under 600px of its own width, the action first, then the search on its own line, then filters
  in two columns. A segmented control takes the whole line.
- **Classes:** `pg-filters`, `-search`, `-controls`, `-result`, `-clear`, `-action`.
- **Settled:** sorting belongs to the table.

### SearchField (built)

- **States:** empty with the key hint, with text and a clear button, busy.
- `type="search"`, one clear button. Escape clears, a second Escape leaves. Enter sends a waiting value
  and calls `onEnter`. Ignores keys while a character is being composed. A value the app sets shows at
  once and cancels a waiting one. An app that answers late never takes back what was typed since,
  wherever the caret goes. An app that brings an older text back with a key, such as an arrow, keeps that key
  for itself: `preventDefault()` in `onKeyDown`.
- The shortcut works through `useShortcuts`, so it is listed and stays quiet in fields and under dialogs.
- **Phone:** full width, 16px text, no hint.
- **Classes:** `pg-search`, `-icon`, `-input`, `-hint`, `-clear`.

### Pagination/LoadMore (built)

- **Pagination:** a `<nav>`. A side with nothing is a blocked button in its place. No total needed.
- **LoadMore:** idle, busy, failed with Retry, ended. `auto` also loads in view, one part at a time, stops
  on an error, and keeps the button. Focus stays on the button while rows arrive above it, and goes to
  the end text when there is no more.
- **Classes:** `pg-pages`, `pg-pages-range`, `pg-more`, `-note`, `-end`, `-error`.

## D. Buttons, menus, dialogs, toasts and forms

### Button (built)

- **States:** six variants, two sizes, busy, disabled, blocked with a reason, pressed, block.
- Defaults to `secondary`, so each main action is chosen on purpose, and to `type="button"`.
- Busy and blocked ignore clicks and submits and keep focus. A held Enter key acts once. The label wraps
  and is never cut. The click event reaches the app unchanged.
- **Phone:** at least 44px tall.
- **Classes:** `pg-button`, `pg-button-label`, `pg-button-group`, `pg-button-reason`. `data-variant`,
  `data-size`.
- **Settled:** no larger size, no dashed variant, no success state.

### IconButton (built)

- Named by `label`, which is also the tooltip unless there is a `title`. `spin` turns its own icon while busy, for Refresh. With `aria-busy`
  in the place of `busy` it still takes a press. It never shrinks in a narrow line.
- Drawn at 28 or 32px with a 44px area on touch, which its margin keeps free. With `href` it is a link, and
  a button in the same place while it is busy or disabled. So the ref may get either element.
- **Classes:** `pg-icon-button`, `-icon`, `-badge`, with `pg-button`.

### LinkButton (built)

- An anchor in the looks of `Button`. `external` adds an icon and says that a new tab opens. Blocked, it
  becomes a button in the same place, and that is what the ref gets.
- **Classes:** those of `Button`.

### Menu (built)

- **States:** closed, open; actions, links, downloads, choices, headings, notes; danger, busy, blocked.
- Arrows, Home, End, PageUp and PageDown by eight, typing ahead, Escape. Blocked items take focus and show their reason
  under the label. Focus returns to the trigger before an action runs, so an action can open a dialog.
  A link item is a real anchor.
- One press of a mouse opens it, moves to an item and chooses it, if the pointer really moved. A slow click
  only opens it. In a sheet, letting go never chooses. A press chooses only in the menu it opened, and only
  an item that could be chosen from the moment the pointer moved onto it. Any change in the menu since then,
  or of the item's place, ends the press, and a new one has to choose. The same holds for a Select and a
  Combobox.
- When the item with focus is drawn anew, in another place too, focus stays on it. When it goes, focus moves
  to what is in its place. The same holds for a Select.
- A dialog that opens closes a menu or a list, and gives focus back to its control. That holds as well when
  both open in the same moment.
- **Phone:** a sheet from the bottom with 48px rows and a scrim. `data-sheet` marks it.
- **Classes:** `pg-menu`, `-group`, `-heading`, `-separator`, `-note`, `-backdrop`, and `pg-menu-item`,
  `-icon`, `-words`, `-label`, `-reason`, `-end`.

### Dialog (built)

- **States:** open, busy, scrolling, with status; four sizes.
- Always controlled. Escape, the close button and, if allowed, an outside press call
  `onClose` with the reason, and nothing closes until `open` is false. A press on a toast is not outside.
  `busy` blocks all three.
- It has `aria-modal`, except while a menu, a list or a toast is open over it. Those are drawn outside it,
  and a screen reader that honors `aria-modal` could not reach them. The page behind has `aria-hidden` all
  the time.
- The dialog that opened last is on top, and of two in the same moment the later one in the page. It has the
  focus, Escape is for it, and it hides the ones under it from screen readers. Escape with Shift, Control, Alt or
  Command is left to the app.
- Focus starts on the dialog, or on `initialFocus`, never on a footer button. It moves in once, when the
  dialog opens, whatever is drawn again later. It goes back as soon as the
  dialog starts to close, unless the app has moved it: to what had it, to the same control rebuilt (by id,
  or by name when no other on the page has that name), to the layer below, or to the content. A disabled
  control counts as gone. It follows that control for five more seconds, in case a refresh removes or
  disables it.
- Header, status and footer stay while the body scrolls, at 85dvh at most. A body that scrolls is a Tab
  stop. The dialog makes room for toasts, so they never cover its buttons.
- A server draws nothing for it.
- **Phone:** a sheet from the bottom, full width, buttons stacked with the main one on top.
- **Classes:** `pg-dialog`, `-backdrop`, `-viewport`, `-head`, `-icon`, `-words`, `-title`,
  `-description`, `-close`, `-body`, `-status`, `-footer`.
- **Settled:** long forms belong on a page. The library never wraps one in a dialog by itself.

### ConfirmDialog (built)

- **States:** normal, danger, busy, failed, tell only, type to confirm; facts, changes, a warning.
- An `alertdialog`, described by its text and its warning. Focus starts on Cancel. Escape and an outside press cancel, except while busy.
  With `onConfirm` it stays open and busy, shows what was thrown, and allows another try.
- `confirm()` works outside React and resolves once. A second call cancels the first. The text stays
  while it closes. `cancelConfirm()` is for a forced sign-out. Without a `ConfirmHost`, `confirm()`
  rejects.
- **Classes:** those of `Dialog`, with `pg-confirm`, `-content`, `-text`, `-warning`, `-change`,
  `-from`, `-to`.
- **Settled:** it never replaces a control whose words carry the amount or the risk, such as placing an
  order or signing.

### Toast (built)

- **States:** four tones, detail, one action, up to `max` at once.
- `ok` and `info` leave after 4 seconds, or 8 with an action. `warning` and `danger` stay. Time stops
  under the pointer, with focus inside, and in a hidden tab. When there are too many, quiet ones leave
  first. A problem waits and comes back, and is never dropped.
- `danger` is an alert, the rest a status. F6 moves to the toasts and back. Escape there closes that
  toast only. After one closes, focus goes to the next, then back to where it was. While a dialog is
  open, Tab past the last button goes back into it.
- Text passes through `useText()` when drawn, so hiding addresses changes toasts already open.
- Publishes `--pg-toast-height` for pages that need it.
- **While something covers the page they wait.** One that waits is not in the page, so it is neither read out nor does its
  time run. That begins when it shows, and goes on where it stopped when it comes back.
  - Under a dialog of the library, all but `danger`. That one shows above it and can be used, because it may be about what
    was just pressed there. The dialog gives way, down to its title, its buttons and 64px of its text.
  - Under the phone's menu, and under whatever else calls `useLayer` or `openLayer`, all of them.
  - **The library does not look for dialogs that are not its own.** Such a dialog, a `<dialog>` too, calls
    `useLayer(isOpen)` if toasts should wait for it. Without that they show as if it was not there: over it, or, with a
    `<dialog>` that is modal, where the browser lets nobody press them. To find that out, 0.1.3 to 0.1.5 watched the whole
    page while a toast stood, and still missed cases.
- **Nothing in the list changes under a finger:** from the moment a finger or a button goes down on it until the click, none
  comes, goes or moves, and no time runs. What is asked for meanwhile happens after that. The list also stays where it is
  on the screen when the page's banner or save bar comes or goes. A press ends after 3 seconds at the latest, and when the
  window loses the focus, and then counts for nothing.
- **A press counts for the button that it began on,** if its toast had been in the same place for 0.4 seconds by then, whatever
  the others did, and the app has not taken it back since. Each pointer has a press of its own. A click without a press counts at once: a key, a
  screen reader, a script.
- Where one was, an empty box takes every press for 0.4 seconds, such as the second tap of two. It lies over the list, whose
  others move up at once. There is none for one that only has to wait, nor under what calls `useLayer`.
- In a window less than 600px high, or 760px with a dialog open, only the newest shows. The others wait for it. A list that
  is too tall for its room scrolls, and each new toast takes it back to its start, or leaves the control in it that has the focus in view. No time
  runs meanwhile, so none leaves unseen.
- `max` counts all of them, problems too, also while they wait. Once there are more, the oldest quiet ones are dropped, and
  never a problem. So of five quiet ones under a dialog the last three come after it, and with two problems there only one.
- F6 goes to the newest one that shows, and back to where the reader was, also with a dialog in between.
- **Phone:** under the strip, or at the very top while a dialog is open.
- `data-over` on `pg-toasts`: a dialog of the library is open. `pg-toast-place` is where one was a moment ago.
- **Classes:** `pg-toasts`, `pg-toast`, `-icon`, `-words`, `-title`, `-detail`, `-action`, `-close`.
- **Known:** when the host itself is taken out of the page under a finger, the page gets that press, so put `ToastHost` at the
  root of the app, where it stays. A finger that stays down for more than 3 seconds, while the page moves the list away from
  under it, presses the page. After a release that the list does not hear, such as one on a dialog that opened meanwhile, up
  to 3 seconds pass until a new error shows. A toast may lie over an open menu. A refresh that is
  under way as `Page` goes on to show something else with the same `title` still says there that it failed, so give each
  its own `title` or `key`.
- **For later:** a cue that a toast scrolls, for a short dialog in a low window, where only the edge of its button shows.
- **Settled:** no toast is ever made inert by the limit, errors included.

### FormField (built)

- **States:** hint, error, warning, optional, required, tag, action; a hidden label; a reserved line.
- Wires `id`, `aria-describedby`, `aria-invalid` and `aria-required` through context for the library's
  controls and through a function for others. `aria-describedby` names only what is drawn. An error
  replaces the hint, unless there is `keepHint`. It is not an alert: the app moves focus with `focusFirstInvalid`.
- One control per field, because its label names one. A dialog or popup inside starts afresh.
- `FieldGroup` is a real `<fieldset>` and never sets `disabled` on it, which would drop focus.
- **Phone:** fields in a row stack.
- **Classes:** `pg-field`, `-head`, `-label`, `-required`, `-optional`, `-tag`, `-action`, `-notes`,
  `-hint`, `-error`, `-warning`, `pg-fieldset`, `-legend`, `-fields`.
- **Without JavaScript:** these classes and those of `TextField` need only `static.css`. The markup is a
  `pg-field` that holds `pg-field-head` with the `pg-field-label`, `pg-text-field` with the
  `pg-text-field-input`, and `pg-field-notes` with a `pg-field-hint` or `pg-field-error`.
  `data-invalid` on `pg-text-field` draws it as wrong.

### TextField (built)

- **States:** empty, filled, invalid, locked, disabled, code, password with Show.
- One native `<input>`. All its attributes pass through, and the ref is the input. It never trims,
  recases or corrects. It keeps nothing. A password is only in the field, and never in the page's HTML, where a style
  sheet or an extension could read it. That holds from the moment the `type` is "password", and stays so when
  a Show button of the app turns it into text. The text, the focus and the caret stay through each change.
- `disabled` and `lockedReason` make it read-only with `aria-disabled`. It keeps focus, its text can be
  copied, and a form still sends it. In a field, the field's id replaces `id`.
- **Phone:** 16px text, 44px tall.
- **Classes:** `pg-text-field`, `-input`, `-prefix`, `-suffix`, `-reveal`, `-reason`, and
  `pg-text-field-group` around them. `reveal` needs JavaScript, so leave it out of a static page.

### NumberField (built)

- **States:** empty, valid, unreadable, not whole, out of range, more digits than can be kept, locked.
- `type="text"` with `inputmode`. The text stays as typed. The number is null unless it is valid. Enter
  and leaving commit a valid change, Escape returns to `savedValue`. No wheel, no separators and no exponent.
- A `spinbutton` with its number and limits. The up and down arrows go one `step`, and stop at a limit. They leave
  text alone that is no number, or whose next number has more than 100 decimal places.
- Disabled or locked, it commits nothing and keeps what was typed. A number with more digits than a
  JavaScript number holds is refused, however small it is.
- Its own message waits until the field is left or Enter is pressed. The first Escape is for the number,
  and the next for the dialog around it. Enter commits again while `savedValue` differs, to retry, and
  so does leaving a field whose `FormField` or `SettingRow` shows an error. Escape ends the try. Nothing is sent twice while the row is
  `saving`.
- With `onCommit`, a new value from outside does not replace what is being typed. It shows once that is done.
  Without it the app keeps the text itself, so a value of its own shows at once, and leaving says nothing more.
- **Classes:** `pg-number-field`, `-unit`, `-reading`, `-error`, with those of `TextField`.
- **Settled:** money is this field with a `prefix`, and the app parses with `parseMoney`. Amounts beyond
  a JavaScript number use `TextField`.

### Select (built)

- **States:** chosen, placeholder, a value that is not listed, blocked options, invalid, disabled.
- `native="touch"` draws the browser's `<select>` where the pointer is coarse and a popup elsewhere.
  On a server it is the native one. The change keeps focus and value.
- The trigger shows a label, never the raw value. New options keep the value. The popup opens over
  dialogs, turns up when there is no room, and is as wide as its longest option.
- A form sends the choice, whichever way it is drawn, also when it is disabled or the option is blocked by
  now.
- Its list, a menu and a combobox's list stay beside their control when it scrolls or moves. The browser
  reports the move, so nothing runs while it stays put.
- **Classes:** `pg-select`, `-prefix`, `-trigger`, `-value`, `-arrow`, `-popup`, `-heading`, `-group`,
  `-option`, `-label`, `-reason`. `data-native` is on `pg-select`.

### Combobox (built)

- **States:** closed, open, filtering, no match, loading, a value that is not listed, create, free text.
- The library's own match, so typing needs no `Intl`. Arrows, PageUp and PageDown by eight, Enter, Escape, and a space
  where there is no search field. Home
  and End move in the text, as in any field. Keys are ignored while a character is being composed. "No
  match" and "Loading" are announced from a region that is always in the page, because a screen reader
  says nothing of a region that arrives with its words.
- Enter takes the first match, except with `mode="free"`, where it keeps the text as typed. A suggestion
  there puts its `value` in the field. A picker that was emptied shows its choice again when it is left.
- When other options come for the same text, the lit one stays lit if its value is still there, also in
  another group, or else the first is. A disabled one closes its list.
- A popup over clipped tables and dialogs. A `detail` line is never cut.
- **Phone:** 44px options, the full width.
- **Classes:** `pg-combobox`, `-trigger`, `-box`, `-input`, `-popup`, `-search`, `-list`, `-heading`,
  `-option`, `-label`, `-detail`, `-reason`, `-hint`, `-create`, `-none`, `-loading`.

### Switch (built)

- **States:** on, off, busy, failed, locked.
- A `<button role="switch">`. Space and Enter ask for the change. It moves only when `checked` does.
  Locked still reads as on or off, with the reason in text.
- **Phone:** 44px for the whole row, label included.
- **Classes:** `pg-switch`, `-row`, `-track`, `-thumb`, `-label`, `-state`, `-description`, `-error`.

### SegmentedControl (built)

- **States:** chosen, none chosen, counts, icons only, blocked options, invalid, links.
- A radio group with one Tab stop. Arrows skip blocked options and choose, or only move with
  `arrows="focus"`. With addresses it is a list of links with `aria-current`.
- The reason for a blocked option is written under the group, after the option's name.
- `hideEmpty` never hides the chosen option.
- **Phone:** full width in equal parts, 44px, labels wrap. `overflow="scroll"` keeps one line, with the
  chosen option in view and a fade on each side that has more.
- **Classes:** `pg-segments`, `-group`, `-reasons`, `pg-segment`, `-icon`, `-label`, `-count`.

### SettingRow (built)

- **States:** idle, saving, saved, failed, tagged, with a reset, a fact.
- The button that goes back to the default names its setting, and is blocked while that is saving.
- Labels its control through the same context as `FormField`. A fact, or a group of buttons, gets plain words
  with the same class, because a `<label>` would belong to nothing. "Saved" is polite and lasts 2.5 seconds.
  An error is an alert, because it comes after the person has moved on.
- A field is 220px wide, or 160, 280 or 440 with `controlWidth`, and never more than 55% of the row.
- **Phone:** the control goes under the words, at full width for a text field. A lone `Switch` stays
  beside them.
- **Classes:** `pg-setting`, `-words`, `-label`, `-tag`, `-description`, `-state`, `-reset`, `-control`,
  `-error`.

### SaveBar (built)

- **States:** closed, open, busy, blocked, failed with Retry; page and inline.
- Sets `--pg-save-bar-height` on the root while open and clears it after. Its text does not change to
  "0 changes" as it leaves. The bar is a named region. It takes no focus when it opens, and gives focus
  back to the field when it leaves.
- It sticks to the bottom of the window. As the last direct child of `Page` it also reaches the page's
  edges, and the bottom of a short page.
- **Phone:** above the phone bar, with 44px buttons.
- **Classes:** `pg-save-bar`, `-inside`, `-words`, `-status`, `-reason`, `-error`, `-actions`.

### CopyButton (built)

- **States:** idle, copied, failed with the value shown; icon only or with its label; quiet.
- Copies exactly `value`. A tick for two seconds and a polite "Copied" each time. When blocked it never
  says "Copied": it calls `onFailed`, or shows the whole value in a selected field. That field is in a
  small dialog, because a table would clip it. That is a late part too, and says so when its file is gone.
- All of that belongs to one press. With another `value` the button is as if it was never pressed, and a slow copy
  of the one before it says nothing. A function is called once for a press, and what it made is also what the small
  dialog shows. Two functions look the same to it, so give it a `key`.
- `quiet` only hides it where there is hover, and never from the keyboard. It shows with its parent, or
  with the table row, list row, fact, card or breadcrumbs around it.
- **Classes:** `pg-copy`, `-label`, `-value`. `data-state` is "idle", "copied" or "failed".

### ShortcutSheet (built)

- A `Dialog` with groups of keys and what they do. `Keys` draws Command or Control by platform, read in an
  effect so a server's page matches. The names of the keys are labels.
- **Classes:** `pg-shortcuts`, `-group`, `-title`, `-row`, `-label`, `-keys`, `-note`, `pg-keys`,
  `pg-key`.

## E. Hooks, formatting and time

### usePoll (built)

- One read at a time per key. The next starts `every` after the last one ends. A reload during a read
  queues one more. A failure keeps `data` and sets `error`. `updatedAt` moves only on success, `checkedAt` on
  every try. A timeout aborts and counts as a failure.
- With `pauseWhenLayerOpen`, a read that came due meanwhile starts as the last layer closes.
- Hidden tabs pause and read at once on return. A read from before the tab was hidden is replaced then,
  because the browser may have frozen it. The first read runs in a hidden tab too. A poll that reads
  once, or whose `every` now says null, does not wake.
- A new `key` keeps the old data until the new arrives, or shows what the cache has. Nothing is set after
  it unmounts. Its read is aborted, and a `reload()` that was waiting resolves.
- **What may be shown:** one rule, `shows` in `pollEntry.ts`, asked for a part's screen, the cache, `initial`,
  other tabs and results alike. Nothing whose read began before the last sign-out, by `clear()`, is on any
  screen. Nothing whose read began before the last write, by `invalidate`, comes onto a screen. What a part
  shows already stays through a write until the new answer comes, which is what `refreshing` means.
- **Which answer wins:** the one whose read began last, whether it comes from a read here, from another tab, or
  from the app in `initial`. A read that is overtaken is given up at once, and its failure is never shown. Of
  two from the same moment, the one that is still running counts as older. The app's times are whole
  milliseconds, so data from within one of a write counts as older too.
- **A part that appears** after a write loads. It does not show the old data that another part may still
  show, or an `initial` from before the write. A part with a cache that comes back after React hid it counts
  as a new one: it does not hold on to another key's data, or to what it showed while it was paused.
- `read={null}` drops a running read, unless another part with the same key wants it. The part keeps its own
  screen, whatever the others read meanwhile, until it reads again or the cache is cleared. That goes for a
  change of the key too, unless the cache has the new one's data. Data that the app gives it still shows.
  `reload()` does nothing then.
- What an answer repeats stays the same object, down to each row, so nothing that got it draws again. It
  looks into arrays, plain objects and dates, ten levels deep. Anything else is taken as it came, such as an
  instance of a class, or an object with a getter. So the app never changes `data` in place.
- `loading` is also true while trying again after a first read that failed. `error` stays until it works.
- After a failure the wait is at least a second, whatever `every` says. That goes for the read after a write
  too: it is one try, and with `every: null` there is no other until somebody asks.
- A tab that comes back reads at once, unless the last read was less than ten seconds ago and nothing is due.
- `reload()` and `invalidate()` always read at once, also in a hidden tab or under an open dialog. Both give
  a promise that ends with that read. So does the `invalidate()` of the cache.
- `set(data)` takes what a write answered with, in place of `invalidate()`. It counts as read at that moment, so
  nothing that began before shows any more, here or in another tab. The next read is one `every` later.
- **After a sign-out** what a part got before does nothing: `set`, `reload` and `invalidate` that an app calls
  late, such as when a request ends, and a read that was running. The part has new ones when it is drawn again.
- **Cache:** parts with the same key share one read, at the shortest `every` among them. A part that
  appears reads again only when the data is older than its `every`, or than 10 seconds without one, or
  when it was invalidated or had failed. Every key on screen is kept, and besides those the hundred that
  were used last. A key that was forgotten starts empty.
- `initial` belongs to the key it came with. A new `at` brings newer data from the app. After a write or a
  sign-out its `at` has to be later than that of all data the app had given to the cache before, because a
  clock may be set back and a server's may be ahead. Until then the part reads. The same `at` is never taken
  twice for a key.
- `previous` in what a `read` is given is the data that is there. A read that finds nothing new returns
  that same object.
- **Fetching less:** `pergola/poll` has `readChanges()` (a 304, or a JSON Patch with a `Delta-Base`),
  `shareTabs()` and `useWatched()`. `pergola/poll-server` has `answerPolls()`, which runs in any engine.
  They are entries of their own, so an app without them loads nothing for them.
- **Tabs that share** have no leader. Whoever takes another's answer waits a fifth longer, so the tab that
  read goes on reading. A tab says when it begins to read, and the others wait for that answer. They wait no
  longer than the read may take, in case the tab is frozen, and read at once when it is closed or fails. That
  goes for the first read of a part too, if its tab heard the other one begin. A tab that others kept fresh
  does not read on return.
- Writes are the app's own, and never time out here.
- **Settled:** a push from a server calls `reload`. Paging stays in the app for now.

### useClipboard (built)

- Uses the clipboard API where there is one, and the copy event on plain HTTP or after a refusal. Where
  the event needs something selected, it selects a hidden mark inside the open dialog. A promise starts
  the write inside the click, which Safari needs. Restores focus and selection. Resolves to false when it
  cannot be sure.
- With what is `offered` to be copied now, `state` is "idle" as soon as that becomes another text, and stays so if the
  first one comes back. Without it, or with a function, call `reset()`.
- A page has one clipboard, so all copies on it are counted together, in every button and hook and in `copyText()`. The
  newest wins. An older one that still waits writes nothing and says nothing.
- No browser promises that two writes end in the order they began, and one that has begun cannot be called back. When an
  older one ends after the newest, the newest text is written once more. If the browser refuses that, because the press
  was too long ago, "Copied" goes, since it is no longer true.
- `state` goes back to "idle" before each copy, so a live region says "Copied" each time.
- On plain HTTP a promise must settle within the few seconds that the browser still counts as the click.

### useMediaQuery (built)

- Right on the first render in a browser. On a server it returns the second argument, or false.
- The library's own parts choose layouts with CSS instead.

### useTheme (built)

- `choice` is what was picked, `mode` what is on screen. Kept under `storageKey`, followed across tabs,
  and safe when storage is blocked. Older values such as "white" and "system" still read.
- `<html>` has `data-theme` with the choice and `data-pg-mode` with the result.
- `themeScript()` or `theme-init.js` does the same before the first paint. An app that also keeps a
  cookie or a class uses `onChange`.

### useUnsavedGuard (built)

- Any number may be dirty. `confirmLeave()` asks once for all of them and resolves to true at once when
  there are none. `allowLeave()` lets exactly the next one pass. Closing the tab asks with the browser's
  own dialog, only while something is dirty.
- `allowLeave()` lasts two seconds, so a move that never happens does not let a later one lose work.
- After a yes, or `allowLeave()`, the browser does not ask again for the page load that follows.
- The dialog names what every form would lose. If one form does not say, it speaks of the whole page.
- `hasUnsaved("close")` also counts drafts that survive moving between pages, such as before a reload.
- **Settled:** the router stays in the app. It awaits `confirmLeave()` before each move.

### useShortcuts (built)

- Off in text fields, in editors, while composing, inside `data-pg-keys="own"`, and under a layer,
  unless a shortcut says otherwise. Single letters ignore keys held with Control, Command or Alt. The
  second key of a pair must come within 1 second. A handled key is stopped, and a held one acts once
  unless it is an arrow, `j` or `k`.
- "Stopped" means `preventDefault()`. A key that something else already stopped is left alone.
- The Escape that closes a dialog never reaches a page's own Escape shortcut.
- Enter and Space stay with a focused link or button, and arrows with a radio or a slider.
- A capital letter needs Shift. Symbols match by what is typed, so "?" and "[" work on every keyboard.
  Letters match by the key's place where the keyboard writes another script.
- When two parts claim a key, the one drawn later gets it. A page inside a shell counts as later. The
  list leaves out a shortcut whose every key is taken.

### format helpers (built)

- Pure. `now` and settings come in as arguments. `useFormat()` gives them the provider's.
- Unknown, unreadable and not-a-number values print a dash, never 0. Negative ones get a true minus sign.
- Only `formatDate`, `formatAges`, `formatLocalDay` and `dayKey` may use `Intl`, and `dateText` replaces
  it. It is also asked for the style `"key"`, which is the day as "2026-06-04", for grouping. An engine
  with neither gets English dates in UTC that say so.
- Numbers are grouped without `Intl`, with a comma unless `locale` is given and known to differ.
- Ages: "just now" under 5 seconds and up to 2 seconds ahead, then s, min, h, d. The future reads
  "in 40 min". `formatAges` and `RelativeTime` turn to a date after 7 days. `formatAge` never does.
- `formatDate` shows the year in another year than `now`, and always when it gets no `now`. The year, like
  the day, is judged in the app's zone. The hour that repeats when clocks go back is told apart by zone.
- A string is read as an ISO date. One with a time but no zone is local time. Anything else is unreadable.
- `formatPercent(…, { rounding: "down" })` is for uptime. `formatBytes` counts by 1000 (kB) or 1024 (KB).
- Lengths of time round down. Under 10 seconds they have a tenth: "1.4s".
- **Settled:** one byte rule and one percent rule per app. Phone numbers, addresses and token amounts
  stay in the apps.

### RelativeTime (built)

- A `<time datetime>` with the full date and zone in its tooltip. Past and future. Seconds in the first
  minute. From then on it is drawn again only when its words change, at the next half minute. After
  `dateAfter`, past or future, it is a date.
- Null shows `fallback` alone, without `prefix`. An unreadable moment is a dash, because "never" would be
  a claim.
- `exact` puts the date or clock time after the age. Beside a date it adds only what the date lacks.
- Not a live region.
- All times on a page share one timer, set for the next moment at which a text changes. A hidden tab has
  none, and is right at once when it is seen again. `useNow()` works the same way.
- **Classes:** `pg-time`.

### UpdatedAgo (built)

- **States:** fresh, failed (red, and still says how old), nothing loaded, compact, hidden until old.
- Keeps its widest width, so nothing beside it moves. Never negative. Not a live region. The error is in
  the text for a screen reader, not only in the tooltip. The compact form has an icon when it failed, so
  it is not told by color alone.
- `hideUntil` also hides "Not loaded". A failure always shows.
- The spare width is at the end. A parent with `text-align: end` moves it to the start.
- **Classes:** `pg-updated`, `-text`, `-shown`, `-interval`. `data-state` is `fresh`, `failed` or `none`.

### Countdown (built)

- **States:** running, warning, danger, over; a verdict from the app.
- `role="timer"`, named by `label`, silent as it ticks. With `status` its text takes the place of the
  time, and the clock decides nothing.
- Seconds round up, so it ends as "0:01" turns into the `expired` text. Over is red only when `warnAt` or
  `dangerAt` says that the end matters.
- **Classes:** `pg-countdown`. `data-tone`, `data-over`.

### Link adapter (built)

- `link` on the provider. It gets `href`, `scroll` and every anchor attribute, and must render one `<a>`.
- Other sites, new tabs and downloads never reach it.
