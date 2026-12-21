import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
  type Transition,
} from 'framer-motion';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ScrollSequence from '../effects/ScrollSequence';
import { useScrollSequence } from '../effects/SharedScrollSequence';

gsap.registerPlugin(ScrollTrigger);

const categories = ['production', 'frontend', 'ai_workflow', 'tools'] as const;

/** Reveal config: [start, end] progress thresholds for each element
 *  Compressed to 120vh so content is scannable while keeping smooth
 *  fade+translate reveals for each block. */
const REVEAL = {
  indicator: [0.04, 0.08] as [number, number],
  bio1: [0.10, 0.22] as [number, number],
  bio2: [0.24, 0.36] as [number, number],
  bio3: [0.38, 0.50] as [number, number],
  bio4: [0.52, 0.64] as [number, number],
  workflow: [0.54, 0.62] as [number, number],
  stackHeader: [0.66, 0.70] as [number, number],
  cat0: [0.72, 0.77] as [number, number],
  cat1: [0.78, 0.83] as [number, number],
  cat2: [0.84, 0.89] as [number, number],
  cat3: [0.90, 0.95] as [number, number],
};

type RevealStyle = {
  opacity: number | MotionValue<number>;
  y: number | MotionValue<number>;
};

type RevealProps<T extends HTMLElement> = {
  ref: RefObject<T>;
  'data-reveal'?: boolean;
  style: RevealStyle;
  transition?: Transition;
};

/**
 * Reveal hook with two modes:
 *
 * - Desktop: scroll-linked — interpolates `aboutProgress` into opacity/y
 *   MotionValues. Runs every scroll frame; smooth and fine on desktop.
 * - Mobile: one-shot — an IntersectionObserver fades the element in once
 *   (CSS-like transition) and then freezes. Zero style writes during scroll,
 *   which removes the 10-per-frame transform updates that caused the lag
 *   while scrolling through the About section on low-end devices.
 *
 * Both hooks are created unconditionally (Rules of Hooks); only the
 * appropriate branch is consumed.
 */
function useReveal<T extends HTMLElement>(thresholds: [number, number], delay = 0): RevealProps<T> {
  const { aboutProgress, isMobile } = useScrollSequence();
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);

  // Desktop: scroll-linked MotionValues
  const scrollOpacity = useTransform(aboutProgress, thresholds, [0, 1]);
  const scrollY = useTransform(aboutProgress, thresholds, [20, 0]);

  // Mobile: one-shot IntersectionObserver fade-in
  useEffect(() => {
    if (!isMobile) return;
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMobile]);

  if (isMobile) {
    return {
      ref,
      'data-reveal': true,
      style: { opacity: isVisible ? 1 : 0, y: isVisible ? 0 : 20 },
      transition: { duration: 0.6, delay },
    };
  }

  return {
    ref,
    'data-reveal': true,
    style: { opacity: scrollOpacity, y: scrollY },
  };
}

