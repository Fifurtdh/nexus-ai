import { SITE_BRAND, SOCIAL_LINKS } from '../data/siteContent';
import { useLisbonClock } from '../hooks/usePortfolioHooks';

interface FooterProps {
  onNavigate: (hash: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { clock } = useLisbonClock();

  const pageLinks = [
    { label: 'Work', hash: '#/work' },
    { label: 'Services', hash: '#services' },
    { label: 'About', hash: '#about' },
    { label: 'Contact', hash: '#/contact' },
  ];

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    onNavigate(hash);
  };

  return (
    <footer
      id="foot"
      className="relative overflow-hidden"
      style={{
        backgroundColor: 'var(--bg)',
        borderTop: '1px solid var(--line)',
        paddingTop: 'clamp(56px, 7vw, 96px)',
      }}
    >
      <div className="container-grid">
        {/* 4-column top grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr] gap-10 lg:gap-8">
          <div>
            <p
              className="max-w-[270px]"
              style={{ fontSize: '0.96rem', lineHeight: 1.6, color: 'var(--chrome)' }}
            >
              {SITE_BRAND.footerBio}
            </p>
            <p
              className="mt-5 inline-flex items-center gap-2 font-mono-tech uppercase"
              style={{
                fontSize: '0.7rem',
                letterSpacing: '0.15em',
                color: 'var(--accent)',
              }}
            >
              <span className="km-dot" aria-hidden="true" />
              <span>{SITE_BRAND.availabilityLong}</span>
            </p>
          </div>

          <nav aria-label="Pages">
            <h3
              className="font-mono-tech uppercase mb-4 font-normal"
              style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
            >
              Pages
            </h3>
            <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
              {pageLinks.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.hash}
                    onClick={(e) => handleLink(e, item.hash)}
                    className="inline-flex items-center min-h-[36px] transition-colors hover:text-[var(--accent)]"
                    style={{ fontSize: '0.96rem', color: 'var(--fg)' }}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Social">
            <h3
              className="font-mono-tech uppercase mb-4 font-normal"
              style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
            >
              Elsewhere
            </h3>
            <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
              {SOCIAL_LINKS.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center min-h-[36px] transition-colors hover:text-[var(--accent)]"
                    style={{ fontSize: '0.96rem', color: 'var(--fg)' }}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3
              className="font-mono-tech uppercase mb-4 font-normal"
              style={{ fontSize: '0.68rem', letterSpacing: '0.15em', color: 'var(--dim)' }}
            >
              Local time
            </h3>
            <p
              className="font-mono-tech uppercase"
              style={{ fontSize: '0.94rem', letterSpacing: '0.06em', color: 'var(--fg)' }}
            >
              {clock} LISBON
            </p>
            <p
              className="mt-2 font-mono-tech"
              style={{ fontSize: '0.78rem', letterSpacing: '0.06em', color: 'var(--dim)' }}
            >
              {SITE_BRAND.coordinates}
            </p>
          </div>
        </div>

        {/* Legal / Colophon row */}
        <div
          className="mt-14 pt-6 pb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono-tech uppercase"
          style={{
            borderTop: '1px solid var(--line)',
            fontSize: '0.68rem',
            letterSpacing: '0.14em',
            color: 'var(--dim)',
          }}
        >
          <span>{SITE_BRAND.copyright}</span>
          <span>{SITE_BRAND.colophon}</span>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center min-h-[44px] transition-colors hover:text-[var(--accent)]"
            style={{ color: 'var(--chrome)' }}
          >
            Back to top ↑
          </a>
        </div>
      </div>

      {/* Monumental Display Wordmark */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden pt-2 select-none"
      >
        <div className="footer-wordmark">{SITE_BRAND.name}</div>
      </div>
    </footer>
  );
}
