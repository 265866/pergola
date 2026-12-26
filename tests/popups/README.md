# Test popup behavior

Run these checks from a Pergola checkout with its development dependencies installed.
Point `--checkout` at the Pergola source you want to test. Use a trusted checkout.
The suite executes its React code in Bun for server rendering and in a browser.

```sh
bun run test:popups --checkout .
bun run test:popups --checkout ../candidate --browser firefox --only stack-toast
POPUP_REPORT=.artifacts/webkit bun run test:popups --checkout ../candidate --browser webkit
bun tests/popups/mutations.ts .
```

Install the matching Playwright browser builds if necessary. For example, run
`bun node_modules/playwright-core/cli.js install chromium firefox webkit`.
Playwright also honors `PLAYWRIGHT_BROWSERS_PATH`. Install each checkout's own dependencies
when comparing versions that use different packages. A checkout without React installed
uses the runner's dependencies.

Chromium is the default. An exact case name wins over substring matches. Use
`--only stack-` to select a group. An empty selection or a failed case exits nonzero.
Each case gets a fresh document on loopback with React StrictMode and
`style-src 'self'`. The tests exercise the public exports and styles of the chosen checkout.
They use the same invented data and expectations for every version.

`--jobs` is how many browsers share the cases, 4 by default. Each case still has a browser of its own
while it runs. `bun run verify` runs the suite in Chromium.

[signals.ts](signals.ts) lists cases in which the virtual reader is wrong and the page is right, with
the proof. Such a case must fail with the words written there. Any other failure fails the run, and so
does a pass.

Set `POPUP_REPORT` to a separate directory per run for screenshots, speech logs and
`results.json`. Each record gives the actions, the rule, the result and a severity.
A 1 marks a risk of an unintended action, lost control or missing information.
A 2 marks a disrupted task with a workaround. A 3 marks an interaction convention.
Read the failed assertion before assigning impact. For example, a missing dialog message
carries more risk than a missing state when the background is already hidden.

The mutation command checks each case on the unchanged checkout before it changes a copy
in a temporary directory. It accepts only the expected failure from the named case.
A build error or a failing baseline stops the proof.

## How to interpret the checks

- The [component contract](../../CONTRACT.md#rules-for-every-part) governs
  [Menu](../../CONTRACT.md#menu-built), [Dialog](../../CONTRACT.md#dialog-built),
  [ConfirmDialog](../../CONTRACT.md#confirmdialog-built), [Toast](../../CONTRACT.md#toast-built),
  [Select](../../CONTRACT.md#select-built) and [Combobox](../../CONTRACT.md#combobox-built).
  The contract specifies restoration after refresh, blocked items, toast shortcuts,
  composition, busy actions and coarse targets. Rules 4 and 5 cover server rendering.
  [CSP3 style attributes](https://www.w3.org/TR/CSP3/#directive-style-src-attr)
  explain why server output can fail a policy that a client update passes.
- The ARIA Authoring Practices Guide (APG) describes
  [menu buttons](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/),
  [menus](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/),
  [modal dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/),
  [alert dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/),
  [comboboxes](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) and
  [listboxes](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/).
  The [select-only example](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/)
  supplies the repeated-letter convention. The suite records optional shortcuts such as
  Alt+Down and PageUp. An example difference alone does not establish a WCAG failure.
- [HTML focus](https://html.spec.whatwg.org/multipage/interaction.html#focus) and
  [inert subtrees](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees)
  define the background behavior the suite tests. The checks allow DOM focus or
  [active descendant](https://www.w3.org/TR/wai-aria-1.2/#aria-activedescendant)
  for a current item. The [ARIA role definitions](https://www.w3.org/TR/wai-aria-1.2/#role_definitions)
  govern accessible names, states and relationships. Chromium exposes the full
  accessibility tree via the DevTools Protocol. It omits the platform ordinal.
  Checks use the exposed options in order and validate any explicit
  [position](https://www.w3.org/TR/wai-aria-1.2/#aria-posinset) and
  [set size](https://www.w3.org/TR/wai-aria-1.2/#aria-setsize).
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) supplies the numbered criteria in
  [check.ts](check.ts). In particular, 2.1.1 covers keyboard access, 2.4.7 and 2.4.11 cover
  visible focus, 2.5.2 covers pointer cancellation, and 4.1.2 and 4.1.3 cover semantics
  and status messages. The contract sets a stricter 44px coarse target than 2.5.8.
  Movement checks flag a popup that loses its anchor. The 20px gap limit is a placement
  regression check. A gap alone does not prove a failure of 1.4.10 or 2.4.11.
- Speech cases run [Guidepup's virtual screen reader](https://github.com/guidepup/virtual-screen-reader)
  in the browser, at the version in `package.json`.
  Each transcript samples speech after an action. The reader watches focus and DOM updates.
  A repeated, absent or low-priority utterance is a signal to check with assistive technology.
  The model cannot establish platform speech, braille output, interruptions or exact latency.
  Compare it with the browser's [alert](https://www.w3.org/TR/wai-aria-1.2/#alert) and
  [status](https://www.w3.org/TR/wai-aria-1.2/#status) data.
- Reflow checks model 200% and 400% zoom by reducing a 1280×1024 CSS viewport and increasing
  device scale. Keyboard shrink uses viewport resize. The touch checks use emulated input.
  Chromium adds two-finger pinch, a swipe with a control after dismissal, and IME protocol events.
  All engines receive composition events and an accented key outside Playwright's US key map.
  These checks cannot reproduce a specific device keyboard or operating system IME.
- Each component opens and closes 200 times after a warmup. Every engine checks that the
  background accepts focus, clicks and scrolling again. Chromium also compares listener counts
  on the window, document and page roots. This detects growth on those targets. It cannot
  establish the absence of every heap leak.
