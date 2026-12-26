import { useState } from "react";
import {
  allowLeave,
  Button,
  ConfirmHost,
  confirmLeave,
  hasUnsaved,
  useUnsavedGuard,
} from "../../index";
import type { GalleryPage } from "../types";

function Guards() {
  const [schedule, setSchedule] = useState(false);
  const [note, setNote] = useState(false);
  const [draft, setDraft] = useState(false);
  const [answer, setAnswer] = useState("nothing asked yet");
  useUnsavedGuard(schedule, { what: "the new schedule" });
  useUnsavedGuard(note, { what: "the note" });
  useUnsavedGuard(draft, { when: "close" });
  const leave = async () => setAnswer((await confirmLeave()) ? "may leave" : "stays");
  return (
    <div className="g-column">
      <div className="g-row">
        <Button pressed={schedule} onClick={() => setSchedule(!schedule)}>
          Unsaved schedule
        </Button>
        <Button pressed={note} onClick={() => setNote(!note)}>
          Unsaved note
        </Button>
        <Button pressed={draft} onClick={() => setDraft(!draft)}>
          Draft that only closing loses
        </Button>
      </div>
      <div className="g-row">
        <Button onClick={leave}>Leave the page</Button>
        <Button
          onClick={() => {
            allowLeave();
            void leave();
          }}
        >
          Save and leave
        </Button>
        <Button
          onClick={() =>
            setAnswer(
              `leaving ${hasUnsaved() ? "loses" : "keeps"}, closing ${hasUnsaved("close") ? "loses" : "keeps"}`,
            )
          }
        >
          What would be lost?
        </Button>
      </div>
      <p className="g-text" role="status">
        Answer: {answer}
      </p>
    </div>
  );
}

export default {
  part: "useUnsavedGuard",
  states: [
    { name: "Forms, drafts and leaving", Demo: Guards },
    {
      name: "With the dialog",
      solo: true,
      Demo: () => (
        <main className="g-frame">
          <h1>Edit the schedule</h1>
          <Guards />
          <ConfirmHost />
        </main>
      ),
    },
  ],
} satisfies GalleryPage;
