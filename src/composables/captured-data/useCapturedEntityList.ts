import { computed, ref, watch, type Ref } from 'vue';

const PAGE_SIZE = 50;

/** Paging and selection for a list of captured entities. */
export const useCapturedEntityList = <T extends { readonly entityUrn: string }>(
  entities: Readonly<Ref<readonly T[]>>,
  searchQuery: Readonly<Ref<string>>,
) => {
  // Pagination
  const page = ref(1);
  const pageCount = computed(() => Math.ceil(entities.value.length / PAGE_SIZE));

  const paginatedEntities = computed(() => {
    const start = (page.value - 1) * PAGE_SIZE;
    return entities.value.slice(start, start + PAGE_SIZE);
  });

  watch(pageCount, (count) => {
    page.value = Math.min(page.value, Math.max(1, count));
  });

  watch(searchQuery, () => {
    page.value = 1;
  });

  // Selection
  const selectedUrns = ref(new Set<string>());

  const toggleSelection = (urn: string, selected: boolean) => {
    const next = new Set(selectedUrns.value);
    if (selected) {
      next.add(urn);
    } else {
      next.delete(urn);
    }
    selectedUrns.value = next;
  };

  const clearSelection = () => {
    selectedUrns.value = new Set();
  };

  const allSelected = computed({
    get: () =>
      entities.value.length > 0 &&
      entities.value.every(({ entityUrn }) => selectedUrns.value.has(entityUrn)),
    set: (selected) => {
      const next = new Set(selectedUrns.value);
      entities.value.forEach(({ entityUrn }) => {
        if (selected) {
          next.add(entityUrn);
        } else {
          next.delete(entityUrn);
        }
      });
      selectedUrns.value = next;
    },
  });

  return {
    page,
    pageCount,
    paginatedEntities,
    selectedUrns,
    toggleSelection,
    clearSelection,
    allSelected,
  };
};
