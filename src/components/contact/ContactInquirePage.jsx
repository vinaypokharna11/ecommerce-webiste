'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  Send,
  CheckCircle2,
  ChevronDown,
  Check,
  Copy,
  AlertCircle,
} from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import {
  FAQS_DATA,
  STORE_CONFIG,
} from '@/data/constants';
import { createHelpWhatsAppUrl } from '@/utils/whatsapp';
import { inquiryService } from '@/services/inquiryService';
import { validateContactForm } from '@/lib/validations/contact';

const INITIAL_CONTACT_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
  preferredContact: 'Email',
  privacyConsent: false,
  website: '', // Honeypot field for bot detection
};

const FIELD_ORDER = ['name', 'email', 'phone', 'subject', 'message', 'privacyConsent'];

export const ContactInquirePage = ({
  onNotify = () => {},
}) => {
  const { storeConfig } = useCatalog();
  const [copiedField, setCopiedField] = useState(null);

  // ─── Contact Form State ───
  const [contactForm, setContactForm] = useState(INITIAL_CONTACT_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSubmittedTicket, setContactSubmittedTicket] = useState(null);
  const submitLockRef = useRef(false);

  const fieldRefs = {
    name: useRef(null),
    email: useRef(null),
    phone: useRef(null),
    subject: useRef(null),
    message: useRef(null),
    privacyConsent: useRef(null),
  };

  // ─── FAQ Accordion State ───
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const filteredFaqs = FAQS_DATA;

  const handleCopy = (text, fieldName) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
    onNotify('info', 'Copied to Clipboard', `${fieldName} copied successfully.`);
  };

  const updateField = (field, value) => {
    setContactForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverError) {
      setServerError('');
    }
  };

  const focusFirstInvalidField = (errors) => {
    for (const key of FIELD_ORDER) {
      if (errors[key] && fieldRefs[key]?.current) {
        fieldRefs[key].current.focus();
        break;
      }
    }
  };

  // ─── Submit Contact Form ───
  const handleSubmitContact = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || contactSubmitting) {
      return;
    }

    setServerError('');
    const validation = validateContactForm(contactForm);

    if (!validation.success) {
      setFieldErrors(validation.errors);
      focusFirstInvalidField(validation.errors);
      const firstMsg = Object.values(validation.errors)[0] || 'Please review the highlighted fields.';
      onNotify('error', 'Check Required Fields', firstMsg);
      return;
    }

    submitLockRef.current = true;
    setContactSubmitting(true);
    setFieldErrors({});

    try {
      const payload = {
        ...validation.data,
      };
      const data = await inquiryService.submitContactMessage(payload);

      if (data?.success && data?.contact) {
        setContactSubmittedTicket(data.contact);
        setContactForm(INITIAL_CONTACT_FORM);
        onNotify('cart', 'Message Sent Successfully!', `Your ticket ${data.contact.id} has been registered.`);
      } else {
        if (data?.errors && typeof data.errors === 'object') {
          setFieldErrors(data.errors);
          focusFirstInvalidField(data.errors);
        }
        const errMessage = data?.error || 'Unable to submit your inquiry. Please verify your details and try again.';
        setServerError(errMessage);
        onNotify('error', 'Submission Failed', errMessage);
      }
    } catch (err) {
      const serverData = err?.data;
      if (serverData?.errors && typeof serverData.errors === 'object') {
        setFieldErrors(serverData.errors);
        focusFirstInvalidField(serverData.errors);
      }
      const errMessage =
        err?.message ||
        'Network error while sending your message. Your entered details have been preserved — please try again.';
      setServerError(errMessage);
      onNotify('error', 'Failed to Send Message', errMessage);
    } finally {
      setContactSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const errorCount = Object.keys(fieldErrors).length;

  return (
    <div className="min-h-screen pt-20 sm:pt-28 pb-28 sm:pb-24 px-3.5 sm:px-8 lg:px-12 w-full max-w-[1440px] mx-auto font-sans bg-[#FBFBFD] text-[#1D1D1F]">
      {/* ── Top Hero ── */}
      <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
        <h1 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#1D1D1F] mb-3 sm:mb-4">
          Contact Us — We&apos;re here to help{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#1D1D1F] via-[#5F8C1D] to-[#0071E3]">
            every step of the way
          </span>
        </h1>

        <p className="text-xs sm:text-base text-[#555555] leading-relaxed max-w-2xl mx-auto">
          Have a question about an order, product sizing, returns, or store availability? Submit our contact form below or connect with our team on WhatsApp.
        </p>
      </div>

      {/* ── Contact Us Main Grid ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 max-w-6xl mx-auto mb-10 sm:mb-14 items-stretch"
      >
        {/* Left Column: Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl border border-black/[0.08] p-4.5 xs:p-6 sm:p-8 shadow-sm relative flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-5 sm:mb-6">
              <div className="w-10 h-10 rounded-xl sm:rounded-2xl bg-[#0071E3]/15 border border-[#0071E3]/25 flex items-center justify-center text-[#0071E3] shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#1D1D1F]">Send a Message</h2>
              </div>
            </div>

            {contactSubmittedTicket ? (
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                role="status"
                aria-live="polite"
                className="p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-[#F0F7FF] border border-[#0071E3]/30 text-center"
              >
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#0071E3]/15 text-[#0071E3] flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-[#1D1D1F] mb-2">
                  Inquiry Received &amp; Consent Recorded
                </h3>
                <p className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed max-w-md mx-auto mb-4">
                  Thank you, <strong>{contactSubmittedTicket.name}</strong>. Your message has been submitted for support handling, and an acknowledgment has been queued for <strong>{contactSubmittedTicket.email}</strong>.
                </p>

                <div className="inline-flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-white border border-[#0071E3]/30 shadow-xs mb-4 max-w-full overflow-hidden">
                  <span className="text-xs text-[#555555] font-semibold shrink-0">Reference Ticket:</span>
                  <span className="text-xs sm:text-sm font-extrabold text-[#0071E3] font-mono truncate">
                    {contactSubmittedTicket.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(contactSubmittedTicket.id, 'Ticket ID')}
                    className="p-1 text-[#555555] hover:text-[#0071E3] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] rounded"
                    aria-label="Copy Ticket ID"
                    title="Copy Ticket ID"
                  >
                    {copiedField === 'Ticket ID' ? (
                      <Check className="w-3.5 h-3.5 text-[#0071E3]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {contactSubmittedTicket.consent && (
                  <p className="text-[11px] text-[#555555] mb-5">
                    Privacy Consent Recorded ({contactSubmittedTicket.consent.privacyPolicyVersion})
                  </p>
                )}

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setContactSubmittedTicket(null)}
                    className="neu-btn-dark py-3 sm:py-3.5 px-6 sm:px-8 text-xs sm:text-sm w-full sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:ring-offset-2"
                  >
                    Send Another Message
                  </button>
                </div>
              </motion.div>
            ) : (
              <form noValidate onSubmit={handleSubmitContact} className="space-y-4">
                {/* Live Validation / Server Error Summary */}
                {(serverError || errorCount > 0) && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold">
                        {serverError || `Please fix ${errorCount} highlighted field${errorCount === 1 ? '' : 's'} below.`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Honeypot anti-bot field (hidden visually & from keyboard/screen readers) */}
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}
                >
                  <label htmlFor="contact-website-hp">Leave this field empty</label>
                  <input
                    id="contact-website-hp"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={contactForm.website}
                    onChange={(e) => updateField('website', e.target.value)}
                  />
                </div>

                {/* Full Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-bold text-[#1D1D1F] mb-1.5">
                      Your Full Name <span className="text-rose-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={fieldRefs.name}
                      id="contact-name"
                      name="name"
                      type="text"
                      required
                      maxLength={80}
                      autoComplete="name"
                      placeholder="e.g. Rahul Sharma"
                      value={contactForm.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'contact-error-name' : undefined}
                      className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F7] border text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-2 transition-all placeholder:text-[#767676] ${
                        fieldErrors.name
                          ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600 focus:ring-rose-500/30'
                          : 'border-black/10 focus:border-[#0071E3] focus:ring-[#0071E3]/30'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p id="contact-error-name" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-bold text-[#1D1D1F] mb-1.5">
                      Email Address <span className="text-rose-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={fieldRefs.email}
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      maxLength={255}
                      autoComplete="email"
                      placeholder="e.g. rahul@example.com"
                      value={contactForm.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'contact-error-email' : undefined}
                      className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F7] border text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-2 transition-all placeholder:text-[#767676] ${
                        fieldErrors.email
                          ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600 focus:ring-rose-500/30'
                          : 'border-black/10 focus:border-[#0071E3] focus:ring-[#0071E3]/30'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p id="contact-error-email" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Phone & Subject */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-bold text-[#1D1D1F] mb-1.5">
                      Phone Number <span className="text-[#6E6E73] font-medium">(Optional)</span>
                    </label>
                    <input
                      ref={fieldRefs.phone}
                      id="contact-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      maxLength={20}
                      autoComplete="tel"
                      placeholder="e.g. 9879451341 or +91 9879451341"
                      value={contactForm.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'contact-error-phone' : undefined}
                      className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F7] border text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-2 transition-all placeholder:text-[#767676] ${
                        fieldErrors.phone
                          ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600 focus:ring-rose-500/30'
                          : 'border-black/10 focus:border-[#0071E3] focus:ring-[#0071E3]/30'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p id="contact-error-phone" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-subject" className="block text-xs font-bold text-[#1D1D1F] mb-1.5">
                      Subject <span className="text-rose-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={fieldRefs.subject}
                      id="contact-subject"
                      name="subject"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Brief summary of your question (minimum 3 characters)"
                      value={contactForm.subject}
                      onChange={(e) => updateField('subject', e.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(fieldErrors.subject)}
                      aria-describedby={fieldErrors.subject ? 'contact-error-subject' : undefined}
                      className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F7] border text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-2 transition-all placeholder:text-[#767676] ${
                        fieldErrors.subject
                          ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600 focus:ring-rose-500/30'
                          : 'border-black/10 focus:border-[#0071E3] focus:ring-[#0071E3]/30'
                      }`}
                    />
                    {fieldErrors.subject && (
                      <p id="contact-error-subject" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
                        {fieldErrors.subject}
                      </p>
                    )}
                  </div>
                </div>

                {/* Message with live counter */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="contact-message" className="text-xs font-bold text-[#1D1D1F]">
                      Your Message <span className="text-rose-600" aria-hidden="true">*</span>
                    </label>
                    <span
                      id="contact-message-counter"
                      className={`text-[11px] font-medium ${
                        contactForm.message.length > 1900 ? 'text-amber-700' : 'text-[#555555]'
                      }`}
                    >
                      {contactForm.message.length} / 2000
                    </span>
                  </div>
                  <textarea
                    ref={fieldRefs.message}
                    id="contact-message"
                    name="message"
                    required
                    rows={4}
                    maxLength={2000}
                    placeholder="Please describe your question or issue clearly (minimum 10 characters)..."
                    value={contactForm.message}
                    onChange={(e) => updateField('message', e.target.value)}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.message)}
                    aria-describedby={
                      fieldErrors.message
                        ? 'contact-error-message contact-message-counter'
                        : 'contact-message-counter'
                    }
                    className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F7] border text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-2 transition-all placeholder:text-[#767676] resize-y min-h-[112px] ${
                      fieldErrors.message
                        ? 'border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-600 focus:ring-rose-500/30'
                        : 'border-black/10 focus:border-[#0071E3] focus:ring-[#0071E3]/30'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p id="contact-error-message" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                {/* DPDP Act Consent Section */}
                <fieldset className="space-y-3 pt-1">
                  <legend className="sr-only">Privacy and Communication Consent</legend>

                  {/* Mandatory Privacy Consent */}
                  <div
                    className={`p-3.5 rounded-xl border transition-colors ${
                      fieldErrors.privacyConsent
                        ? 'bg-rose-50/70 border-rose-400'
                        : 'bg-[#F5F5F7] border-black/10'
                    }`}
                  >
                    <label htmlFor="contact-privacy-consent" className="flex items-start gap-3 cursor-pointer">
                      <input
                        ref={fieldRefs.privacyConsent}
                        id="contact-privacy-consent"
                        name="privacyConsent"
                        type="checkbox"
                        checked={contactForm.privacyConsent}
                        onChange={(e) => updateField('privacyConsent', e.target.checked)}
                        aria-required="true"
                        aria-invalid={Boolean(fieldErrors.privacyConsent)}
                        aria-describedby={fieldErrors.privacyConsent ? 'contact-error-consent' : undefined}
                        className="mt-0.5 w-4 h-4 rounded border-black/30 text-[#0071E3] focus:ring-2 focus:ring-[#0071E3] focus:ring-offset-1 cursor-pointer shrink-0"
                      />
                      <span className="text-xs text-[#1D1D1F] leading-relaxed">
                        I have read and understood the{' '}
                        <Link
                          href="/privacy-policy"
                          className="font-bold text-[#0071E3] underline underline-offset-2 hover:text-[#005BB5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] rounded"
                        >
                          Privacy Policy
                        </Link>
                        . I consent to the collection and processing of my personal information for the purpose of responding to my inquiry.{' '}
                        <span className="text-rose-600 font-bold" aria-hidden="true">*</span>
                      </span>
                    </label>
                    {fieldErrors.privacyConsent && (
                      <p id="contact-error-consent" role="alert" className="mt-2 pl-7 text-[11px] font-semibold text-rose-600">
                        {fieldErrors.privacyConsent}
                      </p>
                    )}
                  </div>
                </fieldset>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="w-full py-3.5 sm:py-4 px-6 rounded-full bg-[#1D1D1F] hover:bg-black text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-99 transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:ring-offset-2"
                  >
                    {contactSubmitting ? (
                      <>
                        <div
                          className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                          aria-hidden="true"
                        />
                        <span>Submitting Securely...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-[#0071E3] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                        <span>Submit Support Message</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Direct Store & Contact Details + Embedded Map */}
        <div className="lg:col-span-5 flex flex-col h-full">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-black/[0.08] p-4.5 xs:p-6 sm:p-7 shadow-sm flex flex-col flex-1 h-full">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h2 className="text-sm sm:text-base font-extrabold text-[#1D1D1F]">Direct Contact Details</h2>
            </div>

            <div className="space-y-2.5 sm:space-y-3 mb-4">
              {/* WhatsApp & Phone Support */}
              <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-[#F5F5F7] border border-black/5 flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-[#25D366]/20 text-[#15803D] flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-[#555555] uppercase tracking-wider">WhatsApp &amp; Phone Support</p>
                    <p className="text-xs sm:text-sm font-extrabold text-[#1D1D1F] truncate">
                      {storeConfig?.phone || storeConfig?.whatsappDisplay || STORE_CONFIG?.whatsappDisplay || STORE_CONFIG?.phone || '+91 98794 51341'}
                    </p>
                  </div>
                </div>
                <a
                  href={createHelpWhatsAppUrl(storeConfig?.whatsappNumber || STORE_CONFIG?.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-full bg-[#15803D] text-white text-xs font-bold hover:bg-[#166534] transition-colors shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chat</span>
                </a>
              </div>

              {/* Retail Store Address */}
              <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-[#F5F5F7] border border-black/5">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-[#0071E3]/15 text-[#0071E3] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-[#555555] uppercase tracking-wider">Store Visit</p>
                    <p className="text-xs sm:text-sm font-extrabold text-[#1D1D1F] mt-0.5 leading-snug">
                      {storeConfig?.address || STORE_CONFIG.address}
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-[#555555] mt-0.5 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-[#0071E3]" aria-hidden="true" />
                      <span>{storeConfig?.hours || STORE_CONFIG.hours}</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Embedded Google Map */}
            <div className="flex-1 min-h-[220px] sm:min-h-[260px] h-56 sm:h-64 lg:h-auto w-full rounded-xl sm:rounded-2xl overflow-hidden border border-black/10 relative bg-[#F5F5F7]">
              <iframe
                title="Store Location Google Map"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3741.056156715697!2d72.9165531!3d20.3745874!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be0ce344bde1f5f%3A0xc2c580adb5f98745!2sGunjan%20Char%20Rasta%2C%20Housing%20Sector%2C%20GIDC%2C%20Vapi%2C%20Gujarat%20396191!5e0!3m2!1sen!2sin!4v1725930000000!5m2!1sen!2sin"
                className="w-full h-full min-h-[220px] border-0"
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Interactive FAQ Accordion Section ── */}
      <section className="max-w-6xl mx-auto bg-white rounded-2xl sm:rounded-3xl border border-black/[0.08] p-4.5 xs:p-6 sm:p-10 shadow-sm mb-8 sm:mb-12">
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
          <h2 className="text-xl xs:text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] tracking-tight mb-2">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#555555]">
            Find quick answers regarding our products, WhatsApp ordering, custom sourcing, and shipping.
          </p>
        </div>

        {/* FAQ List Accordion */}
        <div className="max-w-3xl mx-auto space-y-2.5 sm:space-y-3">
          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className={`rounded-xl sm:rounded-2xl border transition-all overflow-hidden ${
                    isOpen
                      ? 'bg-[#EBF5FF]/70 border-[#0071E3]/50 shadow-xs'
                      : 'bg-[#F5F5F7]/60 border-black/5 hover:bg-[#F5F5F7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    className="w-full p-3.5 sm:p-5 flex items-center justify-between text-left gap-3 sm:gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
                  >
                    <span className="text-xs sm:text-sm font-extrabold text-[#1D1D1F] leading-snug">
                      {faq.question || faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5F8C1D] transition-transform duration-300 shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                      >
                        <div className="px-3.5 sm:px-5 pb-3.5 sm:pb-5 pt-0 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed border-t border-[#0071E3]/30 mt-1">
                          {faq.answer || faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          ) : (
            <div className="text-center py-8 text-xs text-[#666666]">
              No FAQs available at the moment. You can ask us directly using the contact form above!
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default ContactInquirePage;
