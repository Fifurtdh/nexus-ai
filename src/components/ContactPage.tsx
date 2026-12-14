import { useEffect, useRef, useState } from 'react';
import {
  CONTACT_BAND_COPY,
  CONTACT_PAGE_COPY,
  MEDIA,
  SITE_BRAND,
} from '../data/siteContent';
import { useCopyEmail, useLisbonClock, useReducedMotion } from '../hooks/usePortfolioHooks';
import {
  type BriefFormErrors,
  type BriefFormValues,
  validateBriefField,
  validateBriefForm,
} from '../utils/portfolioLogic';

interface ContactPageProps {
  initialProjectType?: string;
}

const DEFAULT_VALUES: BriefFormValues = {
  name: '',
  email: '',
  projectType: 'Interactive site',
  budget: '€10k – €25k',
  message: '',
};

export function ContactPage({ initialProjectType }: ContactPageProps) {
  const reducedMotion = useReducedMotion();
  const { clock } = useLisbonClock();
  const { copied, copy } = useCopyEmail(SITE_BRAND.emailFull);

  const [values, setValues] = useState<BriefFormValues>(() => ({
    ...DEFAULT_VALUES,
    projectType: initialProjectType || DEFAULT_VALUES.projectType,
  }));
  const [errors, setErrors] = useState<BriefFormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'submitted'>('idle');
  const [submittedSnapshot, setSubmittedSnapshot] = useState<BriefFormValues | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (initialProjectType) {
      setValues((prev) => ({ ...prev, projectType: initialProjectType }));
    }
  }, [initialProjectType]);

  // Pause hero video when off-screen or reduced motion
  useEffect(() => {
    const video = videoRef.current;
    const section = heroRef.current;
    if (!video || !section) return;
    if (reducedMotion) {
      video.pause();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !document.hidden) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const handleFieldChange = (field: keyof BriefFormValues, nextVal: string) => {
    setValues((prev) => ({ ...prev, [field]: nextVal }));
    if (
      touched[field] &&
      (field === 'name' || field === 'email' || field === 'message')
    ) {
      const err = validateBriefField(field, nextVal);
      setErrors((prev) => ({ ...prev, [field]: err }));
    }
  };

  const handleBlur = (field: keyof BriefFormErrors) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateBriefField(field, values[field]);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors = validateBriefForm(values);
    setErrors(nextErrors);
    setTouched({ name: true, email: true, message: true });

    if (nextErrors.name) {
      nameInputRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailInputRef.current?.focus();
      return;
    }
    if (nextErrors.message) {
      messageInputRef.current?.focus();
      return;
    }

    setStatus('submitting');
    const captured = { ...values };
    // Local confirmation state (brief §8.2: nothing is sent externally without an endpoint)
    window.setTimeout(() => {
      setSubmittedSnapshot(captured);
      setStatus('submitted');
    }, reducedMotion ? 10 : 350);
  };

  const handleReset = () => {
    setValues({ ...DEFAULT_VALUES });
    setErrors({});
    setTouched({});
    setSubmittedSnapshot(null);
    setStatus('idle');
    window.setTimeout(() => nameInputRef.current?.focus(), 0);
  };

  return (
    <div>
      {/* Contact Hero Band */}
      <section
        ref={heroRef}
        aria-labelledby="contact-hero-heading"
        className="relative min-h-[78dvh] flex items-center overflow-x-clip isolate"
        style={{
          paddingTop: 'clamp(124px, 14vw, 172px)',
          paddingBottom: 'clamp(64px, 8vw, 108px)',
        }}
      >
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          {reducedMotion ? (
            <img
              src={MEDIA.contactHand}
              alt=""
              width={1376}
              height={768}
              className="w-full h-full object-cover object-[72%_center]"
            />
          ) : (
            <video
              ref={videoRef}
              src={MEDIA.contactVideo}
              poster={MEDIA.contactHand}
              muted
              loop
              autoPlay
              playsInline
              preload="metadata"
              aria-hidden="true"
              className="w-full h-full object-cover object-[72%_center]"
            />
          )}
          <div className="contact-band-shade absolute inset-0" aria-hidden="true" />
        </div>

        <div className="container-grid relative z-10">
          <div className="max-w-[700px]">
            <p className="mb-7">
              <span className="km-eyebrow-chip">
                <span className="km-dot" aria-hidden="true" />
                <span>{CONTACT_PAGE_COPY.eyebrow}</span>
              </span>
            </p>

            <h1
              id="contact-hero-heading"
              className="font-display font-bold tracking-[-0.04em] leading-[0.98]"
              style={{ fontSize: 'var(--text-hero)', color: 'var(--fg)', textWrap: 'balance' }}
            >
              {CONTACT_PAGE_COPY.headingLead}{' '}
              <span style={{ color: 'var(--accent)' }}>
                {CONTACT_PAGE_COPY.headingAccent}
              </span>
              {CONTACT_PAGE_COPY.headingPunctuation}
            </h1>

            <p
              className="mt-6 max-w-[500px]"
              style={{ fontSize: 'var(--text-lead)', lineHeight: 1.6, color: 'var(--chrome)' }}
            >
              {CONTACT_PAGE_COPY.subhead}
            </p>

            <div className="mt-10">
              <button
                type="button"
                onClick={copy}
                aria-label={`Copy email address ${SITE_BRAND.emailFull}`}
                className="group text-left bg-transparent border-0 p-0 block max-w-full cursor-pointer"
              >
                <span
                  className="block font-mono-tech font-medium tracking-[-0.03em] leading-[1.08] break-words transition-colors duration-200 group-hover:text-[var(--accent)]"
                  style={{ fontSize: 'var(--text-email)', color: 'var(--fg)' }}
                >
                  <span className="block">{SITE_BRAND.emailUser}</span>
                  <span className="block">{SITE_BRAND.emailDomain}</span>
                </span>
              </button>

              <p
                role="status"
                aria-live="polite"
                className="mt-3.5 font-mono-tech uppercase"
                style={{
                  fontSize: '0.7rem',
                  letterSpacing: '0.15em',
                  color: copied ? 'var(--accent)' : 'var(--dim)',
                }}
              >
                {copied ? CONTACT_BAND_COPY.copiedLabel : CONTACT_BAND_COPY.copyHint}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* (02) Project Brief Form & Studio Sidebar */}
      <section
        id="brief"
        aria-labelledby="brief-form-heading"
        style={{ paddingBlock: 'clamp(72px, 9vw, 124px)' }}
      >
        <div className="container-grid grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)] gap-14 lg:gap-24 items-start">
          {/* Brief Form Column */}
          <div>
            <p
              className="font-mono-tech uppercase mb-4"
              style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
            >
              <span style={{ color: 'var(--accent)' }}>{CONTACT_PAGE_COPY.briefIndex}</span>{' '}
              <span className="ml-2" style={{ color: 'var(--chrome)' }}>
                {CONTACT_PAGE_COPY.briefKicker}
              </span>
            </p>

            <h2
              id="brief-form-heading"
              className="font-display font-bold tracking-[-0.035em] leading-[1.04] mb-10"
              style={{ fontSize: 'var(--text-h2)', color: 'var(--fg)' }}
            >
              {CONTACT_PAGE_COPY.briefHeadingLead}{' '}
              <span style={{ color: 'var(--accent)' }}>
                {CONTACT_PAGE_COPY.briefHeadingAccent}
              </span>
              {CONTACT_PAGE_COPY.briefHeadingPunctuation}
            </h2>

            {status === 'submitted' && submittedSnapshot ? (
              <div
                role="status"
                aria-live="polite"
                className="p-8 md:p-10"
                style={{
                  backgroundColor: 'var(--graphite)',
                  border: '1px solid var(--accent)',
                }}
              >
                <p
                  className="font-mono-tech uppercase mb-3"
                  style={{ fontSize: '0.72rem', letterSpacing: '0.16em', color: 'var(--accent)' }}
                >
                  Brief received
                </p>
                <h3
                  className="font-display font-bold mb-4"
                  style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2.1rem)', color: 'var(--fg)' }}
                >
                  Thanks, {submittedSnapshot.name}. I will reply within two working days.
                </h3>
                <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono-tech text-xs" style={{ color: 'var(--chrome)' }}>
                  <div>
                    <dt style={{ color: 'var(--dim)' }}>REPLY TO</dt>
                    <dd className="m-0 mt-1">{submittedSnapshot.email}</dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--dim)' }}>SCOPE &amp; BUDGET</dt>
                    <dd className="m-0 mt-1">
                      {submittedSnapshot.projectType} · {submittedSnapshot.budget}
                    </dd>
                  </div>
                </dl>
                <p className="mt-5 text-sm" style={{ color: 'var(--muted)' }}>
                  “{submittedSnapshot.message}”
                </p>
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="km-pill km-pill-solid"
                  >
                    Send another
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-9">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  {/* Name */}
                  <div>
                    <label
                      htmlFor="brief-name"
                      className="block font-mono-tech uppercase mb-1"
                      style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                    >
                      Your name
                    </label>
                    <input
                      ref={nameInputRef}
                      id="brief-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={values.name}
                      onChange={(e) => handleFieldChange('name', e.target.value)}
                      onBlur={() => handleBlur('name')}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'brief-name-error' : undefined}
                      className="km-field-input"
                    />
                    <p
                      id="brief-name-error"
                      role="alert"
                      className="mt-2 min-h-[18px] font-mono-tech text-xs"
                      style={{ color: 'var(--accent)' }}
                    >
                      {errors.name || ''}
                    </p>
                  </div>

                  {/* Email */}
                  <div>
                    <label
                      htmlFor="brief-email"
                      className="block font-mono-tech uppercase mb-1"
                      style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                    >
                      Email
                    </label>
                    <input
                      ref={emailInputRef}
                      id="brief-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={values.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'brief-email-error' : undefined}
                      className="km-field-input"
                    />
                    <p
                      id="brief-email-error"
                      role="alert"
                      className="mt-2 min-h-[18px] font-mono-tech text-xs"
                      style={{ color: 'var(--accent)' }}
                    >
                      {errors.email || ''}
                    </p>
                  </div>
                </div>

                {/* Project Type Radio Pills */}
                <fieldset className="border-0 m-0 p-0">
                  <legend
                    className="font-mono-tech uppercase mb-4"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    What do you need?
                  </legend>
                  <div className="flex flex-wrap gap-3">
                    {CONTACT_PAGE_COPY.projectTypes.map((type) => {
                      const checked = values.projectType === type;
                      return (
                        <label
                          key={type}
                          className="cursor-pointer inline-flex items-center justify-center rounded-full min-h-[44px] px-5 text-sm transition-colors duration-200 select-none"
                          style={{
                            backgroundColor: checked ? 'var(--pill-bg)' : 'transparent',
                            color: checked ? 'var(--pill-fg)' : 'var(--fg)',
                            border: checked
                              ? '1px solid var(--pill-bg)'
                              : '1px solid var(--line-strong)',
                            fontWeight: checked ? 500 : 400,
                          }}
                        >
                          <input
                            type="radio"
                            name="type"
                            value={type}
                            checked={checked}
                            onChange={() => handleFieldChange('projectType', type)}
                            className="sr-only"
                          />
                          <span>{type}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Budget Select */}
                <div>
                  <label
                    htmlFor="brief-budget"
                    className="block font-mono-tech uppercase mb-1"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    Budget
                  </label>
                  <div className="relative">
                    <select
                      id="brief-budget"
                      name="budget"
                      value={values.budget}
                      onChange={(e) => handleFieldChange('budget', e.target.value)}
                      className="km-field-input appearance-none pr-8 cursor-pointer"
                      style={{ backgroundColor: 'var(--bg)' }}
                    >
                      {CONTACT_PAGE_COPY.budgets.map((budget) => (
                        <option
                          key={budget}
                          value={budget}
                          style={{ backgroundColor: '#1A1A1A', color: '#EDEFF2' }}
                        >
                          {budget}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 font-mono-tech text-xs"
                      style={{ color: 'var(--accent)' }}
                    >
                      ▾
                    </span>
                  </div>
                </div>

                {/* Message */}
                <div>
                  <label
                    htmlFor="brief-message"
                    className="block font-mono-tech uppercase mb-1"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    Tell me about it
                  </label>
                  <textarea
                    ref={messageInputRef}
                    id="brief-message"
                    name="message"
                    rows={4}
                    required
                    placeholder="A sentence or two is plenty."
                    value={values.message}
                    onChange={(e) => handleFieldChange('message', e.target.value)}
                    onBlur={() => handleBlur('message')}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'brief-message-error' : undefined}
                    className="km-field-input resize-y"
                  />
                  <p
                    id="brief-message-error"
                    role="alert"
                    className="mt-2 min-h-[18px] font-mono-tech text-xs"
                    style={{ color: 'var(--accent)' }}
                  >
                    {errors.message || ''}
                  </p>
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={status === 'submitting'}
                    className="km-pill km-pill-solid"
                  >
                    <span>{status === 'submitting' ? 'Sending brief…' : 'Send brief'}</span>
                    <span className="km-pill-arrow" aria-hidden="true">→</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Studio Details Sidebar */}
          <aside aria-label="Details" className="lg:pt-16">
            <dl className="m-0 flex flex-col">
              {CONTACT_PAGE_COPY.sidebarDetails.map((detail) => (
                <div
                  key={detail.label}
                  className="py-5"
                  style={{ borderTop: '1px solid var(--line)' }}
                >
                  <dt
                    className="font-mono-tech uppercase mb-1.5"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    {detail.label}
                  </dt>
                  <dd className="m-0" style={{ fontSize: '1.02rem', color: 'var(--fg)' }}>
                    {detail.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p
              className="mt-6 pt-5 font-mono-tech uppercase"
              style={{
                borderTop: '1px solid var(--line)',
                fontSize: '0.74rem',
                letterSpacing: '0.16em',
                color: 'var(--dim)',
              }}
            >
              LISBON <span style={{ color: 'var(--accent)' }}>{clock}</span>
            </p>
          </aside>
        </div>
      </section>

      {/* (03) FAQ */}
      <section
        aria-labelledby="faq-heading"
        style={{ paddingBottom: 'clamp(84px, 10vw, 140px)' }}
      >
        <div className="container-grid grid grid-cols-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)] gap-10 lg:gap-20 items-start">
          <div>
            <p
              className="font-mono-tech uppercase mb-4"
              style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
            >
              <span style={{ color: 'var(--accent)' }}>{CONTACT_PAGE_COPY.faqIndex}</span>{' '}
              <span className="ml-2" style={{ color: 'var(--chrome)' }}>
                {CONTACT_PAGE_COPY.faqKicker}
              </span>
            </p>
            <h2
              id="faq-heading"
              className="font-display font-bold tracking-[-0.035em] leading-[1.04]"
              style={{ fontSize: 'clamp(2rem, 3.8vw, 3.2rem)', color: 'var(--fg)' }}
            >
              {CONTACT_PAGE_COPY.faqHeadingLead}{' '}
              <span style={{ color: 'var(--accent)' }}>
                {CONTACT_PAGE_COPY.faqHeadingAccent}
              </span>
            </h2>
          </div>

          <div>
            {CONTACT_PAGE_COPY.faqs.map((faq) => (
              <details key={faq.question} className="km-faq-details">
                <summary className="km-faq-summary">
                  <span
                    className="font-display font-semibold"
                    style={{ fontSize: 'clamp(1.06rem, 1.45vw, 1.25rem)', color: 'var(--fg)' }}
                  >
                    {faq.question}
                  </span>
                  <span className="km-faq-plus" aria-hidden="true" />
                </summary>
                <p
                  className="pb-6 pr-8 max-w-[620px]"
                  style={{ fontSize: '0.98rem', lineHeight: 1.65, color: 'var(--chrome)' }}
                >
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
