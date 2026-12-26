import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Brand } from "./Sidebar";

export interface SignInScreenProps {
  brand: string | Brand;
  /** The page's main heading: "Sign in", "Waiting for approval". */
  title: string;
  /** A sentence under it. */
  children?: ReactNode | undefined;
  /** The app's fields. Without them it is a message, such as "This device is not allowed". */
  fields?: ReactNode | undefined;
  /** Runs on submit. The button is busy until it settles, and an error it throws is shown. */
  onSubmit?: (() => Promise<void>) | undefined;
  /** Defaults to the "signIn" label. */
  action?: string | undefined;
  busyLabel?: string | undefined;
  /** Why signing in failed, or why the person was signed out. */
  error?: string | null | undefined;
  /** Above the fields: how to set the app up for the first time. */
  notice?: ReactNode | undefined;
  /** Shown instead of the button while the app connects. */
  waiting?: string | undefined;
  /** Under the card: a link to the docs. */
  footer?: ReactNode | undefined;
}

/**
 * A card in the middle of the screen, without the app's frame. It holds no idea of what a
 * credential is. The same class names work in static HTML with static.css.
 */
export function SignInScreen(props: SignInScreenProps): ReactElement {
  return stub("SignInScreen", props);
}
