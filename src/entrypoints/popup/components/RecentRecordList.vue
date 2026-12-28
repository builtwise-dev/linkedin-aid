<script lang="ts" setup>
import { computed } from 'vue';
import { getRelativeTime } from '@/helpers/date-helper';
import AppAvatar from '@/components/ui/AppAvatar.vue';
import IconIndustry from '@/components/icons/IconIndustry.vue';
import {
  RECENT_PREVIEW_LIMIT,
  getMissingInfoText,
  type RecentRecord,
} from '@/entrypoints/popup/helpers/recent-records';

const props = defineProps<{
  records: RecentRecord[];
  /** Shows every record instead of the first few. */
  expanded?: boolean;
}>();

const emit = defineEmits<{
  open: [record: RecentRecord];
  showAll: [];
}>();

const shownRecords = computed(() =>
  props.expanded ? props.records : props.records.slice(0, RECENT_PREVIEW_LIMIT),
);
</script>

<template>
  <ul class="recent-list">
    <li v-for="record in shownRecords" :key="record.id">
      <button type="button" class="recent-row" @click="emit('open', record)">
        <span class="recent-avatar">
          <AppAvatar
            :src="record.imageUrl"
            :shape="record.kind === 'company' ? 'square' : 'circle'"
            size="sm"
          >
            <template v-if="record.kind === 'company'" #placeholder>
              <IconIndustry :size="16" />
            </template>
          </AppAvatar>

          <span
            v-if="record.missingInfo?.length"
            class="incomplete-badge"
            role="img"
            :aria-label="getMissingInfoText(record)"
            :title="getMissingInfoText(record)"
          >
            !
          </span>
        </span>

        <span class="recent-info">
          <span class="recent-name">{{ record.name }}</span>
          <span v-if="record.details" class="recent-details">{{ record.details }}</span>
        </span>

        <span class="recent-time">{{ getRelativeTime(record.updatedAt) }}</span>
      </button>
    </li>
  </ul>

  <button
    v-if="shownRecords.length < records.length"
    type="button"
    class="show-all-button"
    @click="emit('showAll')"
  >
    Show all
  </button>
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
  padding: 7px var(--popup-space-4);
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.recent-row:hover {
  background: #f1f7fd;
}

.recent-row:focus-visible,
.show-all-button:focus-visible {
  outline-color: #0a66c2;
  outline-offset: -2px;
}

.recent-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.recent-avatar {
  position: relative;
  flex-shrink: 0;
}

.incomplete-badge {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 16px;
  height: 16px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #fbcfae;
  color: #8a3412;
  font-size: 0.6rem;
  font-weight: 700;
  line-height: 12px;
  text-align: center;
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
.recent-time {
  color: #64748b;
  font-size: 0.75rem;
}

.recent-time {
  flex-shrink: 0;
}

.show-all-button {
  width: 100%;
  padding: 8px var(--popup-space-4);
  border: 0;
  background: transparent;
  color: #0a66c2;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.show-all-button:hover {
  background: #f1f7fd;
}
</style>
