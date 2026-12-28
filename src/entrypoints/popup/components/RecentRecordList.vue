<script lang="ts" setup>
import { getRelativeTime } from '@/helpers/date-helper';
import AppAvatar from '@/components/ui/AppAvatar.vue';
import IconIndustry from '@/components/icons/IconIndustry.vue';
import type { CapturedRecord, RecentRecord } from '@/entrypoints/popup/helpers/recent-records';

defineProps<{
  records: RecentRecord[];
}>();

const emit = defineEmits<{
  open: [record: CapturedRecord];
}>();

/** Captured records open in the popup, others on LinkedIn, where they get captured. */
const rowElement = (record: RecentRecord) => {
  if (record.capturedUrn) return 'button';
  return record.linkedinUrl ? 'a' : 'div';
};

const rowAttributes = (record: RecentRecord) => {
  if (record.capturedUrn) return { type: 'button' };
  if (!record.linkedinUrl) return {};

  return {
    href: record.linkedinUrl,
    target: '_blank',
    rel: 'noreferrer',
    title: 'Open on LinkedIn to load the latest details',
  };
};

const openRecord = (record: RecentRecord) => {
  if (record.capturedUrn) emit('open', { kind: record.kind, urn: record.capturedUrn });
};
</script>

<template>
  <ul class="recent-list">
    <li v-for="record in records" :key="record.id">
      <component
        :is="rowElement(record)"
        class="recent-row"
        v-bind="rowAttributes(record)"
        @click="openRecord(record)"
      >
        <AppAvatar
          :src="record.imageUrl"
          :shape="record.kind === 'company' ? 'square' : 'circle'"
          size="sm"
        >
          <template v-if="record.kind === 'company'" #placeholder>
            <IconIndustry :size="16" />
          </template>
        </AppAvatar>

        <span class="recent-info">
          <span class="recent-name">{{ record.name }}</span>
          <span v-if="record.details" class="recent-details">{{ record.details }}</span>
        </span>

        <span class="recent-meta">
          {{ getRelativeTime(record.updatedAt) }}
          <span v-if="!record.capturedUrn && record.linkedinUrl" class="recent-external">
            LinkedIn <span aria-hidden="true">↗</span>
          </span>
        </span>
      </component>
    </li>
  </ul>
</template>

<style scoped>
.recent-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.recent-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 56px;
  padding: 7px var(--popup-space-2);
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  text-align: left;
  text-decoration: none;
}

button.recent-row,
a.recent-row {
  cursor: pointer;
}

button.recent-row:hover,
a.recent-row:hover {
  background: #f3f8fd;
}

.recent-row:focus-visible {
  outline-color: #0a66c2;
  outline-offset: -2px;
}

.recent-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.recent-name,
.recent-details {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-name {
  color: #1e293b;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.35;
}

.recent-details,
.recent-meta {
  color: #64748b;
  font-size: 0.75rem;
}

.recent-meta {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-items: flex-end;
}

.recent-external {
  color: #0a66c2;
}
</style>
