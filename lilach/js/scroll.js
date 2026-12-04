/* Scroll choreography: Lenis (inertia) + GSAP ScrollTrigger + SplitText.
   Everything is built inside one gsap.context() and torn down with revert(),
   so "reduce motion" (OS setting or the accessibility menu) restores the static page. */
(() => {
  if (!window.gsap || !window.ScrollTrigger || !window.Lenis) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const root = document.documentElement;
  const rmq = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOK = () => !rmq.matches && !root.classList.contains('nm');
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const headerH = () => (document.querySelector('header')?.offsetHeight || 78);

  let ctx = null, lenis = null, splits = [], tick = null, dlgObs = null;

  function build() {
    if (ctx || !motionOK()) return;
    root.classList.add('gs');

    // ---------- 1. Lenis inertia, synced with ScrollTrigger ----------
    lenis = new Lenis({ lerp: 0.12, anchors: { offset: -(headerH() + 12) }, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    tick = t => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // pause the page while the booking drawer is open
    const dlg = document.getElementById('book');
    if (dlg) {
      dlgObs = new MutationObserver(() => (dlg.open ? lenis.stop() : lenis.start()));
      dlgObs.observe(dlg, { attributes: true, attributeFilter: ['open'] });
    }

    ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add({ desk: '(min-width: 801px)', mob: '(max-width: 800px)' }, c => {
        const { desk } = c.conditions;
        const K = desk ? 0.6 : 0.32;           // motion intensity (softer on phones)

        // ---------- velocity skew ----------
        const skewEls = $$('.ws, .aud, .quote, .svc, .about-photo, .kind, .timeline li, .h2');
        const setters = skewEls.map(el => gsap.quickTo(el, 'skewY', { duration: 0.5, ease: 'power3.out' }));
        const onVel = ({ velocity }) => {
          const v = gsap.utils.clamp(-8 * K, 8 * K, velocity * 0.18);
          setters.forEach(s => s(v));
        };
        lenis.on('scroll', onVel);
        c.add(() => () => lenis && lenis.off && lenis.off('scroll', onVel));

        // ---------- kinetic type: lines rise out of masks ----------
        const heroH1 = document.querySelector('.hero h1');
        const heads = $$('.h2, .about-head h2, .band-inner h2');
        const hs = SplitText.create(heroH1, { type: 'lines', mask: 'lines', linesClass: 'line', aria: 'auto' });
        splits.push(hs);
        gsap.from(hs.lines, { yPercent: 110, rotate: 4, duration: 1.3, ease: 'expo.out', stagger: 0.12, delay: 0.15 });
        gsap.from('.hero .kicker, .hero .lead, .hero-ctas', { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1, delay: 0.45 });
        heads.forEach(h => {
          const sp = SplitText.create(h, { type: 'lines', mask: 'lines', linesClass: 'line', aria: 'auto' });
          splits.push(sp);
          gsap.from(sp.lines, {
            yPercent: 110, rotate: 3, duration: 1.15, ease: 'expo.out', stagger: 0.1,
            scrollTrigger: { trigger: h, start: 'top 88%', toggleActions: 'play none none reverse' }
          });
          // giant headings breathe with the scroll
          gsap.fromTo(h, { scale: 0.96, xPercent: 2 * K }, {
            scale: 1.01, xPercent: -2 * K, ease: 'none', transformOrigin: '100% 50%',
            scrollTrigger: { trigger: h, start: 'top bottom', end: 'bottom top', scrub: 1 }
          });
        });

        // ---------- 4. hero: pin, scale and split while the next section rises over it ----------
        const stage = document.querySelector('.hero-stage');
        const shade = document.createElement('div'); shade.className = 'hero-shade'; shade.setAttribute('aria-hidden', 'true');
        stage.appendChild(shade);
        c.add(() => () => shade.remove());
        const htl = gsap.timeline({
          scrollTrigger: { trigger: '.hero', start: () => 'top ' + headerH(), end: '+=110%', pin: true, pinSpacing: false, scrub: 1, anticipatePin: 1 }
        });
        htl.to(stage, { scale: 0.9, borderRadius: desk ? 64 : 36, ease: 'none' }, 0)
           .to('.hero-media img', { scale: 1.35, yPercent: 18, ease: 'none' }, 0)
           .to(hs.lines[0] || heroH1, { xPercent: 45 * K, ease: 'none' }, 0)
           .to(hs.lines[1] || heroH1, { xPercent: -45 * K, ease: 'none' }, 0)
           .to('.hero .lead, .hero-ctas', { y: -80 * K, ease: 'none' }, 0)
           .to('.trust', { yPercent: 60, ease: 'none' }, 0)
           .to(shade, { opacity: 0.55, ease: 'none' }, 0);

        // ---------- 2. clip-path mask reveals ----------
        gsap.fromTo('.about-photo picture', { clipPath: 'inset(22% 26% 22% 26% round 24px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none',
          scrollTrigger: { trigger: '.about-photo', start: 'top bottom', end: 'center 55%', scrub: 1 }
        });
        gsap.fromTo('.band-inner', { clipPath: 'polygon(14% 0%, 86% 0%, 100% 50%, 86% 100%, 14% 100%, 0% 50%)', scale: 0.86 }, {
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 50%, 100% 100%, 0% 100%, 0% 50%)', scale: 1, ease: 'none',
          scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'center 60%', scrub: 1 }
        });
        ['.steps', '.contact', '#reviews'].forEach(sel => {
          gsap.fromTo(sel, { clipPath: `inset(0% ${desk ? 7 : 3}% 0% ${desk ? 7 : 3}% round ${desk ? 48 : 24}px)` }, {
            clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
            scrollTrigger: { trigger: sel, start: 'top bottom', end: 'top 25%', scrub: 1 }
          });
        });

        // ---------- 3. deep multi-layer parallax ----------
        gsap.fromTo('.about-photo img', { yPercent: -14, scale: 1.3 }, {
          yPercent: 14, scale: 1.3, ease: 'none',
          scrollTrigger: { trigger: '.about-photo', start: 'top bottom', end: 'bottom top', scrub: true }
        });
        const para = (els, from, to) => $$(els).forEach(el => gsap.fromTo(el, { yPercent: from * K }, {
          yPercent: to * K, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true }
        }));
        para('.about-head .avatar', 30, -30);
        para('.vision', 25, -25);
        para('.steps-intro', 30, -20);
        para('.services-head .lead', 40, -40);
        para('.noexp, .notsure', 20, -20);
        // columns travel at different speeds
        $$('.aud').forEach((el, i) => gsap.fromTo(el, { yPercent: [30, 0, -30][i % 3] * K }, {
          yPercent: [-30, 0, 30][i % 3] * K, ease: 'none', scrollTrigger: { trigger: '.aud-grid', start: 'top bottom', end: 'bottom top', scrub: true }
        }));
        $$('.quote').forEach((el, i) => gsap.fromTo(el, { yPercent: [20, -5, 30][i % 3] * K }, {
          yPercent: [-20, 5, -30][i % 3] * K, ease: 'none', scrollTrigger: { trigger: '.quotes', start: 'top bottom', end: 'bottom top', scrub: true }
        }));
        $$('.trust li').forEach((el, i) => gsap.from(el, { y: 50, opacity: 0, duration: .9, ease: 'expo.out', delay: .6 + i * .08 }));

        // section blocks rise in as they arrive
        const risers = $$('.svc, .timeline li, .kind, .shop-head, .head .lead, .contact-list li, .contact form, .creds li');
        gsap.set(risers, { y: 70 * K, opacity: 0 });
        ScrollTrigger.batch(risers, {
          start: 'top 90%', once: true,
          onEnter: b => gsap.to(b, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.09, overwrite: 'auto' })
        });

        // ---------- 5. stacking workshop cards ----------
        let stackCtx = null;
        const buildStack = () => {
          stackCtx && stackCtx.revert();
          stackCtx = gsap.context(() => {
            const cards = $$('.ws').filter(w => !w.hidden);
            cards.forEach((card, i) => {
              card.style.setProperty('--i', i);
              let dim = card.querySelector('.ws-dim');
              if (!dim) { dim = document.createElement('span'); dim.className = 'ws-dim'; dim.setAttribute('aria-hidden', 'true'); card.appendChild(dim); }
              const next = cards[i + 1]; if (!next) return;
              const top = parseFloat(getComputedStyle(card).top) || 100;
              gsap.timeline({ scrollTrigger: { trigger: next, start: 'top bottom', end: () => 'top ' + (top + 12), scrub: true } })
                .to(card, { scale: 1 - 0.05 * (cards.length - i) / cards.length - 0.012, ease: 'none' }, 0)
                .to(dim, { opacity: 0.22, ease: 'none' }, 0);
            });
          });
        };
        buildStack();
        const onTab = () => requestAnimationFrame(() => { buildStack(); ScrollTrigger.refresh(); });
        const tabBtns = $$('.tabs button');
        tabBtns.forEach(b => b.addEventListener('click', onTab));
        c.add(() => () => { tabBtns.forEach(b => b.removeEventListener('click', onTab)); stackCtx && stackCtx.revert(); $$('.ws-dim').forEach(d => d.remove()); $$('.ws').forEach(w => w.style.removeProperty('--i')); });

        // the marquee runs faster and flips with scroll direction
        const track = document.querySelector('.marquee-track');
        if (track) {
          const anim = track.getAnimations ? track.getAnimations()[0] : null;
          const onMq = ({ velocity }) => { if (anim && !document.getElementById('marquee').classList.contains('paused')) anim.playbackRate = gsap.utils.clamp(-6, 6, 1 + velocity * 0.25) || 1; };
          lenis.on('scroll', onMq);
          c.add(() => () => { lenis && lenis.off && lenis.off('scroll', onMq); if (anim) anim.playbackRate = 1; });
        }
      });
    });
    // fonts change line breaks: measure again once they are in
    document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  function destroy() {
    if (!ctx) return;
    ctx.revert(); ctx = null;
    splits.forEach(s => s.revert()); splits = [];
    if (tick) gsap.ticker.remove(tick);
    dlgObs && dlgObs.disconnect();
    lenis && lenis.destroy(); lenis = null;
    root.classList.remove('gs');
    ScrollTrigger.getAll().forEach(t => t.kill());
  }

  const sync = () => (motionOK() ? build() : destroy());
  rmq.addEventListener('change', sync);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('pagehide', destroy);
  window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  sync();
})();
