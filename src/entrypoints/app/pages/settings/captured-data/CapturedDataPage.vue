<script lang="ts" setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { provideCapturedData } from '@/composables/captured-data/useCapturedData';
import CrmPageHeading from '@/components/crm/CrmPageHeading.vue';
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

const route = useRoute();

const pages = [
  { title: 'Leads', routeName: 'captured-data-leads', matches: leads },
  { title: 'Companies', routeName: 'captured-data-companies', matches: companies },
  { title: 'Search sessions', routeName: 'captured-data-search-sessions', matches: searchSessions },
  {
    title: 'Connection requests',
    routeName: 'captured-data-connection-requests',
    matches: connectionRequests,
  },
];

/** The search covers every page, so it tells where else something was found. */
const searchResults = computed(() =>
  pages.map(({ title, routeName, matches }) => ({
    title: `${title} (${matches.value.length})`,
    routeName,
  })),
);
</script>

<template>
  <div>
    <CrmPageHeading
      eyebrow="CAPTURED DATA"
      :title="String(route.meta.title)"
      description="What the extension captured from LinkedIn and keeps in this browser."
    />

    <CapturedDataRetentionSettings />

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

        <nav v-if="searchQuery" class="d-flex flex-wrap ga-2 mt-3" aria-label="Search results">
          <v-chip
            v-for="result in searchResults"
            :key="result.routeName"
            :to="{ name: result.routeName }"
            size="small"
            color="primary"
            :variant="result.routeName === route.name ? 'flat' : 'tonal'"
          >
            {{ result.title }}
          </v-chip>
        </nav>
      </div>

      <v-divider></v-divider>

      <v-card-text>
        <!-- Keeps the selection, filters and open sessions while another page is shown. -->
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
