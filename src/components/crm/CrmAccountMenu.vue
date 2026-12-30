<script setup lang="ts">
import AccountMenu from '@/components/common/layout/AccountMenu.vue';
</script>

<template>
  <AccountMenu>
    <template #activator="{ props, user }">
      <slot name="activator" :props="props" :user="user"></slot>
    </template>

    <template #list-prepend>
      <v-list-item
        prepend-icon="mdi-cog-outline"
        title="Settings"
        :to="{ name: 'crm-settings-general' }"
      />
      <v-divider class="mt-1" />
    </template>
  </AccountMenu>
</template>
