import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { DEMO_USERS, DRAFTS, PUBLISHED } from "../scripts/seed.ts";
import type { Role } from "../src/db/schema.ts";

async function signIn(page: Page, role: Role): Promise<void> {
  const { email, password } = DEMO_USERS[role];
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Parts", exact: true })).toBeVisible();
}

const openAs = async (browser: Browser, role: Role, options = {}) => {
  const page = await (await browser.newContext(options)).newPage();
  await signIn(page, role);
  return page;
};

const found = (page: Page, n: number) => expect(page.getByRole("status")).toHaveText(n === 1 ? "1 part" : `${n} parts`);

test("without signing in, every page leads to the sign-in page", async ({ page }) => {
  for (const path of ["/", "/compare?part=ex-pd-040", "/parts/ex-pd-040"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});

test("a wrong password says so and keeps the email", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(DEMO_USERS.viewer.email);
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is not right.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(DEMO_USERS.viewer.email);
});

test("search, filter and sort", async ({ page }) => {
  await signIn(page, "viewer");
  await found(page, PUBLISHED);

  await page.getByLabel("Category").selectOption("photodetector");
  await page.getByLabel("Bandwidth from, GHz").fill("50");
  await page.getByLabel("Sort by").selectOption("bandwidth");
  await page.getByRole("button", { name: "Show parts" }).click();
  await found(page, 2);
  await expect(page.getByRole("row").nth(1)).toContainText("SO-PD-090");

  await page.goto("/?q=%25"); // a percent sign is a character here, not "everything"
  await found(page, 0);
  await page.goto("/?q=%00"); // PostgreSQL stores no zero byte in text, so it means "no filter"
  await found(page, PUBLISHED);
  await page.goto("/?category=nonsense&bandwidth=-1&sort=drop"); // unknown values mean "no filter"
  await found(page, PUBLISHED);
});

test("compare marks what differs, and a draft in the address stays hidden from a viewer", async ({ page }) => {
  await signIn(page, "viewer");
  await page.getByLabel("Compare EX-PD-040").check();
  await page.getByLabel("Compare EX-PD-070").check();
  await page.getByRole("button", { name: "Compare ticked parts" }).click();
  await expect(page.getByRole("row", { name: /Bandwidth/ })).toContainText("differs");
  await expect(page.getByRole("row", { name: /Wavelength/ })).toContainText("same");

  await page.goto("/compare?part=ex-pd-040&part=ex-pd-070&part=so-pd-145");
  await expect(page.getByText("1 part was not found.")).toBeVisible();
  await expect(page.getByText("SO-PD-145")).toHaveCount(0);
});

test("a viewer gets the same answer for a draft as for a part that does not exist", async ({ page }) => {
  await signIn(page, "viewer");
  const draft = await page.goto("/parts/so-pd-145");
  const draftText = await page.getByRole("main").innerText();
  await expect(page).toHaveTitle("Not found · Parts catalogue"); // the title keeps the secret too
  const typo = await page.goto("/parts/no-such-part");
  expect(draft?.status()).toBe(404);
  expect(typo?.status()).toBe(404);
  expect(await page.getByRole("main").innerText()).toBe(draftText);
  await expect(page).toHaveTitle("Not found · Parts catalogue");
});

test("an editor publishes a draft, and the viewer sees it", async ({ browser }) => {
  const editor = await openAs(browser, "editor");
  const viewer = await openAs(browser, "viewer");
  await found(editor, PUBLISHED + DRAFTS);

  await editor.goto("/parts/pl-fi-t12");
  await editor.getByLabel("Published, everyone signed in").check();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByRole("status")).toHaveText("Saved.");
  await viewer.reload();
  await found(viewer, PUBLISHED + 1);

  await editor.getByLabel("Draft, editors only").check(); // the second save needs the new version number
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByRole("main")).toContainText("PL-FI-T12Draft");
  await viewer.reload();
  await found(viewer, PUBLISHED);
});

