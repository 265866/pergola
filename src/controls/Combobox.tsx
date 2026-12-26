import { Autocomplete } from "@base-ui/react/autocomplete";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { Spinner } from "../content/Spinner";
import { cx } from "../lib/cx";
import { IconCheck, IconChevronDown, IconPlus, IconSearch } from "../lib/icons";
import type { ControlSize } from "../lib/types";
import { useLabels } from "../provider/context";
import { useLayer } from "../provider/layers";
import { useText } from "../provider/text";
import { FieldContext, isGiven, useField } from "./field";
import { markPlace, returnTo } from "./focus";
import { type OptionGroup, toGroups } from "./options";
import { useBothRefs } from "./refs";

export interface ComboboxOption {
  value: string;
  /** Plain text. It is what typing matches, unless `search` is given. */
  label: string;
  /** Richer content for the list, such as chips. */
  content?: ReactNode | undefined;
  /** More words that find it. */
  search?: string | undefined;
  /** A second line. Never shortened, because it may be a full address. */
  detail?: ReactNode | undefined;
  /** A muted column at the end. */
  hint?: ReactNode | undefined;
  group?: string | undefined;
  disabledReason?: string | undefined;
}

interface ComboboxBase {
  ref?: Ref<HTMLElement> | undefined;
  options: readonly ComboboxOption[];
  /** The accessible name, outside a `FormField`. */
  label?: string | undefined;
  placeholder?: string | undefined;
  /** Replaces the match. The default finds every typed word, in any order, ignoring case. */
  filter?: ((option: ComboboxOption, query: string) => boolean) | undefined;
  /** Shown when nothing matches. Defaults to the "noMatch" label. */
  empty?: ReactNode | undefined;
  loading?: boolean | undefined;
  mono?: boolean | undefined;
  size?: ControlSize | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
  defaultOpen?: boolean | undefined;
}

/** Picks one of the options. */
export interface ComboboxPickProps extends ComboboxBase {
  mode?: "pick" | undefined;
  value: string | null;
  onChange: (value: string) => void;
  /** "button" opens a list with a search field in it. "input" types in place. Defaults to "button". */
  trigger?: "button" | "input" | undefined;
  /** What the closed control shows. Defaults to the option's label. */
  display?: ReactNode | undefined;
  /** The text for a value that is not among the options, such as a pinned older version. */
  missingLabel?: ((value: string) => string) | undefined;
  /** Hides the search field while there are fewer options than this. Defaults to 8. */
  searchFrom?: number | undefined;
  /** Adds a last option that makes a new one from the typed text. */
  onCreate?: ((text: string) => void) | undefined;
}

/** Takes any text and offers suggestions. */
export interface ComboboxFreeProps extends ComboboxBase {
  mode: "free";
  value: string;
  onChange: (value: string) => void;
  /** Called when a suggestion is chosen, not when it is typed. */
  onPick?: ((option: ComboboxOption) => void) | undefined;
}

export type ComboboxProps = ComboboxPickProps | ComboboxFreeProps;

