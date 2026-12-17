import { test, expect } from "@playwright/test";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const tap = (p, name) => button(p, name).click();
const move = (p, k) => p.locator('[data-action="' + k + '"]').click();
async function setup(p, second = false) {
  await p.locator(".choice button").nth(+second).click();
  for (const k of ["shuffle", "seven", "active", "six", "resolve"])
    await move(p, k);
  await p.locator(".primary").click();
}
const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
  [1440, 900],
];
for (const locale of ["en", "he", "fr", "de", "es", "pt-BR"])
  for (const colorScheme of ["dark", "light"]) {
    test(locale + " " + colorScheme, async ({ browser }, info) => {
      const p = await browser.newPage({ locale, colorScheme });
      await p.goto("./");
      await expect(p.locator("html")).toHaveAttribute("lang", locale);
      await expect(p.locator("html")).toHaveAttribute(
        "dir",
        locale === "he" ? "rtl" : "ltr",
      );
      async function bounds(phase) {
        for (const [width, height] of sizes) {
          await p.setViewportSize({ width, height });
          const bad = await p.evaluate(() =>
            [
              ...document.querySelectorAll(
                "main,header,.grid,.row,button,.tile span",
              ),
            ].flatMap((el) => {
              const r = el.getBoundingClientRect();
              return r.top < 0 ||
                r.left < 0 ||
                r.bottom > innerHeight + 0.5 ||
                r.right > innerWidth + 0.5 ||
                r.width > 450 ||
                el.scrollWidth > el.clientWidth + 1 ||
                el.scrollHeight > el.clientHeight + 1 ||
                (el.tagName === "BUTTON" && r.height < 43.9)
                ? [
                    [
                      el.innerText.slice(0, 30),
                      el.scrollHeight,
                      el.clientHeight,
                      r.bottom,
                    ],
                  ]
                : [];
            }),
          );
          expect.soft(bad, phase + " " + width).toEqual([]);
          if (width === 320 || width === 390)
            await p.screenshot({
              path: info.outputPath(phase + width + ".png"),
            });
        }
      }
      await bounds("setup");
      await setup(p);
      await bounds("blocked");
      await move(p, "draw");
      await bounds("action");
      await move(p, "pass");
      await bounds("checkup");
      await p.locator(".primary").click();
      await bounds("waiting");
      await p.close();
    });
  }
