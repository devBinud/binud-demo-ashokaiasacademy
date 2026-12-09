import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toppersImg from '../../../assets/images/hero/toppers_slider.jpeg';
import collabImg from '../../../assets/images/hero/3.png';
import kaushikImg from '../../../assets/images/hero/toppers/kaushik-kalita.png';
import asimImg from '../../../assets/images/hero/toppers/asim-kr-mandol.png';
import './HeroSection.css';

/* ============================================================
   SLIDES — edit text / links here
   type 'duo'     → two people on the sides, headline in the middle
   type 'feature' → headline on the left, image card on the right
   type 'banner'  → one full-width designed image (text is in the image)
   ============================================================ */
const SLIDES = [
  {
    id: 'determination',
    type: 'duo',
    kicker: 'Our Achievers',
    titleTop: 'Where Determination',
    titleBottom: 'Meets',
    titleHighlight: 'Success',
    sub: 'Structured guidance · Expert mentorship · Proven results',
    cta: { label: 'Start Your Journey With Us', to: '/online-application' },
    people: [
      { name: 'Kaushik Kalita', role: 'APS', rank: 'Rank 3', image: kaushikImg },
      { name: 'Asim Kr Mandol', role: 'Sub Registrar', rank: 'Rank 23', image: asimImg },
    ],
  },
  {
    id: 'results',
    type: 'banner',
    to: '/results',
    image: toppersImg,
    imageAlt: 'Our Toppers, Our Pride: Ashoka IAS Academy rank holders in UPSC, APSC and allied exams',
  },
  {
    id: 'collaboration',
    type: 'feature',
    kicker: 'In Collaboration With',
    titleTop: 'Ashoka IAS ×',
    titleHighlight: 'UPSC Guide',
    sub: 'By the Achievers, for the Aspirants.',
    cta: { label: 'Explore UPSC Guide', to: '/upsc-guide' },
    image: collabImg,
    imageAlt: 'UPSC Guide and Ashoka IAS Academy collaboration',
  },
];

const SLIDE_DURATION = 5000;

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

function SlideCta({ cta }) {
  return (
    <Link to={cta.to} className="hs__cta">
      <span>{cta.label}</span>
      <Arrow />
    </Link>
  );
}

function Person({ person, side }) {
  return (
    <figure className={`hs__person hs__person--${side}`}>
      <div className="hs__photo-ring">
        <img src={person.image} alt={person.name} className="hs__photo" />
        <span className="hs__rank">{person.rank}</span>
      </div>
      <figcaption className="hs__caption">
        <strong>{person.name}</strong>
        <span>{person.role}</span>
      </figcaption>
    </figure>
  );
}

function Slide({ slide, index }) {
  const eager = index === 0;
  if (slide.type === 'banner') {
    return (
      <Link to={slide.to} className="hs__slide hs__slide--banner">
        <img
          src={slide.image}
          alt={slide.imageAlt}
          className="hs__banner-img"
          loading={eager ? 'eager' : 'lazy'}
        />
      </Link>
    );
  }
  return (
    <div className={`hs__slide hs__slide--${slide.type}`}>
      {slide.type === 'duo' ? (
        <>
          <Person person={slide.people[0]} side="left" />
          <div className="hs__center">
            <span className="hs__kicker">{slide.kicker}</span>
            <h2 className="hs__title">
              {slide.titleTop}
              <br />
              {slide.titleBottom} <span className="hs__hl">{slide.titleHighlight}</span>
            </h2>
            <p className="hs__sub">{slide.sub}</p>
          </div>
          <Person person={slide.people[1]} side="right" />
          <div className="hs__cta-row">
            <SlideCta cta={slide.cta} />
          </div>
        </>
      ) : (
        <>
          <div className="hs__text">
            <span className="hs__kicker">{slide.kicker}</span>
            <h2 className="hs__title">
              {slide.titleTop}
              <br />
              <span className="hs__hl">{slide.titleHighlight}</span>
            </h2>
            <span className="hs__rule" aria-hidden="true" />
            <p className="hs__sub">{slide.sub}</p>
          </div>
          <div className="hs__media">
            <img
              src={slide.image}
              alt={slide.imageAlt}
              loading={eager ? 'eager' : 'lazy'}
            />
          </div>
          <div className="hs__cta-row">
            <SlideCta cta={slide.cta} />
          </div>
        </>
      )}
    </div>
  );
}

