<script setup lang="ts">
import CrmWorkspaceAvatar from '@/components/crm/CrmWorkspaceAvatar.vue';
import { useCrmSettingsWorkspace } from '@/composables/crm/useCrmSettingsWorkspace';
import type { CrmWorkspace } from '@/composables/crm/useCrmWorkspaces';

/** The workspace whose pages the settings navigation shows. */
defineProps<{ workspace?: CrmWorkspace }>();

const { workspaces, selectWorkspace } = useCrmSettingsWorkspace();

const formatRole = (role: string) => role.charAt(0).toUpperCase() + role.slice(1);
</script>

<template>
  <v-menu location="end" :disabled="workspaces.length < 2">
    <template #activator="{ props }">
      <v-list-item
        v-bind="props"
        :title="workspace?.name ?? 'Loading workspaces…'"
        :subtitle="workspace ? formatRole(workspace.role) : undefined"
        :append-icon="workspaces.length > 1 ? 'mdi-unfold-more-horizontal' : undefined"
        rounded="lg"
        height="50"
        border
        aria-label="Switch workspace"
      >
        <template #prepend>
          <CrmWorkspaceAvatar
            v-if="workspace"
            :seed="workspace.id"
            :name="workspace.name"
            :size="32"
          />

          <v-avatar v-else color="primary" variant="tonal" size="32">
            <v-progress-circular indeterminate size="16" width="2" />
          </v-avatar>
        </template>
      </v-list-item>
    </template>

    <v-list nav density="comfortable" min-width="248">
      <v-list-subheader>Switch workspace</v-list-subheader>

      <v-list-item
        v-for="item in workspaces"
        :key="item.id"
        :title="item.name"
        :subtitle="formatRole(item.role)"
        :active="item.id === workspace?.id"
        rounded="lg"
        color="primary"
        @click="selectWorkspace(item.id)"
      >
        <template #prepend>
          <CrmWorkspaceAvatar :seed="item.id" :name="item.name" :size="28" />
        </template>

        <template v-if="item.id === workspace?.id" #append>
          <v-icon icon="mdi-check" size="18" />
        </template>
      </v-list-item>
    </v-list>
  </v-menu>
</template>