test.beforeEach(async ({ page }) => {
  await page.goto("./");
});
test("mulligan, turn corrections and checkup offline", async ({
  page: p,
  context,
}) => {
  await move(p, "seven");
  await p.locator(".secondary").click();
  await tap(p, "Me +");
  await tap(p, "Close");
  await expect(p.locator("[data-action=seven]")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await setup(p);
  await move(p, "attack");
  await expect(p.locator("dialog")).toContainText("Draw first");
  await tap(p, "Close");
  await move(p, "draw");
  await move(p, "item");
  await move(p, "item");
  await tap(p, "Undo");
  await expect(p.locator("[data-action=item]")).toContainText("1");
  await move(p, "pass");
  await p.reload();
  await tap(p, "Undo");
  await tap(p, "Confirm");
  await expect(p.locator("[data-action=item]")).toContainText("1");
  await move(p, "pass");
  for (const text of ["Before opponent", "Wait until", "Before my turn"]) {
    await p.reload();
    await expect(p.locator(".notes")).toContainText(text);
    await p.locator(".primary").click();
  }
  await expect(p.locator("h1")).toContainText("#2");
  await expect(p.locator("[data-action=item]")).not.toContainText("1");
  await tap(p, "Settings");
  await p.locator("select").nth(1).selectOption("fr");
  await p.locator("select").first().selectOption("he");
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("dir", "rtl");
});
test("opponent first, tools and prizes", async ({ page: p }) => {
  await tap(p, "Tools");
  await tap(p, "Roll die");
  await expect(p.getByRole("status")).toHaveText(/[1-6]/);
  await tap(p, "Flip coin");
  await expect(p.getByRole("status")).toHaveText(/Heads|Tails/);
  await tap(p, "Close");
  await setup(p, true);
  await tap(p, "Start my turn");
  await tap(p, "Done / No effects");
  await move(p, "draw");
  await move(p, "attack");
  await tap(p, "Prizes left 6");
  for (let i = 0; i < 6; i++) await tap(p, "Prizes left −");
  await tap(p, "Confirm");
  await tap(p, "Resume");
  await tap(p, "Settings");
  await tap(p, "New game");
  await tap(p, "Confirm");
  await expect(p.locator("h1")).toHaveText("Game setup");
});
test("long press and exception then flexible", async ({ page: p }) => {
  await setup(p);
  await p.locator("[data-action=energy]").hover();
  await p.mouse.down();
  await p.waitForTimeout(600);
  await p.mouse.up();
  await tap(p, "Card effect overrides rule");
  await expect(p.locator("[data-action=energy]")).toContainText("Draw first");
  await tap(p, "Settings");
  await p.locator("select").nth(2).selectOption("flex");
  await tap(p, "Close");
  await move(p, "pass");
  await tap(p, "Confirm");
  await expect(p.locator(".notes")).toBeVisible();
});
test("camera unavailable and local label search", async ({ page: p }) => {
  await setup(p);
  await move(p, "draw");
  await tap(p, "Scan / labels");
  await tap(p, "Use camera");
  await expect(p.locator("[role=status]")).toContainText("Allow camera access on HTTPS");
  await expect(p.locator("dialog")).toContainText(
    "full translation are disabled",
  );
  await p.getByLabel("Look up a Trainer label locally").fill("Objet");
  await expect(p.locator("bdi.badge")).toHaveText("Item");
  await expect(p.locator("bdi.badge")).toHaveCSS(
    "background-color",
    "rgb(21, 95, 156)",
  );
  await p
    .getByLabel("Look up a Trainer label locally")
    .fill("<script>Test</script>");
  await expect(p.locator("dialog script")).toHaveCount(0);
  await tap(p, "Close");
  await expect(p.locator(".used")).toHaveCount(1);
});
test("synthetic OCR", async ({ page: p }) => {
  await setup(p);
  await tap(p, "Scan / labels");
  const data = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 760;
    c.height = 300;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 760, 300);
    ctx.fillStyle = "black";
    ctx.font = "60px Arial";
    ctx.fillText("Training", 50, 100);
    ctx.fillText("012/100", 50, 220);
    return c.toDataURL().split(",")[1];
  });
  await p.locator("input[type=file]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await expect(p.getByLabel("Card name")).toHaveValue(/Training/, {
    timeout: 15000,
  });
});
test("keyboard, reduced motion, categories and legacy help", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await setup(p, true);
  await tap(p, "Start my turn");
  await tap(p, "Done / No effects");
  await p.locator("[data-action=draw]").press("Enter");
  for (const [k, rgb] of Object.entries({
    item: "21, 95, 156",
    support: "165, 72, 9",
    tool: "116, 64, 158",
    stadium: "145, 217, 139",
  })) {
    const el = p.locator("[data-action=" + k + "]");
    await expect(el).toHaveCSS("background-color", "rgb(" + rgb + ")");
    await expect(el.locator("svg")).toBeVisible();
    await expect(el).toHaveAttribute("data-type", /.+/);
  }
  await tap(p, "How to play");
  await expect(p.locator("dialog")).toContainText("Older Tools may be blue");
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog")).toHaveCount(0);
  await expect(
    p
      .locator("button:not([aria-label])")
      .evaluateAll((els) => els.every((e) => e.textContent.trim())),
  ).resolves.toBe(true);
});
test("navigation, storage recovery and offline search failure", async ({
  page: p,
  context,
}) => {
  await p.evaluate(() => localStorage.setItem("turn-buddy", "bad"));
  await p.reload();
  await expect(p.getByRole("alert")).toBeVisible();
  await p.reload();
  await setup(p);
  await move(p, "draw");
  await tap(p, "Scan / labels");
  await context.setOffline(true);
  await expect(p.locator("dialog")).toContainText(
    "Online card lookup and full translation are disabled",
  );
  await p.goBack();
  await expect(p.locator("dialog")).toHaveCount(0);
  await expect(p.locator(".used")).toHaveCount(1);
});
test("public locale pages and manifest", async ({ request }) => {
  for (const l of ["en", "he", "es", "fr", "de", "pt-BR"])
    for (const path of ["/" + l, "/" + l + "/privacy"]) {
      const response = await request.get(path.slice(1) + "/");
      expect(response.ok()).toBeTruthy();
      const html = await response.text();
      expect(html).toContain('hreflang="x-default"');
      expect(html).toContain('rel="canonical"');
    }
  const manifest = await (await request.get("manifest.webmanifest")).json();
  expect(manifest.scope).toBe("/tcg-turn-buddy/");
  expect(manifest.start_url).toBe(manifest.scope);
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons)
    expect((await request.get(icon.src)).ok()).toBeTruthy();
});
test("camera permission denied and disabled", async ({ page: p }) => {
  await setup(p);
  await tap(p, "Scan / labels");
  for (const deny of [true, false]) {
    await p.evaluate(
      (reject) =>
        Object.defineProperty(navigator, "mediaDevices", {
          configurable: true,
          value: reject
            ? {
                getUserMedia: () =>
                  Promise.reject(new DOMException("Denied", "NotAllowedError")),
              }
            : undefined,
        }),
      deny,
    );
    await tap(p, "Use camera");
    await expect(p.getByRole("status")).toContainText("Allow camera access on HTTPS");
    await expect(p.getByLabel("Look up a Trainer label locally")).toBeEnabled();
  }
});
test("multiple actions, language switch and independent settings", async ({
  page: p,
}) => {
  await setup(p);
  await move(p, "draw");
  await p.locator("[data-action=item]").dblclick();
  await expect(p.locator("[data-action=item]")).toContainText("2");
  await tap(p, "Settings");
  await p.locator("select").nth(1).selectOption("de");
  await p.locator("select").first().selectOption("fr");
  await expect(p.locator("h1")).toContainText("Mon tour");
  await p.reload();
  await expect(p.locator("[data-action=item]")).toContainText("2");
  await tap(p, "Réglages");
  await expect(p.locator("select").nth(1)).toHaveValue("de");
});
test("simulated safe area, text enlargement and landscape access", async ({
  page: p,
}) => {
  await p.addStyleTag({
    content: "main {padding-top:44px;padding-bottom:34px}",
  });
  const scroll = () =>
    p.locator("main").evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(await scroll()).toBe(0);
  await setup(p);
  expect(await scroll()).toBe(0);
  await p.addStyleTag({ content: "html {font-size:200%}" });
  await move(p, "draw");
  await p.setViewportSize({ width: 844, height: 390 });
  await move(p, "pass");
  await expect(p.locator(".notes")).toBeVisible();
  await tap(p, "Done / No effects");
  await expect(button(p, "Start my turn")).toBeEnabled();
});
test("trainer category text contrast", async ({ page: p }) => {
  await setup(p, true);
  await tap(p, "Start my turn");
  await tap(p, "Done / No effects");
  await move(p, "draw");
  const ratios = await p.locator(".trainer").evaluateAll((nodes) =>
    nodes.map((el) => {
      function light(rgb) {
        const [r, g, b] = rgb
          .match(/\d+/g)
          .map(Number)
          .map((x) => x / 255)
          .map((x) =>
            x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
          );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const css = getComputedStyle(el),
        a = light(css.color),
        b = light(css.backgroundColor);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }),
  );
  expect(ratios).toHaveLength(4);
  expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
});
test("Pages smoke", async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    locale: "en-US",
  });
  const issues = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") issues.push(msg.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.url());
  });
  page.on("request", (r) => {
    if (
      !r.url().startsWith(baseURL) ||
      r.url().includes("/api/") ||
      r.url().includes("/ocr/")
    )
      issues.push(r.url());
  });
  const response = await page.goto("./");
  expect(response.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("Game setup");
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.ready).scope,
    ),
  ).toBe(baseURL);
  expect(
    await page.evaluate(() => document.querySelector("main").scrollHeight),
  ).toBeLessThanOrEqual(568);
  await setup(page);
  await move(page, "draw");
  await move(page, "item");
  await tap(page, "Scan / labels");
  await expect(page.locator("dialog")).toContainText(
    "full translation are disabled",
  );
  await tap(page, "Close");
  await tap(page, "Settings");
  await page.locator("select").first().selectOption("he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("[data-action=item]")).toContainText("1");
  await move(page, "pass");
  await expect(page.locator(".notes")).toBeVisible();
  expect(issues).toEqual([]);
  await page.close();
});
test("locale navigation and refresh", async ({ page }) => {
  await page.goto("he/privacy/");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("nav a").first().click();
  await expect(page).toHaveURL(/tcg-turn-buddy\/en\/privacy\/$/);
  await page.locator(".cta").click();
  await expect(page.locator(".setup")).toBeVisible();
});
test("static OCR assets available on demand", async ({ request }) => {
  for (const lang of ["eng", "heb", "spa", "fra", "deu", "por"]) {
    const r = await request.head("ocr/" + lang + ".traineddata.gz");
    expect(r.ok()).toBeTruthy();
    expect(Number(r.headers()["content-length"])).toBeGreaterThan(100000);
  }
  const worker = await (await request.get("sw.js")).text();
  expect(worker).not.toContain("ocr/");
  expect(worker).not.toContain("traineddata");
});
