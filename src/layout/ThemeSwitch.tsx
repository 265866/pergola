import { type ReactElement, useId } from "react";
import { IconButton } from "../controls/IconButton";
import { type IconComponent, IconMonitor, IconMoon, IconSun } from "../lib/icons";
import { useLabels } from "../provider/context";
import type { ThemeChoice } from "../theme/script";
import { useTheme } from "../theme/useTheme";

export interface ThemeSwitchProps {
  /**
   * "button" is one icon that steps through the choices, as in the sidebar. "icons" and "labels"
   * show every choice at once, as on a settings page. Defaults to "button".
   */
  look?: "button" | "icons" | "labels" | undefined;
  /** Which choices to offer, in order. Defaults to dark, light and the system's. */
  choices?: readonly ThemeChoice[] | undefined;
}

const ICONS: Record<ThemeChoice, IconComponent> = {
  dark: IconMoon,
  light: IconSun,
  auto: IconMonitor,
};

const ALL: readonly ThemeChoice[] = ["dark", "light", "auto"];

/** Dark, light, or whatever the system uses. */
export function ThemeSwitch({ look = "button", choices = ALL }: ThemeSwitchProps): ReactElement {
  const labels = useLabels();
  const { choice, setChoice } = useTheme();
  const name = useId();
  const words: Record<ThemeChoice, string> = {
    dark: labels.themeDark,
    light: labels.themeLight,
    auto: labels.themeAuto,
  };

  if (look === "button") {
    const Icon = ICONS[choice];
    const next = choices[(choices.indexOf(choice) + 1) % choices.length] ?? choice;
    return (
      <IconButton
        size="sm"
        icon={<Icon size={14} />}
        label={`${labels.theme}: ${words[choice]}`}
        onClick={() => setChoice(next)}
      />
    );
  }
  const iconOnly = look === "icons";
  return (
    <fieldset className="pg-theme-switch" data-look={look}>
      <legend className="pg-sr-only">{labels.theme}</legend>
      {choices.map((option) => {
        const Icon = ICONS[option];
        return (
          <label key={option} className="pg-theme-switch-choice" title={words[option]}>
            <input
              className="pg-theme-switch-input"
              type="radio"
              name={name}
              value={option}
              checked={option === choice}
              onChange={() => setChoice(option)}
            />
            <Icon size={14} />
            <span className={iconOnly ? "pg-sr-only" : undefined}>{words[option]}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
