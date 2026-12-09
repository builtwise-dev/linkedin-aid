<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { usePopupConfirm } from '../composables/usePopupConfirm';

const {
  popupConfirmationState: state,
  runPopupConfirmation,
  closePopupConfirmation,
} = usePopupConfirm();

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && !state.pending) closePopupConfirmation(false);
};

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    v-if="state.open"
    class="popup-confirm-overlay"
    role="presentation"
    @click.self="!state.pending && closePopupConfirmation(false)"
    @keydown="onKeydown"
  >
    <section
      class="popup-confirm-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="popup-confirm-title"
      aria-describedby="popup-confirm-message"
      tabindex="-1"
    >
      <h2 id="popup-confirm-title">{{ state.title }}</h2>
      <p id="popup-confirm-message">{{ state.message }}</p>
      <div class="popup-confirm-actions">
        <button
          class="popup-confirm-button"
          :disabled="state.pending"
          @click="closePopupConfirmation(false)"
        >
          {{ state.cancelText }}
        </button>
        <button
          class="popup-confirm-button popup-confirm-button-primary"
          :class="{ 'is-destructive': state.destructive }"
          :disabled="state.pending"
          :aria-busy="state.pending"
          @click="runPopupConfirmation"
        >
          <span v-if="state.pending" class="popup-confirm-spinner" aria-hidden="true"></span>
          {{ state.pending ? 'Working…' : state.confirmText }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.popup-confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(15 23 42 / 45%);
}

.popup-confirm-dialog {
  width: 100%;
  max-width: 400px;
  padding: 20px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 16px 40px rgb(15 23 42 / 20%);
}

h2 {
  margin: 0;
  color: #1e293b;
  font-size: 18px;
  line-height: 1.4;
}

p {
  margin: 10px 0 20px;
  color: #475569;
  font-size: 14px;
}

.popup-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.popup-confirm-button {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #334155;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}

.popup-confirm-button-primary {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.popup-confirm-button-primary.is-destructive {
  border-color: #dc2626;
  background: #dc2626;
}

.popup-confirm-button:disabled {
  cursor: default;
  opacity: 0.72;
}

.popup-confirm-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  margin-right: 6px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: popup-confirm-spin 0.7s linear infinite;
  vertical-align: -2px;
}

@keyframes popup-confirm-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
