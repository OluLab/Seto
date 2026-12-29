"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, THEMES, type Theme } from "@/lib/theme";

const EVENT = "seto-theme-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
function current(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}
function choose(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function ThemePicker() {
  const selected = useSyncExternalStore(subscribe, current, () => null);
  return (
    <fieldset>
      <legend className="font-medium">Appearance</legend>
      <div className="mt-3 grid max-w-sm grid-cols-3 gap-1 rounded-xl bg-tint p-1">
        {THEMES.map((theme) => (
          <label
            key={theme}
            className="grid min-h-11 cursor-pointer place-items-center rounded-lg text-sm font-medium capitalize text-muted has-checked:bg-surface has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-action"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={selected === theme}
              onChange={() => choose(theme)}
            />
            {theme}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
