import { z } from 'zod';

export const workspaceInviteEmailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required.')
  .email('Enter a valid email address.');
