import {
  Button,
  Dialog,
  FormField,
  ListRow,
  Page,
  Section,
  SegmentedControl,
  SettingRow,
  Switch,
  Tabs,
  TextField,
  ToastHost,
  toast,
} from "pergola";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { AT, makeOverview } from "./shared/data";
import { Shell } from "./shared/shell";
import { ItemTable } from "./shared/table";

/** What the harness calls. */
export interface Labels {
  /**
   * Writes this many texts, one after the other, takes each away again, and asks for its size both times, as
   * libraries for charts do. Half are in a box of their own at the end of the page, and half in the chart.
   */
  measure(count: number): number;
  dialog(open: boolean): void;
  /** A toast that stays. */
  warn(): void;
  /** Writes so many texts elsewhere on the page, each after whatever the last one set off. */
  news(count: number): Promise<void>;
}

const WIDTH = 340;
const ITEMS = makeOverview(40).items;
const nothing = () => {};

function Chart() {
  return (
    <svg id="chart" width={WIDTH} height="200" role="img" aria-label="Per day">
      {Array.from({ length: 60 }, (_, day) => `${day}`).map((day) => (
        <g key={day} transform={`translate(${(Number(day) * WIDTH) / 60} 0)`}>
          <rect width="4" height={20 + ((Number(day) * 37) % 140)} fill="currentColor" />
          <text y="190" fontSize="8">
            {day}
          </text>
        </g>
      ))}
    </svg>
  );
}

function App() {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState("day");
  const warn = () => void toast({ tone: "warning", title: "Almost full" });
  window.labels = { measure, dialog: setOpen, warn, news };
  return (
    <Shell now={() => AT}>
      <Page
        title="Usage"
        tabs={
          <Tabs
            label="Views"
            sticky
            current="all"
            tabs={[
              { id: "all", label: "All", href: "#all" },
              { id: "day", label: "By day", href: "#day" },
            ]}
          />
        }
      >
        <Section title="Per day">
          <SegmentedControl
            label="Unit"
            value={unit}
            onChange={setUnit}
            options={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
            ]}
          />
          <Chart />
        </Section>
        <Section title="Items">
          <ItemTable items={ITEMS} loading={false} />
        </Section>
        <Section title="Settings">
          <SettingRow label="Paused">
            <Switch label="Paused" checked onChange={nothing} />
          </SettingRow>
          <SettingRow label="Name">
            <TextField value="Lookout" onValueChange={nothing} />
          </SettingRow>
          <ListRow title="example/tools" actions={<Button size="sm">Remove</Button>} />
        </Section>
      </Page>
      <Dialog open={open} onClose={() => setOpen(false)} title="Rename">
        <FormField label="Name">
          <TextField value="Lookout" onValueChange={nothing} />
        </FormField>
      </Dialog>
      <ToastHost />
    </Shell>
  );
}

function measure(count: number): number {
  const box = document.createElement("span");
  box.style.position = "absolute";
  document.body.append(box);
  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  document.getElementById("chart")?.append(text);
  let sum = 0;
  for (let index = 0; index < count; index += 1) {
    const place = index % 2 === 0 ? box : text;
    place.textContent = `${index} kB`;
    sum += place.getBoundingClientRect().width;
    place.textContent = "";
    sum += place.getBoundingClientRect().width;
  }
  box.remove();
  text.remove();
  return sum;
}

async function news(count: number): Promise<void> {
  const place = document.createElement("span");
  document.body.append(place);
  await new Promise((resolve) => setTimeout(resolve, 100));
  for (let index = 0; index < count; index += 1) {
    place.textContent = `${index} kB`;
    await Promise.resolve();
  }
}

declare global {
  interface Window {
    labels: Labels;
  }
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
