import { ABOUT_COPY, MEDIA } from '../data/siteContent';
import { useInViewOnce, useLisbonClock } from '../hooks/usePortfolioHooks';

export function AboutSection() {
  const { clock, zone } = useLisbonClock();
  const { ref, visible } = useInViewOnce<HTMLElement>();

  return (
    <section
      id="about"
      ref={ref}
      aria-labelledby="about-heading"
      style={{ paddingBlock: 'var(--section-py)' }}
    >
      <div className={`container-grid reveal-ready ${visible ? 'is-visible' : ''}`}>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] gap-12 lg:gap-20 items-start">
          {/* Portrait Figure */}
          <figure className="m-0">
            <div
              className="corner-brackets overflow-hidden"
              style={{
                aspectRatio: '896 / 1200',
                backgroundColor: 'var(--graphite)',
                border: '1px solid var(--line)',
              }}
            >
              <span className="corner-bracket tl" aria-hidden="true" />
              <span className="corner-bracket tr" aria-hidden="true" />
              <span className="corner-bracket bl" aria-hidden="true" />
              <span className="corner-bracket br" aria-hidden="true" />

              <img
                src={MEDIA.aboutPortrait}
                alt={ABOUT_COPY.portraitAlt}
                width={896}
                height={1200}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>

            <figcaption
              className="mt-3.5 flex items-center justify-between gap-4 font-mono-tech uppercase"
              style={{
                fontSize: '0.68rem',
                letterSpacing: '0.13em',
                color: 'var(--dim)',
              }}
            >
              <span>{ABOUT_COPY.figureCaption}</span>
              <span>
                {clock} {zone}
              </span>
            </figcaption>
          </figure>

          {/* Editorial Bio & Studio Specs */}
          <div>
            <p
              className="font-mono-tech uppercase mb-5"
              style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
            >
              <span style={{ color: 'var(--accent)' }}>{ABOUT_COPY.index}</span>{' '}
              <span className="ml-2" style={{ color: 'var(--chrome)' }}>
                {ABOUT_COPY.kicker}
              </span>
            </p>

            <h2
              id="about-heading"
              className="font-display font-bold tracking-[-0.035em] leading-[1.03]"
              style={{
                fontSize: 'var(--text-h2)',
                color: 'var(--fg)',
                textWrap: 'balance',
              }}
            >
              {ABOUT_COPY.headingLead}{' '}
              <span style={{ color: 'var(--accent)' }}>
                {ABOUT_COPY.headingAccent}
              </span>
              {ABOUT_COPY.headingPunctuation}
            </h2>

            <div className="mt-8 flex flex-col gap-5 max-w-[580px]">
              {ABOUT_COPY.paragraphs.map((text) => (
                <p
                  key={text.slice(0, 24)}
                  style={{
                    fontSize: 'var(--text-lead)',
                    lineHeight: 1.65,
                    color: 'var(--chrome)',
                  }}
                >
                  {text}
                </p>
              ))}
            </div>

            {/* 2x2 Definition List */}
            <dl className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-7 m-0">
              {ABOUT_COPY.specs.map((spec) => {
                const isTime = spec.value === 'dynamic-lisbon-time';
                return (
                  <div
                    key={spec.label}
                    className="pt-4"
                    style={{ borderTop: '1px solid var(--line)' }}
                  >
                    <dt
                      className="font-mono-tech uppercase mb-2"
                      style={{
                        fontSize: '0.67rem',
                        letterSpacing: '0.15em',
                        color: 'var(--dim)',
                      }}
                    >
                      {spec.label}
                    </dt>
                    <dd
                      className={`m-0 ${isTime ? 'font-mono-tech' : 'font-text'}`}
                      style={{
                        fontSize: '0.98rem',
                        color: isTime ? 'var(--accent)' : 'var(--fg)',
                      }}
                    >
                      {isTime ? `${clock} Lisbon` : spec.value}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {/* Selected Clients Strip */}
            <div
              className="mt-12 pt-6"
              style={{ borderTop: '1px solid var(--line)' }}
            >
              <ul
                aria-label="Selected clients"
                className="list-none m-0 p-0 flex flex-wrap gap-x-6 gap-y-2.5 font-mono-tech uppercase"
                style={{
                  fontSize: '0.73rem',
                  letterSpacing: '0.12em',
                  color: 'var(--dim)',
                }}
              >
                {ABOUT_COPY.clients.map((client) => (
                  <li key={client} className="whitespace-nowrap">
                    <span style={{ color: 'var(--accent)' }} aria-hidden="true">/</span>
                    <span className="ml-1" style={{ color: 'var(--chrome)' }}>
                      {client}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