export default function HeroSection() {
  const count = SLIDES.length;

  /* Endless loop: the track is [last-clone, ...slides, first-clone].
     `pos` is the track position (real slides are 1..count). When we land on a
     clone we jump, without animation, to the matching real slide. */
  const [pos, setPos] = useState(1);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [dragX, setDragX] = useState(0);
  const drag = useRef(null);        // { x, y, id, axis } while a pointer is down
  const suppressClick = useRef(false);
  const moving = useRef(false);     // true while a slide animation is running
  const posRef = useRef(pos);
  posRef.current = pos;

  /* Phones: the slider takes the height of the slide on screen, so the short
     banner doesn't sit in the middle of a tall box. Desktop keeps one height. */
  const MOBILE_MAX = 699;
  const viewportRef = useRef(null);
  const frameRefs = useRef([]);
  const [height, setHeight] = useState(null);

  const measure = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (vp.clientWidth > MOBILE_MAX) { setHeight(null); return; }
    const frame = frameRefs.current[posRef.current];
    if (frame) setHeight(frame.offsetHeight);
  }, []);

  useLayoutEffect(() => { measure(); }, [pos, measure]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => measure());
    if (viewportRef.current) ro.observe(viewportRef.current);
    frameRefs.current.forEach((f) => f && ro.observe(f));
    return () => ro.disconnect();
  }, [measure]);

  const current = (pos - 1 + count) % count;   // real slide index 0..count-1
  const trackSlides = [SLIDES[count - 1], ...SLIDES, SLIDES[0]];

  const step = useCallback((dir) => {
    if (moving.current) return;
    moving.current = true;
    setAnimate(true);
    setPos((p) => p + dir);
  }, []);
  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);

  /* After the slide animation: if we're on a clone, snap to the real slide */
  const settle = useCallback(() => {
    moving.current = false;
    const p = posRef.current;
    if (p >= count + 1 || p <= 0) {
      setAnimate(false);
      setPos(p <= 0 ? count : 1);
    }
  }, [count]);

  /* Fallback in case transitionend never fires (e.g. background tab) */
  useEffect(() => {
    if (!moving.current) return undefined;
    const t = setTimeout(settle, 900);
    return () => clearTimeout(t);
  }, [pos, settle]);

  /* Turn animation back on the frame after an instant snap */
  useEffect(() => {
    if (animate) return undefined;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(id);
  }, [animate]);

  /* Autoplay — restarts after every slide change, pauses on hover/focus */
  useEffect(() => {
    if (paused) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;
    const t = setTimeout(next, SLIDE_DURATION);
    return () => clearTimeout(t);
  }, [pos, paused, next]);

  /* Swipe with mouse drag or finger — the slide follows the pointer */
  const SWIPE_THRESHOLD = 50;

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
    suppressClick.current = false;
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'x') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setPaused(true);
      }
    }
    if (d.axis !== 'x') return;
    suppressClick.current = true;
    setDragX(dx);
  };

  const endDrag = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.axis === 'x') {
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > SWIPE_THRESHOLD) (dx < 0 ? next : prev)();
      if (e.pointerType !== 'mouse') setPaused(false);
    }
    setDragX(0);
  };

  /* A drag must not also count as a click on the banner link */
  const onClickCapture = (e) => {
    if (suppressClick.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick.current = false;
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  };

  return (
    <>
      {/* ── Full-width banner slider ── */}
      <section
        className="hs"
        aria-roledescription="carousel"
        aria-label="Highlights"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onKeyDown={onKeyDown}
      >
        <div
          ref={viewportRef}
          style={height ? { height } : undefined}
          className={`hs__viewport${dragX !== 0 ? ' hs__viewport--dragging' : ''}${animate ? '' : ' hs__viewport--instant'}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          <div
            className="hs__track"
            style={{ transform: `translateX(calc(-${pos * 100}% + ${dragX}px))` }}
            onTransitionEnd={(e) => { if (e.target === e.currentTarget) settle(); }}
          >
            {trackSlides.map((slide, t) => {
              const isClone = t === 0 || t === count + 1;
              const i = t - 1;
              const active = !isClone && i === current;
              return (
              <div
                key={isClone ? `${slide.id}-clone-${t}` : slide.id}
                ref={(el) => { frameRefs.current[t] = el; }}
                className="hs__frame"
                role={isClone ? undefined : 'group'}
                aria-roledescription={isClone ? undefined : 'slide'}
                aria-label={isClone ? undefined : `${i + 1} of ${count}`}
                aria-hidden={!active}
                inert={!active}
              >
                <Slide slide={slide} index={isClone ? -1 : i} />
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Intro card overlapping the slider ── */}
      <section className="hero-intro">
        <div className="container">
          <div className="hero-intro__card">
            <div className="hero-intro__content">
              <h1 className="hero-intro__title">
                Premier Coaching for UPSC, <span>APSC &amp; Allied Exams.</span>
              </h1>
              <p className="hero-intro__desc">
                Join Ashoka IAS Academy, a trusted institution nurturing future civil servants
                across Assam and North-East India through structured programmes, expert
                mentorship and result-oriented preparation for UPSC, APSC, SSC, Banking,
                NDA &amp; CDS.
              </p>
              <div className="hero-intro__actions">
                <Link to="/online-application" className="hero-intro__btn hero-intro__btn--primary">
                  Apply Now <Arrow />
                </Link>
                <Link to="/courses-all" className="hero-intro__btn hero-intro__btn--ghost">
                  Explore Courses
                </Link>
              </div>
            </div>

          </div>
        </div>
      </section>
    </>
  );
}
