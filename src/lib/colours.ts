export const COLOURS = {
  lavender: "#8f97ff",
  amber: "#ffae1a",
  coral: "#f2726f",
  pink: "#e069b0",
  green: "#3fa66b",
  teal: "#1fa3a3",
  sky: "#3f9be0",
  grey: "#8a8aa3",
} as const;
export type Colour = keyof typeof COLOURS;
export const COLOUR_NAMES = Object.keys(COLOURS) as [Colour, ...Colour[]];
export const hex = (name: string | null | undefined) => COLOURS[(name ?? "") as Colour] ?? COLOURS.lavender;
