import { useCallback, useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { CaseStudyPage } from './components/CaseStudyPage';
import { ContactBand } from './components/ContactBand';
import { ContactPage } from './components/ContactPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { WorkIndexPage } from './components/WorkIndexPage';
import { WorkRowList } from './components/WorkRowList';
import { PROJECTS, SITE_BRAND, WORK_SECTION_COPY } from './data/siteContent';
import { useInViewOnce } from './hooks/usePortfolioHooks';
import { type AppRoute, parseRoute } from './utils/portfolioLogic';

function HomeSelectedWork({
  onSelectProject,
  onViewAllWork,
}: {
  onSelectProject: (slug: string) => void;
  onViewAllWork: () => void;
}) {
  const { ref, visible } = useInViewOnce<HTMLElement>();

  return (
    <section
      id="work"
      ref={ref}
      aria-labelledby="selected-work-heading"
      style={{ paddingBlock: 'var(--section-py)' }}
    >
      <div className={`container-grid reveal-ready ${visible ? 'is-visible' : ''}`}>
        <header className="max-w-[760px] mb-14 md:mb-20">
          <p
            className="font-mono-tech uppercase mb-5"
            style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
          >
            <span style={{ color: 'var(--accent)' }}>{WORK_SECTION_COPY.index}</span>{' '}
            <span className="ml-2" style={{ color: 'var(--chrome)' }}>
              {WORK_SECTION_COPY.kicker}
            </span>
          </p>

          <h2
            id="selected-work-heading"
            className="font-display font-bold tracking-[-0.035em] leading-[1.0]"
            style={{ fontSize: 'var(--text-h2)', color: 'var(--fg)' }}
          >
            {WORK_SECTION_COPY.headingLead}{' '}
            <span style={{ color: 'var(--accent)' }}>
              {WORK_SECTION_COPY.headingAccent}
            </span>
          </h2>

          <p
            className="mt-6 max-w-[490px]"
            style={{ fontSize: 'var(--text-lead)', lineHeight: 1.6, color: 'var(--chrome)' }}
          >
            {WORK_SECTION_COPY.subhead}
          </p>
        </header>

        <WorkRowList projects={PROJECTS} onSelectProject={onSelectProject} />

        <div className="mt-12 flex justify-start">
          <a
            href="#/work"
            onClick={(e) => {
              e.preventDefault();
              onViewAllWork();
            }}
            className="font-mono-tech uppercase inline-flex items-center gap-3 min-h-[44px] pb-1 border-b transition-colors hover:text-[var(--accent)] hover:border-[var(--accent)]"
            style={{
              fontSize: '0.75rem',
              letterSpacing: '0.16em',
              color: 'var(--fg)',
              borderColor: 'var(--line-strong)',
            }}
          >
            <span>{WORK_SECTION_COPY.viewAllLabel}</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(typeof window !== 'undefined' ? window.location.hash : ''),
  );
  const [preselectedService, setPreselectedService] = useState<string | undefined>(
    undefined,
  );

  // Sync browser hash & Back/Forward buttons
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Update document title & scroll position on view change
  useEffect(() => {
    if (route.view === 'home') {
      document.title = SITE_BRAND.fullTitle;
      if (route.section && route.section !== 'top') {
        window.requestAnimationFrame(() => {
          const target = document.getElementById(route.section!);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      } else if (route.section === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });

    if (route.view === 'work') {
      document.title = `Work — ${SITE_BRAND.name}`;
    } else if (route.view === 'contact') {
      document.title = `Contact — ${SITE_BRAND.name}`;
    } else if (route.view === 'case') {
      const proj = PROJECTS.find((p) => p.slug === route.slug);
      document.title = proj ? `${proj.title} — ${SITE_BRAND.name}` : SITE_BRAND.fullTitle;
    }
  }, [route]);

  const navigate = useCallback((hash: string) => {
    const next = parseRoute(hash);
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute(next);

    // Handle clicking an anchor that is already active on home
    if (next.view === 'home' && next.section) {
      if (next.section === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        window.requestAnimationFrame(() => {
          document
            .getElementById(next.section!)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }
  }, []);

  const handleSelectProject = useCallback(
    (slug: string) => {
      navigate(`#/work/${slug}`);
    },
    [navigate],
  );

  const handleSelectService = useCallback(
    (serviceTitle: string) => {
      const mapped =
        serviceTitle.includes('Product')
          ? 'Product 3D'
          : serviceTitle.includes('Creative')
            ? 'Not sure yet'
            : 'Interactive site';
      setPreselectedService(mapped);
      navigate('#/contact');
    },
    [navigate],
  );

  return (
    <div className="min-h-[100dvh] flex flex-col" style={{ backgroundColor: 'var(--bg)' }}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <Header route={route} onNavigate={navigate} />

      <main id="main" className="flex-1">
        {route.view === 'home' && (
          <>
            <HeroSection onNavigate={navigate} />
            <HomeSelectedWork
              onSelectProject={handleSelectProject}
              onViewAllWork={() => navigate('#/work')}
            />
            <ServicesSection onSelectService={handleSelectService} />
            <AboutSection />
            <ContactBand onOpenBrief={() => navigate('#/contact')} />
          </>
        )}

        {route.view === 'work' && (
          <WorkIndexPage
            onSelectProject={handleSelectProject}
            onOpenBrief={() => navigate('#/contact')}
          />
        )}

        {route.view === 'case' && (
          <CaseStudyPage
            slug={route.slug}
            onSelectProject={handleSelectProject}
            onBackToWork={() => navigate('#/work')}
            onOpenBrief={() => navigate('#/contact')}
          />
        )}

        {route.view === 'contact' && (
          <ContactPage initialProjectType={preselectedService} />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
