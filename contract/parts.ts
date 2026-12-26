/** Which files each group owns, and which part is in which file. CONTRACT.md explains each part. */

export type GroupId = "A" | "B" | "C" | "D" | "E";

export interface PartEntry {
  /** As CONTRACT.md heads its section. */
  name: string;
  group: GroupId;
  /** Names the gallery page and the test: `gallery/parts/<slug>.tsx`. */
  slug: string;
  /** Under `src/`. */
  files: readonly string[];
  /** Values the package exports for it. Types are not listed. */
  exports: readonly string[];
}

export const GROUPS: Readonly<Record<GroupId, { title: string; folder: string }>> = {
  A: { title: "Layout and navigation", folder: "layout" },
  B: { title: "Status, sections and content", folder: "content" },
  C: { title: "Tables, filters, search and pages", folder: "table" },
  D: { title: "Buttons, menus, dialogs, toasts and forms", folder: "controls" },
  E: { title: "Hooks, formatting and time", folder: "hooks" },
};

const part = (
  group: GroupId,
  name: string,
  exports: readonly string[] = [name],
  files: readonly string[] = [`${GROUPS[group].folder}/${name}.tsx`],
  slug = name,
): PartEntry => ({ name, group, slug, files, exports });

export const PARTS: readonly PartEntry[] = [
  part("A", "AppShell", ["AppShell", "useAppShell"], ["layout/AppShell.tsx", "layout/shell.ts"]),
  part("A", "Sidebar", [], ["layout/Sidebar.tsx", "layout/nav.ts"]),
  part("A", "SidebarSlot", [], ["layout/Sidebar.tsx"]),
  part("A", "NavBadge"),
  part("A", "PhoneNav", []),
  part(
    "A",
    "PageHeader",
    ["Page", "PageHeader"],
    ["layout/Page.tsx", "layout/PageStrip.tsx", "layout/PageHeader.tsx"],
  ),
  part("A", "RightRail"),
  part(
    "A",
    "SkipLink/RouteFocus",
    ["SkipLink", "RouteFocus", "focusMain"],
    ["layout/SkipLink.tsx"],
    "SkipLink",
  ),
  part("A", "Breadcrumbs"),
  part("A", "Tabs"),
  part("A", "SettingsLayout"),
  part("A", "SignInScreen"),
  part("A", "ThemeSwitch"),

  part("B", "Section"),
  part("B", "Card"),
  part("B", "Headline"),
  part("B", "NeedsYouList", ["NeedsYouList", "useNeedsYouRuns"]),
  part("B", "StatusLabel"),
  part("B", "StatusDot"),
  part("B", "SeverityTag", ["SeverityTag", "SEVERITY_TONE"]),
  part("B", "Badge"),
  part("B", "Callout"),
  part("B", "EmptyState"),
  part("B", "ErrorState", ["ErrorState", "ErrorBoundary"]),
  part("B", "Skeleton"),
  part("B", "Spinner"),
  part("B", "StatTiles", ["StatTiles", "StatTile"]),
  part("B", "KeyValue", ["KeyValue", "KeyValueRow"]),
  part("B", "MetaRow"),
  part("B", "Timeline"),
  part("B", "ListRow", ["List", "ListRow"]),
  part("B", "CodeText", ["CodeText", "CodeBlock", "CodeSpans"]),
  part("B", "Collapsible", ["Collapsible", "LineClamp"]),
  part("B", "Progress/Meter", ["Progress", "Meter"], ["content/Progress.tsx"], "Progress"),

  part("C", "DataTable", ["DataTable", "sortRows"]),
  part("C", "FilterBar"),
  part("C", "SearchField"),
  part(
    "C",
    "Pagination/LoadMore",
    ["Pagination", "LoadMore"],
    ["table/Pagination.tsx"],
    "Pagination",
  ),

  part("D", "Button"),
  part("D", "IconButton"),
  part("D", "LinkButton"),
  part("D", "Menu"),
  part("D", "Dialog"),
  part("D", "ConfirmDialog", ["ConfirmDialog", "ConfirmHost", "confirm", "cancelConfirm"]),
  part("D", "Toast", ["toast", "dismissToast", "clearToasts", "ToastHost"]),
  part("D", "FormField", ["FormField", "FieldGroup", "useFieldControl", "focusFirstInvalid"]),
  part("D", "TextField"),
  part("D", "NumberField"),
  part("D", "Select"),
  part("D", "Combobox"),
  part("D", "Switch"),
  part("D", "SegmentedControl"),
  part("D", "SettingRow"),
  part("D", "SaveBar"),
  part("D", "CopyButton"),
  part("D", "ShortcutSheet", ["ShortcutSheet", "Keys"]),

  part("E", "usePoll", ["usePoll", "createPollCache"], ["hooks/usePoll.ts"]),
  part("E", "useClipboard", ["useClipboard", "copyText"], ["hooks/useClipboard.ts"]),
  part(
    "E",
    "useMediaQuery",
    ["useMediaQuery", "PHONE_QUERY", "RAIL_QUERY", "TOUCH_QUERY"],
    ["hooks/useMediaQuery.ts"],
  ),
  part("E", "useTheme", ["useTheme"], ["theme/useTheme.ts"]),
  part(
    "E",
    "useUnsavedGuard",
    ["useUnsavedGuard", "hasUnsaved", "confirmLeave", "allowLeave"],
    ["hooks/useUnsavedGuard.ts"],
  ),
  part("E", "useShortcuts", ["useShortcuts", "useShortcutList"], ["hooks/useShortcuts.ts"]),
  part(
    "E",
    "format helpers",
    [
      "NO_VALUE",
      "dayKey",
      "formatAge",
      "formatAges",
      "formatBytes",
      "formatCompact",
      "formatCount",
      "formatDate",
      "formatDuration",
      "formatLocalDay",
      "formatMoney",
      "formatNumber",
      "formatPercent",
      "formatWords",
      "parseMoney",
      "toTime",
      "useFormat",
    ],
    ["hooks/format.ts", "hooks/useFormat.ts"],
    "format",
  ),
  part("E", "RelativeTime"),
  part("E", "UpdatedAgo"),
  part("E", "Countdown"),
  part("E", "Link adapter", ["Link"], ["provider/link.tsx"], "Link"),
];

const STUB = /\b(?:stub|notBuilt)\(/;

/** Whether every file of a part is written. A part still calling `stub()` or `notBuilt()` is not. */
export async function isBuilt(entry: PartEntry): Promise<boolean> {
  const sources = await Promise.all(
    entry.files.map((file) => Bun.file(new URL(`../src/${file}`, import.meta.url)).text()),
  );
  return !sources.some((source) => STUB.test(source));
}
