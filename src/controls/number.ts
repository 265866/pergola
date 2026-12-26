export type NumberProblem = "unreadable" | "whole" | "range" | "large";

export interface NumberLimits {
  min?: number | undefined;
  max?: number | undefined;
  integer?: boolean | undefined;
}

export interface NumberReading {
  /** Null while the text is empty or has a problem. */
  number: number | null;
  problem: NumberProblem | null;
}

/** Reads a number as a person types it. No separators and no exponent, so nothing is guessed. */
export function readNumber(text: string, { min, max, integer }: NumberLimits): NumberReading {
  const typed = text.trim().replace(/^\u2212/, "-");
  if (typed === "") return { number: null, problem: null };
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(typed)) return { number: null, problem: "unreadable" };
  if (integer && typed.includes(".")) return { number: null, problem: "whole" };
  const number = Number(typed);
  if ((min !== undefined && number < min) || (max !== undefined && number > max)) {
    return { number: null, problem: "range" };
  }
  // Beyond these, a JavaScript number is not the one that was typed.
  const [whole = "", part = ""] = typed.replace(/^[+-]/, "").split(".");
  const fraction = part.replace(/0+$/, "");
  const digits = `${whole}${fraction}`.replace(/^0+/, "").length;
  if (Math.abs(number) > Number.MAX_SAFE_INTEGER || (fraction !== "" && digits > 15)) {
    return { number: null, problem: "large" };
  }
  return { number, problem: null };
}
