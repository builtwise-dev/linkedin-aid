<script lang="ts" setup>
import { computed, ref, useTemplateRef } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { getRelativeTime } from '@/helpers/date-helper';
import { getLeadAvatarUrl } from '@/helpers/lead-helper';
import AppAvatar from '@/components/ui/AppAvatar.vue';
import type { LinkedConnectionRequest } from '@/types/connection-request/connection-request';

interface Props {
  request: LinkedConnectionRequest;
}
const props = defineProps<Props>();

const selected = defineModel<boolean>('selected', { default: false });

const knownName = computed(() => props.request.name ?? props.request.leadName);
const name = computed(() => knownName.value ?? 'LinkedIn member');

const avatarUrl = computed(() => props.request.lead && getLeadAvatarUrl(props.request.lead));

const initials = computed(() => {
  const words = knownName.value?.split(/\s+/) ?? [];
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((word) => Array.from(word)[0]?.toUpperCase()).join('');
});

const description = computed(
  () =>
    [props.request.jobTitle, props.request.companyName].filter(Boolean).join(' at ') ||
    props.request.headline ||
    'No details available',
);

const isAccepted = computed(() => props.request.status === 'accepted');

const formatDate = (timestamp: number) => new Date(timestamp).toLocaleString();

// Long notes are cut to two lines until opened.
const noteText = useTemplateRef<HTMLElement>('noteText');
const isNoteOpen = ref(false);
const isNoteCut = ref(false);

useResizeObserver(noteText, () => {
  const element = noteText.value;
  if (element && !isNoteOpen.value) isNoteCut.value = element.scrollHeight > element.clientHeight;
});
</script>

<template>
  <div class="request-preview" :class="{ selected }">
    <div class="selection-area">
      <v-checkbox-btn
        v-model="selected"
        :aria-label="`Select the request to ${name}`"
        density="compact"
        color="primary"
      />
    </div>

    <AppAvatar :src="avatarUrl" :alt="name">
      <template v-if="initials" #placeholder>
        <span class="initials" aria-hidden="true">{{ initials }}</span>
      </template>
    </AppAvatar>

    <div class="content">
      <div class="header">
        <a
          :href="request.profileUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="name"
          :title="`Open ${name} in LinkedIn`"
        >
          {{ name }}
        </a>

        <v-chip
          size="x-small"
          variant="tonal"
          class="flex-shrink-0"
          :color="isAccepted ? 'success' : undefined"
          :prepend-icon="isAccepted ? 'mdi-check' : 'mdi-clock-outline'"
        >
          {{ isAccepted ? 'Accepted' : 'Pending' }}
        </v-chip>
      </div>

      <div class="description" :title="description">{{ description }}</div>

      <div v-if="request.note" class="note">
        <div ref="noteText" class="note-text" :class="{ cut: !isNoteOpen }">{{ request.note }}</div>

        <v-btn
          v-if="isNoteCut"
          variant="text"
          size="x-small"
          color="primary"
          class="mt-1 ml-n2"
          :aria-expanded="isNoteOpen"
          @click="isNoteOpen = !isNoteOpen"
        >
          {{ isNoteOpen ? 'Show less' : 'Show more' }}
        </v-btn>
      </div>
    </div>

    <div class="dates">
      <div :title="formatDate(request.sentAt)">Sent {{ getRelativeTime(request.sentAt) }}</div>

      <div v-if="request.acceptedAt" :title="formatDate(request.acceptedAt)">
        Seen as accepted {{ getRelativeTime(request.acceptedAt) }}
      </div>
    </div>

    <div class="row-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.request-preview {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.request-preview:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.request-preview.selected {
  background-color: rgba(var(--v-theme-primary), 0.08);
}

/* As tall as the avatar, so the controls stay level with it when a note makes the row taller. */
.selection-area,
.row-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  height: 48px;
}

/* Keeps the dates lined up in rows without an action. */
.row-actions {
  min-width: 40px;
}

.initials {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 0.95rem;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  background-color: rgba(var(--v-theme-primary), 0.12);
}

.content {
  flex: 1;
  min-width: 0;
}

.header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
}

.name {
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.name:hover {
  text-decoration: underline;
}

.name:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
  border-radius: 4px;
}

.description {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.note {
  max-width: 720px;
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.note-text {
  font-size: 0.8125rem;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.note-text.cut {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.dates {
  flex-shrink: 0;
  max-width: 40%;
  font-size: 0.75rem;
  line-height: 24px;
  text-align: right;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
