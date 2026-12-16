import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "Demo-Orizonbel-2026";

async function login(page: Page, who: string) {
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill(`${who}@demo.orizonbel.test`);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("un travailleur arrive sur ses interventions, sans onglet réservé", async ({ page }) => {
  await login(page, "benjamin");
  await expect(page.getByRole("heading", { name: "Mes prochaines interventions" })).toBeVisible();
  const nav = page.getByRole("navigation");
  await expect(nav.getByText("Fiches chantier")).toBeVisible();
  await expect(nav.getByText("Clients")).toHaveCount(0);
  await expect(nav.getByText("Comptes")).toHaveCount(0);
  const body = await page.locator("main").innerText();
  expect(body).not.toMatch(/\+32|@example\.com|€/);
  await page.screenshot({ path: "e2e/captures/travailleur-planning.png", fullPage: true });
  // Accès direct à une page réservée : renvoyé vers son planning
  await page.goto("/plus/utilisateurs");
  await expect(page).toHaveURL(/\/planning$/);
  await page.goto("/profil");
  await expect(page.getByLabel("Code personnel")).toHaveText("OUV-01");
  await page.screenshot({ path: "e2e/captures/travailleur-profil.png", fullPage: true });
});

test("un pleins pouvoirs crée, modifie et désactive un compte", async ({ page, browser }) => {
  await login(page, "maxence");
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
  await page.screenshot({ path: "e2e/captures/admin-tableau-de-bord.png", fullPage: true });
  await page.goto("/plus/utilisateurs");
  await page.screenshot({ path: "e2e/captures/admin-utilisateurs.png", fullPage: true });
  await page.getByRole("link", { name: "Ajouter une personne" }).click();
  const email = `test-${Date.now()}@demo.orizonbel.test`;
  await page.getByLabel("Nom et prénom").fill("Test Nouvel Ouvrier");
  await page.getByLabel("E-mail (sert à se connecter)").fill(email);
  await page.getByText("Ouvrier", { exact: true }).click();
  await page.getByLabel(/Mot de passe provisoire/).fill("Provisoire-123");
  await page.screenshot({ path: "e2e/captures/admin-nouvelle-personne.png", fullPage: true });
  await page.getByRole("button", { name: "Créer le compte" }).click();
  await expect(page.getByText(/Code attribué : OUV-\d\d/)).toBeVisible();

  // Le nouveau compte peut se connecter
  const other = await browser.newPage();
  await other.goto("/connexion");
  await other.getByLabel("E-mail").fill(email);
  await other.getByLabel("Mot de passe").fill("Provisoire-123");
  await other.getByRole("button", { name: "Se connecter" }).click();
  await expect(other.getByRole("heading", { name: "Mes prochaines interventions" })).toBeVisible();

  // Désactivation : il ne peut plus se connecter
  await page.getByRole("button", { name: "Désactiver ce compte" }).click();
  await expect(page.getByText("désactivé", { exact: false }).first()).toBeVisible();
  await other.context().clearCookies();
  await other.goto("/connexion");
  await other.getByLabel("E-mail").fill(email);
  await other.getByLabel("Mot de passe").fill("Provisoire-123");
  await other.getByRole("button", { name: "Se connecter" }).click();
  await expect(other.getByText("Ce compte est désactivé")).toBeVisible();
});

test("mauvais mot de passe : message clair", async ({ page }) => {
  await login(page, "fernand");
  await page.getByLabel("Mot de passe").fill("faux-mot-de-passe");
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill("fernand@demo.orizonbel.test");
  await page.getByLabel("Mot de passe").fill("faux");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
});
