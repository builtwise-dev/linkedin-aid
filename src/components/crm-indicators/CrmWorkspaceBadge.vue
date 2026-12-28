<script setup lang="ts">
import { computed } from 'vue';
import { Avatar, Style } from '@dicebear/core';
import identicon from '@dicebear/styles/identicon.json' with { type: 'json' };
import type { CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';

const props = defineProps<{
  workspace: Pick<CrmWorkspace, 'id' | 'name'>;
}>();

const identiconStyle = new Style(identicon);
const avatar = computed(() =>
  new Avatar(identiconStyle, { seed: props.workspace.id }).toDataUri(),
);
</script>

<template>
  <span class="workspace-badge" :title="`CRM workspace: ${workspace.name}`">
    <img :src="avatar" alt="" />
    <span class="workspace-name">{{ workspace.name }}</span>
  </span>
</template>

<style scoped>
.workspace-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 220px;
  padding: 2px 8px 2px 4px;
  border: 1px solid #dddddd;
  border-radius: 24px;
  background-color: #f9f9f9;
  font-size: 0.75rem;
  font-weight: 500;
}

.workspace-badge img {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border-radius: 50%;
}

.workspace-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
