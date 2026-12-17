import { z } from 'zod';

// Trim and lowercase first, then check the format, so "  Me@Example.com " is stored as "me@example.com".
// 254 characters is the longest valid email address.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'must be at most 254 characters')
  .pipe(z.email('must be a valid email'));

export const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(8, 'must be at least 8 characters')
    // bcrypt only uses the first 72 bytes, so longer passwords would be silently cut.
    .refine((value) => Buffer.byteLength(value) <= 72, 'must be at most 72 bytes'),
});

// Login does not repeat the password rules: it must not hint at what a valid password looks like.
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'is required').max(1024, 'is too long'),
});
