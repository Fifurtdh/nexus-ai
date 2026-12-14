import { useEffect, useRef, useState } from 'react';
import { SITE_BRAND } from '../data/siteContent';
import type { AppRoute } from '../utils/portfolioLogic';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (hash: string) => void;
}

export function Header({ route, onNavigate }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock scroll & manage Escape + focus trap for mobile drawer
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawer = drawerRef.current;
    const focusables = drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled])',
    );
    focusables?.[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
        return;
      }
      if (e.key === 'Tab' && focusables && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(target);
  };

  const navItems = [
    { label: 'Work', hash: '#/work', active: route.view === 'work' || route.view === 'case' },
    { label: 'Services', hash: '#services', active: route.view === 'home' && route.section === 'services' },
    { label: 'About', hash: '#about', active: route.view === 'home' && route.section === 'about' },
    { label: 'Contact', hash: '#/contact', active: route.view === 'contact' },
  ];

  return (
    <>
      <div className="top-ambient-rim" aria-hidden="true" />
      <header
        id="nav"
        className="fixed top-0 left-0 right-0 z-50 transition-colors duration-300"
        style={{
          backgroundColor: scrolled || menuOpen ? 'var(--surface-nav)' : 'transparent',
          borderBottom: scrolled || menuOpen ? '1px solid var(--line)' : '1px solid transparent',
        }}
      >
        <nav
          aria-label="Primary"
          className="flex items-center justify-between gap-6"
          style={{
            paddingInline: 'var(--gutter)',
            paddingBlock: scrolled ? '14px' : '20px',
            transition: 'padding 300ms var(--ease-out-smooth)',
          }}
        >
          {/* Zone 1: Brand wordmark + chrome orb */}
          <a
            href="#top"
            aria-label={`${SITE_BRAND.name}, home`}
            onClick={(e) => handleNavClick(e, '#top')}
            className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <span className="km-brand-orb" aria-hidden="true" />
            <span
              className="font-display font-bold tracking-[0.14em] uppercase"
              style={{ fontSize: '0.88rem', color: 'var(--fg)' }}
            >
              {SITE_BRAND.name}
            </span>
          </a>

          {/* Zone 2: Desktop primary links */}
          <ul className="hidden md:flex items-center gap-9 list-none m-0 p-0">
            {navItems.map((item) => (
              <li key={item.label}>
                <a
                  href={item.hash}
                  onClick={(e) => handleNavClick(e, item.hash)}
                  aria-current={item.active ? 'page' : undefined}
                  className="font-mono-tech uppercase whitespace-nowrap shrink-0 inline-flex items-center min-h-[44px] transition-colors duration-200 relative"
                  style={{
                    fontSize: '0.73rem',
                    letterSpacing: '0.16em',
                    color: item.active ? 'var(--accent)' : 'var(--chrome)',
                  }}
                >
                  <span className="hover:text-[var(--fg)] transition-colors">
                    {item.label}
                  </span>
                  {item.active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-2 h-[1px]"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>

          {/* Zone 3: Availability + Primary Action (desktop) / Menu toggle (mobile) */}
          <div className="flex items-center gap-5 shrink-0">
            <span
              className="hidden lg:inline-flex items-center gap-2 font-mono-tech uppercase whitespace-nowrap shrink-0"
              style={{
                fontSize: '0.72rem',
                letterSpacing: '0.14em',
                color: 'var(--chrome)',
              }}
            >
              <span className="km-dot" aria-hidden="true" />
              {SITE_BRAND.availabilityShort}
            </span>

            <a
              href="#/contact"
              onClick={(e) => handleNavClick(e, '#/contact')}
              className="hidden md:inline-flex km-pill km-pill-solid"
              style={{ padding: '0.68em 1.3em', fontSize: '0.86rem' }}
            >
              Start a project
            </a>

            <button
              ref={toggleBtnRef}
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden inline-grid place-items-center w-11 h-11 rounded-full transition-colors"
              style={{
                border: '1px solid var(--line-strong)',
                backgroundColor: 'rgba(26, 26, 26, 0.55)',
                color: 'var(--fg)',
              }}
            >
              <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
              <span className="flex flex-col gap-1.5 w-4" aria-hidden="true">
                <span
                  className="block h-[1.5px] w-full transition-transform duration-200"
                  style={{
                    backgroundColor: 'var(--fg)',
                    transform: menuOpen ? 'translateY(3.75px) rotate(45deg)' : 'none',
                  }}
                />
                <span
                  className="block h-[1.5px] w-full transition-transform duration-200"
                  style={{
                    backgroundColor: 'var(--fg)',
                    transform: menuOpen ? 'translateY(-3.75px) rotate(-45deg)' : 'none',
                  }}
                />
              </span>
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Navigation Drawer */}
      {menuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-40 md:hidden flex flex-col justify-between pt-28 pb-10 px-6"
          style={{ backgroundColor: 'var(--bg)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMenuOpen(false);
              toggleBtnRef.current?.focus();
            }
          }}
        >
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {navItems.map((item, idx) => (
              <li
                key={item.label}
                style={{ borderBottom: '1px solid var(--line)' }}
              >
                <a
                  href={item.hash}
                  onClick={(e) => handleNavClick(e, item.hash)}
                  className="flex items-baseline justify-between py-5 min-h-[56px]"
                >
                  <span
                    className="font-display font-bold"
                    style={{
                      fontSize: '2.15rem',
                      color: item.active ? 'var(--accent)' : 'var(--fg)',
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    className="font-mono-tech"
                    style={{ fontSize: '0.75rem', color: 'var(--dim)' }}
                  >
                    0{idx + 1}
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-5">
            <a
              href="#/contact"
              onClick={(e) => handleNavClick(e, '#/contact')}
              className="km-pill km-pill-solid w-full"
            >
              Start a project
              <span className="km-pill-arrow" aria-hidden="true">→</span>
            </a>

            <div className="flex items-center justify-between font-mono-tech text-xs" style={{ color: 'var(--dim)' }}>
              <span className="inline-flex items-center gap-2">
                <span className="km-dot" aria-hidden="true" />
                {SITE_BRAND.availabilityShort}
              </span>
              <a
                href={`mailto:${SITE_BRAND.emailFull}`}
                className="underline"
                style={{ color: 'var(--chrome)' }}
              >
                {SITE_BRAND.emailFull}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
