import type { SaveCrmCompanyInput, SavedCrmCompany } from '@/composables/crm/useCrmCompanies';
import type { SaveCrmPersonInput, SavedCrmPerson } from '@/composables/crm/useCrmPeople';
import { getCompanyChanges, getPersonChanges, type CrmChange } from '@/helpers/crm-changes-helper';
import { buildSaveCompanyInput } from '@/helpers/crm-company-input-helper';
import {
  buildSavePersonInput,
  getLeadPersonIds,
  type LeadPositionContext,
} from '@/helpers/crm-person-helper';
import { selectCompanyChanges, selectPersonChanges } from '@/helpers/crm-update-helper';
import type { OptionalDeepReadonly } from '@/types/common';
import type { ConnectionRequest } from '@/types/connection-request/connection-request';
import type { CrmCompany, CrmPerson } from '@/types/crm/data';
import type { Company } from '@/types/linkedin/company/company';
import type { Lead } from '@/types/linkedin/lead/lead';

/** Dismissed changes per CRM record ID. */
export type DismissedChanges = Readonly<Record<string, readonly string[]>>;

/** Important changes that captured LinkedIn data would make to a CRM record. */
export interface CrmRecordSuggestion<Input> {
  recordId: string;
  name: string;
  imageUrl?: string | null;
  /** The changes worth a notification. */
  changes: CrmChange[];
  /** Those of them that the member dismissed. */
  dismissedChanges: CrmChange[];
  /** Every difference, for a full comparison. */
  allChanges: CrmChange[];
  capturedAt: number;
  /** The CRM record was changed after the capture, so its values may be the newer ones. */
  isRecordNewer: boolean;
  /** The save that makes only the given changes. */
  createInput: (changeKeys: readonly string[]) => Input;
}

/** Tells a change from a later one of the same value. */
export const changeSignature = ({ key, to }: CrmChange) => `${key}=${to}`;

/** What is worth a notification. Values are never removed without a look at the full comparison. */
const isNotable = ({ important, kept, to }: CrmChange) => important && !kept && !!to;

function splitDismissed(notable: CrmChange[], dismissed: readonly string[] = []) {
  const isDismissed = (change: CrmChange) => dismissed.includes(changeSignature(change));
  return {
    changes: notable.filter((change) => !isDismissed(change)),
    dismissedChanges: notable.filter(isDismissed),
  };
}

const isNewer = (updatedAt: string, capturedAt: number) => Date.parse(updatedAt) > capturedAt;

const byCapture = (a: { capturedAt: number }, b: { capturedAt: number }) =>
  b.capturedAt - a.capturedAt;

/** Images are only loaded with the lists. */
type ComparedPerson = SavedCrmPerson & Partial<Pick<CrmPerson, 'profileImageUrl'>>;
type ComparedCompany = SavedCrmCompany & Partial<Pick<CrmCompany, 'logoUrl'>>;

export function getPersonSuggestions(
  people: readonly ComparedPerson[],
  leads: readonly OptionalDeepReadonly<Lead>[],
  context: LeadPositionContext,
  connectionRequests: OptionalDeepReadonly<ConnectionRequest[]>,
  dismissed: DismissedChanges,
): CrmRecordSuggestion<SaveCrmPersonInput>[] {
  const byMemberId = new Map(people.map((person) => [person.linkedinMemberId, person]));
  const bySalesNavigatorId = new Map(people.map((person) => [person.salesNavigatorId, person]));
  const requestedMemberIds = new Set(connectionRequests.map(({ memberId }) => memberId));

  // LinkedIn may show one person under several URNs; the last capture counts.
  const latestLeads = new Map<
    string,
    { person: ComparedPerson; lead: OptionalDeepReadonly<Lead> }
  >();
  for (const lead of leads) {
    const { linkedinMemberId, salesNavigatorId } = getLeadPersonIds(lead);
    const person =
      (linkedinMemberId && byMemberId.get(linkedinMemberId)) ||
      (salesNavigatorId && bySalesNavigatorId.get(salesNavigatorId));
    if (!person) continue;

    const known = latestLeads.get(person.id);
    if (!known || known.lead.updatedAt < lead.updatedAt)
      latestLeads.set(person.id, { person, lead });
  }

  return [...latestLeads.values()]
    .flatMap(({ person, lead }) => {
      const input = buildSavePersonInput(lead, context);
      if (!input) return [];

      // Captured connection requests have updates of their own.
      const memberId = person.linkedinMemberId ?? input.linkedinMemberId;
      const hasRequest = !!memberId && requestedMemberIds.has(memberId);
      const allChanges = getPersonChanges(person, input);
      const notable = allChanges.filter(
        (change) => isNotable(change) && (change.key !== 'connectionStatus' || !hasRequest),
      );
      if (!notable.length) return [];

      return [
        {
          recordId: person.id,
          name: [person.firstName, person.lastName].filter(Boolean).join(' ') || 'LinkedIn member',
          imageUrl: person.profileImageUrl,
          ...splitDismissed(notable, dismissed[person.id]),
          allChanges,
          capturedAt: lead.updatedAt,
          isRecordNewer: isNewer(person.updatedAt, lead.updatedAt),
          createInput: (keys: readonly string[]) => selectPersonChanges(person, input, keys),
        },
      ];
    })
    .sort(byCapture);
}

export function getCompanySuggestions(
  companies: readonly ComparedCompany[],
  captured: readonly OptionalDeepReadonly<Company>[],
  dismissed: DismissedChanges,
): CrmRecordSuggestion<SaveCrmCompanyInput>[] {
  // A save would start tracking the companies that only appear in people's job history.
  const byUrn = new Map(
    companies.filter(({ isTracked }) => isTracked).map((company) => [company.linkedinUrn, company]),
  );

  return captured
    .flatMap((item) => {
      const input = buildSaveCompanyInput(item);
      const company = input && byUrn.get(input.linkedinUrn);
      if (!company) return [];

      const allChanges = getCompanyChanges(company, input);
      const notable = allChanges.filter(isNotable);
      if (!notable.length) return [];

      return [
        {
          recordId: company.id,
          name: company.name,
          imageUrl: company.logoUrl,
          ...splitDismissed(notable, dismissed[company.id]),
          allChanges,
          capturedAt: item.updatedAt,
          isRecordNewer: isNewer(company.updatedAt, item.updatedAt),
          createInput: (keys: readonly string[]) => selectCompanyChanges(company, input, keys),
        },
      ];
    })
    .sort(byCapture);
}
