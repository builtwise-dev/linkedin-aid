<script setup lang="ts">
import AccountMenu from '@/components/common/layout/AccountMenu.vue';
</script>

<template>
  <AccountMenu location="end" list-min-width="250">
    <template #activator="{ props, user }">
      <v-list-item v-bind="props" rounded="lg">
        <template #prepend>
          <v-avatar size="32" color="primary" variant="tonal">
            <v-img v-if="user.photoURL" :src="user.photoURL" :alt="user.displayName || 'User'" />
            <span v-else class="text-caption">
              {{ (user.displayName || user.email || 'U').slice(0, 1).toUpperCase() }}
            </span>
          </v-avatar>
        </template>
        <v-list-item-title>{{ user.displayName || 'Your workspace' }}</v-list-item-title>
        <v-list-item-subtitle>{{ user.email }}</v-list-item-subtitle>
      </v-list-item>
    </template>

    <template #list-prepend>
      <v-list-item
        prepend-icon="mdi-cog-outline"
        append-icon="mdi-open-in-new"
        title="Extension settings"
        href="settings.html"
      />
      <v-divider class="mt-1" />
    </template>
  </AccountMenu>
</template>
