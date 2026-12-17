<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCrmWorkspaces } from '@/composables/crm/useCrmWorkspaces';
import { toWorkspaceRouteFor } from '@/composables/crm/useCrmWorkspaceRoute';
import { getPreferredCrmWorkspaceId } from '@/entrypoints/crm/utils/workspace-preference';

const router = useRouter();
const { workspaces, loading } = useCrmWorkspaces();

watch(
  [loading, workspaces],
  ([isLoading, items]) => {
    if (isLoading) return;

    void getPreferredCrmWorkspaceId(items).then((workspaceId) => {
      if (workspaceId) void router.replace(toWorkspaceRouteFor(workspaceId, 'crm-home'));
    });
  },
  { immediate: true },
);
</script>

<template>
  <v-container class="py-12 text-center">
    <v-progress-circular v-if="loading" indeterminate color="primary" />
    <p v-else class="text-body-large">No workspace is available for this account.</p>
  </v-container>
</template>
