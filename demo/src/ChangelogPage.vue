<script setup lang="ts">
/** The release notes inside the site: CHANGELOG.md, one section per version with its id (`#/changelog#0.63.0`). */
import { UiExternalLink } from "@evocaslab/ui";
import { inline, versionId, versions } from "../changelog";
import { CHANGELOG_URL } from "../site";
</script>

<template>
  <h1 class="text-headline-large mb-2">Changelog</h1>
  <p class="mb-4">
    What changed in each version, newest first; a breaking change carries a <strong>Migration</strong> line. The source
    is <UiExternalLink :href="CHANGELOG_URL">CHANGELOG.md on GitHub</UiExternalLink>.
  </p>

  <section v-for="version in versions" :key="version.version" class="mb-6 changelog-version" :aria-labelledby="versionId(version)">
    <h2 :id="versionId(version)" class="text-title-large mb-2">
      {{ version.unreleased ? "Unreleased" : version.version }}
      <span v-if="version.date" class="date">{{ version.date }}</span>
    </h2>
    <p v-if="version.sections.length === 0" class="mb-2">No changes yet.</p>
    <template v-for="section in version.sections" :key="section.title">
      <h3 class="text-title-medium mb-1">{{ section.title }}</h3>
      <ul class="ml-6 mb-3 entries">
        <li v-for="(item, index) in section.items" :key="index">
          <template v-for="(piece, at) in inline(item)" :key="at">
            <code v-if="piece.kind === 'code'">{{ piece.text }}</code>
            <strong v-else-if="piece.kind === 'strong'">{{ piece.text }}</strong>
            <UiExternalLink v-else-if="piece.kind === 'link'" :href="piece.href">{{ piece.text }}</UiExternalLink>
            <template v-else>{{ piece.text }}</template>
          </template>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.date {
  margin-inline-start: 8px;
  font-size: 0.875rem;
  font-weight: 400;
  opacity: 0.8;
}
/* An entry may name a long call or path: it breaks inside the word on a 320 px phone. */
.entries li {
  overflow-wrap: anywhere;
}
</style>