test("bad input is named at its field and nothing typed is lost", async ({ page }) => {
  await signIn(page, "editor");
  await page.goto("/parts/ex-pd-040");
  await page.getByLabel("Name").fill("ab");
  await page.getByLabel("Summary").fill("A summary that is long enough to pass.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Name")).toHaveAccessibleDescription("Use at least 3 characters.");
  await expect(page.getByLabel("Name")).toHaveValue("ab");
  await expect(page.getByLabel("Summary")).toHaveValue("A summary that is long enough to pass.");
});

test("two editors at once: the second one is told, not overwritten", async ({ browser }) => {
  const first = await openAs(browser, "editor");
  const second = await openAs(browser, "editor");
  await first.goto("/parts/ex-fi-050");
  await second.goto("/parts/ex-fi-050");

  await first.getByLabel("Summary").fill("The first editor was here.");
  await first.getByRole("button", { name: "Save" }).click();
  await expect(first.getByRole("status")).toHaveText("Saved.");

  await second.getByLabel("Summary").fill("The second editor was slower.");
  await second.getByRole("button", { name: "Save" }).click();
  await expect(second.getByRole("status")).toContainText("Somebody else changed this part");
  await expect(second.getByLabel("Summary")).toHaveValue("The second editor was slower.");
  await second.reload();
  await expect(second.getByLabel("Summary")).toHaveValue("The first editor was here.");
});

test("an editor's Server Action, replayed with a viewer's session, changes nothing", async ({ browser }) => {
  const editor = await openAs(browser, "editor");
  const viewer = await openAs(browser, "viewer");
  await editor.goto("/parts/ex-mo-040");
  await expect(editor).toHaveTitle("Phase modulator, 40 GHz, EX-MO-040 · Parts catalogue");
  await editor.getByLabel("Name").fill("Renamed by an editor");
  const [sent] = await Promise.all([
    editor.waitForRequest((request) => request.method() === "POST"),
    editor.getByRole("button", { name: "Save" }).click(),
  ]);
  await expect(editor.getByRole("status")).toHaveText("Saved.");
  await expect(editor).toHaveTitle("Renamed by an editor, EX-MO-040 · Parts catalogue");

  // The same request with a new name and the version it needs now, so only the session is wrong.
  const body = sent
    .postData()
    ?.replace("Renamed by an editor", "Renamed by a viewer")
    .replace(/(version"\s+)1/, "$12");
  const { "next-action": action = "", "content-type": type = "", accept = "" } = sent.headers();
  const replay = (page: Page) =>
    page.request.post("/parts/ex-mo-040", {
      headers: { "next-action": action, "content-type": type, accept, origin: new URL(page.url()).origin },
      data: body,
    });

  expect(await (await replay(viewer)).text()).toContain('"result":"refused"');
  await editor.reload();
  await expect(editor.getByLabel("Name")).toHaveValue("Renamed by an editor");

  // Counter-check: the very same request goes through for an editor, so it was the session that stopped it.
  expect(await (await replay(editor)).text()).toContain('"result":"saved"');
});

test("the catalogue works without JavaScript", async ({ browser }) => {
  const page = await openAs(browser, "viewer", { javaScriptEnabled: false });
  await page.getByLabel("Name, part number or maker").fill("switch");
  await page.getByRole("button", { name: "Show parts" }).click();
  await found(page, 3);
});

test("no accessibility findings, WCAG 2.2 A and AA", async ({ browser }) => {
  const editor = await openAs(browser, "editor");
  const guest = await (await browser.newContext()).newPage();
  const check = async (page: Page, path: string) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
  };
  await check(guest, "/sign-in");
  await check(editor, "/");
  await check(editor, "/?q=nothing-matches-this");
  await check(editor, "/compare?part=ex-pd-040&part=ex-pd-070");
  await check(editor, "/parts/so-pd-145");
  await check(editor, "/parts/no-such-part");
});
