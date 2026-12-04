<script setup lang="ts">
import { useCrmTags } from '@/composables/crm/useCrmTags';

const { records: tags, loading, error, refetch } = useCrmTags();
</script>

<template>
  <v-card title="Tags" rounded="xl" elevation="0" border>
    <v-alert v-if="error" type="error" variant="tonal" class="ma-4">
      Could not load tags: {{ error.message }}
      <v-btn size="small" variant="text" @click="refetch()">Retry</v-btn>
    </v-alert>
    <v-skeleton-loader v-else-if="loading" type="list-item, list-item, list-item" />
    <v-list v-else-if="tags.length" lines="two">
      <v-list-item
        v-for="tag in tags"
        :key="tag.id"
        :title="tag.name"
        :subtitle="`${tag.peopleCount} people · ${tag.companiesCount} companies · ${tag.dealsCount} deals`"
      >
        <template #append>
          <v-chip size="small" variant="tonal">
            {{ tag.peopleCount + tag.companiesCount + tag.dealsCount }}
          </v-chip>
        </template>
      </v-list-item>
    </v-list>
    <v-card-text v-else class="text-medium-emphasis">
      No tags yet. Tags appear here as they are applied to CRM records.
    </v-card-text>
  </v-card>
</template>
