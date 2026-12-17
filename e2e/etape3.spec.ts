import { config } from "dotenv";
import { expect, test, type Page } from "@playwright/test";

config({ path: ".env.local" });
const PASSWORD = "Demo-Orizonbel-2026";
async function login(page: Page, who: string) {
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill(`${who}@demo.orizonbel.test`);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}
const tomorrow = () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
  const d = new Date(today + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

test.setTimeout(90_000);
const TITLE = `Taille de haie – notif ${Date.now() % 100000}`;

test("affectation → notification, « Vu », modification → nouvelle notification et « Vu » à refaire", async ({ page, browser }) => {
  await login(page, "maxence");
  await page.goto(`/interventions/nouvelle?date=${tomorrow()}`, { waitUntil: "networkidle" });
  await page.getByText("Jardinage 3").click();
  await page.getByLabel("Début").fill("13:00");
  await page.getByLabel("Fin").fill("16:00");
  await page.getByLabel("Client").selectOption({ label: "Mme Claire Vandenberghe" });
  await page.getByLabel("Titre").fill(TITLE);
  await page.getByRole("button", { name: /Karim/ }).click();
  await page.getByRole("button", { name: "Créer l'intervention" }).click();
  await expect(page.getByText("Intervention enregistrée.")).toBeVisible();
  const editUrl = page.url();

  // Karim : la cloche affiche une notification non lue
  const ctx = await browser.newContext({ ...test.info().project.use });
  const karim = await ctx.newPage();
  await login(karim, "karim");
  await karim.goto("/planning");
  await expect(karim.getByTestId("bell")).toHaveAccessibleName(/non lue/);
  await karim.screenshot({ path: "e2e/captures/etape3-cloche.png" });
  await karim.getByTestId("bell").click();
  const notif = karim.getByTestId("notification").filter({ hasText: `Nouvelle intervention : ${TITLE}` });
  await expect(notif).toBeVisible();
  expect(await karim.locator("main").innerText()).not.toMatch(/\+32|@|€/);
  await karim.screenshot({ path: "e2e/captures/etape3-notifications.png" });
  await notif.click();
  await karim.waitForURL(/\/planning/);
  const card = karim.locator("article", { hasText: TITLE });
  await card.getByRole("button", { name: "Vu" }).click();
  await expect(card.getByRole("button", { name: "Vu" })).toHaveCount(0);

  // Maxence change l'heure : Karim est prévenu et doit refaire « Vu »
  await page.goto(editUrl.replace(/\?.*$/, ""), { waitUntil: "networkidle" });
  await expect(page.getByText(/Vu \d/).first()).toBeVisible();
  await page.getByLabel("Début").fill("14:00");
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect(page.getByText("Intervention enregistrée.")).toBeVisible();
  await expect(page.getByText("Pas encore vu").first()).toBeVisible();

  await karim.goto("/notifications");
  await expect(karim.getByTestId("notification").filter({ hasText: `Changement : ${TITLE}` })).toContainText("Modifié : date");
  await karim.goto("/planning");
  await expect(karim.locator("article", { hasText: TITLE }).getByRole("button", { name: "Vu" })).toBeVisible();

  // Tout marquer comme lu
  await karim.goto("/notifications");
  await karim.getByRole("button", { name: "Tout marquer lu" }).click();
  await expect(karim.getByText("Tout est lu")).toBeVisible();
  await karim.goto("/planning");
  await expect(karim.getByTestId("bell")).toHaveAccessibleName("Notifications");
  await ctx.close();
});

test("rappel de la veille : protégé par un secret, un seul rappel par personne", async ({ request, browser }) => {
  const refused = await request.get("/api/cron/rappels?maintenant=1");
  expect(refused.status()).toBe(401);
  const wrong = await request.get("/api/cron/rappels?maintenant=1", { headers: { authorization: "Bearer mauvais" } });
  expect(wrong.status()).toBe(401);

  const headers = { authorization: `Bearer ${process.env.CRON_SECRET}` };
  const first = await (await request.get("/api/cron/rappels?maintenant=1", { headers })).json();
  expect(first.interventions).toBeGreaterThan(0);
  const second = await (await request.get("/api/cron/rappels?maintenant=1", { headers })).json();
  expect(second.rappels).toBe(0);

  const ctx = await browser.newContext({ ...test.info().project.use });
  const karim = await ctx.newPage();
  await login(karim, "karim");
  await karim.goto("/notifications");
  await expect(karim.getByTestId("notification").filter({ hasText: /^.*Demain :/ }).first()).toBeVisible();
  await karim.screenshot({ path: "e2e/captures/etape3-rappel.png" });
  await ctx.close();
});

test("profil : réglage des notifications sur le téléphone", async ({ page }) => {
  await login(page, "benjamin");
  await page.goto("/profil");
  await expect(page.getByTestId("push-toggle")).toContainText("Notifications sur ce téléphone");
  await expect(page.getByTestId("push-toggle")).not.toContainText("Vérification…");
  await page.getByTestId("push-toggle").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/captures/etape3-profil.png" });
});
