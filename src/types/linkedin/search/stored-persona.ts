import type { PersonaFilter } from '@/types/linkedin/search/salesApiPersonas';

/** What LinkedIn said about a persona at one company. */
export interface PersonaCompanyInsight {
  leadCount: number;
  /** Place in LinkedIn's list of personas for the company. */
  position: number;
  updatedAt: number;
}

export interface StoredPersona {
  /** The id used in PERSONA search filters, which is also a search session's `personaId`. */
  id: string;
  name: string;
  filters: PersonaFilter[];
  insightsByCompany: Record<string, PersonaCompanyInsight>;
  updatedAt: number;
}
