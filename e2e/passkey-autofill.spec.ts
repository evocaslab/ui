import { expect, test } from "@playwright/test";

// Passkey autofill against Chromium's virtual authenticator, which picks the passkey as a person would from the
// account name field's suggestions. The demo offers passkeys only with `?passkey` in the address.

test("a passkey is picked from the account name field without the passkey button", async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send("WebAuthn.enable");
  const { authenticatorId } = await session.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: false },
  });
  // A key made for this test only: it opens nothing.
  const pair = await page.evaluate(async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
    return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey))));
  });
  await session.send("WebAuthn.addCredential", {
    authenticatorId,
    credential: { credentialId: btoa("demo-credential"), isResidentCredential: true, rpId: "localhost", privateKey: pair, userHandle: btoa("demo-user"), signCount: 0 },
  });

  await page.goto("/?passkey#/sign-in-flow");
  const name = page.locator('input[name="username"]');
  await expect(name).toHaveAttribute("autocomplete", "username webauthn");
  await expect(page.getByText("Signed in: demo.")).toHaveCount(0);

  // The person accepts the suggestion: the pending request is answered.
  await session.send("WebAuthn.setAutomaticPresenceSimulation", { authenticatorId, enabled: true });
  await name.focus();

  await expect(page.getByText("Signed in: demo.")).toBeVisible();
});
