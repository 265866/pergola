/** Words used by group D: buttons, menus, dialogs, toasts and forms. */
export const CONTROL_LABELS = {
  newTab: "(opens in a new tab)",
  moreActions: "More actions",
  close: "Close",
  cancel: "Cancel",
  done: "Done",
  save: "Save",
  saving: "Saving",
  saved: "Saved",
  discard: "Discard",
  useDefault: "Use default",
  optional: "optional",
  show: "Show",
  hide: "Hide",
  copy: "Copy",
  copied: "Copied",
  copyBlocked: "Copying is blocked. Select the text and copy it.",
  notInList: "Not in the list",
  noMatch: "No match",
  create: (text: string) => `Create "${text}"`,
  numberUnreadable: "Enter a number",
  numberWhole: "Enter a whole number",
  numberRange: (min: number | undefined, max: number | undefined) =>
    min !== undefined && max !== undefined
      ? `Enter a number from ${min} to ${max}`
      : min !== undefined
        ? `Enter ${min} or more`
        : `Enter ${max} or less`,
  typeToConfirm: (text: string) => `Type ${text} to confirm`,
  notifications: "Notifications",
  dismiss: "Dismiss",
  shortcuts: "Keyboard shortcuts",
  keyOr: "or",
  keyThen: "then",
};
