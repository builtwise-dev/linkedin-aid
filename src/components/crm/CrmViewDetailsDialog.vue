<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CrmEmojiPicker from './CrmEmojiPicker.vue';

export interface CrmViewDetails {
  name: string;
  icon: string | null;
}

const props = withDefaults(
  defineProps<{
    /** `create` names a new view; `edit` changes an existing one. */
    mode?: 'create' | 'edit';
    /** The view's current name and emoji, filled in each time the dialog opens. */
    name?: string;
    icon?: string | null;
    loading?: boolean;
  }>(),
  {
    mode: 'edit',
    name: '',
    icon: null,
    loading: false,
  },
);

const emit = defineEmits<{
  submit: [details: CrmViewDetails];
}>();

const open = defineModel<boolean>('open', { required: true });

const draftName = ref('');

const draftIcon = ref<string | null>(null);

const iconPickerOpen = ref(false);

const title = computed(() => (props.mode === 'edit' ? 'Edit view' : 'Save as new view'));

const canSubmit = computed(() => Boolean(draftName.value.trim()) && !props.loading);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;

    draftName.value = props.name;
    draftIcon.value = props.icon;
    iconPickerOpen.value = false;
  },
  { immediate: true },
);

function chooseIcon(icon: string | null) {
  draftIcon.value = icon;
  iconPickerOpen.value = false;
}

function submit() {
  if (!canSubmit.value) return;

  emit('submit', { name: draftName.value.trim(), icon: draftIcon.value });
}
</script>

<template>
  <v-dialog v-model="open" max-width="420">
    <v-card :title="title">
      <v-card-text class="d-flex align-center ga-3">
        <v-menu v-model="iconPickerOpen" location="bottom start" :close-on-content-click="false">
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              variant="tonal"
              size="48"
              rounded="lg"
              class="icon-button"
              :aria-label="draftIcon ? 'Change emoji' : 'Choose an emoji'"
              :title="draftIcon ? 'Change emoji' : 'Choose an emoji'"
            >
              <span v-if="draftIcon" class="icon-button__emoji">{{ draftIcon }}</span>

              <v-icon v-else icon="mdi-emoticon-plus-outline" />
            </v-btn>
          </template>

          <CrmEmojiPicker :emoji="draftIcon" clear-label="No emoji" @select="chooseIcon" />
        </v-menu>

        <v-text-field
          v-model="draftName"
          label="View name"
          variant="outlined"
          density="comfortable"
          autofocus
          hide-details
          @keydown.enter="submit"
        />
      </v-card-text>

      <v-card-actions>
        <v-spacer />

        <v-btn variant="text" class="text-none" @click="open = false">Cancel</v-btn>

        <v-btn
          color="primary"
          variant="flat"
          class="text-none"
          :disabled="!draftName.trim()"
          :loading="loading"
          @click="submit"
        >
          {{ mode === 'edit' ? 'Save' : 'Save view' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.icon-button {
  min-width: 0;
}

.icon-button__emoji {
  font-size: 24px;
  line-height: 1;
}
</style>
