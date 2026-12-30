import { computed, ref, watch, type Ref } from 'vue';

const PAGE_SIZE = 50;

/** Paging and selection for a list of captured entities. */
export const useCapturedEntityList = <T>(
  entities: Readonly<Ref<readonly T[]>>,
  searchQuery: Readonly<Ref<string>>,
  getId: (entity: T) => string,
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
  const selectedIds = ref(new Set<string>());

  const toggleSelection = (id: string, selected: boolean) => {
    const next = new Set(selectedIds.value);
    if (selected) {
      next.add(id);
    } else {
      next.delete(id);
    }
    selectedIds.value = next;
  };

  const clearSelection = () => {
    selectedIds.value = new Set();
  };

  const allSelected = computed({
    get: () =>
      entities.value.length > 0 &&
      entities.value.every((entity) => selectedIds.value.has(getId(entity))),
    set: (selected) => {
      const next = new Set(selectedIds.value);
      entities.value.forEach((entity) => {
        if (selected) {
          next.add(getId(entity));
        } else {
          next.delete(getId(entity));
        }
      });
      selectedIds.value = next;
    },
  });

  return {
    page,
    pageCount,
    paginatedEntities,
    selectedIds,
    toggleSelection,
    clearSelection,
    allSelected,
  };
};
