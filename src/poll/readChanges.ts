import type { PollContext } from "../hooks/usePoll";
import { keep } from "../lib/keep";
import { applyPatch, type PatchStep } from "./patch";

/** What the app's request has to send along. */
export interface Ask {
  headers: Record<string, string>;
  signal: AbortSignal;
}

/** The server said no. `status` is its number, such as 401. */
export class AnswerError extends Error {
  override readonly name = "AnswerError";
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** Something on the way may have marked the tag as weak, after compressing the answer. */
const bare = (tag: string | null) => tag?.replace(/^W\//, "") ?? null;

/**
 * Makes a `read` for `usePoll` that fetches only what is new. It sends the tag of the data that is
 * there, and takes "not changed" (304) or a list of changes for an answer. With a server that knows
 * neither, it reads as before. `answerPolls()` in `pergola/poll-server` is the other side.
 */
export function readChanges<T>(
  ask: (request: Ask) => Promise<Response>,
): (context: PollContext) => Promise<T> {
  // By the data itself, so a cache that is cleared at sign-out leaves nothing behind here.
  const tags = new WeakMap<object, string>();

  const read = async (context: PollContext): Promise<T> => {
    const { signal, previous } = context;
    const known =
      typeof previous === "object" && previous !== null ? tags.get(previous) : undefined;
    const answer = await ask({
      signal,
      headers: {
        Accept: known ? "application/json-patch+json, application/json" : "application/json",
        ...(known ? { "If-None-Match": known } : {}),
      },
    });
    if (answer.status === 304 && known) return previous as T;
    if (!answer.ok) throw new AnswerError(answer.status);

    let data: unknown;
    if (answer.headers.get("Content-Type")?.startsWith("application/json-patch+json")) {
      try {
        if (!known || bare(answer.headers.get("Delta-Base")) !== bare(known))
          throw new Error("base");
        data = applyPatch(previous, (await answer.json()) as PatchStep[]);
      } catch (error) {
        // Changes to something else than what is here. All of it, then.
        if (!known || signal.aborted) throw error;
        return read({ signal, previous: undefined });
      }
    } else data = keep(previous, await answer.json());

    const tag = answer.headers.get("ETag");
    if (tag && typeof data === "object" && data !== null) tags.set(data, tag);
    return data as T;
  };
  return read;
}
