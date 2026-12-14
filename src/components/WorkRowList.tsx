import { useCallback, useRef, useState } from 'react';
import type { ProjectItem } from '../data/siteContent';

interface WorkRowListProps {
  projects: ProjectItem[];
  onSelectProject: (slug: string) => void;
}

export function WorkRowList({ projects, onSelectProject }: WorkRowListProps) {
  const [hoveredProject, setHoveredProject] = useState<ProjectItem | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const preview = previewRef.current;
    const container = listRef.current;
    if (!preview || !container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Offset slightly right and centered vertically around pointer
    const clampedX = Math.min(Math.max(x + 28, 120), Math.max(rect.width - 340, 120));
    const clampedY = y - 115;
    preview.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
  }, []);

  if (projects.length === 0) {
    return (
      <div
        className="py-16 text-center font-mono-tech uppercase"
        style={{
          borderTop: '1px solid var(--line)',
          borderBottom: '1px solid var(--line)',
          color: 'var(--dim)',
          fontSize: '0.78rem',
          letterSpacing: '0.14em',
        }}
      >
        No projects in this category yet.
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      className="relative"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredProject(null)}
    >
      {/* Desktop Floating Hover Preview Card */}
      <div
        ref={previewRef}
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute top-0 left-0 z-20 w-[310px] aspect-[16/10] overflow-hidden transition-opacity duration-200"
        style={{
          opacity: hoveredProject ? 1 : 0,
          backgroundColor: 'var(--graphite)',
          border: '1px solid var(--line-strong)',
          willChange: 'transform, opacity',
        }}
      >
        {hoveredProject && (
          <div className="relative w-full h-full">
            <img
              src={hoveredProject.image}
              alt=""
              width={620}
              height={388}
              className="w-full h-full object-cover"
              style={{ objectPosition: hoveredProject.imagePos }}
            />
            <span className="corner-bracket tl" style={{ top: '8px', left: '8px' }} />
            <span className="corner-bracket br" style={{ bottom: '8px', right: '8px' }} />
          </div>
        )}
      </div>

      <ol
        className="list-none m-0 p-0"
        style={{ borderTop: '1px solid var(--line)' }}
      >
        {projects.map((project) => (
          <li key={project.slug}>
            <a
              href={`#/work/${project.slug}`}
              aria-label={`${project.title}, ${project.kind}, ${project.year}. Open the case study`}
              onClick={(e) => {
                e.preventDefault();
                onSelectProject(project.slug);
              }}
              onMouseEnter={() => setHoveredProject(project)}
              onFocus={() => setHoveredProject(project)}
              onBlur={() => setHoveredProject(null)}
              className="work-row-link group block py-7 md:py-10"
            >
              <div className="grid grid-cols-1 md:grid-cols-[56px_minmax(0,1fr)_240px_64px_48px] items-center gap-3 md:gap-6">
                <span
                  className="font-mono-tech text-xs tracking-[0.14em]"
                  style={{ color: 'var(--accent)' }}
                >
                  {project.number}
                </span>

                <h3
                  className="work-row-title font-display font-bold tracking-[-0.03em] leading-[1.04]"
                  style={{
                    fontSize: 'var(--text-work-row)',
                    color: 'var(--fg)',
                  }}
                >
                  {project.title}
                </h3>

                <span
                  className="font-mono-tech uppercase"
                  style={{
                    fontSize: '0.73rem',
                    letterSpacing: '0.13em',
                    color: 'var(--chrome)',
                  }}
                >
                  {project.kind}
                </span>

                <span
                  className="font-mono-tech"
                  style={{
                    fontSize: '0.75rem',
                    letterSpacing: '0.12em',
                    color: 'var(--dim)',
                  }}
                >
                  {project.year}
                </span>

                <span className="work-row-arrow hidden md:inline-grid" aria-hidden="true">
                  →
                </span>
              </div>

              {/* Mobile inline preview thumbnail so 375px users see the project artwork */}
              <div className="mt-4 md:hidden overflow-hidden aspect-[16/10]" style={{ backgroundColor: 'var(--graphite)', border: '1px solid var(--line)' }}>
                <img
                  src={project.image}
                  alt={project.imageAlt}
                  width={688}
                  height={430}
                  loading="lazy"
                  className="w-full h-full object-cover"
                  style={{ objectPosition: project.imagePos }}
                />
              </div>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
