import { useEffect, useState } from 'react';

const OFFSET = 130; // sticky navbar + breathing room

/** Id of the heading the reader is currently in. */
export function useActiveHeading(headings) {
  const key = headings.map((h) => h.id).join('|');
  const [active, setActive] = useState(headings[0]?.id || '');

  useEffect(() => {
    const ids = key ? key.split('|') : [];
    if (!ids.length) return undefined;

    const onScroll = () => {
      let current = ids[0];
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - OFFSET <= 0) current = id;
      });
      setActive(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [key]);

  return [active, setActive];
}

const jumpTo = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function TocList({ headings, active, onPick }) {
  return (
    <ol className="post-toc__list">
      {headings.map((h, i) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            className={`post-toc__link${active === h.id ? ' is-active' : ''}`}
            aria-current={active === h.id ? 'location' : undefined}
            onClick={(e) => { e.preventDefault(); onPick(h.id); }}
          >
            <span className="post-toc__num">{String(i + 1).padStart(2, '0')}</span>
            <span>{h.text}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * variant "rail": sticky column beside the article (wide screens).
 * variant "box":  collapsible box inside the article (tablets & phones).
 */
export default function BlogToc({ headings, active, setActive, variant }) {
  const [open, setOpen] = useState(false);

  const pick = (id) => {
    setActive(id);
    jumpTo(id);
    if (variant === 'box') setOpen(false);
  };

  if (variant === 'rail') {
    return (
      <nav className="post-toc post-toc--rail" aria-label="Table of contents">
        <p className="post-toc__title">Table of contents</p>
        <TocList headings={headings} active={active} onPick={pick} />
      </nav>
    );
  }

  return (
    <nav className={`post-toc post-toc--box${open ? ' is-open' : ''}`} aria-label="Table of contents">
      <button
        type="button"
        className="post-toc__toggle"
        aria-expanded={open}
        aria-controls="post-toc-box-list"
        onClick={() => setOpen((v) => !v)}
      >
        <span>Table of contents</span>
        <i className="fa-solid fa-chevron-down" aria-hidden="true" />
      </button>
      <div id="post-toc-box-list" hidden={!open}>
        <TocList headings={headings} active={active} onPick={pick} />
      </div>
    </nav>
  );
}
