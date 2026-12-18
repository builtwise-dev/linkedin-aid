<script setup lang="ts">
import { computed, ref } from 'vue';
import { CRM_EMOJI_OPTIONS, type CrmEmojiOption } from '@/constants/crm-emojis';

const props = withDefaults(
  defineProps<{
    /** The emoji chosen now, if any. */
    emoji?: string | null;
    /** Label of the button that removes the emoji. */
    clearLabel?: string;
  }>(),
  {
    emoji: null,
    clearLabel: 'Remove emoji',
  },
);

const emit = defineEmits<{
  select: [emoji: string | null];
}>();

// The clearable search field sets this to null when cleared.
const search = ref<string | null>('');

const searchTerm = computed(() => search.value?.trim() ?? '');

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** An emoji typed or pasted into the search field, such as one from the system emoji keyboard. */
const typedEmoji = computed(() => {
  const term = searchTerm.value;
  const [first, second] = graphemes.segment(term);

  if (!first || second) return null;

  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(term) ? term : null;
});

const options = computed<CrmEmojiOption[]>(() => {
  const term = searchTerm.value.toLocaleLowerCase();
  if (!term) return CRM_EMOJI_OPTIONS;

  const matches = CRM_EMOJI_OPTIONS.filter(
    (option) =>
      option.emoji === term ||
      option.name.toLocaleLowerCase().includes(term) ||
      option.keywords?.includes(term),
  );

  const typed = typedEmoji.value;
  if (typed && !matches.some((option) => option.emoji === typed)) {
    return [{ emoji: typed, name: 'Typed emoji' }, ...matches];
  }

  return matches;
});

function select(emoji: string | null) {
  emit('select', emoji);
  search.value = '';
}
</script>

<template>
  <v-card width="304">
    <v-card-text class="pb-2">
      <v-text-field
        v-model="search"
        placeholder="Search, or type any emoji"
        prepend-inner-icon="mdi-magnify"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        autofocus
        @keydown.enter="options[0] && select(options[0].emoji)"
      />
    </v-card-text>

    <div v-if="options.length" class="emoji-grid px-3 pb-3" role="listbox" aria-label="Emoji">
      <v-btn
        v-for="option in options"
        :key="option.emoji"
        variant="text"
        size="36"
        rounded="lg"
        role="option"
        :active="option.emoji === props.emoji"
        :aria-selected="option.emoji === props.emoji"
        :aria-label="option.name"
        :title="option.name"
        color="primary"
        class="emoji-option"
        @click="select(option.emoji)"
      >
        {{ option.emoji }}
      </v-btn>
    </div>

    <v-card-text v-else class="pt-0 text-body-medium text-medium-emphasis">
      No emoji match. Type or paste any emoji to use it.
    </v-card-text>

    <template v-if="props.emoji">
      <v-divider />

      <v-card-actions>
        <v-btn
          variant="text"
          class="text-none"
          prepend-icon="mdi-emoticon-remove-outline"
          @click="select(null)"
        >
          {{ clearLabel }}
        </v-btn>
      </v-card-actions>
    </template>
  </v-card>
</template>

<style scoped>
.emoji-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, 36px);
  justify-content: space-between;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
}

.emoji-option {
  min-width: 0;
  font-size: 20px;
  line-height: 1;
}
</style>
