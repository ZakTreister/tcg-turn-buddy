import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("game excluded from indexing", () =>
  expect(readFileSync("index.html", "utf8")).toContain("noindex"));
