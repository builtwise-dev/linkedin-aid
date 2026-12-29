import Dexie, { type EntityTable } from 'dexie';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import type { SearchSession } from '@/types/linkedin/search/search';
import type { StoredPersona } from '@/types/linkedin/search/stored-persona';
import type { LeadPositionRelation } from '@/types/linkedin/lead/lead-position-relation';

export interface AppDatabase extends Dexie {
  leads: EntityTable<Lead, 'entityUrn'>;
  companies: EntityTable<Company, 'entityUrn'>;
  searchSessions: EntityTable<SearchSession, 'id'>;
  personas: EntityTable<StoredPersona, 'id'>;
  leadPositionRelations: EntityTable<LeadPositionRelation, 'leadUrn'>;
}

const db = new Dexie('LinkedinAidDatabase') as AppDatabase;

db.version(5).stores({
  leads: 'entityUrn, updatedAt',
  companies: 'entityUrn, updatedAt',
  searchSessions: 'id, updatedAt, companyUrn',
  leadPositionRelations: 'leadUrn, updatedAt',
});

db.version(6).stores({
  personas: 'id, updatedAt',
});

export { db };
