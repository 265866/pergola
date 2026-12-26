import type { ReactElement, ReactNode } from "react";
import { notBuilt, stub } from "../lib/stub";

/** What a control needs to belong to its field. Spread it on an input of the app's own. */
export interface FieldControlProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  "aria-required": true | undefined;
}

export interface FormFieldProps {
  label: string;
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean | undefined;
  /** One short sentence under the control. */
  hint?: ReactNode | undefined;
  /** Replaces the hint, and marks the control as invalid. */
  error?: ReactNode | undefined;
  /** Like an error, but saving is still allowed. */
  warning?: ReactNode | undefined;
  /** Adds the word "optional" after the label. */
  optional?: boolean | undefined;
  required?: boolean | undefined;
  /** A short state after the label, such as "Default" or "Edited". */
  tag?: ReactNode | undefined;
  /** Something small at the end of the label's line, such as "Use default". */
  action?: ReactNode | undefined;
  /** Keeps a line free for the error, so nothing below moves. Defaults to false. */
  reserveError?: boolean | undefined;
  /** 160, 280 or 440px, or the full width. Defaults to "full". */
  width?: "sm" | "md" | "lg" | "full" | undefined;
  /** An id for a link to this field. */
  anchor?: string | undefined;
  /**
   * The control. Pergola's own controls wire themselves to the field. For anything else, pass a
   * function and spread what it is given.
   */
  children: ReactNode | ((control: FieldControlProps) => ReactNode);
}

/** A label, a control, and the hint or error that belongs to it. */
export function FormField(props: FormFieldProps): ReactElement {
  return stub("FormField", props);
}

/** The props of the field around a control, or null outside one. */
export function useFieldControl(): FieldControlProps | null {
  return notBuilt("useFieldControl");
}

export interface FieldGroupProps {
  legend: string;
  hideLegend?: boolean | undefined;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  /** "row" puts fields side by side where they fit. Defaults to "column". */
  direction?: "column" | "row" | undefined;
  children: ReactNode;
}

/** Fields that answer one question together, in a real `<fieldset>`. */
export function FieldGroup(props: FieldGroupProps): ReactElement {
  return stub("FieldGroup", props);
}

/** Moves focus to the first invalid control in a form, after a submit was refused. */
export function focusFirstInvalid(form: HTMLElement): boolean {
  return notBuilt("focusFirstInvalid", form);
}
