import { useCallback, useEffect, useRef } from 'react';
import { HERO_COPY, MEDIA } from '../data/siteContent';
import { useLisbonClock, useReducedMotion } from '../hooks/usePortfolioHooks';
import { HeroParticleCanvas } from './HeroParticleCanvas';

interface HeroSectionProps {
  onNavigate: (hash: string) => void;
}

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const reducedMotion = useReducedMotion();
  const { clock } = useLisbonClock();
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ptrRef = useRef<HTMLSpanElement | null>(null);
  const particleCountRef = useRef<HTMLSpanElement | null>(null);

  // Pause hero video when off-screen or when reduced motion is active
  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!video || !section) return;

    if (reducedMotion) {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible && !document.hidden) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(section);

    const onVis = () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reducedMotion]);

  const handlePointerUpdate = useCallback((nx: number, ny: number) => {
    if (!ptrRef.current) return;
    const fx = `${nx >= 0 ? '+' : ''}${nx.toFixed(2)}`;
    const fy = `${ny >= 0 ? '+' : ''}${ny.toFixed(2)}`;
    ptrRef.current.textContent = `PTR ${fx} ${fy}`;
  }, []);

  const handleParticlesUpdate = useCallback((count: number) => {
    if (!particleCountRef.current) return;
    particleCountRef.current.textContent = `${count.toLocaleString('en-US')} / ${HERO_COPY.particleTotal.toLocaleString('en-US')}`;
  }, []);

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-label="Introduction"
      className="relative min-h-[100dvh] flex flex-col justify-between overflow-x-clip isolate"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {/* Background Chrome Lily Video / Still */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {reducedMotion ? (
          <img
            src={MEDIA.heroStill}
            alt=""
            width={1376}
            height={768}
            fetchPriority="high"
            className="w-full h-full object-cover object-[72%_center] md:object-[64%_center]"
          />
        ) : (
          <video
            ref={videoRef}
            src={MEDIA.heroVideo}
            poster={MEDIA.heroStill}
            muted
            loop
            autoPlay
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="w-full h-full object-cover object-[72%_center] md:object-[64%_center]"
          />
        )}

        {/* Measured readability scrim on left & top/bottom transitions */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(5,5,5,0.92) 0%, rgba(5,5,5,0.74) 38%, rgba(5,5,5,0.18) 66%, rgba(5,5,5,0.22) 100%), linear-gradient(180deg, rgba(5,5,5,0.55) 0%, transparent 18%, transparent 78%, rgba(5,5,5,0.96) 100%)',
          }}
        />
      </div>

      {/* Interactive Three.js Particle Field */}
      <HeroParticleCanvas
        reducedMotion={reducedMotion}
        onPointerUpdate={handlePointerUpdate}
        onActiveParticlesUpdate={handleParticlesUpdate}
      />

      {/* Right-side Viewfinder Frame Overlay (Desktop) */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute z-[3] pointer-events-none"
        style={{
          top: '104px',
          right: 'var(--gutter)',
          bottom: '116px',
          width: 'min(52vw, 760px)',
          border: '1px dashed rgba(237, 239, 242, 0.08)',
        }}
      >
        <span
          className="font-mono-tech uppercase absolute -top-6 left-0"
          style={{
            fontSize: '0.68rem',
            letterSpacing: '0.14em',
            color: 'var(--accent)',
          }}
        >
          {HERO_COPY.objectTag}
        </span>

        {/* Corner lime brackets */}
        <span className="corner-bracket tl" style={{ top: '-1px', left: '-1px' }} />
        <span className="corner-bracket tr" style={{ top: '-1px', right: '-1px' }} />
        <span className="corner-bracket bl" style={{ bottom: '-1px', left: '-1px' }} />
        <span className="corner-bracket br" style={{ bottom: '-1px', right: '-1px' }} />
      </div>

      {/* Main Hero Editorial Column */}
      <div
        className="relative z-10 flex-1 flex items-center"
        style={{
          paddingTop: 'clamp(112px, 14vh, 152px)',
          paddingBottom: 'clamp(44px, 6vh, 72px)',
        }}
      >
        <div className="container-grid">
          <div className="max-w-[660px]">
            <p className="mb-7">
              <span className="km-eyebrow-chip">
                <span className="km-dot" aria-hidden="true" />
                <span>{HERO_COPY.eyebrow}</span>
              </span>
            </p>

            <h1
              className="font-display font-bold tracking-[-0.035em] leading-[0.98]"
              style={{
                fontSize: 'var(--text-hero)',
                color: 'var(--fg)',
                textWrap: 'balance',
              }}
            >
              {HERO_COPY.headlineBefore}{' '}
              <em
                className="not-italic"
                style={{ color: 'var(--accent)' }}
              >
                {HERO_COPY.headlineAccent}
              </em>
              {HERO_COPY.headlinePunctuation}
            </h1>

            <p
              className="mt-7 max-w-[490px]"
              style={{
                fontSize: 'var(--text-lead)',
                lineHeight: 1.6,
                color: 'var(--chrome)',
              }}
            >
              {HERO_COPY.subhead}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-6">
              <a
                href="#work"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#work');
                }}
                className="km-pill km-pill-solid"
              >
                <span>{HERO_COPY.ctaPrimary}</span>
                <span className="km-pill-arrow" aria-hidden="true">→</span>
              </a>

              <a
                href="#/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/contact');
                }}
                className="font-mono-tech uppercase inline-flex items-center min-h-[44px] pb-1 border-b transition-colors duration-200 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                style={{
                  fontSize: '0.76rem',
                  letterSpacing: '0.16em',
                  color: 'var(--fg)',
                  borderColor: 'var(--line-strong)',
                }}
              >
                {HERO_COPY.ctaSecondary}
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Metrics Strip & Telemetry */}
      <div
        className="relative z-10 pb-7 md:pb-9"
        style={{ paddingInline: 'var(--gutter)' }}
      >
        <div
          className="mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6"
          style={{ maxWidth: 'var(--container-max)' }}
        >
          <ul
            aria-label="At a glance"
            className="grid grid-cols-4 gap-4 sm:gap-10 list-none m-0 p-0 w-full md:w-auto"
          >
            {HERO_COPY.stats.map((stat) => (
              <li
                key={stat.label}
                className="pt-3.5 min-w-0"
                style={{ borderTop: '1px solid var(--line)' }}
              >
                <span
                  className="block font-display font-bold leading-none tabular-nums"
                  style={{
                    fontSize: 'clamp(1.45rem, 2.3vw, 2rem)',
                    color: 'var(--fg)',
                  }}
                >
                  {stat.value}
                </span>
                <span
                  className="block mt-2 font-mono-tech uppercase"
                  style={{
                    fontSize: '0.64rem',
                    letterSpacing: '0.15em',
                    color: 'var(--dim)',
                  }}
                >
                  {stat.label}
                </span>
              </li>
            ))}
          </ul>

          <div
            className="hidden sm:flex flex-col items-end gap-1.5 font-mono-tech uppercase"
            style={{
              fontSize: '0.68rem',
              letterSpacing: '0.14em',
              color: 'var(--dim)',
            }}
          >
            <span className="hidden lg:inline">
              <span style={{ color: 'var(--accent)' }}>{HERO_COPY.particlesLabel}</span>{' '}
              <span ref={particleCountRef} style={{ color: 'var(--chrome)' }}>
                2,148 / 2,400
              </span>
            </span>
            <span ref={ptrRef} style={{ color: 'var(--chrome)' }}>
              PTR +0.00 +0.00
            </span>
            <span>
              LISBON <span style={{ color: 'var(--accent)' }}>{clock}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
