<script setup lang="ts">
import { computed } from 'vue';

/**
 * Placeholder shaped like the part of an object view it stands in for, so the page keeps its
 * layout while the saved views and records load. Bones are Vuetify skeleton loaders hidden from
 * assistive technology; only a skeleton given a label announces the loading, once.
 */
const props = withDefaults(
  defineProps<{
    variant: 'view-selector' | 'toolbar' | 'table' | 'board';
    /** What is loading, such as "deals"; when set, the skeleton announces it. */
    label?: string;
    /** Table: field columns after the name column. */
    columns?: number;
  }>(),
  {
    label: '',
    columns: 5,
  },
);

const TABLE_ROWS = 8;

// Bones vary in width so the placeholder reads as data rather than a grid of equal bars.
const CELL_WIDTHS = ['72%', '48%', '60%', '84%', '40%', '66%'];

// Cards per board column, uneven like a real pipeline.
const BOARD_COLUMNS = [3, 2, 4, 1];

const fieldColumns = computed(() => Math.min(Math.max(props.columns, 2), 6));

function cellWidth(row: number, column: number) {
  return CELL_WIDTHS[(row * 3 + column) % CELL_WIDTHS.length];
}
</script>

<template>
  <div
    class="view-skeleton"
    :class="`view-skeleton--${variant}`"
    :role="label ? 'status' : undefined"
  >
    <span v-if="label" class="d-sr-only">Loading {{ label }}…</span>

    <div aria-hidden="true" class="view-skeleton__bones">
      <v-skeleton-loader
        v-if="variant === 'view-selector'"
        type="ossein"
        width="132"
        height="36"
        class="rounded"
      />

      <div v-else-if="variant === 'toolbar'" class="d-flex align-center ga-1 px-3 py-2 toolbar">
        <v-skeleton-loader
          v-for="width in [72, 68, 84]"
          :key="width"
          type="ossein"
          :width="width"
          height="32"
          class="rounded mx-1"
        />

        <v-divider vertical class="mx-2 my-1" />

        <v-skeleton-loader type="ossein" width="72" height="32" class="rounded" />

        <v-spacer />

        <v-skeleton-loader type="ossein" height="40" class="rounded search" />
      </div>

      <div v-else-if="variant === 'table'" class="table">
        <div class="table__row table__row--header">
          <div class="table__cell table__cell--select">
            <v-skeleton-loader type="ossein" width="18" height="18" class="rounded-sm" />
          </div>

          <div class="table__cell table__cell--name">
            <v-skeleton-loader type="ossein" width="56" height="12" class="rounded-pill" />
          </div>

          <div v-for="column in fieldColumns" :key="column" class="table__cell">
            <v-skeleton-loader
              type="ossein"
              :width="`${40 + ((column * 13) % 30)}%`"
              height="12"
              class="rounded-pill"
            />
          </div>
        </div>

        <div v-for="row in TABLE_ROWS" :key="row" class="table__row">
          <div class="table__cell table__cell--select">
            <v-skeleton-loader type="ossein" width="18" height="18" class="rounded-sm" />
          </div>

          <div class="table__cell table__cell--name ga-3">
            <v-skeleton-loader type="ossein" width="32" height="32" class="rounded-circle" />

            <div class="d-flex flex-column ga-2 flex-grow-1">
              <v-skeleton-loader
                type="ossein"
                :width="cellWidth(row, 0)"
                height="12"
                class="rounded-pill"
              />

              <v-skeleton-loader
                type="ossein"
                :width="cellWidth(row, 2)"
                height="10"
                class="rounded-pill subtle"
              />
            </div>
          </div>

          <div v-for="column in fieldColumns" :key="column" class="table__cell">
            <v-skeleton-loader
              type="ossein"
              :width="cellWidth(row, column)"
              height="12"
              class="rounded-pill"
            />
          </div>
        </div>
      </div>

      <div v-else class="board">
        <section v-for="(cards, index) in BOARD_COLUMNS" :key="index" class="board__column">
          <header class="d-flex align-center justify-space-between ga-2 pa-3">
            <v-skeleton-loader
              type="ossein"
              :width="`${50 + ((index * 17) % 30)}%`"
              height="14"
              class="rounded-pill"
            />

            <v-skeleton-loader type="ossein" width="24" height="18" class="rounded-pill" />
          </header>

          <div class="board__cards">
            <div v-for="card in cards" :key="card" class="board__card">
              <v-skeleton-loader
                type="ossein"
                :width="cellWidth(card, index)"
                height="14"
                class="rounded-pill"
              />

              <v-skeleton-loader
                type="ossein"
                :width="cellWidth(card + 1, index)"
                height="10"
                class="rounded-pill subtle"
              />

              <v-skeleton-loader
                type="ossein"
                :width="cellWidth(card + 2, index)"
                height="10"
                class="rounded-pill subtle"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.view-skeleton--table,
.view-skeleton--board {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

/* Board columns fill the card's height, like the real board. */
.view-skeleton--board .view-skeleton__bones {
  height: 100%;
}

/* Bones sit on tinted surfaces too, so the loader's own surface background stays out. */
.view-skeleton :deep(.v-skeleton-loader) {
  background: transparent;
}

.subtle {
  opacity: 0.6;
}

@media (prefers-reduced-motion: reduce) {
  .view-skeleton :deep(.v-skeleton-loader__bone::after) {
    animation: none;
  }
}

/* Toolbar: same height as the real one, so nothing shifts when it appears. */
.toolbar {
  min-height: 56px;
}

.search {
  flex: 0 1 260px;
  min-width: 200px;
}

/* Table: mirrors the compact data table, with its header tint and gridlines. */
.table__row {
  display: flex;
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.table__row--header {
  background: rgb(var(--v-theme-surface-light));
}

.table__cell {
  display: flex;
  flex: 1 1 160px;
  align-items: center;
  min-width: 120px;
  min-height: 52px;
  padding: 0 16px;
  border-right: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.table__row--header .table__cell {
  min-height: 40px;
}

.table__cell:last-child {
  border-right: 0;
}

.table__cell--select {
  flex: 0 0 48px;
  min-width: 48px;
  justify-content: center;
  padding: 0;
}

.table__cell--name {
  flex: 0 0 280px;
}

/* Board: mirrors the board columns and cards. */
.board {
  display: flex;
  gap: 12px;
  height: 100%;
  padding: 12px;
}

.board__column {
  display: flex;
  flex: 0 0 280px;
  flex-direction: column;
  min-height: 300px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
  background: rgba(var(--v-theme-surface-light), 0.55);
}

.board__cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 10px 10px;
}

.board__card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
}
</style>
