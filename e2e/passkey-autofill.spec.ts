import { generateKeyPairSync } from "node:crypto";

import { expect, test } from "@playwright/test";

// Passkey autofill against Chromium's virtual authenticator, which answers the page's pending autofill request as a
// person picking the suggestion would. The demo offers passkeys only with `?passkey` in the address.

test("a passkey is picked from the account name field without the passkey button", async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send("WebAuthn.enable");
  // Presence is simulated from the start: a request that is already pending does not see it being switched on later.
  const { authenticatorId } = await session.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  // A key made for this test only: it opens nothing.
  const privateKey = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
  await session.send("WebAuthn.addCredential", {
    authenticatorId,
    credential: { credentialId: btoa("demo-credential"), isResidentCredential: true, rpId: "localhost", privateKey, userHandle: btoa("demo-user"), signCount: 0 },
  });

  await page.goto("/?passkey#/sign-in-flow");

  await expect(page.getByText("Signed in: demo.")).toBeVisible();
  await expect(page.locator('input[name="username"]')).toHaveAttribute("autocomplete", "username webauthn");
});
