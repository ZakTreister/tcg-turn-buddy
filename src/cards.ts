import type { Prefs } from "./settings";
import messages from "./messages.json";
export interface Printing {
  id: string;
  name: string;
  set: string;
  number: string;
  source: Prefs["lang"];
  rules: string;
}
export interface CardLookup {
  search(
    input: Pick<Printing, "name" | "set" | "number" | "source">,
  ): Promise<Printing[]>;
}
export interface CardTranslator {
  translate(
    printing: Printing,
    target: Prefs["target"],
  ): Promise<{ id: string; rules: string; machine: boolean } | null>;
}
// No provider is approved for this distribution. Never send photos to adapters.
export const services: { lookup?: CardLookup; translator?: CardTranslator } =
  {};
export const categories = ["item", "support", "tool", "stadium"] as const;
export function matchLabel(input: string) {
  const value = input.normalize("NFC").toLowerCase().trim();
  return categories.find((k) =>
    messages[k].some((v) => v.normalize("NFC").toLowerCase() === value),
  );
}
