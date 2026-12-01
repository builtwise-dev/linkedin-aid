<script setup lang="ts">
import { computed } from 'vue';
import { Avatar, Style } from '@dicebear/core';
import identicon from '@dicebear/styles/identicon.json' with { type: 'json' };

const props = defineProps<{
  seed: string;
  name: string;
  size?: number;
  tile?: boolean;
}>();

const identiconStyle = new Style(identicon);
const avatar = computed(() => new Avatar(identiconStyle, { seed: props.seed }).toDataUri());
</script>

<template>
  <v-avatar :size="size ?? 36" :tile="tile" color="primary" variant="tonal">
    <v-img :src="avatar" :alt="`${name} avatar`" cover />
  </v-avatar>
</template>
