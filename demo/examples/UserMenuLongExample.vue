<script setup lang="ts">
import { UiUserMenu } from "@evocaslab/ui";
</script>

<template>
  <!-- A long name is cut in the bar; the panel holds the whole name and e-mail -->
  <div data-demo-state="usermenu-long" style="display: flex; justify-content: flex-end; align-items: flex-start; min-height: 14rem">
    <UiUserMenu
      name="Maximiliana-Alexandra Featherstonehaugh-Vandersteen"
      email="maximiliana-alexandra.featherstonehaugh@accounts.example.com"
      :theme-switch="false"
      show-name
    />
  </div>
</template>
