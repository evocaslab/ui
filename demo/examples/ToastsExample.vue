<script setup lang="ts">
import { UiToastHistory, UiToastHost, useToasts } from "@evocaslab/ui";

const toasts = useToasts();
</script>

<template>
  <button type="button" @click="toasts.push({ kind: 'info', message: 'Syncing in the background' })">Info</button>
  <button type="button" data-demo-state="toast-success" @click="toasts.push({ kind: 'success', message: 'Saved' })">Success (push twice: counted once)</button>
  <button type="button" @click="toasts.push({ kind: 'warning', message: 'The connection is slow' })">Warning</button>
  <button type="button" data-demo-state="toast-error" @click="toasts.push({ kind: 'error', message: 'Could not save the report' })">Error (stays until closed)</button>
  <button type="button" data-demo-state="toast-undo" @click="toasts.push({ message: 'Milk deleted', actions: [{ label: 'Undo', run: () => toasts.push({ kind: 'success', message: 'Milk is back' }) }] })">With an Undo action</button>
  <button type="button" @click="toasts.pushUndo('Milk deleted', () => toasts.push({ kind: 'success', message: 'Milk is back' }))">pushUndo (stays 10 s)</button>
  <button type="button" @click="toasts.clear()">Clear all</button>
  <!-- Reads again what was missed: the last toasts, newest first. -->
  <UiToastHistory />
  <!-- Once, near the root of a real app. -->
  <UiToastHost />
</template>
