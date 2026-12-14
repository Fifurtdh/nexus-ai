import { useEffect, useState } from 'react';
import { PROJECTS, type ProjectItem, type ProjectMetric } from '../data/siteContent';
import { useInViewOnce, useReducedMotion } from '../hooks/usePortfolioHooks';
import { formatMetricValue, getProjectAndNext } from '../utils/portfolioLogic';
import { ContactBand } from './ContactBand';

interface CaseStudyPageProps {
  slug: string;
  onSelectProject: (slug: string) => void;
  onBackToWork: () => void;
  onOpenBrief: () => void;
}

function MetricCounter({
  metric,
  active,
  reducedMotion,
}: {
  metric: ProjectMetric;
  active: boolean;
  reducedMotion: boolean;
}) {
  const [displayValue, setDisplayValue] = useState(
    reducedMotion ? metric.value : 0,
  );

  useEffect(() => {
    if (reducedMotion || !active) {
      if (reducedMotion) setDisplayValue(metric.value);
      return;
    }
    let rafId = 0;
    const duration = 680;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(metric.value * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplayValue(metric.value);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [active, metric.value, reducedMotion]);

  return (
    <div
      className="pt-5"
      style={{ borderTop: '1px solid var(--line)' }}
    >
      <p
        className="font-display font-bold tabular-nums leading-none"
        style={{ fontSize: 'clamp(2.2rem, 4.4vw, 3.8rem)', color: 'var(--accent)' }}
      >
        {formatMetricValue(displayValue, metric.decimals, metric.suffix)}
      </p>
      <p
        className="mt-3 font-mono-tech uppercase"
        style={{ fontSize: '0.7rem', letterSpacing: '0.15em', color: 'var(--chrome)' }}
      >
        {metric.label}
      </p>
    </div>
  );
}

export function CaseStudyPage({
  slug,
  onSelectProject,
  onBackToWork,
  onOpenBrief,
}: CaseStudyPageProps) {
  const resolved = getProjectAndNext(PROJECTS, slug);
  const reducedMotion = useReducedMotion();
  const resultsView = useInViewOnce<HTMLElement>();

  if (!resolved) {
    return null;
  }

  const { project, nextProject }: { project: ProjectItem; nextProject: ProjectItem } = resolved;

  return (
    <div>
      {/* Case Study Hero */}
      <article>
        <section
          aria-labelledby="case-title"
          style={{
            paddingTop: 'clamp(124px, 14vw, 172px)',
            paddingBottom: 'clamp(44px, 6vw, 72px)',
          }}
        >
          <div className="container-grid">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <p
                className="font-mono-tech uppercase"
                style={{ fontSize: '0.74rem', letterSpacing: '0.16em' }}
              >
                <span style={{ color: 'var(--accent)' }}>{project.indexLabel}</span>
                <span className="ml-3" style={{ color: 'var(--chrome)' }}>
                  {project.kind}
                </span>
              </p>

              <a
                href="#/work"
                onClick={(e) => {
                  e.preventDefault();
                  onBackToWork();
                }}
                className="font-mono-tech uppercase inline-flex items-center gap-2 min-h-[44px] transition-colors hover:text-[var(--accent)]"
                style={{ fontSize: '0.72rem', letterSpacing: '0.14em', color: 'var(--dim)' }}
              >
                <span aria-hidden="true">←</span>
                <span>All work</span>
              </a>
            </div>

            <h1
              id="case-title"
              className="font-display font-bold tracking-[-0.04em] leading-[0.98]"
              style={{ fontSize: 'var(--text-hero)', color: 'var(--fg)' }}
            >
              {project.title}
            </h1>

            <p
              className="mt-6 max-w-[680px]"
              style={{ fontSize: 'clamp(1.08rem, 1.5vw, 1.32rem)', lineHeight: 1.55, color: 'var(--chrome)' }}
            >
              {project.summary}
            </p>

            {/* Hero Bracketed Artwork */}
            <figure className="mt-12 m-0">
              <div
                className="corner-brackets overflow-hidden aspect-[16/9]"
                style={{
                  backgroundColor: 'var(--graphite)',
                  border: '1px solid var(--line)',
                }}
              >
                <span className="corner-bracket tl" aria-hidden="true" />
                <span className="corner-bracket tr" aria-hidden="true" />
                <span className="corner-bracket bl" aria-hidden="true" />
                <span className="corner-bracket br" aria-hidden="true" />
                <img
                  src={project.image}
                  alt={project.imageAlt}
                  width={1376}
                  height={768}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: project.imagePos }}
                />
              </div>
              <figcaption
                className="mt-3 font-mono-tech uppercase"
                style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
              >
                {project.figureLabel}
              </figcaption>
            </figure>

            {/* 4-Column Project Metadata Strip */}
            <dl className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 m-0">
              {[
                { label: 'Client', value: project.client },
                { label: 'Role', value: project.role },
                { label: 'Year', value: project.year },
                { label: 'Stack', value: project.stack },
              ].map((meta) => (
                <div
                  key={meta.label}
                  className="pt-4"
                  style={{ borderTop: '1px solid var(--line)' }}
                >
                  <dt
                    className="font-mono-tech uppercase mb-2"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    {meta.label}
                  </dt>
                  <dd className="m-0" style={{ fontSize: '0.98rem', color: 'var(--fg)' }}>
                    {meta.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* The Brief */}
        <section
          aria-labelledby="brief-heading"
          style={{ paddingBlock: 'clamp(56px, 7vw, 96px)' }}
        >
          <div className="container-grid grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-8 lg:gap-16">
            <h2
              id="brief-heading"
              className="font-mono-tech uppercase font-normal"
              style={{ fontSize: '0.74rem', letterSpacing: '0.16em', color: 'var(--accent)' }}
            >
              The brief
            </h2>
            <div className="flex flex-col gap-6 max-w-[680px]">
              {project.brief.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 20)}
                  style={{ fontSize: 'clamp(1.06rem, 1.35vw, 1.24rem)', lineHeight: 1.65, color: 'var(--fg)' }}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </section>

        {/* Approach 3-Step Grid */}
        <section
          aria-labelledby="approach-heading"
          className="services-surface"
          style={{ paddingBlock: 'clamp(64px, 8vw, 108px)' }}
        >
          <div className="container-grid">
            <h2
              id="approach-heading"
              className="font-mono-tech uppercase font-normal mb-10"
              style={{ fontSize: '0.74rem', letterSpacing: '0.16em', color: 'var(--accent)' }}
            >
              Approach
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {project.steps.map((step) => (
                <div
                  key={step.number}
                  className="pt-6"
                  style={{ borderTop: '1px solid var(--line)' }}
                >
                  <span
                    className="font-mono-tech block mb-4"
                    style={{ fontSize: '0.74rem', letterSpacing: '0.15em', color: 'var(--accent)' }}
                  >
                    {step.number}
                  </span>
                  <h3
                    className="font-display font-bold mb-3"
                    style={{ fontSize: '1.35rem', color: 'var(--fg)' }}
                  >
                    {step.title}
                  </h3>
                  <p style={{ fontSize: '0.96rem', lineHeight: 1.65, color: 'var(--chrome)' }}>
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Results Metrics */}
        <section
          ref={resultsView.ref}
          aria-labelledby="results-heading"
          style={{ paddingBlock: 'clamp(64px, 8vw, 104px)' }}
        >
          <div className="container-grid">
            <h2
              id="results-heading"
              className="font-mono-tech uppercase font-normal mb-10"
              style={{ fontSize: '0.74rem', letterSpacing: '0.16em', color: 'var(--accent)' }}
            >
              Results
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
              {project.results.map((metric) => (
                <MetricCounter
                  key={metric.label}
                  metric={metric}
                  active={resultsView.visible}
                  reducedMotion={reducedMotion}
                />
              ))}
            </div>

            {/* Study Frames 1/2 & 2/2 */}
            <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-6">
              {project.frames.map((frame) => (
                <figure key={frame.caption} className="m-0">
                  <div
                    className="corner-brackets overflow-hidden aspect-[16/10]"
                    style={{ backgroundColor: 'var(--graphite)', border: '1px solid var(--line)' }}
                  >
                    <span className="corner-bracket tl" aria-hidden="true" />
                    <span className="corner-bracket br" aria-hidden="true" />
                    <img
                      src={frame.src}
                      alt={frame.alt}
                      width={1376}
                      height={860}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption
                    className="mt-3 font-mono-tech uppercase"
                    style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
                  >
                    {frame.caption}
                  </figcaption>
                </figure>
              ))}
            </div>

            {/* Client Testimonial Quote */}
            <blockquote
              className="mt-16 m-0 pt-10 max-w-[840px]"
              style={{ borderTop: '1px solid var(--line)' }}
            >
              <p
                className="font-display font-bold tracking-[-0.025em] leading-[1.2]"
                style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2.35rem)', color: 'var(--fg)' }}
              >
                “{project.quote.text}”
              </p>
              <footer
                className="mt-5 font-mono-tech uppercase"
                style={{ fontSize: '0.72rem', letterSpacing: '0.15em', color: 'var(--accent)' }}
              >
                {project.quote.author}
              </footer>
            </blockquote>
          </div>
        </section>

        {/* Next Project Band */}
        <section
          aria-label="Next case study"
          style={{
            borderTop: '1px solid var(--line)',
            paddingBlock: 'clamp(48px, 6vw, 76px)',
          }}
        >
          <div className="container-grid">
            <a
              href={`#/work/${nextProject.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectProject(nextProject.slug);
              }}
              className="group flex flex-col md:flex-row md:items-center justify-between gap-6 py-4"
            >
              <div>
                <span
                  className="font-mono-tech uppercase block mb-2"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.16em', color: 'var(--dim)' }}
                >
                  Next project · {nextProject.number}
                </span>
                <span
                  className="font-display font-bold tracking-[-0.03em] block transition-colors group-hover:text-[var(--accent)]"
                  style={{ fontSize: 'clamp(2rem, 4.5vw, 3.75rem)', color: 'var(--fg)' }}
                >
                  {nextProject.title} →
                </span>
              </div>
              <div
                className="w-full md:w-[260px] aspect-[16/10] overflow-hidden shrink-0"
                style={{ backgroundColor: 'var(--graphite)', border: '1px solid var(--line)' }}
              >
                <img
                  src={nextProject.image}
                  alt={nextProject.imageAlt}
                  width={520}
                  height={325}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  style={{ objectPosition: nextProject.imagePos }}
                />
              </div>
            </a>
          </div>
        </section>
      </article>

      <ContactBand onOpenBrief={onOpenBrief} />
    </div>
  );
}
