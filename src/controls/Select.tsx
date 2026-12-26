import { Select as BaseSelect } from "@base-ui/react/select";
import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TOUCH_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { cx } from "../lib/cx";
import { IconCheck, IconChevronDown } from "../lib/icons";
import type { ControlSize } from "../lib/types";
import { useLabels } from "../provider/context";
import { useLayer } from "../provider/layers";
import { useText } from "../provider/text";
import { FieldContext, isGiven, useField } from "./field";
import { toGroups } from "./options";

export interface SelectOption<Value extends string = string> {
  value: Value;
  /** Plain text, for the phone's own picker and for typing ahead. */
  label: string;
  /** Richer content for the popup. */
  content?: ReactNode | undefined;
  /** A heading it sits under. */
  group?: string | undefined;
  /** Blocks it, and is written after its label. */
  disabledReason?: string | undefined;
}

export interface SelectProps<Value extends string = string> {
  value: Value | null;
  onChange: (value: Value) => void;
  options: readonly SelectOption<Value>[];
  /** The accessible name, outside a `FormField`. */
  label?: string | undefined;
  /** Written before the chosen label, such as "Sort:". */
  prefix?: string | undefined;
  /** Shown while `value` is null. */
  placeholder?: string | undefined;
  /**
   * The text for a value that is not among the options, such as a deleted item in a saved filter.
   * Defaults to the "notInList" label. The raw value never shows by itself.
   */
  missingLabel?: ((value: Value) => string) | undefined;
  size?: ControlSize | undefined;
  /** "content" is as wide as the longest option. Defaults to "full" in a field, else "content". */
  width?: "full" | "content" | undefined;
  /**
   * When to use the browser's own picker. "touch" does so on phones and tablets, where it is
   * easier. Defaults to "touch".
   */
  native?: "touch" | "always" | "never" | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
  name?: string | undefined;
}

/** The value of the browser's empty option. A disabled option is never sent with a form. */
const NOTHING = "pg:nothing";

