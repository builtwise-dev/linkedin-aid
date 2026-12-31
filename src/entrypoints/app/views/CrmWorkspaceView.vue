<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CrmNavigationDrawer from '@/components/crm/CrmNavigationDrawer.vue';
import CrmCommandPalette from '@/components/crm/CrmCommandPalette.vue';
import CrmConnectionRequestUpdates from '@/components/crm/CrmConnectionRequestUpdates.vue';
import CrmDismissedUpdates from '@/components/crm/CrmDismissedUpdates.vue';
import CrmRecordUpdates from '@/components/crm/CrmRecordUpdates.vue';
import CrmNotificationsDrawer from '@/components/crm/CrmNotificationsDrawer.vue';
import CrmAppBar from '@/components/crm/CrmAppBar.vue';
import { useCrmConnectionRequestUpdates } from '@/composables/crm/useCrmConnectionRequestUpdates';
import { useCrmRecordUpdates } from '@/composables/crm/useCrmRecordUpdates';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { provideCrmWorkspaceRoute } from '@/composables/crm/useCrmWorkspaceRoute';

provideCrmWorkspaceRoute();

const commandPalette = ref<{ openPalette: () => void } | null>(null);
const notificationsOpen = ref(false);
const route = useRoute();
const router = useRouter();
const { workspaces, workspacesLoading, workspacesError } = useCrmWorkspaces();
const workspaceId = computed(() => route.params.workspaceId);
const workspaceValid = computed(() => {
  return (
    typeof workspaceId.value === 'string' &&
    workspaces.value.some((workspace) => workspace.id === workspaceId.value)
  );
});

const validWorkspaceId = computed(() =>
  workspaceValid.value ? String(workspaceId.value) : undefined,
);
const {
  suggestions,
  dismissedSuggestions,
  attentionCount: requestCount,
  update,
  dismiss,
  restore,
} = useCrmConnectionRequestUpdates(validWorkspaceId);
const {
  personUpdates,
  companyUpdates,
  attentionCount: recordCount,
} = useCrmRecordUpdates(validWorkspaceId);

/** Messages on LinkedIn pages link to the comparison of a record. */
const comparedRecordId = ref<string>();

watch(
  () => route.query.compare,
  async (recordId) => {
    if (typeof recordId !== 'string') return;

    comparedRecordId.value = recordId;
    const { compare: _, ...query } = route.query;
    await router.replace({ query });
    // The drawer closes when the address changes, so it opens after that.
    await nextTick();
    notificationsOpen.value = true;
  },
  { immediate: true },
);

const hasNotifications = computed(
  () =>
    suggestions.value.length > 0 ||
    personUpdates.value.items.length > 0 ||
    companyUpdates.value.items.length > 0,
);

const dismissedCount = computed(
  () =>
    dismissedSuggestions.value.length +
    personUpdates.value.dismissedItems.length +
    companyUpdates.value.dismissedItems.length,
);

watch(
  [workspacesLoading, workspacesError, workspaceId, workspaceValid],
  ([loading, error, id, valid]) => {
    if (!loading && !error && typeof id === 'string' && !valid) {
      void router.replace({ name: 'crm-entry' });
    }
  },
  { immediate: true },
);
</script>

<template>
  <CrmNavigationDrawer @open-command-palette="commandPalette?.openPalette()" />
  <CrmCommandPalette ref="commandPalette" />
  <CrmNotificationsDrawer
    v-if="workspaceValid"
    v-model="notificationsOpen"
    :has-notifications="hasNotifications"
    :dismissed-count="dismissedCount"
  >
    <CrmConnectionRequestUpdates
      v-if="suggestions.length"
      :suggestions="suggestions"
      :update="update"
      :dismiss="dismiss"
    />

    <v-divider v-if="suggestions.length && personUpdates.items.length" />

    <CrmRecordUpdates
      v-if="personUpdates.items.length"
      v-model:compared-id="comparedRecordId"
      title="People"
      description="Leads whose LinkedIn data shows something new since they were saved."
      :updates="personUpdates"
    />

    <v-divider
      v-if="(suggestions.length || personUpdates.items.length) && companyUpdates.items.length"
    />

    <CrmRecordUpdates
      v-if="companyUpdates.items.length"
      v-model:compared-id="comparedRecordId"
      title="Companies"
      description="Companies whose LinkedIn data shows something new since they were saved."
      icon="mdi-domain"
      :updates="companyUpdates"
    />

    <template #dismissed>
      <CrmDismissedUpdates
        :requests="dismissedSuggestions"
        :people="personUpdates"
        :companies="companyUpdates"
        :restore-request="restore"
      />
    </template>
  </CrmNotificationsDrawer>
  <v-main>
    <CrmAppBar
      :notification-count="requestCount + recordCount"
      @toggle-notifications="notificationsOpen = !notificationsOpen"
    />
    <v-container v-if="workspacesLoading" class="py-12 text-center">
      <v-progress-circular indeterminate size="40" color="primary" />
    </v-container>
    <v-container v-else-if="workspacesError" class="py-6">
      <v-alert type="error" variant="tonal">
        Could not verify workspace access. Please retry.
      </v-alert>
    </v-container>
    <router-view v-else-if="workspaceValid" />
  </v-main>
</template>
