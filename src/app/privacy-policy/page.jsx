import React from 'react';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import {
  PRIVACY_POLICY_VERSION,
  INQUIRY_RETENTION_SUMMARY,
} from '@/lib/validations/contact';
import { STORE_CONFIG } from '@/data/constants';

export const metadata = {
  title: 'Privacy Policy & Data Protection | Nakoda Imitation',
  description:
    'Privacy Policy, DPDP Act (2023) rights, inquiry consent handling, data retention, and grievance redressal details for Nakoda Imitation.',
  alternates: {
    canonical: '/privacy-policy',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex flex-col font-sans">
      <Navbar activeTab="contact" />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 pt-24 sm:pt-32 pb-20">
        {/* Header */}
        <header className="mb-8 pb-6 border-b border-black/10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0071E3] mb-2">
            Data Protection &amp; Privacy Notice (India — DPDP Act, 2023 Guidelines)
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#1D1D1F]">
            Privacy Policy
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#555555]">
            <span>
              <strong>Policy Version:</strong> {PRIVACY_POLICY_VERSION}
            </span>
            <span>
              <strong>Applicable Storefront:</strong> {STORE_CONFIG.name}
            </span>
          </div>
        </header>

        {/* Compliance Review Flag */}
        <div
          role="note"
          className="mb-8 p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-[#1D1D1F] leading-relaxed"
        >
          <p className="font-bold text-amber-900 mb-1">
            Business &amp; Legal Verification Notice
          </p>
          <p className="text-amber-950/90">
            This notice outlines our technical privacy practices aligned with the principles of India&apos;s Digital Personal Data Protection Act, 2023 (DPDP Act). Bracketed fields (such as the registered legal entity name, designated Grievance Officer details, and final statutory retention durations) should be confirmed by the store owner or qualified legal counsel prior to formal regulatory reliance.
          </p>
        </div>

        {/* Policy Sections */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              1. Who Processes Your Information (Data Fiduciary)
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed">
              Personal information submitted through the Contact Us page and storefront forms is collected on behalf of{' '}
              <strong>[Registered Business / Legal Entity Name — Nakoda Imitation]</strong>, operating from{' '}
              {STORE_CONFIG.address}.
            </p>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              2. Personal Data We Collect
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed mb-3">
              When you submit a support or inquiry form on our Contact page, we collect only the personal data genuinely required to address your request:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#3A3A3C]">
              <li>
                <strong>Full Name:</strong> Used to address you accurately in our response.
              </li>
              <li>
                <strong>Email Address:</strong> Used to send your inquiry acknowledgment and support reply.
              </li>
              <li>
                <strong>Phone Number (Optional):</strong> Collected only if you choose to provide it for call or WhatsApp follow-up.
              </li>
              <li>
                <strong>Inquiry Topic, Subject &amp; Message:</strong> Details you voluntarily submit so our team can investigate and resolve your query.
              </li>
              <li>
                <strong>Consent Metadata:</strong> Proof of consent status, timestamp, Privacy Policy version, consent text version, stated purpose, and submission reference ID. We do not store unnecessary IP addresses or browser/device fingerprints inside consent records.
              </li>
            </ul>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              3. Purpose of Collection &amp; Consent
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed mb-3">
              Your contact information is processed strictly on the basis of your explicit, affirmative consent for the following specified purposes:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#3A3A3C]">
              <li>Responding to your customer inquiry and providing customer support.</li>
              <li>Investigating and resolving reported order, product, or service issues.</li>
              <li>Communicating updates regarding your submitted ticket reference.</li>
              <li>Maintaining necessary customer support records and preventing spam or abuse.</li>
            </ul>
            <p className="text-sm text-[#3A3A3C] leading-relaxed mt-3">
              We do not bundle inquiry consent with promotional marketing. Unrelated promotional updates or special offers are sent only if you separately opt in using an unchecked-by-default marketing consent option.
            </p>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              4. Data Retention Policy
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed">
              We do not retain personal inquiry data indefinitely. Contact submissions and associated consent audit records are retained for a defined period:{' '}
              <strong>{INQUIRY_RETENTION_SUMMARY}</strong> Once the retention period expires or when an erasure request is verified without overriding legal obligations, inquiry records are permanently deleted or anonymized. <em>(Final statutory retention periods to be confirmed with business/legal counsel.)</em>
            </p>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              5. Security Measures &amp; Data Sharing Practices
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#3A3A3C]">
              <li>All personal inputs undergo server-side validation and sanitization against script injection.</li>
              <li>Access to submitted customer messages and consent logs is restricted strictly to authenticated store administrators.</li>
              <li>Personal information is <strong>never sold</strong> or rented to third parties.</li>
              <li>Information may be processed by essential infrastructure providers (such as transactional email delivery and cloud database hosting) strictly for fulfilling your request, or disclosed only where required by applicable law.</li>
              <li>Rate limiting, origin verification, and automated bot checks protect forms against spam and abuse.</li>
            </ul>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              6. Your Rights Under India&apos;s DPDP Act, 2023
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed mb-3">
              Subject to applicable provisions and verification requirements under Indian law, Data Principals have the right to:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#3A3A3C]">
              <li>
                <strong>Right to Access:</strong> Request a summary of personal data processed about you and processing activities.
              </li>
              <li>
                <strong>Right to Correction &amp; Completion:</strong> Request correction of inaccurate data or completion/updating of incomplete records.
              </li>
              <li>
                <strong>Right to Erasure:</strong> Request deletion of your personal data when the purpose is fulfilled or consent is withdrawn, unless retention is required by law.
              </li>
              <li>
                <strong>Right to Withdraw Consent:</strong> Withdraw your consent at any time; withdrawal stops future processing without affecting prior lawful processing.
              </li>
              <li>
                <strong>Right to Grievance Redressal:</strong> Raise a privacy complaint with our Grievance Officer and, if unresolved, escalate to the Data Protection Board of India as notified under the Act.
              </li>
            </ul>
          </section>

          <section className="bg-white rounded-2xl border border-black/[0.08] p-5 sm:p-7 shadow-xs">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-3">
              7. Consent Withdrawal &amp; Grievance Officer Contact
            </h2>
            <p className="text-sm text-[#3A3A3C] leading-relaxed mb-4">
              To access, correct, or delete your inquiry data, withdraw consent, or file a grievance, please contact our designated Privacy &amp; Grievance channel, mentioning your Ticket Reference ID (e.g., <code>CT-XXXX</code>):
            </p>
            <div className="p-4 rounded-xl bg-[#F5F5F7] border border-black/[0.06] space-y-1.5 text-sm text-[#1D1D1F]">
              <p>
                <strong>Designated Grievance Officer:</strong> [Grievance Officer Full Name — To Be Confirmed]
              </p>
              <p>
                <strong>Privacy &amp; Grievance Email:</strong> [privacy@nakodaimitation.com — Official Store Privacy Email To Be Confirmed]
              </p>
              <p>
                <strong>Support Phone / WhatsApp Channel:</strong> {STORE_CONFIG.whatsappDisplay} ({STORE_CONFIG.hours})
              </p>
              <p>
                <strong>Postal Address:</strong> {STORE_CONFIG.address}
              </p>
              <p className="text-xs text-[#555555] pt-1">
                Target acknowledgment &amp; resolution timeline: [To be confirmed by legal counsel — e.g., within statutory timelines under DPDP Rules].
              </p>
            </div>
          </section>
        </div>

        {/* Footer Back Navigation */}
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs sm:text-sm font-bold hover:bg-black transition-colors"
          >
            &larr; Back to Contact Us
          </Link>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] border border-black/10 text-xs sm:text-sm font-semibold hover:bg-[#E8E8ED] transition-colors"
          >
            Go to Home
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
