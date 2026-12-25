import { test, expect } from "@playwright/test";
import { openScreen } from "./helpers/nav.js";

// Keeping the student's data safe (design/keep-data-safe.md). The browser's own answers are stubbed before the page
// loads, so these checks do not depend on what this test browser would decide.
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const KEY = "focusapp.v1";

// persisted: what navigator.storage.persisted() says; grant: what persist() answers (and then persisted() says).
async function stubStorage(page, { persisted = false, grant = false } = {}) {
  await page.addInitScript(([start, willGrant]) => {
    let kept = start;
    globalThis.__persistCalls = 0;
    Object.defineProperty(globalThis.navigator, "storage", {
      configurable: true,
      value: {
        persisted: async () => kept,
        persist: async () => {
          globalThis.__persistCalls += 1;
          if (willGrant) kept = true;
          return kept;
        },
      },
    });
  }, [persisted, grant]);
}

test("the app asks the browser to keep its data when it starts, and Me says what the browser answered", async ({ page }) => {
  await stubStorage(page, { persisted: false, grant: true });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-app-started", "yes");
  await expect.poll(() => page.evaluate(() => globalThis.__persistCalls)).toBeGreaterThan(0);
  await openScreen(page, "Me and my data");
  await expect(page.getByRole("heading", { name: "Keep my steps safe" })).toBeVisible();
  await expect(page.locator("#me-keep-line")).toHaveText("Your browser has agreed to keep your steps and answers on this device.");
  await expect(page.getByText("A saved copy below is the one sure way to keep them")).toBeVisible();
});

test("when the browser has not agreed yet, the line says so calmly, with no alarm and no Ask button outside Firefox", async ({ page }) => {
  await stubStorage(page, { persisted: false, grant: false });
  await page.goto("/");
  await openScreen(page, "Me and my data");
  await expect(page.locator("#me-keep-line")).toContainText("hasn't agreed to keep your steps and answers yet");
  await expect(page.getByRole("button", { name: "Ask my browser to keep my data" })).toHaveCount(0);
  await expect(page.locator("#me-keep")).not.toContainText(/lost|danger|warning|urgent/i);
});

test("a browser with no storage manager says it cannot tell, and nothing breaks", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.navigator, "storage", { configurable: true, value: undefined });
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-app-started", "yes");
  await openScreen(page, "Me and my data");
  await expect(page.locator("#me-keep-line")).toHaveText("This browser can't say whether it will keep your steps and answers.");
});

test("Chrome's own install offer shows an Add button, which asks the browser and then says it was added", async ({ page }) => {
  await stubStorage(page);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-app-started", "yes");
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    offer.prompt = async () => { globalThis.__prompted = true; };
    offer.userChoice = Promise.resolve({ outcome: "accepted" });
    globalThis.dispatchEvent(offer);
  });
  await openScreen(page, "Me and my data");
  await expect(page.locator("#me-install-line")).toContainText("add this app to your home screen");
  await page.getByRole("button", { name: "Add to my home screen" }).click();
  await expect(page.getByText("Added. Look for it on your home screen.")).toBeVisible();
  expect(await page.evaluate(() => globalThis.__prompted)).toBe(true);
  await expect(page.getByRole("button", { name: "Add to my home screen" })).toHaveCount(0); // the offer is used up
});

test("with no install offer, Me gives the browser-menu hint and no button", async ({ page }) => {
  await stubStorage(page);
  await page.goto("/");
  await openScreen(page, "Me and my data");
  await expect(page.locator("#me-install-line")).toContainText("menu may have an option");
  await expect(page.getByRole("button", { name: "Add to my home screen" })).toHaveCount(0);
});

