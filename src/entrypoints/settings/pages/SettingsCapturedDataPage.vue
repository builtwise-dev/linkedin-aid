<script lang="ts" setup>
import { computed } from 'vue';
import { provideCapturedData } from '@/composables/captured-data/useCapturedData';
import EntityDetailModal from '@/components/settings/dialogs/EntityDetailModal.vue';
import LeadPositionRelationModal from '@/components/settings/dialogs/LeadPositionRelationModal.vue';
import CapturedDataRetentionSettings from '@/components/settings/CapturedDataRetentionSettings.vue';

const {
  searchQuery,
  leads,
  companies,
  searchSessions,
  connectionRequests,
  showDetailModal,
  selectedEntity,
  showRelationModal,
  selectedLeadForRelation,
} = provideCapturedData();

const tabs = computed(() => [
  { title: `Leads (${leads.value.length})`, routeName: 'settings-captured-data-leads' },
  { title: `Companies (${companies.value.length})`, routeName: 'settings-captured-data-companies' },
  {
    title: `Search Sessions (${searchSessions.value.length})`,
    routeName: 'settings-captured-data-search-sessions',
  },
  {
    title: `Connection requests (${connectionRequests.value.length})`,
    routeName: 'settings-captured-data-connection-requests',
    badge: 'dev',
  },
]);
</script>

<template>
  <div>
    <CapturedDataRetentionSettings />

    <!-- The active route selects the button. -->
    <v-btn-toggle divided color="#0073b1" class="mb-4 d-flex">
      <v-btn
        v-for="tab in tabs"
        :key="tab.routeName"
        :value="tab.routeName"
        :to="{ name: tab.routeName }"
        :variant="$vuetify.theme.current.dark ? undefined : 'outlined'"
        :style="`width: calc(100% / ${tabs.length})`"
      >
        {{ tab.title }}

        <template v-if="tab.badge" #append>
          <v-badge :content="tab.badge" color="primary" class="ml-3" />
        </template>
      </v-btn>
    </v-btn-toggle>

    <v-card>
      <div class="px-4 py-3">
        <v-text-field
          v-model="searchQuery"
          label="Search by name, title, company, etc."
          rounded
          flat
          variant="solo-filled"
          autocomplete="none"
          clearable
          prepend-inner-icon="mdi-magnify"
          hide-details
        />
      </div>

      <v-divider></v-divider>

      <v-card-text>
        <!-- Keeps the selection, filters and open sessions while another tab is shown. -->
        <router-view v-slot="{ Component }">
          <KeepAlive>
            <component :is="Component" />
          </KeepAlive>
        </router-view>
      </v-card-text>
    </v-card>

    <EntityDetailModal v-model="showDetailModal" :entity="selectedEntity" show-expiration />

    <LeadPositionRelationModal v-model="showRelationModal" :lead="selectedLeadForRelation" />
  </div>
</template>
