import { computed, type WritableComputedRef } from 'vue';

type Flags = Record<string, unknown>;

/**
 * Exposes boolean flags (`{ fullName: true, headline: false }`) as the array of enabled keys, so
 * an object of flags can drive a `v-checkbox-group`. Only `keys` are read and written; other
 * properties of the object are left as they are. `source` is a getter so the flags object can be
 * replaced (for example when settings load from storage).
 */
export function useFlagSelection<T extends Flags>(
  source: () => T,
  keys: readonly (keyof T & string)[],
): WritableComputedRef<string[]> {
  return computed({
    get: () => keys.filter((key) => source()[key] === true),
    set: (selected) => {
      const flags = source() as Flags;

      for (const key of keys) flags[key] = selected.includes(key);
    },
  });
}
