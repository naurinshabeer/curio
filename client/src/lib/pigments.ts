import type { PigmentName } from "@/types";

/** CSS variable for each collection pigment (defined in index.css @theme). */
export const pigmentVar: Record<PigmentName, string> = {
  moss: "var(--color-moss)",
  plum: "var(--color-plum)",
  lagoon: "var(--color-lagoon)",
  ochre: "var(--color-ochre)",
  brick: "var(--color-brick)",
  cobalt: "var(--color-cobalt)",
  rose: "var(--color-rose)",
  slate: "var(--color-slate)",
};

export const pigmentNames = Object.keys(pigmentVar) as PigmentName[];
