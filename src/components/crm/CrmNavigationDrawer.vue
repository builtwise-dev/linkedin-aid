<script setup lang="ts">
const emit = defineEmits<{ openCommandPalette: [] }>();

const navigation = [
  {
    groupName: 'Workspace',
    items: [
      { title: 'Home', icon: 'mdi-home-outline', to: { name: 'crm-home' }, exact: true },
      { title: 'Calendar', icon: 'mdi-calendar-month-outline', to: { name: 'crm-calendar' } },
      { title: 'Tasks', icon: 'mdi-check-circle-outline', to: { name: 'crm-tasks' } },
      { title: 'Actions', icon: 'mdi-lightning-bolt-outline', to: { name: 'crm-actions' } },
    ],
  },
  {
    groupName: 'Engage',
    items: [
      { title: 'Messaging', icon: 'mdi-message-outline', to: { name: 'crm-messaging' } },
      { title: 'Sequences', icon: 'mdi-format-list-numbered', to: { name: 'crm-sequences' } },
      { title: 'Workflows', icon: 'mdi-graph-outline', to: { name: 'crm-workflows' } },
      { title: 'Activity', icon: 'mdi-timeline-text-outline', to: { name: 'crm-activity' } },
    ],
  },
  {
    groupName: 'Data',
    items: [
      { title: 'People', icon: 'mdi-account-multiple-outline', to: { name: 'crm-people' } },
      { title: 'Companies', icon: 'mdi-domain', to: { name: 'crm-companies' } },
      { title: 'Deals', icon: 'mdi-handshake-outline', to: { name: 'crm-deals' } },
      { title: 'Organize', icon: 'mdi-tag-multiple-outline', to: { name: 'crm-organize' } },
    ],
  },
];
</script>

<template>
  <v-navigation-drawer width="264" color="surface">
    <template #prepend>
      <v-list-item class="px-6 py-4">
        <template #prepend>
          <v-avatar color="primary" rounded="lg" size="40">
            <v-icon icon="mdi-linkedin" color="white" />
          </v-avatar>
        </template>
        <v-list-item-title class="text-subtitle-1 font-weight-bold">LinkedIn AID</v-list-item-title>
        <v-list-item-subtitle>CRM workspace</v-list-item-subtitle>
      </v-list-item>
      <div class="px-3 pb-2">
        <v-btn
          block
          prepend-icon="mdi-magnify"
          :variant="$vuetify.theme.current.dark ? 'tonal' : undefined"
          class="justify-space-between"
          @click="emit('openCommandPalette')"
        >
          Search CRM
          <template #append>
            <v-hotkey keys="cmd+k" display-mode="icon" platform="auto" />
          </template>
        </v-btn>
      </div>
      <v-divider />
    </template>

    <v-list v-for="group in navigation" :key="group.groupName" nav>
      <v-list-subheader>{{ group.groupName }}</v-list-subheader>
      <v-list-item
        v-for="item in group.items"
        :key="item.to.name"
        :to="item.to"
        :exact="item.exact"
        :prepend-icon="item.icon"
        :title="item.title"
        :lines="false"
        density="comfortable"
        color="primary"
      />
    </v-list>

    <template #append>
      <v-divider />
      <v-list nav>
        <v-list-item
          :to="{ name: 'crm-settings-general' }"
          prepend-icon="mdi-cog-outline"
          append-icon="mdi-arrow-top-right"
          title="CRM settings"
        />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>