export default function AboutStack() {
  const { t } = useTranslation();
  const { containerRef, isMobile } = useScrollSequence();

  // Scroll-scrubbed canvas progress (0-1). GSAP drives this MotionValue so
  // ScrollSequence's canvas draw stays untouched; final transforms below
  // (hologram settle) now follow the real scroll position, not an autoplay.
  const autoProgress = useMotionValue(0);
  const sectionRef = useRef<HTMLElement | null>(null);
  // Lazy gate: only mount the frame sequence when the section approaches,
  // so its ~7.8MB never competes with the hero sequence at page load.
  const [nearSection, setNearSection] = useState(false);

  useEffect(() => {
    if (isMobile || nearSection) return;
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNearSection(true);
          observer.disconnect();
        }
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [isMobile, nearSection]);

  // Transformaciones para el efecto "Holograma" al final del scroll (85% al 100%)
  const finalOpacity = useTransform(autoProgress, [0.85, 1], [1, 0.55]);
  const finalScale = useTransform(autoProgress, [0.85, 1], [1, 0.98]);
  const finalFilter = useTransform(
    autoProgress,
    [0.85, 1],
    ["grayscale(0%) blur(0px) brightness(100%)", "grayscale(60%) blur(2px) brightness(75%)"]
  );

  // Storytelling (hybrid): ONE scrubbed GSAP timeline drives the canvas
  // frames with holds (plateaus) at key moments, while each text beat has
  // its own ScrollTrigger (play/reverse in real time) at the same scroll
  // position — so beats finish appearing even when the user stops scrolling,
  // and frame<->text position sync is preserved.
  useEffect(() => {
    if (isMobile) return;
    const section = sectionRef.current;
    if (!section) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(section.querySelectorAll('[data-beat]'), { autoAlpha: 1 });
      autoProgress.set(1);
      return;
    }

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(section);

      // Canvas: ONE scrubbed timeline (frame index 0..143 over 100 units)
      // with holds (plateaus) at key frames, so the sequence breathes
      // instead of forcing constant motion through the whole section.
      const state = { f: 0 };
      const draw = () => autoProgress.set(state.f / 143);
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: draw,
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
      const seg = (to: number, dur: number, at: number) =>
        tl.to(state, { f: to, duration: dur, ease: 'none' }, at);
      seg(30, 16, 0); // fracture -> network grows
      seg(30, 4, 16); // hold: rabbit-hole beat lands
      seg(78, 24, 20); // push-in: focus -> balance
      seg(78, 4, 44); // hold
      seg(108, 22, 48); // advance to activation burst (t~6s @18fps)
      seg(108, 10, 70); // hold ON the burst frame while workflow reads
      seg(143, 20, 80); // settle to calm portrait finale

      // Texts: independent triggers (play/reverse in real time) at the same
      // scroll positions — a beat finishes appearing even if the user stops
      // scrolling, and reverses cleanly on the way back up.
      const dist = () => section.offsetHeight - window.innerHeight;
      const revealAt = (sel: string, frac: number, dur = 0.55) => {
        const tween = gsap.fromTo(
          q(sel),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: dur, ease: 'power2.out', paused: true },
        );
        ScrollTrigger.create({
          trigger: section,
          start: () => `top+=${dist() * frac} top`,
          toggleActions: 'play reverse play reverse',
          animation: tween,
          invalidateOnRefresh: true,
        });
      };

      revealAt('[data-beat="indicator"]', 0.02, 0.4);
      revealAt('[data-beat="hook-accent"]', 0.06);
      revealAt('[data-beat="panel-bio"]', 0.16, 0.6);
      revealAt('[data-beat="bio1"]', 0.22);
      revealAt('[data-beat="bio2"]', 0.34);
      revealAt('[data-beat="bio3"]', 0.54);
      revealAt('[data-beat="workflow"]', 0.74);
      revealAt('[data-beat="panel-stack"]', 0.85, 0.6);
      revealAt('[data-beat="stack-header"]', 0.87, 0.45);

      const catsTween = gsap.fromTo(
        q('[data-beat^="cat"]'),
        { autoAlpha: 0, y: 18 },
        { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.12, ease: 'power2.out', paused: true },
      );
      ScrollTrigger.create({
        trigger: section,
        start: () => `top+=${dist() * 0.89} top`,
        toggleActions: 'play reverse play reverse',
        animation: catsTween,
        invalidateOnRefresh: true,
      });

      // Hook headline starts visible and yields via its own trigger.
      const hookTween = gsap.to(q('[data-beat="hook"]'), {
        autoAlpha: 0, y: -16, duration: 0.45, ease: 'power2.in', paused: true,
      });
      ScrollTrigger.create({
        trigger: section,
        start: () => `top+=${dist() * 0.12} top`,
        toggleActions: 'play reverse play reverse',
        animation: hookTween,
        invalidateOnRefresh: true,
      });
    }, section);

    return () => ctx.revert();
  }, [isMobile, autoProgress]);

  // Stagger delays for the one-shot mobile fade-in cascade.
  // Desktop reveals are owned by the GSAP timeline above (data-beat), so
  // only the hooks the mobile branch still spreads are kept here.
  const revealBio1 = useReveal<HTMLParagraphElement>(REVEAL.bio1, 0.1);
  const revealBio2 = useReveal<HTMLParagraphElement>(REVEAL.bio2, 0.2);
  const revealBio3 = useReveal<HTMLParagraphElement>(REVEAL.bio3, 0.3);
  const revealBio4 = useReveal<HTMLParagraphElement>(REVEAL.bio4, 0.4);
  const revealWorkflow = useReveal<HTMLDivElement>(REVEAL.workflow, 0.45);
  const revealStackH = useReveal<HTMLParagraphElement>(REVEAL.stackHeader, 0.5);
  const revealCat0 = useReveal<HTMLDivElement>(REVEAL.cat0, 0.6);

  // About section height: 280vh of scroll for the hybrid GSAP timeline
  // (shared container becomes 245vh hero + 280vh about = 525vh desktop).
  const ABOUT_SECTION_HEIGHT = '280vh';

  // Mobile: editorial block layout — cinematic face crop as a header image,
  // then a solid-black content column in normal page flow. No sticky camera
  // and no nested scroll boxes: one native scroll context for the whole
  // section. One-shot reveals only (no scroll-linked style writes).
  if (isMobile) {
    // Flat stack list (ordered by category) — ALL items, no slice.
    const stackItems = categories.flatMap((cat) =>
      (t(`about.items.${cat}`, { returnObjects: true }) as string[]) || [],
    );

    return (
      <section id="about" className="relative w-full bg-[#050605]">
        {/* Editorial header — static frame, full face visible, blends into content */}
        <div className="relative h-[50vh] w-full overflow-hidden">
          <img
            src="/assets/sequences/about/frame-143-mobile.webp"
            alt="Mikel Romero — About"
            className="absolute inset-0 w-full h-full object-cover object-center"
            loading="lazy"
            decoding="async"
          />
          {/* Bottom fade — seamless transition into the solid content block */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-[#050605]" />
        </div>

        {/* Editorial content — solid black, native page scroll */}
        <div className="bg-[#050605] px-6 pb-12 pt-6">
          <div className="mx-auto max-w-md space-y-10">

            {/* Bio — story block with HUD accent */}
            <div className="space-y-3 border-l-2 border-[#CCFF00] py-2 pl-5">
              <motion.p
                className="text-[14px] leading-snug text-[#FFFFFF] font-medium"
                {...revealBio1}
              >
                {t('about.bio_headline_prefix')}{' '}
                <span className="text-[#CCFF00]">{t('about.bio_headline_accent')}</span>
              </motion.p>
              <motion.p
                className="text-[14px] leading-snug text-[#FFFFFF] font-medium"
                {...revealBio2}
              >
                {t('about.bio_1')}
              </motion.p>
              <motion.p
                className="text-[14px] leading-snug text-[#FFFFFF] font-medium"
                {...revealBio3}
              >
                {t('about.bio_2')}
              </motion.p>
              <motion.p
                className="text-[14px] leading-snug text-[#FFFFFF] font-medium"
                {...revealBio4}
              >
                {t('about.bio_3')}
              </motion.p>
            </div>

            {/* How I build — AI harness methodology */}
            <motion.div className="space-y-2 border-l-2 border-[#CCFF00] py-2 pl-5" {...revealWorkflow}>
              <p className="font-mono text-[12px] font-bold tracking-[0.12em] uppercase text-[#CCFF00]">
                [{t('about.workflow.title')}]
              </p>
              <p className="font-mono text-[12px] tracking-[0.06em] text-white">
                {t('about.workflow.flow')}
              </p>
              {(['point_1', 'point_2', 'point_3'] as const).map((k) => (
                <p key={k} className="flex gap-2 text-[13px] leading-snug text-[#D6DAD2]">
                  <span className="text-[#CCFF00] shrink-0">&gt;</span>
                  <span>{t(`about.workflow.${k}`)}</span>
                </p>
              ))}
            </motion.div>

            {/* Stack — ALL items in a 2-column grid */}
            <motion.div {...revealStackH}>
              <h4 className="font-mono text-[#CCFF00] text-[12px] font-bold tracking-[0.12em] uppercase mb-2">
                [{t('about.stack_header')}]
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {stackItems.map((tech: string) => (
                  <span
                    key={tech}
                    className="inline-block font-mono text-[10px] uppercase tracking-[0.08em] text-[#D6DAD2] px-2 py-1 border border-[#353B2D] bg-black/40"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Categories — ALL */}
            <motion.div {...revealCat0}>
              <h4 className="font-mono text-[#CCFF00] text-[12px] font-bold tracking-[0.12em] uppercase mb-2">
                [{t('about.categories_header')}]
              </h4>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-block font-mono text-[10px] uppercase tracking-[0.08em] text-[#D6DAD2] px-2 py-0.5 border border-[#353B2D] bg-black/40"
                  >
                    {t(`about.categories.${cat}`)}
                  </span>
                ))}
              </div>
            </motion.div>

          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="about"
      ref={sectionRef}
      className="relative w-full"
      style={{ height: ABOUT_SECTION_HEIGHT }}
    >
      {/* Sticky "camera" — holds canvas + content in viewport while
          the section provides scroll distance for the sequence */}
      <div className="sticky top-0 h-dvh w-full overflow-hidden bg-black">
        {/* Background: scroll-scrubbed canvas sequence (lazy-mounted + poster) */}
        <motion.div
          className="absolute inset-0 w-full h-full flex items-center justify-center"
          style={{
            opacity: finalOpacity,
            scale: finalScale,
            filter: finalFilter
          }}
        >
          {nearSection ? (
            <ScrollSequence
              frameCount={144}
              basePath="/assets/sequences/about/frame-"
              padWidth={3}
              ext=".webp"
              containerRef={containerRef}
              externalProgress={autoProgress}
              alignY="top"
            />
          ) : (
            <img
              src="/assets/sequences/about/frame-001.webp"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          )}

          {/* Gradient overlay — darkens the bottom 2/3 of the viewport so
              text remains readable over the animation. Sits between canvas
              (z-0) and content (z-20). */}
          <div className="absolute bottom-0 w-full h-2/3 bg-gradient-to-t from-black/95 via-black/60 to-transparent z-10" />
        </motion.div>

        {/* Content overlay */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          {/* Indicator — pinned top-left so it never competes with centering */}
          <div className="absolute top-0 left-0 p-6 md:p-12 z-10">
            <div data-beat="indicator" className="section-indicator opacity-0 mb-0 after:hidden bg-black/70 backdrop-blur-md border border-white/10 px-2.5 py-1">
              <span className="text-[#CCFF00] font-bold">02/04</span>
              <span className="text-[#8A9186]">&mdash;</span>
              <span>{t('indicators.about')}</span>
            </div>
          </div>

          {/* Hook — section intro over the opening fracture frame; yields to the bio panel */}
          <div
            data-beat="hook"
            className="pointer-events-none absolute bottom-[12vh] left-[6vw] z-20 max-w-[34rem]"
            style={{ textShadow: '0px 2px 4px rgba(0,0,0,1), 0px 0px 30px rgba(0,0,0,0.95)' }}
          >
            <h2 className="text-[clamp(1.5rem,2.6vw,2.4rem)] font-bold leading-tight text-white">
              {t('about.bio_headline_prefix')}{' '}
              <span data-beat="hook-accent" className="text-[#CCFF00] opacity-0">
                {t('about.bio_headline_accent')}
              </span>
            </h2>
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-[#A8AFA4]">
              {t('about.scroll_hint', { defaultValue: 'Scroll' })} ↓
            </p>
          </div>

          {/* Grid area — perfectly centered vertically in viewport */}
          <div className="flex min-h-dvh items-center justify-center">
            <div className="w-full max-w-full pb-4 md:pb-6">
              <div className="w-full">
                {/* 12-col grid: bio(4) | center(4 clear for face) | stack(4) */}
                <div
                  className="flex flex-col gap-8 md:grid md:grid-cols-12 md:gap-8 items-center pb-2"
                  style={{ textShadow: '0px 2px 4px rgba(0,0,0,1), 0px 0px 30px rgba(0,0,0,0.95), 0px 0px 80px rgba(0,0,0,0.7)' }}
                >

                   {/* ── Bio panel ── 4 columns ── */}
                   <div data-beat="panel-bio" className="md:col-span-5 lg:col-span-4 space-y-3 p-6 lg:p-6 bg-black/85 backdrop-blur-md border-l-2 border-[#CCFF00] border-y border-r border-white/10 rounded-none pointer-events-auto shadow-2xl relative opacity-0 max-h-[calc(100dvh-7rem)] overflow-y-auto">
                    {/* Corner accent — HUD style (top-right only) */}
                    <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#CCFF00]" />

                    {/* Terminal header */}
                    <div className="flex items-center gap-2 pb-3 border-b border-white/10">
                      <div className="w-2 h-2 rounded-full bg-[#CCFF00]" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#CCFF00]">bio.md</span>
                    </div>

                {/* Intro y Claim Principal */}
                {/* Headline completed in the hook (hook-accent); panel starts at bio_1 */}

                {/* Texto Fluido Narrativo (Formato Teaser y Pragmático) */}
                <div className="space-y-3 pt-3 border-t border-white/10">
                  
                  <p data-beat="bio1" className="text-[14px] lg:text-[15px] text-[#D6DAD2] leading-[1.6] opacity-0">
                    {t('about.bio_1')}
                  </p>

                  <p data-beat="bio2" className="text-[14px] lg:text-[15px] text-[#D6DAD2] leading-[1.6] opacity-0">
                    {t('about.bio_2')}
                  </p>

                  <p data-beat="bio3" className="text-[14px] lg:text-[15px] text-[#D6DAD2] leading-[1.6] opacity-0">
                    {t('about.bio_3')}
                  </p>

                </div>

                  {/* How I build — AI harness methodology */}
                  <div data-beat="workflow" className="pt-4 border-t border-white/10 space-y-2 opacity-0">
                    <p className="font-mono text-[11px] lg:text-[13px] font-bold tracking-[0.12em] uppercase text-[#CCFF00]">
                      [{t('about.workflow.title')}]
                    </p>
                    <p className="font-mono text-[11px] lg:text-[12px] tracking-[0.06em] text-white">
                      {t('about.workflow.flow')}
                    </p>
                    <ul className="space-y-1.5">
                      {(['point_1', 'point_2', 'point_3'] as const).map((k) => (
                        <li key={k} className="flex gap-2 text-[12px] lg:text-[13px] leading-snug text-[#D6DAD2]">
                          <span className="text-[#CCFF00] shrink-0">&gt;</span>
                          <span>{t(`about.workflow.${k}`)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  </div>

                   {/* ── Center spacer ── 4 columns cleared for face video ── */}
                   <div className="hidden md:block md:col-span-2 lg:col-span-4" />

                   {/* ── Stack panel ── 4 columns ── */}
                   <div data-beat="panel-stack" className="md:col-span-5 lg:col-span-4 space-y-7 p-6 lg:p-8 bg-black/85 backdrop-blur-md border-r-2 border-[#CCFF00] border-y border-l border-white/10 rounded-none pointer-events-auto shadow-2xl relative opacity-0 max-h-[calc(100dvh-7rem)] overflow-y-auto">
                    {/* Corner accent — HUD style (top-left only) */}
                    <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#CCFF00]" />

                    {/* Terminal header */}
                    <div className="flex items-center gap-2 pb-3 border-b border-white/10">
                      <div className="w-2 h-2 rounded-full bg-[#CCFF00]" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#CCFF00]">stack.json</span>
                    </div>

                    <p
                      data-beat="stack-header"
                      className="font-mono text-[#CCFF00] text-[14px] font-bold tracking-[0.12em] uppercase opacity-0"
                    >
                      [{t('about.stack_header')}]
                    </p>

                    {categories.map((cat, catIdx) => (
                      <div key={cat} data-beat={`cat${catIdx}`} className="opacity-0">
                        <p className="font-mono text-[12px] lg:text-[13px] uppercase tracking-[0.08em] mb-2 text-[#FFFFFF]">
                          {'//'} {t(`about.categories.${cat}`)}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(
                            (t(`about.items.${cat}`, {
                              returnObjects: true,
                            }) as string[]) || []
                          ).map((tech: string) => (
                            <span
                              key={tech}
                              className="inline-block font-mono text-[12px] lg:text-[13px] uppercase tracking-[0.06em] text-[#D6DAD2] px-3 py-1.5 border border-[#2A2F26] bg-black/80 hover:bg-[#CCFF00] hover:text-black hover:border-[#CCFF00] transition-colors duration-150"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
