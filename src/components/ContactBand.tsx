import { useEffect, useRef } from 'react';
import { CONTACT_BAND_COPY, MEDIA, SITE_BRAND } from '../data/siteContent';
import { useCopyEmail, useInViewOnce, useReducedMotion } from '../hooks/usePortfolioHooks';

interface ContactBandProps {
  onOpenBrief: () => void;
}

export function ContactBand({ onOpenBrief }: ContactBandProps) {
  const reducedMotion = useReducedMotion();
  const { copied, copy } = useCopyEmail(SITE_BRAND.emailFull);
  const { ref, visible } = useInViewOnce<HTMLElement>();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Pause contact background video when offscreen or reduced motion
  useEffect(() => {
    const video = videoRef.current;
    const section = ref.current;
    if (!video || !section) return;

    if (reducedMotion) {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isIn = entries.some((entry) => entry.isIntersecting);
        if (isIn && !document.hidden) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [reducedMotion, ref]);

  return (
    <section
      id="contact-band"
      ref={ref}
      aria-labelledby="contact-band-heading"
      className="relative min-h-[82dvh] flex items-center overflow-x-clip isolate"
      style={{
        paddingBlock: 'clamp(96px, 12vw, 156px)',
        backgroundColor: 'var(--bg)',
      }}
    >
      {/* Background Chrome Hand Video / Still */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {reducedMotion ? (
          <img
            src={MEDIA.contactHand}
            alt=""
            width={1376}
            height={768}
            loading="lazy"
            className="w-full h-full object-cover object-[70%_center]"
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
            className="w-full h-full object-cover object-[70%_center]"
          />
        )}
        <div className="contact-band-shade absolute inset-0" aria-hidden="true" />
      </div>

      {/* Content */}
      <div className={`container-grid relative z-10 reveal-ready ${visible ? 'is-visible' : ''}`}>
        <div className="max-w-[700px]">
          <p className="mb-7">
            <span className="km-eyebrow-chip">
              <span className="km-dot" aria-hidden="true" />
              <span>{CONTACT_BAND_COPY.eyebrow}</span>
            </span>
          </p>

          <h2
            id="contact-band-heading"
            className="font-display font-bold tracking-[-0.035em] leading-[1.0]"
            style={{
              fontSize: 'var(--text-hero)',
              color: 'var(--fg)',
              textWrap: 'balance',
            }}
          >
            {CONTACT_BAND_COPY.headingLead}{' '}
            <span style={{ color: 'var(--accent)' }}>
              {CONTACT_BAND_COPY.headingAccent}
            </span>
            {CONTACT_BAND_COPY.headingPunctuation}
          </h2>

          <p
            className="mt-6 max-w-[460px]"
            style={{ fontSize: 'var(--text-lead)', lineHeight: 1.6, color: 'var(--chrome)' }}
          >
            {CONTACT_BAND_COPY.subhead}
          </p>

          {/* Click-to-copy email address */}
          <div className="mt-10">
            <button
              type="button"
              onClick={copy}
              aria-label={`Copy email address ${SITE_BRAND.emailFull}`}
              className="group text-left bg-transparent border-0 p-0 block max-w-full cursor-pointer"
            >
              <span
                className="block font-mono-tech font-medium tracking-[-0.03em] leading-[1.08] break-words transition-colors duration-200 group-hover:text-[var(--accent)]"
                style={{
                  fontSize: 'var(--text-email)',
                  color: 'var(--fg)',
                }}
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

          <div className="mt-9">
            <a
              href="#/contact"
              onClick={(e) => {
                e.preventDefault();
                onOpenBrief();
              }}
              className="km-pill km-pill-solid"
            >
              <span>{CONTACT_BAND_COPY.ctaLabel}</span>
              <span className="km-pill-arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
