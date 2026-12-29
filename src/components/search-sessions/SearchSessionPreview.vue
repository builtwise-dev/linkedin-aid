<script lang="ts" setup>
import { computed } from 'vue';
import { usePersonas } from '@/composables/usePersonas';
import { useDataStore } from '@/store/data-store';
import { getEntityExpirationInfo } from '@/helpers/date-helper';
import { getSearchSessionProgress } from '@/helpers/search-session-helper';
import { getExternalHref } from '@/helpers/url-helpers';
import AppCheckbox from '@/components/ui/AppCheckbox.vue';
import { SearchSessionSource } from '@/types/linkedin/search/search';
import type { SearchSession } from '@/types/linkedin/search/search';
import type { OptionalDeepReadonly } from '@/types/common';

interface Props {
  searchSession: OptionalDeepReadonly<SearchSession>;
  selectable?: boolean;
  showExpiration?: boolean;
  /** Shows a chevron, for when the leads unfold beneath the row. */
  expandable?: boolean;
  expanded?: boolean;
  /** Marks the row whose leads are shown in the side panel. */
  active?: boolean;
}
const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'open'): void;
}>();

const selected = defineModel<boolean>('selected', { default: false });

const { companiesMap, capturedEntitiesTTL } = useDataStore();
const { getPersonaName } = usePersonas();

const formattedDate = computed(() => new Date(props.searchSession.updatedAt).toLocaleString());

const expirationInfo = computed(() =>
  getEntityExpirationInfo(props.searchSession.updatedAt, capturedEntitiesTTL.value),
);

const progress = computed(() => getSearchSessionProgress(props.searchSession));

const companyName = computed(() => {
  const { companyUrn } = props.searchSession;
  return companyUrn ? companiesMap.value[companyUrn]?.main?.name : undefined;
});

const title = computed(
  () => props.searchSession.searchTitle || companyName.value || 'Untitled search',
);

const personaName = computed(() => getPersonaName(props.searchSession));

const details = computed(() =>
  [
    `${progress.value.capturedLeads.toLocaleString('en')} of ${progress.value.total.toLocaleString('en')} leads`,
    // The company page loads leads in small batches, which are not pages anyone can open.
    props.searchSession.source !== SearchSessionSource.COMPANY &&
      `${progress.value.capturedPages} of ${progress.value.totalPages} pages`,
    companyName.value !== title.value && companyName.value,
  ]
    .filter(Boolean)
    .join(' · '),
);

const linkedInUrl = computed(() => getExternalHref(props.searchSession.tabUrl));
</script>

<template>
  <div class="search-preview" :class="{ selected, active }" @click="emit('open')">
    <div v-if="selectable" class="selection-area" @click.stop>
      <AppCheckbox v-model="selected" />
    </div>

    <div class="content">
      <div class="header">
        <button
          type="button"
          class="title"
          :title="title"
          :aria-expanded="expandable ? expanded : undefined"
          :aria-current="active ? 'true' : undefined"
        >
          {{ title }}
        </button>

        <v-chip
          v-if="searchSession.source"
          size="x-small"
          variant="tonal"
          class="text-capitalize flex-shrink-0"
        >
          {{ searchSession.source }}
        </v-chip>

        <v-chip
          v-if="searchSession.personaId"
          size="x-small"
          variant="tonal"
          prepend-icon="mdi-account-group-outline"
          class="persona"
          :title="personaName ? `Persona: ${personaName}` : 'Persona'"
        >
          <span class="text-truncate">{{ personaName ?? 'Persona' }}</span>
        </v-chip>

        <span class="date" :title="formattedDate">
          {{ showExpiration ? expirationInfo : formattedDate }}
        </span>
      </div>

      <v-progress-linear
        :model-value="progress.percent"
        :color="progress.isComplete ? 'success' : 'primary'"
        :aria-label="`Captured leads in ${title}`"
        height="6"
        rounded
      />

      <div class="details">{{ details }}</div>
    </div>

    <div class="row-actions" @click.stop>
      <v-btn
        v-if="linkedInUrl"
        :href="linkedInUrl"
        target="_blank"
        rel="noopener noreferrer"
        density="comfortable"
        icon="mdi-open-in-new"
        variant="text"
        title="Open in LinkedIn"
        aria-label="Open in LinkedIn"
      />

      <slot name="actions" :searchSession="searchSession" />
    </div>

    <v-icon
      v-if="expandable"
      :icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'"
      class="align-self-center"
    />
  </div>
</template>

<style scoped>
.search-preview {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.search-preview:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.search-preview.selected {
  background-color: rgba(var(--v-theme-primary), 0.08);
}

.search-preview.active {
  background-color: rgba(var(--v-theme-primary), 0.12);
  box-shadow: inset 3px 0 0 rgb(var(--v-theme-primary));
}

.selection-area,
.row-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title {
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  text-align: left;
  color: rgb(var(--v-theme-primary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.title:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
  border-radius: 4px;
}

.persona {
  min-width: 48px;
}

.persona :deep(.v-chip__content) {
  min-width: 0;
}

.date {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.details {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
