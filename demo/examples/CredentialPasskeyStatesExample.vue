<script setup lang="ts">
import { UiPasskeyEnrolButton, UiPasskeySignInButton } from "@evocaslab/ui";
</script>

<template>
  <div style="display: grid; justify-items: start; gap: 0.75rem">
    <!-- The page is not on the site the keys are bound to: the buttons stay, off, with the reason -->
    <div data-demo-state="passkey-unavailable">
      <UiPasskeyEnrolButton rp-id="other.example" :with-name="false" label="Add a passkey for another site" />
      <UiPasskeySignInButton rp-id="other.example" label="Sign in to another site" />
    </div>
    <!-- `status` follows the app's ceremony; `:problem="null"` skips the browser check for this picture -->
    <div data-demo-state="passkey-waiting">
      <UiPasskeyEnrolButton :problem="null" :with-name="false" status="waiting" label="Add a passkey (prompt open)" />
      <UiPasskeySignInButton :problem="null" status="waiting" label="Sign in (prompt open)" />
    </div>
    <div data-demo-state="passkey-cancelled">
      <UiPasskeyEnrolButton :problem="null" :with-name="false" status="cancelled" label="Add a passkey (cancelled)" />
      <UiPasskeySignInButton :problem="null" status="cancelled" label="Sign in (cancelled)" />
    </div>
  </div>
</template>
