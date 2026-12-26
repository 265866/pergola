/** Words used by group E: times, copying and leaving. */
export const HOOK_LABELS = {
  never: "never",
  updated: "updated",
  notLoaded: "Not loaded",
  updateFailed: "refresh failed",
  expired: "Expired",
  leaveTitle: "Leave without saving?",
  leaveBody: (what: string | undefined) =>
    what ? `You will lose ${what}.` : "You will lose what you changed on this page.",
  leaveConfirm: "Leave",
  leaveCancel: "Stay",
};
