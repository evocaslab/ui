# Credential kit (feat/credential-kit)

Slice 4 of the auth plan (HQ request R-2611041801-907e, backlog `B-261104-auth-s4-ui-credential-kit`): shared Vue
components so HQ, Optiomni and Teleporto stop copying Optiomni's local `SecurityKeys`, `StepUpPrompt` and passkey code.

- `UiCredentialList`, `UiPasskeyEnrolButton`, `UiPasskeySignInButton`, `UiStepUpDialog`, `UiReadinessNotice`: props in,
  events out; the app does the API calls and the WebAuthn ceremony. Relying-party ids are per app (`rp-id` prop).
- Browser feature detection is a plain function (`passkeyProblem(rpId, env)`), so apps and tests can reuse it.
- Not done here: Optiomni swapping its local copies (a later slice); a login second-factor step (`SecondFactorStep`)
  is not extracted yet.
- Tests: list, rename keyboard and focus, last-way-in refusal, unsupported reasons, step-up methods, axe.
