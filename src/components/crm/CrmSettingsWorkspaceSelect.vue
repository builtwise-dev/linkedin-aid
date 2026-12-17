<script setup lang="ts">
import type { CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';

defineProps<{
  workspaces: CrmWorkspace[];
  loading?: boolean;
}>();

const workspaceId = defineModel<string>({ required: true });
</script>

<template>
  <v-select
    v-model="workspaceId"
    :items="workspaces"
    :loading="loading"
    item-title="name"
    item-value="id"
    label="Workspace"
    density="comfortable"
    hide-details
    class="workspace-select"
  />
</template>

<style scoped>
.workspace-select {
  max-width: 260px;
}
</style>
