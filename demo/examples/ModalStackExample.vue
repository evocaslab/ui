<script setup lang="ts">
import { ref, useTemplateRef, watch } from "vue";
import { DialogTitle, MovableDialog, useModalStack } from "@evocaslab/ui";

const outer = ref(false);
const inner = ref(false);
const handMade = ref(false);
// A modal that is not a MovableDialog still joins the page's stack, so Esc closes only the top one.
const stack = useModalStack(handMade);
// Its focus is its own: in when it opens, kept inside on Tab, back to the opener when it closes. `aria-modal` keeps it
// live; the Tab keydown stops here, or the v-dialog below would pull the focus back into itself.
const closeButton = useTemplateRef<HTMLButtonElement>("close");
const box = useTemplateRef<HTMLElement>("box");
let opener: Element | null = null;
watch(
  box,
  (now) => {
    if (now === null) {
      if (opener instanceof HTMLElement) opener.focus();
      return;
    }
    opener = document.activeElement;
    now.focus();
  },
  { flush: "post" },
);

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && stack.isTop.value) handMade.value = false;
}
</script>

<template>
  <button type="button" @click="outer = true">Open the outer dialog</button>
  <p>Open the outer dialog, then the inner one, and press Esc: only the inner one closes, and focus goes back down.</p>

  <MovableDialog v-model="outer" name="demo-outer" max-width="460" persistent>
    <v-card>
      <DialogTitle :on-close="() => (outer = false)">Outer dialog</DialogTitle>
      <v-card-text>
        <button type="button" @click="inner = true">Open the inner dialog</button>
        <button type="button" @click="handMade = true">Open a hand-made modal</button>
      </v-card-text>
    </v-card>
  </MovableDialog>

  <MovableDialog v-model="inner" name="demo-inner" max-width="380" persistent :expandable="false">
    <v-card>
      <DialogTitle :on-close="() => (inner = false)">Inner dialog</DialogTitle>
      <v-card-text>Esc closes this one first.</v-card-text>
    </v-card>
  </MovableDialog>

  <Teleport to="body">
    <div v-if="handMade" ref="box" role="dialog" aria-modal="true" aria-label="Hand-made modal" class="demo-modal" tabindex="-1" @keydown="onKeydown" @keydown.tab.stop.prevent="closeButton?.focus()">
      <p>Open dialogs: {{ stack.depth.value }}. This is the top one: {{ stack.isTop.value ? "yes" : "no" }}.</p>
      <button ref="close" type="button" @click="handMade = false">Close</button>
    </div>
  </Teleport>
</template>

<style scoped>
.demo-modal {
  position: fixed;
  inset: 30% auto auto 50%;
  transform: translateX(-50%);
  z-index: 2600;
  padding: 1rem;
  background: Canvas;
  color: CanvasText;
  border: 1px solid;
  border-radius: 6px;
}
</style>