test.describe("Safari on an iPhone", () => {
  test.use({ userAgent: IPHONE_SAFARI });

  test("the Today note shows from the second visit, Me gives the Share steps, and Hide keeps it away", async ({ page }) => {
    await stubStorage(page);
    await page.goto("/");
    // First visit: only the welcome note, one thing at a time.
    await expect(page.locator("#welcome-note")).toBeVisible();
    await expect(page.locator("#install-note")).toBeHidden();
    await page.getByRole("button", { name: "Hide this note" }).click();
    await page.reload();
    await expect(page.locator("#install-note")).toBeVisible();
    await expect(page.locator("#install-line")).toHaveText("Add this app to your Home Screen to keep your steps safe: tap Share, then Add to Home Screen.");
    await page.getByRole("button", { name: "More about this" }).click();
    await expect(page.locator("#me-install-line")).toContainText("tap the Share button in Safari, then Add to Home Screen");
    await expect(page.locator("#me-install-line")).toContainText("after a week away");
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    await page.locator("#install-hide").click();
    await expect(page.locator("#install-note")).toBeHidden();
    await page.reload();
    await expect(page.locator("#install-note")).toBeHidden();
    // Hiding it is this browser only: not in a saved copy.
    const saved = await page.evaluate((key) => JSON.parse(globalThis.localStorage.getItem(key) || "{}").installHint, KEY);
    expect(saved).toEqual({ hidden: true });
  });
});

test("the note never shows on other browsers", async ({ page }) => {
  await stubStorage(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Hide this note" }).click();
  await page.reload();
  await expect(page.locator("#install-note")).toBeHidden();
});

test("the manifest and icons are served and the browser finds nothing wrong with installing", async ({ page }) => {
  await page.goto("/");
  const manifest = await page.evaluate(async () => {
    const link = globalThis.document.querySelector('link[rel="manifest"]');
    const response = await fetch(link.href);
    return { type: response.headers.get("content-type"), json: await response.json(), href: link.getAttribute("href") };
  });
  expect(manifest.type).toContain("manifest+json");
  expect(manifest.json.name).toBe("Ben's Steps");
  for (const icon of manifest.json.icons) {
    const status = await page.evaluate(async (src) => (await fetch(src)).status, icon.src);
    expect(status, icon.src).toBe(200);
  }
  expect(await page.evaluate(async () => (await fetch("icons/apple-touch-icon.png")).status)).toBe(200);
  // Chromium can say what stops a page being installed. No manifest or icon problem should be listed.
  const cdp = await page.context().newCDPSession(page);
  const result = await cdp.send("Page.getInstallabilityErrors").catch(() => null);
  if (result) {
    const ids = result.installabilityErrors.map((error) => error.errorId);
    for (const bad of ["manifest-missing-name-or-short-name", "manifest-display-not-supported", "manifest-missing-suitable-icon", "no-icon-available", "start-url-not-valid", "manifest-not-valid"]) {
      expect(ids, `installability: ${ids.join(", ")}`).not.toContain(bad);
    }
  }
});

// Found in the full run: the whole Me screen was redrawn when the browser's answer arrived, which could replace a button
// at the moment the student pressed it. Only the Keep my steps safe section is redrawn now.
test("when the browser's answer arrives late, only that section changes: the other buttons are the same ones", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.navigator, "storage", {
      configurable: true,
      value: { persisted: () => new Promise((resolve) => setTimeout(() => resolve(true), 800)), persist: async () => true },
    });
  });
  await page.goto("/");
  await openScreen(page, "Me and my data");
  const profileButton = await page.locator("#me-screen").getByRole("button", { name: "My profile", exact: true }).elementHandle();
  await expect(page.locator("#me-keep-line")).toContainText("Checking what your browser says");
  await expect(page.locator("#me-keep-line")).toHaveText("Your browser has agreed to keep your steps and answers on this device.");
  expect(await profileButton.evaluate((node) => node.isConnected)).toBe(true);
});

test("Me shows the version at the bottom", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => globalThis.document.getElementById("open-me").click());
  await expect(page.locator("#app-version")).toHaveText(/^Version \d{4}-\d{2}-\d{2}\.\d+$/);
});