/** Every typed word, in any order, ignoring case. It needs no `Intl`. */
function matches(option: ComboboxOption, query: string): boolean {
  const words = `${option.label} ${option.search ?? ""}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => words.includes(word));
}

/** The last option, which makes a new one. No option of the app has this value. */
const CREATE = "\u0000create";

const sameValue = (one: ComboboxOption | null, other: ComboboxOption | null) =>
  one?.value === other?.value;

const labelOf = (option: ComboboxOption | null) => option?.label ?? "";

/** A choice from a long list, found by typing. */
export function Combobox(props: ComboboxProps): ReactElement {
  return props.mode === "free" ? <Free {...props} /> : <Pick {...props} />;
}

/** What both kinds share: the query, the options it leaves, and the link to a field. */
function useChoices(props: ComboboxBase, filter = matches) {
  const text = useText();
  const field = useField();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  // Null until someone types. A closed field always shows what is chosen.
  const [typed, setTyped] = useState<string | null>(null);
  useLayer(open);
  const { options, disabled, invalid, label } = props;
  const wanted = (typed ?? "").trim();
  const found = useMemo(
    () => (wanted === "" ? options : options.filter((option) => filter(option, wanted))),
    [options, wanted, filter],
  );
  const groups = useMemo(() => toGroups(found), [found]);
  return {
    open,
    setOpen: (next: boolean) => {
      setOpen(next && !disabled);
      if (!next) setTyped(null);
    },
    wanted,
    typed,
    setTyped,
    groups,
    name: field ? { "aria-labelledby": field.labelId } : { "aria-label": text(cx(label)) },
    control: {
      id: field?.control.id,
      "data-size": props.size ?? "md",
      "data-mono": props.mono || undefined,
      "aria-describedby": field?.control["aria-describedby"],
      "aria-invalid": invalid || field?.control["aria-invalid"] || undefined,
      "aria-required": field?.control["aria-required"],
      "aria-disabled": disabled || undefined,
    },
  };
}

function Pick(props: ComboboxPickProps): ReactElement {
  const { value, onChange, trigger = "button", display, missingLabel, searchFrom = 8 } = props;
  const { ref, options, placeholder, filter, disabled = false, onCreate } = props;
  const labels = useLabels();
  const text = useText();
  const control = useRef<HTMLElement>(null);
  const setControl = useBothRefs<HTMLElement>(control, ref);
  const choices = useChoices(props, filter);
  const { open, setOpen, wanted, typed, setTyped, groups } = choices;

  const chosen = useMemo<ComboboxOption | null>(() => {
    if (value === null) return null;
    const listed = options.find((option) => option.value === value);
    return listed ?? { value, label: missingLabel?.(value) ?? labels.notInList };
  }, [value, options, missingLabel, labels]);

  const known = options.some(({ label }) => label.toLowerCase() === wanted.toLowerCase());
  const shown =
    onCreate && wanted !== "" && !known
      ? [
          ...groups,
          {
            name: null,
            items: [{ value: CREATE, label: labels.create(wanted) }],
          } satisfies OptionGroup<ComboboxOption>,
        ]
      : groups;
  const flat = useMemo(() => shown.flatMap((group) => group.items), [shown]);
  const searches = options.length >= searchFrom || onCreate !== undefined;

  const create = () => {
    const name = wanted;
    // Focus goes back first, so that making the new option may open a dialog.
    flushSync(() => setOpen(false));
    returnTo(markPlace(control.current));
    onCreate?.(name);
  };

  const input = (
    <BaseCombobox.Input
      className="pg-combobox-input"
      placeholder={text(trigger === "input" ? placeholder : undefined)}
      autoComplete="off"
      {...choices.name}
      {...(trigger === "input"
        ? {
            ...choices.control,
            ref: setControl,
            readOnly: disabled,
            onKeyDown: keepText(open),
            onBlur: () => setTyped(null),
          }
        : { readOnly: !searches })}
    />
  );

  return (
    <span className="pg-combobox" data-trigger={trigger}>
      <BaseCombobox.Root<ComboboxOption>
        filteredItems={flat}
        value={chosen}
        open={open}
        onOpenChange={setOpen}
        onValueChange={(option, details) => {
          details.cancel();
          if (option === null || disabled) return;
          if (option.value === CREATE) create();
          else {
            setOpen(false);
            if (option.value !== value) onChange(option.value);
          }
        }}
        inputValue={typed ?? (trigger === "input" ? text(labelOf(chosen)) : "")}
        onInputValueChange={(next, { reason }) => {
          setTyped(reason === "input-change" ? next : null);
        }}
        itemToStringLabel={labelOf}
        isItemEqualToValue={sameValue}
        autoHighlight
      >
        {trigger === "input" ? (
          <span className="pg-combobox-box" data-size={props.size ?? "md"}>
            {input}
            <IconChevronDown className="pg-combobox-arrow" size={14} />
          </span>
        ) : (
          <BaseCombobox.Trigger
            {...choices.control}
            {...choices.name}
            ref={setControl as Ref<HTMLButtonElement>}
            className="pg-combobox-trigger"
            data-placeholder={(chosen === null && !isGiven(display)) || undefined}
          >
            <span className="pg-combobox-value">
              {display ?? text(chosen?.label ?? placeholder ?? "")}
            </span>
            <IconChevronDown className="pg-combobox-arrow" size={14} />
          </BaseCombobox.Trigger>
        )}
        <List
          {...props}
          groups={shown}
          name={choices.name}
          head={
            trigger === "input" ? null : (
              <div className={searches ? "pg-combobox-search" : "pg-sr-only"}>
                <IconSearch className="pg-combobox-glass" size={14} />
                {input}
              </div>
            )
          }
        />
      </BaseCombobox.Root>
    </span>
  );
}

function Free(props: ComboboxFreeProps): ReactElement {
  const { ref, value, onChange, onPick, placeholder, filter, disabled = false } = props;
  const text = useText();
  const choices = useChoices(props, filter);
  const { open, setOpen, setTyped, groups } = choices;
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  return (
    <span className="pg-combobox" data-trigger="input">
      <Autocomplete.Root<ComboboxOption>
        filteredItems={flat}
        value={value}
        open={open}
        onOpenChange={setOpen}
        onValueChange={(next, { reason }) => {
          if (reason === "input-change" || reason === "item-press") onChange(next);
          setTyped(reason === "input-change" ? next : null);
        }}
        itemToStringValue={(option) => option.value}
        openOnInputClick
      >
        <span className="pg-combobox-box" data-size={props.size ?? "md"}>
          <Autocomplete.Input
            {...choices.control}
            {...choices.name}
            ref={ref as Ref<HTMLInputElement>}
            className="pg-combobox-input"
            placeholder={text(placeholder)}
            autoComplete="off"
            spellCheck={props.mono ? false : undefined}
            autoCapitalize={props.mono ? "none" : undefined}
            readOnly={disabled}
            onKeyDown={keepText(open)}
          />
        </span>
        <List {...props} groups={groups} name={choices.name} head={null} onPick={onPick} />
      </Autocomplete.Root>
    </span>
  );
}

/** With the list closed, Escape belongs to whatever is around the field. It never empties it. */
const keepText =
  (open: boolean) =>
  (event: KeyboardEvent<HTMLInputElement> & { preventBaseUIHandler: () => void }) => {
    if (event.key === "Escape" && !open) event.preventBaseUIHandler();
  };

interface ListProps extends ComboboxBase {
  groups: readonly OptionGroup<ComboboxOption>[];
  /** A search field. With one, the popup is a dialog and needs the control's name. */
  head: ReactNode;
  name: { "aria-label"?: string | undefined; "aria-labelledby"?: string | undefined };
  onPick?: ((option: ComboboxOption) => void) | undefined;
}

function List({ groups, head, name, loading, empty, mono, onPick }: ListProps): ReactElement {
  const labels = useLabels();
  const text = useText();
  return (
    <BaseCombobox.Portal className="pg-combobox-portal">
      <BaseCombobox.Positioner
        className="pg-combobox-positioner"
        align="start"
        sideOffset={4}
        collisionPadding={8}
      >
        <BaseCombobox.Popup
          className="pg-combobox-popup"
          data-mono={mono || undefined}
          {...(head === null ? {} : name)}
        >
          <FieldContext value={null}>
            {head}
            <BaseCombobox.Status className="pg-combobox-status">
              {loading ? (
                <span className="pg-combobox-loading">
                  <Spinner size={13} /> {labels.loading}
                </span>
              ) : null}
            </BaseCombobox.Status>
            <BaseCombobox.Empty className="pg-combobox-empty">
              {loading ? null : (
                <span className="pg-combobox-none">
                  {isGiven(empty) ? text(empty) : labels.noMatch}
                </span>
              )}
            </BaseCombobox.Empty>
            <BaseCombobox.List className="pg-combobox-list">
              {groups.map((group) => {
                const rows = group.items.map((option) => (
                  <Option key={option.value} option={option} onPick={onPick} />
                ));
                if (group.name === null) return rows;
                return (
                  <BaseCombobox.Group className="pg-combobox-group" key={group.name}>
                    <BaseCombobox.GroupLabel className="pg-combobox-heading">
                      {text(group.name)}
                    </BaseCombobox.GroupLabel>
                    {rows}
                  </BaseCombobox.Group>
                );
              })}
            </BaseCombobox.List>
          </FieldContext>
        </BaseCombobox.Popup>
      </BaseCombobox.Positioner>
    </BaseCombobox.Portal>
  );
}

function Option({
  option,
  onPick,
}: {
  option: ComboboxOption;
  onPick: ((option: ComboboxOption) => void) | undefined;
}): ReactElement {
  const text = useText();
  const creates = option.value === CREATE;
  return (
    <BaseCombobox.Item
      className={cx("pg-combobox-option", creates && "pg-combobox-create")}
      value={option}
      disabled={isGiven(option.disabledReason)}
      onClick={() => {
        if (!isGiven(option.disabledReason)) onPick?.(option);
      }}
    >
      <span className="pg-combobox-tick">
        {creates ? (
          <IconPlus size={14} />
        ) : (
          <BaseCombobox.ItemIndicator className="pg-combobox-mark">
            <IconCheck size={14} />
          </BaseCombobox.ItemIndicator>
        )}
      </span>
      <span className="pg-combobox-words">
        <span className="pg-combobox-label">{option.content ?? text(option.label)}</span>
        {isGiven(option.detail) ? (
          <span className="pg-combobox-detail"> {text(option.detail)}</span>
        ) : null}
        {isGiven(option.disabledReason) ? (
          <span className="pg-combobox-reason"> {text(option.disabledReason)}</span>
        ) : null}
      </span>
      {isGiven(option.hint) ? <span className="pg-combobox-hint"> {text(option.hint)}</span> : null}
    </BaseCombobox.Item>
  );
}
