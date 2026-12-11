<script setup lang="ts">
defineProps<{ creating: boolean }>();

const name = defineModel<string>('name', { required: true });
const emit = defineEmits<{ create: [name: string] }>();

function create() {
  const value = name.value.trim();
  if (value) emit('create', value);
}
</script>

<template>
  <v-form class="d-flex align-center ga-2" @submit.prevent="create">
    <v-text-field
      v-model="name"
      label="New group"
      density="compact"
      variant="outlined"
      hide-details
    />

    <v-btn type="submit" variant="tonal" :loading="creating" :disabled="!name.trim()">
      Add group
    </v-btn>
  </v-form>
</template>
