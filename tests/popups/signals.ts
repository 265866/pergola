/**
 * Cases in which the virtual screen reader is wrong and the page is right, with the proof. A case here
 * must fail with these very words. It fails the run when it says anything else, and when it passes.
 */
export const signals: Readonly<Record<string, { says: string; why: string }>> = {
  "speech-danger": {
    says: "Guidepup announced polite: Save failed",
    why: "The reader takes the priority of what a message was added to, never of the message. It says nothing at all for a role=alert added to a plain page. Chromium's own tree has this one as an assertive alert, which ax-toast-danger checks.",
  },
};
