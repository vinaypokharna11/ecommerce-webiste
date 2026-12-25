import { z } from 'zod';
import { stripHtmlAndScripts } from './auth';

export const PRIVACY_POLICY_VERSION = '2026-01-v1';
export const CONSENT_TEXT_VERSION = '2026-01-v1';
export const INQUIRY_RETENTION_MONTHS = 24;
export const INQUIRY_RETENTION_SUMMARY =
  'Up to 24 months after inquiry resolution, unless longer retention is required under applicable Indian law.';
export const CONSENT_PURPOSE =
  'Responding to customer inquiries, providing customer support, resolving reported issues, communicating regarding the request, maintaining support records, and preventing spam or abuse';
export const CONTACT_CONSENT_TEXT =
  'I have read and understood the Privacy Policy. I consent to the collection and processing of my personal information for the purpose of responding to my inquiry.';
export const MARKETING_CONSENT_TEXT =
  'Optional: I would like to receive promotional offers and product updates from Nakoda Imitation.';

/**
 * Normalizes whitespace in single-line text fields.
 */
export function normalizeSingleLine(val) {
  return stripHtmlAndScripts(val).replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes multi-line message text while preserving line breaks cleanly.
 */
export function normalizeMessageText(val) {
  return stripHtmlAndScripts(val)
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Normalizes email addresses without silently dropping invalid internal chars prior to validation.
 */
export function normalizeContactEmail(val) {
  return stripHtmlAndScripts(val).trim().toLowerCase();
}

/**
 * Validates optional phone input supporting both Indian 10-digit/+91 numbers
 * and valid international numbers (7 to 15 digits in standard formats).
 */
export function validateContactPhone(rawPhone) {
  if (rawPhone === null || rawPhone === undefined) {
    return { valid: true, normalized: '' };
  }
  const trimmed = String(rawPhone).trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  // Reject clearly invalid non-phone characters (letters, HTML, script chars)
  if (!/^[+\d\s().-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      message: 'Please enter a valid phone number using digits and an optional country code (e.g., +91 98794 51341).',
    };
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        normalized: '',
        message: 'Enter a valid 10-digit mobile number or include your international country code (e.g., +1 555 0100).',
      };
    }
    return { valid: true, normalized: digits };
  }

  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return { valid: true, normalized: `+${digits}` };
  }

  // Legitimate international phone numbers (E.164: 7 to 15 digits, prefixed with + or 00)
  if ((trimmed.startsWith('+') || trimmed.startsWith('00')) && digits.length >= 7 && digits.length <= 15) {
    return {
      valid: true,
      normalized: trimmed.startsWith('+') ? `+${digits}` : `+${digits.slice(2)}`,
    };
  }

  return {
    valid: false,
    normalized: '',
    message: 'Enter a valid 10-digit Indian mobile number or an international number with a + country code.',
  };
}

const EMAIL_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export const contactSubmissionSchema = z
  .object({
    name: z
      .string({ required_error: 'Full name is required.' })
      .transform(normalizeSingleLine)
      .refine((v) => v.length > 0, 'Full name is required.')
      .refine((v) => v.length >= 2, 'Full name must be at least 2 characters.')
      .refine((v) => v.length <= 80, 'Full name must be 80 characters or fewer.')
      .refine((v) => (v.match(/\p{L}/gu) || []).length >= 2, 'Please enter a valid full name (at least 2 letters; special characters alone are not allowed).')
      .refine((v) => /^[\p{L}\s.'-]+$/u.test(v), 'Full name may only contain letters, spaces, dots, hyphens, and apostrophes.'),

    email: z
      .string({ required_error: 'Email address is required.' })
      .transform(normalizeContactEmail)
      .refine((v) => v.length > 0, 'Email address is required.')
      .refine((v) => v.length <= 255, 'Email address must be 255 characters or fewer.')
      .refine((v) => !/\s/.test(v) && EMAIL_REGEX.test(v), 'Please enter a valid email address (e.g. name@example.com).'),

    phone: z
      .string()
      .optional()
      .default('')
      .transform((v) => stripHtmlAndScripts(v))
      .superRefine((val, ctx) => {
        const res = validateContactPhone(val);
        if (!res.valid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: res.message,
          });
        }
      })
      .transform((val) => validateContactPhone(val).normalized),

    category: z
      .string()
      .optional()
      .default('General Support')
      .transform(normalizeSingleLine)
      .refine((v) => v.length >= 2 && v.length <= 100, 'Please select a valid inquiry topic.'),

    subject: z
      .string({ required_error: 'Subject is required.' })
      .transform(normalizeSingleLine)
      .refine((v) => v.length > 0, 'Subject is required.')
      .refine((v) => v.length >= 3, 'Subject must be at least 3 characters.')
      .refine((v) => v.length <= 120, 'Subject must be 120 characters or fewer.'),

    message: z
      .string({ required_error: 'Message is required.' })
      .transform(normalizeMessageText)
      .refine((v) => v.length > 0, 'Please enter your message.')
      .refine((v) => v.length >= 10, 'Message must be at least 10 characters long.')
      .refine((v) => v.length <= 2000, 'Message must not exceed 2,000 characters.'),

    preferredContact: z
      .enum(['Email', 'WhatsApp', 'Phone'])
      .optional()
      .default('Email'),

    privacyConsent: z
      .boolean()
      .refine((v) => v === true, 'You must read the Privacy Policy and provide consent before submitting your inquiry.'),

    marketingConsent: z
      .boolean()
      .optional()
      .default(false),

    website: z
      .string()
      .optional()
      .default(''),
  })
  .strict();

/**
 * Validates contact form payload consistently on both client & server.
 */
export function validateContactForm(input) {
  const rawCategory = typeof input?.category === 'string' ? input.category.trim() : '';
  const safeInput = {
    name: typeof input?.name === 'string' ? input.name : '',
    email: typeof input?.email === 'string' ? input.email : '',
    phone: typeof input?.phone === 'string' ? input.phone : '',
    category: rawCategory || 'General Support',
    subject: typeof input?.subject === 'string' ? input.subject : '',
    message: typeof input?.message === 'string' ? input.message : '',
    preferredContact: input?.preferredContact || 'Email',
    privacyConsent: input?.privacyConsent === true,
    marketingConsent: input?.marketingConsent === true,
    website: typeof input?.website === 'string' ? input.website : '',
  };

  const parsed = contactSubmissionSchema.safeParse(safeInput);
  if (parsed.success) {
    return { success: true, data: parsed.data, errors: {} };
  }

  const errors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path?.[0] || 'form';
    if (!errors[field]) {
      errors[field] = issue.message;
    }
  }

  return { success: false, data: null, errors };
}
