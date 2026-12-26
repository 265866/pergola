import { useState } from "react";
import {
  DataTable,
  Section,
  StatusDot,
  type TableColumn,
  type TableGroup,
  type TableSort,
} from "../../index";

interface Service {
  id: string;
  name: string;
  host: string;
  port: number;
  reach: "Private" | "Local" | "Public";
  /** Seven days of hours, as the share of each hour it was down. */
  hours: readonly number[];
  outages: number;
  problem: string | null;
}

const HOSTS = ["cedar", "birch", "maple", "willow"] as const;
const WORDS = ["Photos", "Notes", "Music", "Backups", "Calendar", "Feeds", "Wiki", "Metrics"];
const REACH = ["Private", "Local", "Public"] as const;
const HOURS = 168;

/** Invented, and the same every time. */
const SERVICES: readonly Service[] = Array.from({ length: 70 }, (_, index) => {
  const down = index % 23 === 7;
  const hours = Array.from({ length: HOURS }, (_, hour) => {
    if (down && hour > HOURS - 6) return 1;
    return (hour * 31 + index * 17) % 97 === 0 && index % 3 === 0 ? 0.4 : 0;
  });
  return {
    id: `service-${index}`,
    name:
      index === 12
        ? "Automation with a deliberately long service name"
        : `${WORDS[index % WORDS.length]} ${Math.floor(index / WORDS.length) + 1}`,
    host: HOSTS[index % HOSTS.length] ?? "cedar",
    port: 7000 + ((index * 137) % 2000),
    reach: REACH[index % REACH.length] ?? "Local",
    hours,
    outages: hours.filter((share) => share > 0).length,
    problem: down ? "GET /health answered 502, expected 200" : null,
  };
});

const uptime = ({ hours }: Service) =>
  100 - (hours.reduce((sum, share) => sum + share, 0) / HOURS) * 100;

/** One drawing for the header, the groups and the rows, so their hours line up. */
function Hours({ hours, thin = false }: { hours: readonly number[]; thin?: boolean }) {
  const bad = hours.flatMap((share, hour) => (share > 0 ? [`M${hour} 0h1v10h-1z`] : []));
  return (
    <svg
      viewBox={`0 0 ${HOURS} 10`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: thin ? 4 : 14 }}
    >
      <path d={`M0 0h${HOURS}v10H0z`} style={{ fill: "var(--pg-chart-ok)", opacity: 0.55 }} />
      <path d={bad.join("")} style={{ fill: "var(--pg-chart-failure)" }} />
    </svg>
  );
}

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

const COLUMNS: readonly TableColumn<Service>[] = [
  {
    id: "name",
    header: "Service",
    cell: ({ name, problem }) => (
      <span style={{ display: "inline-flex", gap: 8, alignItems: "center", maxWidth: "100%" }}>
        <StatusDot tone={problem ? "danger" : "ok"} label={problem ? "Down" : "Up"} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
      </span>
    ),
    width: "2fr",
    sort: "asc",
    sortValue: ({ name }) => name,
    card: { line: 1 },
  },
  {
    id: "reach",
    header: "Reach",
    cell: ({ reach }) => reach,
    kind: "muted",
    width: "64px",
    priority: 4,
    card: false,
  },
  {
    id: "port",
    header: "Port",
    cell: ({ port }) => `${port}/tcp`,
    kind: "code",
    width: "72px",
    priority: 3,
    card: false,
  },
  {
    id: "hours",
    header: (
      <span style={{ display: "flex" }}>
        {DAYS.map((day) => (
          <span key={day} style={{ flex: "1 1 0", minWidth: 0, overflow: "hidden" }}>
            {day}
          </span>
        ))}
      </span>
    ),
    name: "Last 7 days",
    cell: (service) => <Hours hours={service.hours} />,
    width: "5fr",
    card: { line: 2, side: "full" },
  },
  {
    id: "uptime",
    header: "7 d",
    name: "Uptime over 7 days",
    cell: (service) => `${uptime(service).toFixed(1)}%`,
    kind: "number",
    width: "58px",
    sort: "asc",
    sortValue: uptime,
    card: { line: 1, side: "end" },
  },
  {
    id: "outages",
    header: "Out",
    name: "Outages",
    cell: ({ outages }) => outages,
    kind: "number",
    width: "48px",
    sort: "desc",
    sortValue: ({ outages }) => outages,
    priority: 2,
    card: false,
  },
];

const together = (rows: readonly Service[]) =>
  Array.from({ length: HOURS }, (_, hour) =>
    Math.max(...rows.map(({ hours }) => hours[hour] ?? 0)),
  );

/** 70 rows of 28px in groups, with one wide drawing that the header and the groups share. */
export function Services() {
  const [sort, setSort] = useState<TableSort | null>(null);
  const [picked, setPicked] = useState<string | null>("service-7");
  const [closed, setClosed] = useState<readonly string[]>([]);
  const troubled = SERVICES.filter(({ problem }) => problem);
  const group = (id: string, title: string, rows: readonly Service[]): TableGroup<Service> => ({
    id,
    title,
    count: rows.length,
    cells: {
      hours: <Hours thin hours={together(rows)} />,
      uptime: `${rows.filter(({ problem }) => !problem).length}/${rows.length}`,
    },
    rows,
    open: !closed.includes(id),
    onOpenChange: (open) =>
      setClosed((all) => (open ? all.filter((one) => one !== id) : [...all, id])),
  });
  return (
    <Section title="Services" count={SERVICES.length}>
      <DataTable
        label="Services"
        density="compact"
        columns={COLUMNS}
        groups={[
          group("troubled", "Needs attention", troubled),
          ...HOSTS.map((host) =>
            group(
              host,
              host,
              SERVICES.filter((service) => service.host === host && !service.problem),
            ),
          ),
        ]}
        rowKey={({ id }) => id}
        rowState={({ id, problem }) => ({
          href: `#/services/${id}`,
          selected: id === picked,
          below: problem ?? undefined,
        })}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPicked(null);
        }}
      />
    </Section>
  );
}
