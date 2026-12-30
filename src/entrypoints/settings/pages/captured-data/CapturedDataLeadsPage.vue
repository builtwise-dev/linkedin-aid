<script lang="ts" setup>
import { db } from '@/db/schema';
import { useCapturedData } from '@/composables/captured-data/useCapturedData';
import { useCapturedEntityList } from '@/composables/captured-data/useCapturedEntityList';
import { useConfirmDialog } from '@/composables/useConfirmDialog';
import { useSnackbar } from '@/composables/useSnackbar';
import LeadPreviewList from '@/components/leads/LeadPreviewList.vue';
import type { Lead } from '@/types/linkedin/lead/lead';

const { searchQuery, leads, openDetail, openRelationModal } = useCapturedData();

const {
  page,
  pageCount,
  paginatedEntities: paginatedLeads,
  selectedIds: selectedUrns,
  toggleSelection,
  clearSelection,
  allSelected,
} = useCapturedEntityList(leads, searchQuery, (lead) => lead.entityUrn);

const { confirmAction } = useConfirmDialog();
const { notifySuccess } = useSnackbar();

const clearLeads = async () => {
  if (
    await confirmAction({
      title: 'Clear all stored leads?',
      message:
        'All saved leads and their position links will be permanently removed from this device.',
      confirmText: 'Clear',
    })
  ) {
    await db.transaction('rw', db.leads, db.leadPositionRelations, async () => {
      await db.leads.clear();
      await db.leadPositionRelations.clear();
    });
    clearSelection();
    notifySuccess('Leads cleared.');
  }
};

const clearSelectedLeads = async () => {
  const urns = Array.from(selectedUrns.value);
  if (urns.length === 0) return;
  if (
    await confirmAction({
      title: `Clear ${urns.length} selected leads?`,
      message: `The ${urns.length} selected leads and their position links will be permanently removed from this device.`,
      confirmText: 'Clear',
    })
  ) {
    await db.transaction('rw', db.leads, db.leadPositionRelations, async () => {
      await db.leads.bulkDelete(urns);
      await db.leadPositionRelations.where('leadUrn').anyOf(urns).delete();
    });
    clearSelection();
    notifySuccess(`${urns.length} leads cleared.`);
  }
};
</script>

<template>
  <div>
    <div class="d-flex align-center ga-2 mb-3">
      <v-checkbox
        v-model="allSelected"
        label="Select All"
        hide-details
        density="compact"
        color="#0073b1"
      />
      <v-spacer />
      <v-btn
        color="error"
        variant="outlined"
        size="small"
        class="mr-2"
        :disabled="selectedUrns.size === 0"
        @click="clearSelectedLeads"
      >
        Clear Selected ({{ selectedUrns.size }})
      </v-btn>
      <v-btn color="error" size="small" :disabled="leads.length === 0" @click="clearLeads">
        Clear All
      </v-btn>
    </div>

    <div v-if="leads.length > 0">
      <LeadPreviewList
        :leads="paginatedLeads"
        :selected-urns="selectedUrns"
        show-expiration
        @update:selected="toggleSelection"
      >
        <template #actions="{ lead }">
          <v-menu transition="scale-transition" contained @click.stop>
            <template #activator="{ props }">
              <v-btn icon="mdi-dots-vertical" density="comfortable" v-bind="props" variant="text" />
            </template>

            <v-list density="compact">
              <v-list-item
                prepend-icon="mdi-note-text-outline"
                @click.stop="openDetail(lead as Lead)"
              >
                <v-list-item-title>View full info</v-list-item-title>
              </v-list-item>
              <v-list-item
                prepend-icon="mdi-link-edit"
                @click.stop="openRelationModal(lead as Lead)"
              >
                <v-list-item-title>Edit relations</v-list-item-title>
              </v-list-item>
            </v-list>
          </v-menu>
        </template>
      </LeadPreviewList>

      <v-pagination
        v-model="page"
        :length="pageCount"
        :total-visible="5"
        density="compact"
        class="mt-4"
      ></v-pagination>
    </div>
    <div v-else class="empty-state">No leads stored.</div>
  </div>
</template>

<style scoped>
.empty-state {
  text-align: center;
  padding: 24px;
  color: #999;
  background: #fafafa;
  border-radius: 4px;
}
</style>
