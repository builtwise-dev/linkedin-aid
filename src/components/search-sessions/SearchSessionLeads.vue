<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useDataStore } from '@/store/data-store';
import { getSearchSessionLeadUrns } from '@/helpers/search-session-helper';
import LeadPreviewList from '@/components/leads/LeadPreviewList.vue';
import type { OptionalDeepReadonly } from '@/types/common';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { SearchSession } from '@/types/linkedin/search/search';

interface Props {
  searchSession: OptionalDeepReadonly<SearchSession>;
  /** Leads found by the page search; when the session has any, only they are shown at first. */
  matchingLeadUrns: Set<string>;
}
const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'openDetail', lead: Lead): void;
  (e: 'editRelations', lead: Lead): void;
}>();

const BATCH_SIZE = 25;

const { leadsMap } = useDataStore();

const visibleCount = ref(BATCH_SIZE);
const showAll = ref(false);

const leadUrns = computed(() => getSearchSessionLeadUrns(props.searchSession));

const storedLeads = computed(() =>
  leadUrns.value.map((urn) => leadsMap.value[urn]).filter((lead) => !!lead),
);

/** Leads are cleared and expire separately from the sessions that captured them. */
const missingCount = computed(() => leadUrns.value.length - storedLeads.value.length);

const matchingLeads = computed(() =>
  storedLeads.value.filter((lead) => props.matchingLeadUrns.has(lead.entityUrn)),
);

const isFiltered = computed(() => matchingLeads.value.length > 0 && !showAll.value);

const leads = computed(() => (isFiltered.value ? matchingLeads.value : storedLeads.value));

const visibleLeads = computed(() => leads.value.slice(0, visibleCount.value));

const remainingCount = computed(() => leads.value.length - visibleLeads.value.length);

// Compares the URNs, as the set itself is rebuilt whenever any captured lead changes.
watch(
  () => [...props.matchingLeadUrns].sort().join(),
  () => {
    showAll.value = false;
  },
);
</script>

<template>
  <div class="session-leads">
    <div v-if="matchingLeads.length > 0" class="note">
      <span>
        {{ matchingLeads.length }} of {{ storedLeads.length }} leads match your search by name.
      </span>

      <v-btn size="small" variant="text" color="primary" @click="showAll = !showAll">
        {{ showAll ? 'Show matches only' : 'Show all' }}
      </v-btn>
    </div>

    <LeadPreviewList :leads="visibleLeads" :selectable="false" show-expiration>
      <template #actions="{ lead }">
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              icon="mdi-dots-vertical"
              density="comfortable"
              variant="text"
              aria-label="Lead actions"
              @click.stop
            />
          </template>

          <v-list density="compact">
            <v-list-item
              prepend-icon="mdi-note-text-outline"
              title="View full info"
              @click="emit('openDetail', lead as Lead)"
            />

            <v-list-item
              prepend-icon="mdi-link-edit"
              title="Edit relations"
              @click="emit('editRelations', lead as Lead)"
            />
          </v-list>
        </v-menu>
      </template>
    </LeadPreviewList>

    <v-btn
      v-if="remainingCount > 0"
      variant="tonal"
      color="primary"
      size="small"
      class="align-self-center"
      @click="visibleCount += BATCH_SIZE"
    >
      Show more ({{ remainingCount }})
    </v-btn>

    <div v-if="leadUrns.length === 0" class="note">No leads captured in this session.</div>

    <div v-else-if="missingCount > 0" class="note">
      {{ missingCount }} captured {{ missingCount === 1 ? 'lead is' : 'leads are' }} no longer
      stored.
    </div>
  </div>
</template>

<style scoped>
.session-leads {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.note {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
