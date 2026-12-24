import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Loader2, MapPin, MessageCircle, Send } from 'lucide-react';
import { SERVICE_FORM_OPTIONS } from '../data/catalog';
import {
  buildWhatsAppUrl,
  DEFAULT_DEMO_WHATSAPP_PLACEHOLDER,
  isValidWhatsAppNumber,
} from '../utils/formatters';

export interface PreselectedServiceState {
  value: string;
  seq: number;
}

interface ContactSectionProps {
  preselectedService: PreselectedServiceState | null;
  sellerWhatsApp: string;
  onChangeSellerWhatsApp: (value: string) => void;
}

interface SubmissionSuccess {
  referenceId: string;
  name: string;
  businessName: string;
  phone: string;
  service: string;
  notes: string;
}

export function ContactSection({
  preselectedService,
  sellerWhatsApp,
  onChangeSellerWhatsApp,
}: ContactSectionProps) {
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState<string>(SERVICE_FORM_OPTIONS[1]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmed, setConfirmed] = useState<SubmissionSuccess | null>(null);

  useEffect(() => {
    if (preselectedService?.value) {
      setService(preselectedService.value);
      setConfirmed(null);
      setErrorMessage('');
    }
  }, [preselectedService]);

  const validWhatsApp = isValidWhatsAppNumber(sellerWhatsApp);
  const isPlaceholderWhatsApp =
    sellerWhatsApp.replace(/\D/g, '') === DEFAULT_DEMO_WHATSAPP_PLACEHOLDER;

  const directWhatsAppMessage =
    'Hello Kasuwanci Link, I would like to discuss setting up a website or online storefront for my business.';
  const directWhatsAppHref = validWhatsApp
    ? buildWhatsAppUrl(sellerWhatsApp, directWhatsAppMessage)
    : '#';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanName = name.trim();
    const cleanBiz = businessName.trim();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (cleanBiz.length < 2) {
      setErrorMessage('Please enter your business name.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      setErrorMessage('Please enter a valid phone number (e.g. 0803 000 0000).');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          businessName: cleanBiz,
          phone: cleanPhone,
          service,
          notes: notes.trim(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await response.json()
        : { error: 'Unexpected response from server.' };

      if (!response.ok) {
        setErrorMessage(data.error || 'Could not record your request. Please check your entries.');
        return;
      }

      setConfirmed({
        referenceId: data.referenceId,
        name: cleanName,
        businessName: cleanBiz,
        phone: cleanPhone,
        service,
        notes: notes.trim(),
      });
      setName('');
      setBusinessName('');
      setPhone('');
      setNotes('');
    } catch {
      setErrorMessage('Network error while recording your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inquiryWhatsAppUrl = confirmed
    ? buildWhatsAppUrl(
        sellerWhatsApp,
        [
          `Hello Kasuwanci Link (${confirmed.referenceId}),`,
          `Name: ${confirmed.name}`,
          `Business: ${confirmed.businessName}`,
          `Phone: ${confirmed.phone}`,
          `Service Requested: ${confirmed.service}`,
          confirmed.notes ? `Notes: ${confirmed.notes}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      )
    : '#';

  return (
    <section id="contact" className="py-16 lg:py-22 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column: Direct WhatsApp & Regional Info */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
                Contact &amp; Onboarding
              </p>
              <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
                Start Your Business Website or Online Storefront
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#475950] leading-relaxed">
                Submit your business details to log a project inquiry, or open a direct WhatsApp
                conversation using a configured WhatsApp number.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-[#0F2E22] text-[#FAF7F0] space-y-4">
              <div className="flex items-start gap-3">
                <MessageCircle className="w-5 h-5 text-[#E5C88B] mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-display text-xl font-semibold">Direct WhatsApp Contact</h3>
                  <p className="mt-1 text-sm text-[#D8E2DC] leading-relaxed">
                    Test direct WhatsApp contact below. You can set a real destination number in
                    international format before opening WhatsApp.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-whatsapp-config"
                  className="block text-xs font-medium text-[#E5C88B] mb-1.5"
                >
                  Configured WhatsApp Number
                </label>
                <input
                  id="contact-whatsapp-config"
                  type="tel"
                  value={sellerWhatsApp}
                  onChange={(e) => onChangeSellerWhatsApp(e.target.value)}
                  placeholder="2348000000000"
                  className="w-full px-3.5 py-2 font-mono-num text-sm rounded-lg bg-[#0A2118] border border-[#FAF7F0]/20 text-[#FAF7F0] focus:outline-none focus:border-[#E5C88B]"
                />
                {isPlaceholderWhatsApp && (
                  <p className="mt-1.5 text-xs text-[#D8E2DC]/80">
                    Currently using demo placeholder (2348000000000). Enter a real WhatsApp number
                    to message a live recipient.
                  </p>
                )}
              </div>

              {validWhatsApp ? (
                <a
                  href={directWhatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0A2118] bg-[#C59B48] hover:bg-[#D4A853] rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="min-h-11 w-full inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-[#FAF7F0]/60 bg-[#FAF7F0]/10 rounded-lg cursor-not-allowed"
                >
                  Enter a Valid WhatsApp Number
                </button>
              )}
            </div>

            <div className="p-5 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#8A631D] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[#0F2E22]">Service Coverage</p>
                <p className="mt-1 text-sm text-[#475950] leading-relaxed">
                  Serving businesses in Yola North (Jimeta), Yola South, Mubi, Numan, and across
                  Adamawa State, Nigeria.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Validated Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 lg:p-10 rounded-2xl bg-[#FAF7F0] border border-[#0F2E22]/12">
              {confirmed ? (
                <div className="space-y-5" role="status" aria-live="polite">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-7 h-7 text-[#0F2E22] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#8A631D] font-mono-num">
                        Reference {confirmed.referenceId}
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-semibold text-[#0F2E22]">
                        Project Request Recorded
                      </h3>
                      <p className="mt-2 text-sm sm:text-base text-[#475950] leading-relaxed">
                        Thank you, {confirmed.name}. Your inquiry for{' '}
                        <span className="font-semibold text-[#0F2E22]">
                          {confirmed.businessName}
                        </span>{' '}
                        has been saved on the application server under reference{' '}
                        <span className="font-mono-num font-semibold text-[#0F2E22]">
                          {confirmed.referenceId}
                        </span>
                        .
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white border border-[#0F2E22]/10 text-sm space-y-1.5 text-[#354B41]">
                    <p>
                      <span className="font-semibold text-[#0F2E22]">Service Requested: </span>
                      {confirmed.service}
                    </p>
                    <p>
                      <span className="font-semibold text-[#0F2E22]">Phone Number: </span>
                      <span className="font-mono-num">{confirmed.phone}</span>
                    </p>
                    {confirmed.notes && (
                      <p>
                        <span className="font-semibold text-[#0F2E22]">Project Notes: </span>
                        {confirmed.notes}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    {validWhatsApp && (
                      <a
                        href={inquiryWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-11 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 text-[#E5C88B]" />
                        Send Details on WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmed(null)}
                      className="min-h-11 inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/20 hover:border-[#0F2E22] rounded-lg transition-colors cursor-pointer"
                    >
                      Submit Another Request
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#0F2E22]">
                      Request a Website or Storefront
                    </h3>
                    <p className="mt-1 text-sm text-[#475950]">
                      Fill in your details below to log your request and optionally send it over
                      WhatsApp.
                    </p>
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                      >
                        Your Name *
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Amina Bello"
                        className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-business"
                        className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                      >
                        Business Name *
                      </label>
                      <input
                        id="contact-business"
                        type="text"
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Jimeta Style House"
                        className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="contact-phone"
                        className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                      >
                        Phone / WhatsApp Number *
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 0803 123 4567"
                        className="w-full min-h-11 px-3.5 py-2.5 font-mono-num text-sm rounded-lg bg-white border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-service"
                        className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                      >
                        Service Requested *
                      </label>
                      <select
                        id="contact-service"
                        value={service}
                        onChange={(e) => setService(e.target.value)}
                        className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22] cursor-pointer"
                      >
                        {SERVICE_FORM_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-notes"
                      className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                    >
                      Project Details (Optional)
                    </label>
                    <textarea
                      id="contact-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Briefly describe what you sell or the features you need..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-12 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Recording Request...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-[#E5C88B]" />
                        Submit Request
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
