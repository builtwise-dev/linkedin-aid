import { db } from '@/db/schema';
import { getPersonaSearchIdFromUrn, normalizePersonaSearchId } from '@/helpers/urn';
import type { Persona } from '@/types/linkedin/search/salesApiPersonas';
import type { StoredPersona } from '@/types/linkedin/search/stored-persona';

export class PersonaService {
  /** Saves the personas LinkedIn listed, in general or with their lead counts at one company. */
  async savePersonas(personas: Persona[], companyUrn?: string): Promise<void> {
    const now = Date.now();

    await db.transaction('rw', db.personas, async () => {
      const stored = new Map((await db.personas.toArray()).map((persona) => [persona.id, persona]));
      const changed = new Map<string, StoredPersona>();

      // The new list replaces the company's previous one, so personas missing from it are dropped.
      if (companyUrn) {
        stored.forEach((persona) => {
          if (!persona.insightsByCompany[companyUrn]) return;

          delete persona.insightsByCompany[companyUrn];
          changed.set(persona.id, persona);
        });
      }

      personas.forEach((persona, position) => {
        const id = this.getPersonaId(persona);
        if (!id) return;

        const insightsByCompany = stored.get(id)?.insightsByCompany ?? {};

        if (companyUrn) {
          insightsByCompany[companyUrn] = {
            leadCount: persona.personaLeadInsight?.count ?? 0,
            position,
            updatedAt: now,
          };
        }

        changed.set(id, {
          id,
          name: persona.personaName,
          filters: persona.personaFilters ?? [],
          insightsByCompany,
          updatedAt: now,
        });
      });

      await db.personas.bulkPut([...changed.values()]);
    });
  }

  /**
   * Removes personas and company lead counts older than the threshold. A persona stays while a
   * stored search session uses it, as the session has only its id. Returns the removed count.
   */
  async cleanupOldPersonas(threshold: number): Promise<number> {
    return db.transaction('rw', db.personas, db.searchSessions, async () => {
      const usedIds = new Set<string>();
      await db.searchSessions.each(({ personaId }) => {
        if (personaId) usedIds.add(normalizePersonaSearchId(personaId));
      });

      const expiredIds: string[] = [];
      const trimmed: StoredPersona[] = [];

      (await db.personas.toArray()).forEach((persona) => {
        if (persona.updatedAt < threshold && !usedIds.has(persona.id)) {
          expiredIds.push(persona.id);
          return;
        }

        const insights = Object.entries(persona.insightsByCompany);
        const freshInsights = insights.filter(([, { updatedAt }]) => updatedAt >= threshold);

        if (freshInsights.length < insights.length) {
          trimmed.push({ ...persona, insightsByCompany: Object.fromEntries(freshInsights) });
        }
      });

      await db.personas.bulkDelete(expiredIds);
      await db.personas.bulkPut(trimmed);

      return expiredIds.length;
    });
  }

  private getPersonaId(persona: Persona): string | null {
    try {
      return getPersonaSearchIdFromUrn(persona.personaUrn);
    } catch {
      console.error('Failed to parse persona URN', persona.personaUrn);
      return null;
    }
  }
}

export const personaService = new PersonaService();