/** One choice from a list that fits in the head. For a long list, use `Combobox`. */
export function Select<Value extends string = string>({
  value,
  onChange,
  options,
  label,
  prefix,
  placeholder,
  missingLabel,
  size = "md",
  width,
  native = "touch",
  invalid = false,
  disabled = false,
  name,
}: SelectProps<Value>): ReactElement {
  const labels = useLabels();
  const text = useText();
  const field = useField();
  const touch = useMediaQuery(TOUCH_QUERY, true);
  const [open, setOpen] = useState(false);
  useLayer(open);
  const box = useRef<HTMLSpanElement>(null);
  const hadFocus = useRef(false);

  const isNative = native === "always" || (native === "touch" && touch);
  const [drawn, setDrawn] = useState(isNative);
  if (drawn !== isNative) {
    hadFocus.current = box.current?.contains(document.activeElement) ?? false;
    setDrawn(isNative);
    setOpen(false);
  }
  // A mouse plugged into a tablet changes the element. Whoever was in it stays in it.
  useLayoutEffect(() => {
    if (!hadFocus.current) return;
    hadFocus.current = false;
    const control = box.current?.querySelector<HTMLElement>(drawn ? "select" : "button");
    control?.focus({ preventScroll: true });
  }, [drawn]);

  const chosen = options.find((option) => option.value === value);
  const missing = value !== null && !chosen;
  const missingText = missing ? (missingLabel?.(value) ?? labels.notInList) : "";
  const shown = chosen?.label ?? (missing ? missingText : (placeholder ?? ""));
  const groups = toGroups(options);
  const wide = width ?? (field ? "full" : "content");
  const isInvalid = invalid || field?.control["aria-invalid"] || undefined;
  const pick = (next: string | null) => {
    const option = options.find((one) => one.value === next);
    if (!option || disabled || isGiven(option.disabledReason) || option.value === value) return;
    onChange(option.value);
  };

  const common = {
    id: field?.control.id,
    "data-size": size,
    "data-placeholder": value === null || undefined,
    "aria-describedby": field?.control["aria-describedby"],
    "aria-invalid": isInvalid,
    "aria-required": field?.control["aria-required"],
    "aria-disabled": disabled || undefined,
  };
  const lead =
    prefix === undefined ? null : <span className="pg-select-prefix">{text(prefix)} </span>;

  if (isNative) {
    return (
      <span className="pg-select" data-width={wide} data-native="" ref={box}>
        {prefix === undefined ? null : (
          <span className="pg-select-prefix" aria-hidden="true">
            {text(prefix)}
          </span>
        )}
        <select
          {...common}
          className="pg-select-trigger"
          name={name}
          aria-label={field ? undefined : text(label)}
          value={value ?? NOTHING}
          onChange={(event) => pick(event.currentTarget.value)}
          onKeyDown={(event: KeyboardEvent) => {
            if (disabled && event.key !== "Tab") event.preventDefault();
          }}
          onMouseDown={(event) => {
            if (disabled) event.preventDefault();
          }}
        >
          {value === null ? (
            <option className="pg-select-option" value={NOTHING} disabled hidden>
              {text(placeholder ?? "")}
            </option>
          ) : null}
          {missing ? (
            <option className="pg-select-option" value={value} hidden>
              {text(missingText)}
            </option>
          ) : null}
          {groups.map((group) => {
            const children = group.items.map((option) => (
              <option
                className="pg-select-option"
                key={option.value}
                value={option.value}
                disabled={isGiven(option.disabledReason)}
              >
                {option.disabledReason
                  ? labels.blockedOption(text(option.label), text(option.disabledReason))
                  : text(option.label)}
              </option>
            ));
            if (group.name === null) return children;
            return (
              <optgroup className="pg-select-group" key={group.name} label={text(group.name)}>
                {children}
              </optgroup>
            );
          })}
        </select>
        <IconChevronDown className="pg-select-arrow" size={14} />
      </span>
    );
  }

  return (
    <span className="pg-select" data-width={wide} ref={box}>
      <BaseSelect.Root<string>
        value={value}
        open={open}
        onOpenChange={(next) => setOpen(next && !disabled)}
        onValueChange={(next, { reason }) => {
          // Base UI also reports a value whose option has gone. The app keeps that one.
          if (reason !== "none") pick(next);
        }}
        name={name}
      >
        <BaseSelect.Trigger
          {...common}
          className="pg-select-trigger"
          aria-label={field ? undefined : text(cx(label))}
          aria-labelledby={field?.labelId}
        >
          {lead}
          <span className="pg-select-value">
            <BaseSelect.Value className="pg-select-text">{() => text(shown)}</BaseSelect.Value>
            {/* Keeps the width of the longest option, so choosing moves nothing. */}
            {wide === "content" ? (
              <span className="pg-select-sizer" aria-hidden="true">
                {options.map((option) => (
                  <span
                    className="pg-select-size"
                    key={option.value}
                    data-text={text(option.label)}
                  />
                ))}
              </span>
            ) : null}
          </span>
          <IconChevronDown className="pg-select-arrow" size={14} />
        </BaseSelect.Trigger>
        <BaseSelect.Portal className="pg-select-portal">
          <BaseSelect.Positioner
            className="pg-select-positioner"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            alignItemWithTrigger={false}
          >
            <BaseSelect.Popup className="pg-select-popup">
              <FieldContext value={null}>
                {groups.map((group) => {
                  const children = group.items.map((option) => (
                    <BaseSelect.Item
                      className="pg-select-option"
                      key={option.value}
                      value={option.value}
                      label={text(option.label)}
                      disabled={isGiven(option.disabledReason)}
                    >
                      <span className="pg-select-tick">
                        <BaseSelect.ItemIndicator className="pg-select-mark">
                          <IconCheck size={14} />
                        </BaseSelect.ItemIndicator>
                      </span>
                      <span className="pg-select-words">
                        <BaseSelect.ItemText className="pg-select-label" render={<span />}>
                          {option.content ?? text(option.label)}
                        </BaseSelect.ItemText>
                        {isGiven(option.disabledReason) ? (
                          <span className="pg-select-reason"> {text(option.disabledReason)}</span>
                        ) : null}
                      </span>
                    </BaseSelect.Item>
                  ));
                  if (group.name === null) return children;
                  return (
                    <BaseSelect.Group className="pg-select-group" key={group.name}>
                      <BaseSelect.GroupLabel className="pg-select-heading">
                        {text(group.name)}
                      </BaseSelect.GroupLabel>
                      {children}
                    </BaseSelect.Group>
                  );
                })}
              </FieldContext>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </span>
  );
}
