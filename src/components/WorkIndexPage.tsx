import { useState } from 'react';
import { MEDIA, PROJECTS, WORK_SECTION_COPY, type ProjectTag } from '../data/siteContent';
import { filterProjectsByTag } from '../utils/portfolioLogic';
import { ContactBand } from './ContactBand';
import { WorkRowList } from './WorkRowList';

interface WorkIndexPageProps {
  onSelectProject: (slug: string) => void;
  onOpenBrief: () => void;
}

export function WorkIndexPage({ onSelectProject, onOpenBrief }: WorkIndexPageProps) {
  const [activeTag, setActiveTag] = useState<ProjectTag>('All');
  const filteredProjects = filterProjectsByTag(PROJECTS, activeTag);

  return (
    <div>
      {/* Work Hero Band with lab-dissolve.jpg */}
      <section
        aria-labelledby="work-page-heading"
        className="relative overflow-x-clip isolate"
        style={{
          paddingTop: 'clamp(124px, 14vw, 176px)',
          paddingBottom: 'clamp(56px, 7vw, 88px)',
        }}
      >
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <img
            src={MEDIA.labDissolve}
            alt=""
            width={1376}
            height={768}
            className="w-full h-full object-cover object-[78%_center] opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(5,5,5,0.96) 0%, rgba(5,5,5,0.82) 45%, rgba(5,5,5,0.18) 80%, rgba(5,5,5,0.35) 100%), linear-gradient(180deg, rgba(5,5,5,0.5) 0%, transparent 25%, rgba(5,5,5,0.98) 100%)',
            }}
          />
        </div>

        <div className="container-grid relative z-10">
          <p
            className="font-mono-tech uppercase mb-5"
            style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
          >
            <span style={{ color: 'var(--accent)' }}>{WORK_SECTION_COPY.index}</span>{' '}
            <span className="ml-2" style={{ color: 'var(--chrome)' }}>
              {WORK_SECTION_COPY.pageKicker}
            </span>
          </p>

          <h1
            id="work-page-heading"
            className="font-display font-bold tracking-[-0.04em] leading-[0.98] max-w-[820px]"
            style={{ fontSize: 'var(--text-hero)', color: 'var(--fg)', textWrap: 'balance' }}
          >
            {WORK_SECTION_COPY.pageHeadingLead}{' '}
            <span style={{ color: 'var(--accent)' }}>
              {WORK_SECTION_COPY.pageHeadingAccent}
            </span>
            .
          </h1>

          <p
            className="mt-6 max-w-[460px]"
            style={{ fontSize: 'var(--text-lead)', lineHeight: 1.6, color: 'var(--chrome)' }}
          >
            {WORK_SECTION_COPY.pageSubhead}
          </p>

          {/* Interactive Filter Bar */}
          <div
            role="group"
            aria-label="Filter projects by discipline"
            className="mt-10 flex flex-wrap items-center gap-3"
          >
            {WORK_SECTION_COPY.filters.map((tag) => {
              const isSelected = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveTag(tag)}
                  className="font-mono-tech uppercase rounded-full min-h-[44px] px-5 transition-colors duration-200 cursor-pointer whitespace-nowrap"
                  style={{
                    fontSize: '0.72rem',
                    letterSpacing: '0.14em',
                    backgroundColor: isSelected ? 'var(--pill-bg)' : 'rgba(5, 5, 5, 0.72)',
                    color: isSelected ? 'var(--pill-fg)' : 'var(--chrome)',
                    border: isSelected
                      ? '1px solid var(--pill-bg)'
                      : '1px solid var(--line-strong)',
                    fontWeight: isSelected ? 500 : 400,
                  }}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <p
            role="status"
            aria-live="polite"
            className="mt-4 font-mono-tech uppercase"
            style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--dim)' }}
          >
            Showing {filteredProjects.length} of {PROJECTS.length} projects
          </p>
        </div>
      </section>

      {/* Filtered Work List */}
      <section aria-label="Projects list" className="pb-20 md:pb-28">
        <div className="container-grid">
          <WorkRowList
            projects={filteredProjects}
            onSelectProject={onSelectProject}
          />
        </div>
      </section>

      {/* R&D Visual Studies (uses lily-2.jpg & lab-dissolve.jpg explicitly) */}
      <section
        aria-labelledby="studies-heading"
        className="pb-24"
        style={{ borderTop: '1px solid var(--line)', paddingTop: 'clamp(56px, 7vw, 88px)' }}
      >
        <div className="container-grid">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p
                className="font-mono-tech uppercase mb-2"
                style={{ fontSize: '0.7rem', letterSpacing: '0.15em', color: 'var(--accent)' }}
              >
                R&amp;D STUDIES
              </p>
              <h2
                id="studies-heading"
                className="font-display font-bold tracking-[-0.03em]"
                style={{ fontSize: 'clamp(1.6rem, 3vw, 2.4rem)', color: 'var(--fg)' }}
              >
                Shader &amp; chrome experiments
              </h2>
            </div>
            <p className="font-mono-tech uppercase" style={{ fontSize: '0.7rem', letterSpacing: '0.14em', color: 'var(--dim)' }}>
              WEBGL / GLSL / BLENDER
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <figure className="m-0">
              <div
                className="corner-brackets overflow-hidden aspect-[16/9]"
                style={{ backgroundColor: 'var(--graphite)', border: '1px solid var(--line)' }}
              >
                <span className="corner-bracket tl" aria-hidden="true" />
                <span className="corner-bracket br" aria-hidden="true" />
                <img
                  src={MEDIA.lily2}
                  alt="Lilium chrome specular reflection study on pure black"
                  width={1376}
                  height={768}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption
                className="mt-3 font-mono-tech uppercase"
                style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--dim)' }}
              >
                STUDY 01 — LILIUM.CHROME SPECULAR PASS
              </figcaption>
            </figure>

            <figure className="m-0">
              <div
                className="corner-brackets overflow-hidden aspect-[16/9]"
                style={{ backgroundColor: 'var(--graphite)', border: '1px solid var(--line)' }}
              >
                <span className="corner-bracket tl" aria-hidden="true" />
                <span className="corner-bracket br" aria-hidden="true" />
                <img
                  src={MEDIA.labDissolve}
                  alt="Liquid chrome ribbon dissolving into 40,000 GPU particles"
                  width={1376}
                  height={768}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption
                className="mt-3 font-mono-tech uppercase"
                style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--dim)' }}
              >
                STUDY 02 — CURL-NOISE PARTICLE DISSOLVE
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <ContactBand onOpenBrief={onOpenBrief} />
    </div>
  );
}
