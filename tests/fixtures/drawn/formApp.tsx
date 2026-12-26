import { useState } from "react";

/** Two forms of an app: one that it answers for itself, and one that the browser sends. */
export function Forms({ crashes = false }: { crashes?: boolean }) {
  const [sent, setSent] = useState<string[]>([]);
  if (crashes) throw new Error("It broke as it was drawn");
  return (
    <main>
      <form
        action="/sent"
        onSubmit={(event) => {
          event.preventDefault();
          setSent([...sent, String(new FormData(event.currentTarget).get("name"))]);
        }}
      >
        <input name="name" aria-label="Name" />
      </form>
      <form action="/sent">
        <input name="search" aria-label="Search" />
      </form>
      <output>{sent.join()}</output>
    </main>
  );
}
