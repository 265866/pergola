import { Menu as BaseMenu } from "@base-ui/react/menu";
import {
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { Spinner } from "../content/Spinner";
import { PHONE_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { IconCheck, IconChevronDown, IconEllipsis, IconExternalLink } from "../lib/icons";
import type { ActionItem, ControlSize } from "../lib/types";
import { useLabels } from "../provider/context";
import { useLayer } from "../provider/layers";
import { Link } from "../provider/link";
import { useText } from "../provider/text";
import { Button } from "./Button";
import { FieldContext, isGiven } from "./field";
import { markPlace, returnTo } from "./focus";
import { IconButton } from "./IconButton";

export interface MenuSeparator {
  kind: "separator";
  id: string;
}

export interface MenuHeading {
  kind: "heading";
  id: string;
  label: string;
}

/** Plain text or app content inside a menu, such as an account's address. Not focusable. */
export interface MenuNote {
  kind: "note";
  id: string;
  content: ReactNode;
}

/** One choice out of several, with a tick on the current one. */
export interface MenuChoice {
  kind: "choice";
  id: string;
  label: string;
  options: readonly { value: string; label: string; disabledReason?: string | undefined }[];
  value: string | null;
  onChange: (value: string) => void;
}

export type MenuEntry = ActionItem | MenuSeparator | MenuHeading | MenuNote | MenuChoice;

export interface MenuProps {
  /** Actions with `danger` move to the end, after a separator. */
  items: readonly MenuEntry[];
  /** The accessible name, and the visible label when `trigger` is not given. */
  label: string;
  /** "icon" is three dots. "button" shows the label. An element is used as it is. */
  trigger?: "icon" | "button" | ReactElement | undefined;
  size?: ControlSize | undefined;
  /** Which edge of the trigger it lines up with. Defaults to "end". */
  align?: "start" | "end" | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  defaultOpen?: boolean | undefined;
}

/** Replaces the place Base UI works out beside the trigger, because its styles are inline. */
const AT_THE_BOTTOM: CSSProperties = {
  position: "fixed",
  top: "auto",
  right: 0,
  bottom: 0,
  left: 0,
  transform: "none",
};

const isAction = (entry: MenuEntry): entry is ActionItem => !("kind" in entry);

interface MenuSection {
  id: string;
  heading: MenuHeading | null;
  /** A line above it. */
  divided: boolean;
  entries: (ActionItem | MenuNote | MenuChoice)[];
}

/** Splits the entries at headings and separators, and moves what is destructive to the end. */
function toSections(items: readonly MenuEntry[]): MenuSection[] {
  const sections: MenuSection[] = [{ id: "first", heading: null, divided: false, entries: [] }];
  const danger = items.filter((entry): entry is ActionItem => isAction(entry) && !!entry.danger);
  for (const entry of items) {
    if (isAction(entry) && entry.danger) continue;
    if ("kind" in entry && entry.kind === "separator") {
      sections.push({ id: entry.id, heading: null, divided: true, entries: [] });
    } else if ("kind" in entry && entry.kind === "heading") {
      const last = sections[sections.length - 1];
      const divided = last?.divided === true && last.entries.length === 0;
      if (divided) sections.pop();
      sections.push({ id: entry.id, heading: entry, divided, entries: [] });
    } else sections[sections.length - 1]?.entries.push(entry);
  }
  if (danger.length > 0) {
    sections.push({ id: "danger", heading: null, divided: true, entries: danger });
  }
  const filled = sections.filter((section) => section.entries.length > 0);
  return filled.map((section, index) => ({ ...section, divided: section.divided && index > 0 }));
}

/** A menu of actions, links and choices. On a phone it opens from the bottom of the screen. */
export function Menu({
  items,
  label,
  trigger = "icon",
  size = "md",
  align = "end",
  open: given,
  onOpenChange,
  defaultOpen = false,
}: MenuProps): ReactElement {
  const text = useText();
  const [own, setOwn] = useState(defaultOpen);
  const open = given ?? own;
  const phone = useMediaQuery(PHONE_QUERY);
  const opener = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  useLayer(open);
  const sections = useMemo(() => toSections(items), [items]);

  // One icon or tick gives every row the same column, so the labels line up.
  const hasIcons = items.some((entry) =>
    isAction(entry) ? entry.busy || isGiven(entry.icon) : entry.kind === "choice",
  );

  const setOpen = (next: boolean) => {
    setOwn(next);
    onOpenChange?.(next);
  };

  /** Closes, gives focus back, and only then acts, so that an action can open a dialog. */
  const act = (run: (() => void) | undefined) => {
    flushSync(() => setOpen(false));
    returnTo(markPlace(opener.current));
    run?.();
  };

  let button: ReactElement;
  if (trigger === "icon") {
    button = <IconButton label={label} size={size} icon={<IconEllipsis size={16} />} />;
  } else if (trigger === "button") {
    button = (
      <Button size={size} iconEnd={<IconChevronDown size={14} />}>
        {label}
      </Button>
    );
  } else button = trigger;

  return (
    <BaseMenu.Root open={open} onOpenChange={setOpen}>
      <BaseMenu.Trigger ref={opener} render={button} />
      <BaseMenu.Portal className="pg-menu-portal">
        {phone ? <BaseMenu.Backdrop className="pg-menu-backdrop" /> : null}
        <BaseMenu.Positioner
          className="pg-menu-positioner"
          align={align}
          sideOffset={4}
          collisionPadding={8}
          {...(phone ? { style: AT_THE_BOTTOM } : {})}
        >
          <BaseMenu.Popup
            ref={popup}
            className="pg-menu"
            data-sheet={phone || undefined}
            aria-label={text(label)}
            finalFocus={() => {
              const { activeElement } = document;
              const lost = activeElement === null || activeElement === document.body;
              return lost || popup.current?.contains(activeElement) ? opener.current : false;
            }}
          >
            <FieldContext value={null}>
              {sections.map((section) => (
                <BaseMenu.Group className="pg-menu-group" key={section.id}>
                  {section.divided ? <BaseMenu.Separator className="pg-menu-separator" /> : null}
                  {section.heading ? (
                    <BaseMenu.GroupLabel className="pg-menu-heading">
                      {text(section.heading.label)}
                    </BaseMenu.GroupLabel>
                  ) : null}
                  {section.entries.map((entry) => {
                    if (isAction(entry))
                      return <Action key={entry.id} item={entry} hasIcons={hasIcons} act={act} />;
                    if (entry.kind === "choice") {
                      return <Choice key={entry.id} choice={entry} act={act} />;
                    }
                    return (
                      <div className="pg-menu-note" key={entry.id}>
                        {text(entry.content)}
                      </div>
                    );
                  })}
                </BaseMenu.Group>
              ))}
            </FieldContext>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

function Words({
  id,
  label,
  reason,
}: {
  id: string;
  label: string;
  reason: string | undefined;
}): ReactElement {
  const text = useText();
  return (
    <span className="pg-menu-item-words">
      <span className="pg-menu-item-label" id={`${id}label`}>
        {text(label)}
      </span>
      {isGiven(reason) ? (
        <span className="pg-menu-item-reason" id={`${id}reason`}>
          {text(reason)}
        </span>
      ) : null}
    </span>
  );
}

/** Names an item by its label alone, and describes it by its reason. */
const named = (id: string, reason: string | undefined) =>
  isGiven(reason)
    ? { "aria-labelledby": `${id}label`, "aria-describedby": `${id}reason` }
    : undefined;

function Action({
  item,
  hasIcons,
  act,
}: {
  item: ActionItem;
  hasIcons: boolean;
  act: (run: (() => void) | undefined) => void;
}): ReactElement {
  const labels = useLabels();
  const text = useText();
  const id = useId();
  const { label, icon, danger, busy, disabledReason, href, external, download } = item;
  const blocked = busy || isGiven(disabledReason);
  const content = (
    <>
      {hasIcons ? (
        <span className="pg-menu-item-icon">{busy ? <Spinner size={14} /> : icon}</span>
      ) : null}
      <Words id={id} label={label} reason={disabledReason} />
    </>
  );
  const looks = {
    className: "pg-menu-item",
    label: text(label),
    "data-danger": danger || undefined,
    "aria-busy": busy || undefined,
    ...named(id, disabledReason),
  };
  if (href !== undefined && !blocked) {
    return (
      <BaseMenu.LinkItem
        {...looks}
        closeOnClick
        render={
          <Link
            href={href}
            external={external}
            {...(download === undefined ? {} : { download })}
            onClick={() => item.onSelect?.()}
          />
        }
      >
        {content}
        {external ? (
          <>
            <span className="pg-sr-only"> {labels.newTab}</span>
            <IconExternalLink className="pg-menu-item-end" size={13} />
          </>
        ) : null}
      </BaseMenu.LinkItem>
    );
  }
  return (
    <BaseMenu.Item {...looks} disabled={blocked} onClick={() => act(item.onSelect)}>
      {content}
    </BaseMenu.Item>
  );
}

function Choice({
  choice,
  act,
}: {
  choice: MenuChoice;
  act: (run: (() => void) | undefined) => void;
}): ReactElement {
  const text = useText();
  const id = useId();
  return (
    <BaseMenu.RadioGroup className="pg-menu-choice" value={choice.value}>
      <BaseMenu.GroupLabel className="pg-menu-heading">{text(choice.label)}</BaseMenu.GroupLabel>
      {choice.options.map((option, index) => (
        <BaseMenu.RadioItem
          className="pg-menu-item"
          key={option.value}
          value={option.value}
          label={text(option.label)}
          disabled={isGiven(option.disabledReason)}
          onClick={() => act(() => choice.onChange(option.value))}
          {...named(`${id}${index}`, option.disabledReason)}
        >
          <span className="pg-menu-item-icon">
            <BaseMenu.RadioItemIndicator className="pg-menu-item-tick">
              <IconCheck size={14} />
            </BaseMenu.RadioItemIndicator>
          </span>
          <Words id={`${id}${index}`} label={option.label} reason={option.disabledReason} />
        </BaseMenu.RadioItem>
      ))}
    </BaseMenu.RadioGroup>
  );
}
