import { trimmedText } from '@/helpers/text-helper';
import type { OptionalDeepReadonly } from '@/types/common';
import type { Lead } from '@/types/linkedin/lead/lead';

export interface PersonSkillEndorsement {
  name: string;
  count: number;
}

export interface PersonVolunteerExperience {
  role?: string | null;
  organization?: string | null;
  cause?: string | null;
  startYear?: number | null;
  startMonth?: number | null;
}

/** What LinkedIn shows about a lead beside the profile, in the shape the CRM saves. */
export interface LeadDetails {
  linkedInConnections?: number;
  /** Shared with the member who looks at the lead, like the degree. */
  sharedConnections?: number;
  connectionDegree?: number;
  connectionStatus?: 'connection_requested' | 'connected';
  latestActivityType?: string;
  latestActivityAt?: string;
  latestActivityUrl?: string;
  skillEndorsements?: PersonSkillEndorsement[];
  volunteerExperience?: PersonVolunteerExperience[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CONNECTION_STATUSES: Record<string, string> = {
  not_connected: 'Not connected',
  connection_requested: 'Request sent',
  connected: 'Connected',
};

const DEGREES: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd' };

const shortText = (text?: string | null) => trimmedText(text?.slice(0, 300));

const count = (value?: number | null) =>
  Number.isInteger(value) && value! >= 0 ? value! : undefined;

/** LinkedIn names some causes by a constant: `HUMAN_RIGHTS` → `Human rights`. */
function causeText(cause?: string | null) {
  const text = shortText(cause);
  if (!text || !/^[A-Z]+(_[A-Z]+)*$/.test(text)) return text;
  return text.charAt(0) + text.slice(1).toLowerCase().replaceAll('_', ' ');
}

/** The newest captured post, reshare or comment. */
function latestActivity(lead: OptionalDeepReadonly<Lead>) {
  const activities = (lead.insights?.elements ?? []).flatMap(({ createdAt, activityUnion }) => {
    const post = activityUnion?.postActivity;
    const comment = activityUnion?.commentActivity;
    if (!createdAt || (!post && !comment)) return [];

    const postType = post?.rootActivity ? 'Reshare' : 'Post';
    return [{ createdAt, type: post ? postType : 'Comment', url: (post ?? comment)?.activityUrl }];
  });
  if (!activities.length) return {};

  const latest = activities.reduce((newest, item) =>
    item.createdAt > newest.createdAt ? item : newest,
  );
  const { type, url } = latest;

  return {
    latestActivityType: type,
    latestActivityAt: new Date(latest.createdAt).toISOString(),
    latestActivityUrl: url && /^https?:\/\//i.test(url) && url.length <= 2048 ? url : undefined,
  };
}

function connectionStatus(degree?: number, isInvited?: boolean): LeadDetails['connectionStatus'] {
  if (degree === 1) return 'connected';
  return isInvited ? 'connection_requested' : undefined;
}

export function getLeadDetails(lead: OptionalDeepReadonly<Lead>): LeadDetails {
  const { main, extra, searchResult } = lead;
  const degree = main?.degree ?? searchResult?.degree;

  return {
    linkedInConnections: count(extra?.numOfConnections),
    sharedConnections: count(extra?.numOfSharedConnections),
    // Other numbers stand for people outside the network.
    connectionDegree: degree && degree in DEGREES ? degree : undefined,
    connectionStatus: connectionStatus(
      degree,
      main?.pendingInvitation ?? searchResult?.pendingInvitation,
    ),
    ...latestActivity(lead),
    skillEndorsements: extra?.skills
      ?.map(({ name, numOfEndorsement }) => ({
        name: trimmedText(name?.slice(0, 200)) ?? '',
        count: count(numOfEndorsement) ?? 0,
      }))
      .filter((skill) => skill.name && skill.count)
      .slice(0, 100),
    volunteerExperience: extra?.volunteeringExperiences
      ?.map((item) => ({
        role: shortText(item.role),
        organization: shortText(item.companyName || item.companyResolutionResult?.name),
        cause: causeText(item.cause),
        startYear: item.startedOn?.year,
        startMonth: item.startedOn?.month,
      }))
      .filter((item) => item.role || item.organization)
      .slice(0, 50),
  };
}

/** `Mar 2023`, or only the year when the month is not known. */
export function formatMonth(year?: number | null, month?: number | null) {
  if (!year) return '';
  return [month ? MONTHS[month - 1] : '', year].filter(Boolean).join(' ');
}

/** `1st` for a direct connection. */
export function formatConnectionDegree(degree?: number | null) {
  return degree ? (DEGREES[degree] ?? String(degree)) : '';
}

export function formatConnectionStatus(status?: string | null) {
  return status ? (CONNECTION_STATUSES[status] ?? status) : '';
}

/** `Vue (12)`, one text per skill. */
export function formatSkillEndorsements(skills?: readonly PersonSkillEndorsement[] | null) {
  return (skills ?? []).map((skill) => `${skill.name} (${skill.count})`);
}

/** `Mentor · Code Club · Education (since Mar 2023)`, one text per role. */
export function formatVolunteerExperience(items?: readonly PersonVolunteerExperience[] | null) {
  return (items ?? []).map(({ role, organization, cause, startYear, startMonth }) => {
    const text = [role, organization, cause].filter(Boolean).join(' · ');
    const start = formatMonth(startYear, startMonth);
    return start ? `${text} (since ${start})` : text;
  });
}

/** `Post, Dec 20, 2026`. */
export function formatActivity(type?: string | null, date?: string | null) {
  if (!date) return '';
  const day = new Date(date).toLocaleDateString('en', { dateStyle: 'medium' });
  return [type, day].filter(Boolean).join(', ');
}
