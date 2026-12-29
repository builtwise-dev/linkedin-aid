import { useDataStore } from '@/store/data-store';
import { getPersonaNameFromSearch } from '@/helpers/search-session-helper';
import { normalizePersonaSearchId } from '@/helpers/urn';
import type { OptionalDeepReadonly } from '@/types/common';
import type { SearchSession } from '@/types/linkedin/search/search';

export function usePersonas() {
  const { personasMap } = useDataStore();

  /** The personas LinkedIn lists for a company, in its order. */
  const getPersonasByCompany = (companyUrn: string) =>
    Object.values(personasMap.value)
      .flatMap(({ id, name, insightsByCompany }) => {
        const insight = insightsByCompany[companyUrn];
        return insight ? [{ id, name, ...insight }] : [];
      })
      .sort((a, b) => a.position - b.position);

  /** Prefers the stored persona, as its name follows renames on LinkedIn. */
  const getPersonaName = (
    searchSession: OptionalDeepReadonly<SearchSession>,
  ): string | undefined => {
    const { personaId } = searchSession;
    if (!personaId) return undefined;

    return (
      personasMap.value[normalizePersonaSearchId(personaId)]?.name ??
      getPersonaNameFromSearch(searchSession)
    );
  };

  return {
    getPersonasByCompany,
    getPersonaName,
  };
}
