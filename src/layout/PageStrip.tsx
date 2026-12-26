import { type ReactElement, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { IconButton } from "../controls/IconButton";
import { UpdatedAgo } from "../hooks/UpdatedAgo";
import { IconArrowLeft, IconMenu, IconRefresh } from "../lib/icons";
import type { Moment } from "../lib/types";
import { useLabels } from "../provider/context";
import { useText } from "../provider/text";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import { NavBadge } from "./NavBadge";
import { AppShellContext } from "./shell";

export interface PageStripProps {
  /** The page's name. It stands at the start on phones, and where there are no crumbs. */
  title: string;
  /** The pages above this one. The page itself is added at the end. */
  crumbs?: readonly Crumb[] | undefined;
  /** Shows a Back link on phones, for a page inside another. */
  back?: { href: string; label?: string | undefined } | undefined;
  /** When the data was read. Leave it out for a page that has nothing to refresh. */
  updatedAt?: Moment | null | undefined;
  /** Why the last refresh failed. */
  refreshError?: string | null | undefined;
  /** How often it refreshes by itself, such as "every 15 s". */
  interval?: string | undefined;
  /** A refresh is running, whoever started it. */
  refreshing?: boolean | undefined;
  /** Shows the Refresh button. A promise it returns keeps it busy, and a rejection is announced. */
  onRefresh?: (() => unknown) | undefined;
  /** Before the time: a switch, or the app's connection state. */
  stripEnd?: ReactNode | undefined;
}

/** The thin bar that stays at the top of a page. `Page` draws it. */
export function PageStrip({
  title,
  crumbs,
  back,
  updatedAt,
  refreshError,
  interval,
  refreshing = false,
  onRefresh,
  stripEnd,
}: PageStripProps): ReactElement {
  const labels = useLabels();
  const text = useText();
  const shell = useContext(AppShellContext);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const busy = refreshing || pending;
  const broken = failed || Boolean(refreshError);
  const refresh = async () => {
    setPending(true);
    setFailed(false);
    try {
      await onRefresh?.();
    } catch {
      if (mounted.current) setFailed(true);
    }
    if (mounted.current) setPending(false);
  };

  const attention = shell?.attention ?? 0;
  const menuLabel =
    attention > 0 ? `${labels.openMenu}, ${labels.needAttention(attention)}` : labels.openMenu;

  const isBare = !(
    crumbs?.length ||
    back ||
    shell?.phoneStatus ||
    stripEnd ||
    updatedAt !== undefined ||
    onRefresh
  );

  return (
    <div className="pg-strip" data-bare={isBare || undefined}>
      {back ? (
        <span className="pg-strip-back">
          <IconButton
            href={back.href}
            icon={<IconArrowLeft size={18} />}
            label={back.label ?? labels.back}
          />
        </span>
      ) : null}
      {shell?.hasMenuButton && !back ? (
        <span className="pg-strip-menu">
          <IconButton
            icon={<IconMenu size={18} />}
            label={menuLabel}
            aria-haspopup="dialog"
            aria-expanded={shell.menuOpen}
            onClick={() => shell.setMenuOpen(true)}
            badge={
              attention > 0 ? (
                <NavBadge
                  value={{ kind: "count", count: attention, label: menuLabel, tone: "danger" }}
                />
              ) : undefined
            }
          />
        </span>
      ) : null}
      {crumbs && crumbs.length > 0 ? (
        <div className="pg-strip-crumbs">
          <Breadcrumbs items={[...crumbs, { label: title }]} />
        </div>
      ) : null}
      <span className="pg-strip-title" data-with-crumbs={Boolean(crumbs?.length) || undefined}>
        {text(title)}
      </span>
      <span className="pg-strip-end">
        {shell?.phoneStatus ? (
          <span className="pg-strip-phone-status">{shell.phoneStatus}</span>
        ) : null}
        {stripEnd}
        {updatedAt === undefined ? null : (
          <>
            <span className="pg-strip-time">
              <UpdatedAgo
                at={updatedAt}
                failed={broken}
                error={refreshError ?? undefined}
                interval={interval}
              />
            </span>
            <span className="pg-strip-time-short">
              <UpdatedAgo
                at={updatedAt}
                failed={broken}
                error={refreshError ?? undefined}
                compact
              />
            </span>
          </>
        )}
        {onRefresh ? (
          <IconButton
            size="sm"
            variant="secondary"
            icon={<IconRefresh size={13} />}
            label={busy ? labels.refreshing : labels.refresh}
            busy={busy}
            spin
            onClick={refresh}
          />
        ) : null}
      </span>
      <span className="pg-sr-only" role="status">
        {broken && !busy ? labels.refreshFailed : ""}
      </span>
    </div>
  );
}
