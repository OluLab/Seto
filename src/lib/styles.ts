// Text is 16px because iPhones zoom the page when you tap a smaller text box.
export const inputClass =
  "block h-12 w-full min-w-0 appearance-none rounded-xl border border-line bg-canvas px-4 text-base text-ink placeholder:text-muted";

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-medium disabled:opacity-60";
export const button = {
  primary: `${base} bg-action text-on-action`,
  secondary: `${base} border border-line hover:bg-tint`,
  danger: `${base} -mx-2 px-2 text-danger hover:underline`,
};

export const card = "rounded-2xl border border-line bg-surface";
export const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${
    on ? "border-action bg-action text-on-action" : "border-line text-ink hover:bg-tint"
  }`;
