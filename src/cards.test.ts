import { test, expect } from "vitest";
import { matchLabel, services, categories } from "./cards";
import messages from "./messages.json";
test.each(categories)("recognize localized %s labels", (category) => {
  for (const label of messages[category])
    expect(matchLabel(" " + label.toUpperCase() + " ")).toBe(category);
});
test("untrusted or ambiguous text is not a match", () => {
  for (const value of ["", "Tool or Item", "<script>Item</script>", "Blue"])
    expect(matchLabel(value)).toBeUndefined();
});
test("external services are disabled", () => {
  expect(services.lookup).toBeUndefined();
  expect(services.translator).toBeUndefined();
});
