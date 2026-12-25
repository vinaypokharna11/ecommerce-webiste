import { NextResponse } from 'next/server';
import { getContactMessages, createContactMessage, updateContactStatus, deleteContactMessage, getStoreConfig } from '@/lib/db';
import { sendContactConfirmationEmail, sendAdminContactNotification } from '@/lib/email';
import { verifyAdminAuth, unauthorizedResponse } from '@/lib/auth';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  validateContactForm,
  PRIVACY_POLICY_VERSION,
  CONSENT_TEXT_VERSION,
  CONSENT_PURPOSE,
  INQUIRY_RETENTION_MONTHS,
} from '@/lib/validations/contact';

export const dynamic = 'force-dynamic';

const MAX_CONTACT_PAYLOAD_BYTES = 32 * 1024; // 32 KB limit

function isSameOriginRequest(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // Non-browser clients (curl/API clients) omit Origin header
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (request.headers.get('host') || request.nextUrl.host || '').toLowerCase();
    return Boolean(originHost && requestHost && originHost === requestHost);
  } catch {
    return false;
  }
}

export async function GET(request) {
  try {
    const admin = verifyAdminAuth(request);
    if (!admin) {
      return unauthorizedResponse();
    }

    const messages = await getContactMessages();
    return NextResponse.json({ success: true, count: messages.length, messages });
  } catch (error) {
    console.error('Contact GET error:', error?.message || 'Unknown error');
    return NextResponse.json({ success: false, error: 'Unable to load contact messages.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    // 1. CSRF / Same-Origin guard for browser submissions
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Cross-origin request rejected.' },
        { status: 403 }
      );
    }

    // 2. Request size guard
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_CONTACT_PAYLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Request payload is too large.' },
        { status: 413 }
      );
    }

    // 3. Anti-spam sliding-window rate limit (strict even on localhost)
    const ip = getClientIp(request);
    const rateLimit = checkRateLimit(`contact:${ip}`, 10, 60 * 1000, { strict: true });
    if (!rateLimit.isAllowed) {
      return rateLimitExceededResponse(
        rateLimit.retryAfterSec,
        'Too many inquiries submitted. Please wait a minute before trying again.'
      );
    }

    // 4. Parse JSON safely
    let rawBody;
    try {
      const rawText = await request.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_CONTACT_PAYLOAD_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Request payload exceeds the allowed limit.' },
          { status: 413 }
        );
      }
      rawBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid request payload format.' },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    // 5. Bot honeypot detection
    if (typeof rawBody.website === 'string' && rawBody.website.trim().length > 0) {
      return NextResponse.json(
        { success: false, error: 'Submission blocked by automated spam protection.' },
        { status: 400 }
      );
    }

    // 6. Strict Zod validation & sanitization (including mandatory privacy consent)
    const validation = validateContactForm(rawBody);
    if (!validation.success) {
      const firstError = Object.values(validation.errors)[0] || 'Please correct the highlighted fields.';
      return NextResponse.json(
        {
          success: false,
          error: firstError,
          errors: validation.errors,
        },
        { status: 400 }
      );
    }

    const clean = validation.data;
    const now = new Date();
    const consentTimestamp = now.toISOString();
    const retentionDate = new Date(now);
    retentionDate.setMonth(retentionDate.getMonth() + INQUIRY_RETENTION_MONTHS);

    const consentRecord = {
      status: true,
      consentTimestamp,
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      consentTextVersion: CONSENT_TEXT_VERSION,
      purpose: CONSENT_PURPOSE,
      marketingConsent: clean.marketingConsent === true,
      marketingConsentTimestamp: clean.marketingConsent === true ? consentTimestamp : null,
    };

    const newContactMessage = await createContactMessage({
      name: clean.name,
      email: clean.email,
      phone: clean.phone,
      category: clean.category,
      subject: clean.subject,
      message: clean.message,
      preferredContact: clean.preferredContact,
      consent: consentRecord,
      retentionExpiresAt: retentionDate.toISOString(),
    });

    const storeConfig = await getStoreConfig();

    // Asynchronously dispatch confirmation & admin alert email (never log PII on failures)
    Promise.allSettled([
      sendContactConfirmationEmail(newContactMessage, storeConfig),
      sendAdminContactNotification(newContactMessage, storeConfig),
    ]).catch(() => {
      console.warn('Contact notification email dispatch encountered an error.');
    });

    return NextResponse.json(
      {
        success: true,
        contact: {
          id: newContactMessage.id,
          name: newContactMessage.name,
          email: newContactMessage.email,
          category: newContactMessage.category,
          subject: newContactMessage.subject,
          status: newContactMessage.status,
          createdAt: newContactMessage.createdAt,
          consent: {
            status: true,
            consentTimestamp,
            privacyPolicyVersion: PRIVACY_POLICY_VERSION,
            consentTextVersion: CONSENT_TEXT_VERSION,
            purpose: CONSENT_PURPOSE,
            marketingConsent: clean.marketingConsent === true,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Contact POST error:', error?.message || 'Unknown error');
    return NextResponse.json(
      { success: false, error: 'Unable to submit your inquiry right now. Please try again shortly.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const admin = verifyAdminAuth(request);
    if (!admin) {
      return unauthorizedResponse();
    }

    const { id, status, adminNotes } = await request.json();
    if (!id || !status) {
      return NextResponse.json({ success: false, error: 'Message ID and status are required' }, { status: 400 });
    }

    const updated = await updateContactStatus(id, status, adminNotes);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Message not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, contact: updated });
  } catch (error) {
    console.error('Contact PUT error:', error?.message || 'Unknown error');
    return NextResponse.json({ success: false, error: 'Unable to update message status.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const admin = verifyAdminAuth(request);
    if (!admin) {
      return unauthorizedResponse();
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Message ID is required' }, { status: 400 });
    }

    const deleted = await deleteContactMessage(id);
    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error('Contact DELETE error:', error?.message || 'Unknown error');
    return NextResponse.json({ success: false, error: 'Unable to delete contact message.' }, { status: 500 });
  }
}
