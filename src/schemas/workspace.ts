import { z } from 'zod';

export const normalizeEmailAddress = (email: string) => {
  const trimmed = email.trim();
  const separator = trimmed.lastIndexOf('@');
  if (separator < 0) return trimmed;
  return `${trimmed.slice(0, separator)}@${trimmed.slice(separator + 1).toLowerCase()}`;
};

export const emailComparisonKey = (email: string) => normalizeEmailAddress(email).toLowerCase();

export const workspaceInviteEmailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required.')
  .email('Enter a valid email address.')
  .transform(normalizeEmailAddress);
