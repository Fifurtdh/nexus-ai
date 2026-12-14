import { useState } from 'react';
import { MEDIA, SERVICES_COPY, type ServiceItem } from '../data/siteContent';
import { useInViewOnce, useReducedMotion } from '../hooks/usePortfolioHooks';

interface ServicesSectionProps {
  onSelectService: (serviceTitle: string) => void;
}

interface TiltState {
  rx: number;
  ry: number;
  active: boolean;
}

function ServiceObjectCard({
  item,
  index,
  reducedMotion,
  onSelectService,
}: {
  item: ServiceItem;
  index: number;
  reducedMotion: boolean;
  onSelectService: (title: string) => void;
}) {
  const [tilt, setTilt] = useState<TiltState>({ rx: 0, ry: 0, active: false });

  // services-objects.jpg (1376x768) lays out 3 chrome objects in three equal horizontal thirds
  const spriteOffsets: Record<0 | 1 | 2, string> = {
    0: '0%',
    1: '-33.3333%',
    2: '-66.6667%',
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (reducedMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -py * 22,
      ry: px * 24,
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  const handleTapToggle = () => {
    setTilt((prev) => ({
      rx: prev.active ? 0 : -8,
      ry: prev.active ? 0 : 12,
      active: !prev.active,
    }));
  };

  return (
    <article
      className="flex flex-col"
      style={{ transitionDelay: `${index * 70}ms` }}
    >
      {/* Interactive 3D Chrome Object Stage */}
      <button
        type="button"
        aria-label={`Inspect ${item.title} chrome object`}
        aria-pressed={tilt.active}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleTapToggle}
        data-active={tilt.active ? 'true' : 'false'}
        className="svc-object-frame w-full bg-transparent border-0 p-0 mb-7 focus-visible:outline-2"
      >
        {/* Subtle lime radial studio glow behind the chrome sculpture */}
        <span
          aria-hidden="true"
          className="absolute inset-[14%] rounded-full pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle, rgba(198,255,61,0.18) 0%, rgba(198,255,61,0.04) 46%, transparent 72%)',
            opacity: tilt.active ? 1 : 0.65,
          }}
        />

        {/* Orbital wireframe ring matching live reference */}
        <span className="svc-orbit-ring" aria-hidden="true" />

        {/* Cropped chrome sculpture with 3D pointer tilt */}
        <span
          className="svc-object-sprite block"
          style={{
            transform: reducedMotion
              ? 'none'
              : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.05 : 1})`,
          }}
        >
          <img
            src={MEDIA.servicesObjects}
            alt={item.objectAlt}
            width={1376}
            height={768}
            loading="lazy"
            className="block h-full object-cover object-center pointer-events-none select-none"
            style={{
              width: '300%',
              maxWidth: 'none',
              transform: `translateX(${spriteOffsets[item.cropIndex]}) scale(1.06)`,
              transformOrigin: 'center center',
            }}
          />
        </span>

        {/* Delicate floating lime accent points around the object */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <circle cx="42" cy="186" r="2" fill="#C6FF3D" opacity={tilt.active ? 0.95 : 0.6} />
          <circle cx="198" cy="54" r="1.75" fill="#EDEFF2" opacity={tilt.active ? 0.9 : 0.55} />
          <circle cx="188" cy="176" r="1.5" fill="#C6FF3D" opacity={tilt.active ? 0.85 : 0.45} />
        </svg>
      </button>

      {/* Editorial Service Spec Sheet */}
      <div
        className="pt-6 flex-1 flex flex-col"
        style={{ borderTop: '1px solid var(--line)' }}
      >
        <p className="flex items-center justify-between font-mono-tech uppercase mb-4">
          <span style={{ fontSize: '0.72rem', letterSpacing: '0.14em', color: 'var(--accent)' }}>
            {item.number}
          </span>
          <span style={{ fontSize: '0.7rem', letterSpacing: '0.14em', color: 'var(--dim)' }}>
            {item.duration}
          </span>
        </p>

        <h3
          className="font-display font-bold tracking-[-0.02em] leading-[1.15]"
          style={{ fontSize: 'var(--text-h3)', color: 'var(--fg)' }}
        >
          {item.title}
        </h3>

        <p
          className="mt-3.5"
          style={{ fontSize: '0.96rem', lineHeight: 1.6, color: 'var(--chrome)' }}
        >
          {item.description}
        </p>

        <ul className="mt-6 mb-7 list-none p-0 flex flex-col gap-2.5 flex-1">
          {item.deliverables.map((line) => (
            <li
              key={line}
              className="flex items-start gap-2.5 text-sm"
              style={{ color: 'var(--muted)' }}
            >
              <span
                aria-hidden="true"
                className="font-mono-tech shrink-0 mt-0.5"
                style={{ color: 'var(--accent)', fontSize: '0.75rem' }}
              >
                —
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <div
          className="pt-5 flex items-center justify-between gap-4"
          style={{ borderTop: '1px solid var(--line)' }}
        >
          <span
            className="font-display font-bold"
            style={{ fontSize: '1.15rem', color: 'var(--fg)' }}
          >
            {item.price}
          </span>
          <button
            type="button"
            onClick={() => onSelectService(item.title)}
            className="font-mono-tech uppercase inline-flex items-center gap-1.5 min-h-[44px] px-1 transition-colors hover:text-[var(--accent)]"
            style={{
              fontSize: '0.7rem',
              letterSpacing: '0.14em',
              color: 'var(--chrome)',
            }}
          >
            <span>Inquire</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  const reducedMotion = useReducedMotion();
  const { ref, visible } = useInViewOnce<HTMLElement>();

  return (
    <section
      id="services"
      ref={ref}
      aria-labelledby="services-heading"
      className="services-surface"
      style={{ paddingBlock: 'var(--section-py)' }}
    >
      <div className={`container-grid reveal-ready ${visible ? 'is-visible' : ''}`}>
        <header className="max-w-[780px] mb-14 md:mb-20">
          <p
            className="font-mono-tech uppercase mb-5"
            style={{ fontSize: '0.72rem', letterSpacing: '0.16em' }}
          >
            <span style={{ color: 'var(--accent)' }}>{SERVICES_COPY.index}</span>{' '}
            <span className="ml-2" style={{ color: 'var(--chrome)' }}>
              {SERVICES_COPY.kicker}
            </span>
          </p>

          <h2
            id="services-heading"
            className="font-display font-bold tracking-[-0.035em] leading-[1.02]"
            style={{ fontSize: 'var(--text-h2)', color: 'var(--fg)', textWrap: 'balance' }}
          >
            {SERVICES_COPY.headingLead}{' '}
            <span className="block" style={{ color: 'var(--accent)' }}>
              {SERVICES_COPY.headingAccent}
            </span>
          </h2>

          <p
            className="mt-6 max-w-[460px]"
            style={{ fontSize: 'var(--text-lead)', lineHeight: 1.6, color: 'var(--chrome)' }}
          >
            {SERVICES_COPY.subhead}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-14">
          {SERVICES_COPY.items.map((item, idx) => (
            <ServiceObjectCard
              key={item.number}
              item={item}
              index={idx}
              reducedMotion={reducedMotion}
              onSelectService={onSelectService}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
