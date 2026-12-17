import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "Demo-Orizonbel-2026";
async function login(page: Page, who: string) {
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill(`${who}@demo.orizonbel.test`);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}

test("planning pleins pouvoirs : jour, semaine, mois", async ({ page }) => {
  await login(page, "maxence");
  await page.goto("/planning");
  await expect(page.getByRole("region", { name: "Jardinage 1" })).toBeVisible();
  await page.screenshot({ path: "e2e/captures/planning-jour.png" });
  await page.getByRole("tab", { name: "semaine" }).click();
  await expect(page.getByRole("tab", { name: "semaine" })).toHaveAttribute("aria-selected", "true");
  await page.screenshot({ path: "e2e/captures/planning-semaine.png" });
  await page.getByRole("tab", { name: "mois" }).click();
  await page.screenshot({ path: "e2e/captures/planning-mois.png" });
});

test.setTimeout(60_000);
const TITLE = `Plantation d'un arbuste – test ${Date.now() % 100000}`;
test("créer une intervention, affecter en un clic, alerte de conflit, le travailleur la voit", async ({ page, browser }) => {
  await login(page, "maxence");
  // Prochain jour ouvré : la démo y prévoit déjà Benjamin et Fernand de 8 h à 12 h (conflit attendu)
  const d = new Date();
  do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6);
  const date = d.toISOString().slice(0, 10);
  const start = "08:00";
  await page.goto(`/interventions/nouvelle?date=${date}`, { waitUntil: "networkidle" });
  await page.getByText("Jardinage 2").click();
  await page.getByLabel("Début").fill(start);
  await page.getByLabel("Client").selectOption({ label: "Mme Claire Vandenberghe" });
  await expect(page.getByLabel("Adresse du chantier")).toHaveValue(/Molière/);
  await page.getByLabel("Titre").fill(TITLE);
  await page.getByText("Jardinage", { exact: true }).click();
  await page.getByLabel("Ce qu'il y a à faire").fill("1. Creuser le trou.\n2. Planter l'arbuste.\n3. Arroser.");
  await page.getByRole("button", { name: /Benjamin/ }).click();
  await page.getByRole("button", { name: /Fernand/ }).click();
  await page.getByRole("button", { name: "Chef de chantier : Fernand" }).click();
  await expect(page.getByText(/déjà prise?s? sur ce créneau/)).toBeVisible();
  await page.getByRole("heading", { name: /Équipe/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/captures/intervention-equipe.png" });
  await page.getByRole("button", { name: "Créer l'intervention" }).click();
  await expect(page.getByText("Intervention enregistrée.")).toBeVisible();
  await expect(page.getByText("Pas encore vu").first()).toBeVisible();

  // Pièce jointe interne puis avertissement avant de la rendre visible
  await page.getByLabel("Fichier à joindre").setInputFiles({ name: "devis-client.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await page.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.getByText("devis-client.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Rendre visible par l'équipe" }).click();
  await expect(page.getByText("Vérifie qu'il ne contient ni téléphone ni prix.")).toBeVisible();
  await page.getByText("Pièces jointes").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/captures/intervention-piece-jointe.png" });
  await page.getByRole("button", { name: "Annuler" }).click();

  // Benjamin voit le chantier, sans téléphone
  const ctx = await browser.newContext({ ...test.info().project.use });
  const ben = await ctx.newPage();
  await login(ben, "benjamin");
  await ben.goto("/planning");
  const card = ben.locator("article", { hasText: TITLE });
  await expect(card).toBeVisible();
  expect(await ben.locator("main").innerText()).not.toMatch(/\+32|@example\.com/);
  await card.getByRole("button", { name: "Vu" }).click();
  await expect(card.getByRole("button", { name: "Vu" })).toHaveCount(0);
  await expect(card.getByText("Vu", { exact: true })).toBeVisible();
  await ben.screenshot({ path: "e2e/captures/travailleur-planning.png" });

  await page.reload();
  await expect(page.getByText(/Vu \d/).first()).toBeVisible();
});
