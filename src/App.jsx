import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bell, Bookmark, Camera, Check, ChevronRight, Clock3, Crown, EyeOff, Flame, Folder, Heart, Home, Images, Layers, Menu, Pause, Play, Plus, Repeat2, Search, Share2, SlidersHorizontal, Sparkles, Star, Timer, Trophy, Tag, Upload, Wand2, X} from 'lucide-react';
import data from './data.json';
import gsap from 'gsap';
import qrcode from 'qrcode-generator';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {Flip} from 'gsap/Flip';
gsap.registerPlugin(ScrollTrigger, Flip);

const TOOLS = data.tools, POSTS0 = data.posts;
const CREDITS = 240; // one balance, shown identically in menu, profile, tool and pricing
const toolById = id => TOOLS.find(t => t.id === id) || TOOLS[0];
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('board-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('board-' + k, JSON.stringify(v)); } catch {} }
};
function useRoute() {
  const initial = () => {
    if (location.hash) return location.hash;
    try { return localStorage.getItem('board-entered') === '1' ? '#/' : '#/review'; } catch { return '#/review'; }
  };
  const [hash, setHash] = useState(initial);
  useEffect(() => { const f = () => { setHash(location.hash || initial()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash.replace(/^#/, '');
}
const enterApp = () => { try { localStorage.setItem('board-entered', '1'); } catch {} go('/'); };
export const go = p => { location.hash = '#' + p; }; // instant route change: view-transition morph ghosted (double-render) in QA
function useCountdown() {
  const [label, setLabel] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date(); const end = new Date(now); end.setHours(19, 0, 0, 0);
      if (end <= now) end.setDate(end.getDate() + 1);
      const ms = end - now, h = Math.floor(ms / 3.6e6), m = Math.floor(ms % 3.6e6 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
      setLabel(h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`);
    };
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id);
  }, []);
  return label;
}

/* ---------- Photo: blur-up, reserved box, never blank ---------- */
const Photo = React.memo(function Photo({img, alt = '', className = '', eager = false, style}) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(null);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setLoaded(true); }, []);
  if (!img) return <div className={'photo ' + className} style={{background: '#1a2f33', ...style}} aria-label={alt} />;
  return (
    <div className={'photo ' + className} style={{background: img.tone || '#1a2f33', ...style}}>
      {img.ph && <img className="ph" src={img.ph} alt="" aria-hidden="true" draggable={false} style={{opacity: loaded ? 0 : 1}} />}
      <img ref={ref} className="sharp" src={img.src} alt={alt} width={img.w} height={img.h} draggable={false}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async"
        onLoad={() => setLoaded(true)} style={{opacity: loaded ? 1 : 0}} />
    </div>
  );
});

/* ---------- AutoVideo: poster first, real clip only in view ---------- */
const saveData = () => { try { return !!navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || ''); } catch { return false; } };
const videoSrcFor = tool => tool && tool.kind.startsWith('Video') ? 'media/video/' + tool.id + '.mp4' : null;
function AutoVideo({src, poster, title = '', className = '', progress = false, controls = false, onTime}) {
  const box = useRef(null), vid = useRef(null);
  const [live, setLive] = useState(false); const [prog, setProg] = useState(0); const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(es => {
      const v = vid.current; if (!v) return;
      if (es[0].isIntersecting) {
        if (!reduced() && !saveData()) { setLive(true); requestAnimationFrame(() => v.play?.().catch(() => {})); }
      } else v.pause?.();
    }, {threshold: .35});
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={'autovideo ' + className}>
      <Photo img={poster} alt={title} />
      <video ref={vid} src={live ? src : undefined} poster={poster?.src} muted loop playsInline
        preload="none" controls={controls} aria-label={title}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={e => { const v = e.currentTarget; if (v.duration) setProg(v.currentTime / v.duration); onTime && onTime(v.currentTime, v.duration); }} />
      {!playing && <span className="av-badge" aria-hidden="true"><Play size={13} fill="currentColor" /> Film</span>}
      {progress && <span className="av-progress" aria-hidden="true"><i style={{width: (prog * 100) + '%'}} /></span>}
    </div>);
}
const filmPost = (id, toolId, title, photographer, city, arena, category, score, judges, respect, recreated, hoursAgo, exif, note) => {
  const t = toolById(toolId);
  return {id, film: true, title, photographer, city, arena, category, toolId, toolName: t.title,
    score, judges, respect, recreated, hoursAgo, before: t.before || t.inputs?.[0] || t.poster, after: t.poster, exif, note};
};
const FILM_POSTS = [
  filmPost('post-film-five', 'clip-five-shot-sunlit-architecture-montage', 'Five shots, sunlit', 'Maren Cole', 'Austin, TX', 'Austin · Twilight', 'Twilight', 4.91, 154, 681, 47, 3, 'five frames · in order', 'Shot the slots in order. The film cut itself.'),
  filmPost('post-film-vice', 'film-vice-city', 'Arrival, vertical', 'Jonah Fields', 'Miami, FL', 'Miami · Exteriors', 'Exteriors', 4.86, 121, 402, 31, 7, 'whole shoot · 9:16', 'One shoot in, a tour that fits the feed.'),
];

/* ---------- The Seam: sweep / drag / peek / rate ---------- */
function Seam({before, after, title, judgeable = false, onCompare, initial = 50, eager = false, introSweep = false, hint = false, children, className = ''}) {
  const [pos, setPos] = useState(initial);
  const [peek, setPeek] = useState(false);
  const [active, setActive] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [locked, setLocked] = useState(0);
  const [hintGone, setHintGone] = useState(false);
  const box = useRef(null), drag = useRef(null), swept = useRef(false), touched = useRef(false), revealTimer = useRef(0);
  const posRef = useRef(initial), targetRef = useRef(initial), rafRef = useRef(0), tween = useRef(null);
  // Damped follow: the seam eases toward the finger instead of snapping to it.
  const follow = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    const step = () => {
      const d = targetRef.current - posRef.current;
      if (Math.abs(d) < .05) { posRef.current = targetRef.current; setPos(targetRef.current); return; }
      posRef.current += d * .24; setPos(posRef.current);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);
  const setTarget = useCallback(v => { targetRef.current = v; follow(); }, [follow]);
  const animateTo = useCallback((from, to, dur, ease, done) => {
    tween.current?.kill(); cancelAnimationFrame(rafRef.current);
    const o = {v: from};
    tween.current = gsap.to(o, {v: to, duration: dur / 1000, ease,
      onUpdate: () => { posRef.current = o.v; targetRef.current = o.v; setPos(o.v); },
      onComplete: () => done && done()});
  }, []);
  useEffect(() => () => { cancelAnimationFrame(rafRef.current); tween.current?.kill(); clearTimeout(revealTimer.current); }, []);
  useEffect(() => {
    const el = box.current; if (!el || !introSweep || reduced()) return;
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting && !swept.current) {
        swept.current = true; setSweeping(true);
        animateTo(posRef.current, 72, 620, 'sine.inOut', () =>
          animateTo(72, initial, 380, 'power3.out', () => setSweeping(false)));
      }
    }, {threshold: .45});
    io.observe(el); return () => io.disconnect();
  }, [animateTo, initial, introSweep]);
  const pct = e => { const r = box.current.getBoundingClientRect(); const raw = (e.clientX - r.left) / r.width * 100;
    return raw < 2 ? 2 + (raw - 2) * .22 : raw > 98 ? 98 + (raw - 98) * .22 : raw; };
  const down = e => {
    if (drag.current) return; // second finger never hijacks the gesture
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    touched.current = true;
    if (sweeping) { // interrupt intro: seam settles back to centre, Bloom off
      tween.current?.kill(); setSweeping(false);
      if (e.pointerType !== 'mouse') animateTo(posRef.current, initial, 380, 'power3.out');
    }
    clearTimeout(revealTimer.current); // a new touch cancels any pending reveal
    drag.current = {x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, type: e.pointerType,
      startPos: targetRef.current, maxTravel: 0, maxExcursion: 0};
    if (e.pointerType === 'mouse') {
      e.preventDefault(); tween.current?.kill(); setSweeping(false);
      try { box.current.setPointerCapture(e.pointerId); } catch {}
      // No jump on click: seam only follows once the drag is meaningful (move()).
    }
    // Touch/pen: do NOT preventDefault or capture yet. touch-action:pan-y lets
    // the browser own vertical scroll; we only claim the gesture after clear
    // horizontal intent in move(). Hold-to-peek still arms if finger stays.
    drag.current.hold = setTimeout(() => { if (drag.current && !drag.current.moved) setPeek(true); }, 260);
  };
  const move = e => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.maxTravel = Math.max(d.maxTravel, Math.abs(dx));
    if (!d.moved) {
      if (e.pointerType !== 'mouse' && Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { // vertical wins: browser scrolls, we let go
        clearTimeout(d.hold); drag.current = null; setPeek(false); return;
      }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) { // clear horizontal intent only
        d.moved = true; clearTimeout(d.hold); setPeek(false); setActive(true); setHintGone(true);
        tween.current?.kill(); setSweeping(false);
        try { box.current.setPointerCapture(e.pointerId); } catch {}
      } else return;
    }
    e.preventDefault();
    const target = pct(e);
    d.maxExcursion = Math.max(d.maxExcursion, Math.abs(target - d.startPos));
    setTarget(target);
  };
  const finish = (rate) => {
    const d = drag.current; drag.current = null; if (!d) return;
    clearTimeout(d.hold); setPeek(false); setActive(false);
    if (d.moved) {
      // Meaningful compare: at least 56px of travel AND the seam carried
      // 10+ points. A tap or scroll graze doesn't even unlock rating.
      let released = Math.max(2, Math.min(98, targetRef.current));
      if (Math.abs(released - 50) < 1.6) released = 50;
      const compared = d.maxTravel >= 56 && d.maxExcursion >= 10;
      animateTo(posRef.current, initial, 460, 'power3.out');
      // Drag is compare ONLY. It never judges and never reveals — it just
      // unlocks the explicit Rate step below the frame.
      if (rate && judgeable && onCompare && compared) onCompare();
    }
  };
  const key = e => {
    // Arrows compare. Enter/Space marks compared (10+ points) and opens the
    // Rate step — rating itself is a separate, explicit tap.
    if ((e.key === 'Enter' || e.key === ' ') && judgeable && onCompare) {
      e.preventDefault();
      if (Math.abs(targetRef.current - initial) < 10) return;
      animateTo(posRef.current, initial, 460, 'power3.out');
      onCompare();
      return;
    }
    const step = e.shiftKey ? 10 : 2; let p = targetRef.current;
    if (e.key === 'ArrowLeft') p = Math.max(2, p - step);
    else if (e.key === 'ArrowRight') p = Math.min(98, p + step);
    else if (e.key === 'Home') p = 2; else if (e.key === 'End') p = 98; else return;
    e.preventDefault(); setActive(true); clearTimeout(drag.current?.keyT); const t=setTimeout(()=>setActive(false),420); drag.current={keyT:t}; animateTo(posRef.current, p, 220, 'power3.out');
  };
  const shown = peek ? 100 : pos;
  return (
    <div ref={box} style={{'--seam-x': shown + '%'}} className={'seam ' + className + (active ? ' active' : '') + (sweeping ? ' sweeping' : '') + (peek ? ' peeking' : '')}
      onPointerDown={down} onPointerMove={move} onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
      onContextMenu={e => e.preventDefault()} onDragStart={e => e.preventDefault()}
      role="slider" tabIndex={0} aria-label={(title || 'Before and after') + ' — drag to compare, hold to see the raw' + (judgeable ? ', drag to compare raw and edited. Creator stays hidden until you rate below' : '')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} onKeyDown={key}>
      <Photo img={after} alt={title ? title + ', edited' : 'Edited photo'} className="seam-img" eager={eager} />
      <div className="seam-raw" style={{clipPath: `inset(0 ${100 - shown}% 0 0)`}}>
        <Photo img={before || after} alt="" className={'seam-img' + (before ? '' : ' raw-look')} eager={eager} />
      </div>
      <div className="seam-bloom" aria-hidden="true" />
      <div className="seam-line" style={{left: shown + '%'}} aria-hidden="true">
        <div className="seam-handle"><ChevronRight size={13} className="flip" /><ChevronRight size={13} /></div>
        {locked > 0 && <span key={locked} className="lock-ring" />}
      </div>
      {locked > 0 && <span key={'b'+locked} className="bloom-pulse" aria-hidden="true" />}
      <span className="seam-tag left">RAW</span>
      <span className="seam-tag right">EDITED</span>
      {peek && <span className="peek-tag">Holding the raw</span>}
      {hint && !hintGone && !active && <span className="seam-hint" aria-hidden="true">Drag to compare</span>}
      {children}
    </div>
  );
}

function ShareQr({url}) {
  const modules = useMemo(() => {
    try {
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      const n = qr.getModuleCount(), cells = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cells.push([c, r]);
      return {n, cells};
    } catch { return null; }
  }, [url]);
  if (!modules) return null;
  const {n, cells} = modules;
  return (
    <svg className="share-qr-real" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR code linking to this frame">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#f1fbff" rx="2" />
      {cells.map(([c, r], i) => <rect key={i} x={c} y={r} width="1.02" height="1.02" fill="#07181c" />)}
    </svg>);
}
function Avatar({name, size = 34}) {
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('');
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return <span className="avatar" style={{width: size, height: size, background: `linear-gradient(135deg,hsl(${hue} 42% 34%),hsl(${(hue + 50) % 360} 48% 22%))`}} aria-hidden="true">{initials}</span>;
}
function Count({value, decimals = 0, animateOnMount = false, duration = 520}) {
  // Single text node, mutated directly: no React re-render per frame, no stacked glyphs.
  const ref = useRef(null); const prev = useRef(animateOnMount ? 0 : value);
  const fmt = v => decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const from = prev.current; prev.current = value;
    if (reduced() || from === value) { el.textContent = fmt(value); return; }
    const o = {v: from};
    const tween = gsap.to(o, {v: value, duration: duration / 1000, ease: 'power3.out', overwrite: true,
      onUpdate: () => { el.textContent = fmt(o.v); },
      onComplete: () => { el.textContent = fmt(value); }});
    return () => tween.kill();
  }, [value, decimals, duration]);
  return <span ref={ref} className="tnum count-num">{fmt(prev.current)}</span>;
}

/* ---------- Explicit judging step: Compare -> Rate -> Reveal ---------- */
function RateStep({open, onOpen, onClose, onSubmit, coach}) {
  const [hover, setHover] = useState(0);
  const [chosen, setChosen] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!open) return null; // closed: the card's one primary button is the invitation
  const labels = ['', 'Poor', 'Weak', 'Good', 'Great', 'Exceptional'];
  const shown = hover || chosen;
  return (
    <div className="rate-step" role="group" aria-label="Rate this frame">
      <div className="rate-step-head">
        <strong>Rate this frame</strong>
        <span>{shown ? labels[shown] : 'Reveal follows'}</span>
        <button className="rate-skip" onClick={onClose} aria-label="Skip rating, stay blind">Skip</button>
      </div>
      <div className="rate-stars" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} className={'rate-star' + (n <= shown ? ' on' : '')}
            aria-label={'Rate ' + n + ' of 5 — ' + labels[n]} aria-pressed={chosen === n}
            onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)}
            onClick={() => { if (chosen) return; setChosen(n); navigator.vibrate?.(6);
              timer.current = setTimeout(() => onSubmit(n), reduced() ? 60 : 340); }}>
            <Star size={26} fill={n <= shown ? 'currentColor' : 'none'} />
            <small>{n}</small>
          </button>))}
      </div>
    </div>);
}
function YourRating({value}) {
  if (!(value >= 1 && value <= 5)) return null;
  return <p className="your-rating" aria-label={'You rated this frame ' + value + ' of 5'}>
    <span aria-hidden="true">{[1,2,3,4,5].map(n =>
      <Star key={n} size={14} fill={n <= value ? 'currentColor' : 'none'} />)}</span>
    You rated {value}/5</p>;
}

/* ---------- Feed card ---------- */
function PostCard({post, rated, respect, onRate, onRespect, onShare, eager, saved, onSave, coach}) {
  const tool = toolById(post.toolId);
  const revealed = rated != null;
  const [rateOpen, setRateOpen] = useState(false);
  const wasBlind = useRef(!revealed);
  const justRevealed = revealed && wasBlind.current;
  useEffect(() => { if (revealed) wasBlind.current = false; }, [revealed]);
  return (
    <article className={'frame-card' + (justRevealed ? ' just-revealed' : '')}>
      {post.film
        ? <div className="film-frame">
            <AutoVideo src={videoSrcFor(tool)} poster={post.after} title={post.title + ' film'} progress />
            <div className="frame-top">
              <span className="glass-pill"><Crown size={13} /> {post.arena}</span>
              <span className="glass-pill dim">{post.hoursAgo}h on the board</span>
            </div>
          </div>
        : <Seam before={post.before} after={post.after} title={post.title} judgeable eager={eager}
            initial={50} hint={!revealed} onCompare={() => setRateOpen(true)} className="frame-seam">
            <div className="frame-top">
              <span className="glass-pill"><Crown size={13} /> {post.arena}</span>
              <span className="glass-pill dim">{post.hoursAgo < 24 ? post.hoursAgo + 'h' : Math.round(post.hoursAgo / 24) + 'd'} on the board</span>
            </div>
          </Seam>}
      {coach && !revealed && <div className="blind-steps" aria-label="How blind judging works">
        <span className="on">1 Compare</span><span>2 Rate</span><span>3 Reveal</span></div>}
      <div className="frame-meta">
        <button className="who" onClick={() => go('/post/' + post.id)} aria-label={'Open ' + post.title}>
          {revealed ? <Avatar name={post.photographer} />
            : <span className="avatar covered" aria-hidden="true"><EyeOff size={15} /></span>}
          <span className="who-text" onClick={e => { if (revealed) { e.stopPropagation(); go('/photographer/' + encodeURIComponent(post.photographer)); } }}>
            {revealed ? <><strong>{post.photographer}</strong><small>{post.city} · {post.title}</small></>
              : <span className="blind-meta"><strong>Creator hidden</strong><small> · {post.title}</small></span>}
          </span>
        </button>
        <div className={'score' + (revealed ? ' revealed' : ' covered')} aria-label={revealed ? 'Score ' + post.score : 'Score hidden until you judge'}>
          <strong>{revealed ? <Count value={post.score} decimals={2} animateOnMount={justRevealed} duration={760} /> : '•••'}</strong>
          <small>{revealed ? post.judges + ' judges' : 'blind'}</small>
        </div>
      </div>
      {!revealed && rateOpen
        ? <RateStep open coach={coach}
            onOpen={() => setRateOpen(true)} onClose={() => setRateOpen(false)}
            onSubmit={stars => onRate(post.id, stars)} />
        : <div className="frame-actions">
        {!revealed
          ? <button className="act primary" onClick={() => setRateOpen(true)} aria-label="Rate this frame">
              <Star size={16} /> <span className="act-text">Rate</span>
            </button>
          : <button className="act primary" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)} aria-label={'Recreate with ' + tool.title}>
              <Repeat2 size={16} /> <span className="act-text">Recreate</span>
            </button>}
        <button className={'act' + (respect ? ' on' : '')} onClick={() => onRespect(post.id)} aria-pressed={!!respect} aria-label="Respect this frame" title="Respect">
          <Heart size={16} fill={respect ? 'currentColor' : 'none'} /> <Count value={post.respect + (respect ? 1 : 0)} />
        </button>
        {!revealed
          ? <button className="act icon-act" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)} aria-label={'Recreate with ' + tool.title} title="Recreate"><Repeat2 size={16} /></button>
          : <button className="act icon-act" onClick={() => go('/post/' + post.id)} aria-label="Open frame" title="Open"><Images size={16} /></button>}
        <button className={'act icon-act' + (saved ? ' on-save' : '')} onClick={() => onSave && onSave(post.id)} aria-pressed={!!saved} aria-label={saved ? 'Saved' : 'Save frame'} title={saved ? 'Saved' : 'Save'}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} /></button>
        <button className="act icon-act" onClick={() => onShare(post)} aria-label="Share frame" title="Share"><Share2 size={16} /></button>
      </div>}
      <p className="frame-note">“{post.note}”<span>{revealed && rated >= 1 ? 'You rated ' + rated + '/5 · ' : ''}Made with {tool.title} · recreated {post.recreated}×</span></p>
    </article>
  );
}

function Rail({posts, rated}) {
  const cd = useCountdown();
  const top = [...posts].sort((a, b) => b.score - a.score).slice(0, 5);
  return (
    <aside className="rail">
      <section className="rail-box settle">
        <p className="rail-kicker"><Timer size={14} /> Tonight's settle</p>
        <h2>Boards settle 7:00 PM</h2>
        <p className="rail-big tnum">{cd}</p>
        <p className="rail-sub">Holders defend or hand the crown over. Scores decay, so yesterday's frame can't coast.</p>
        <button className="btn ghost" onClick={() => go('/boards')}>All boards <ArrowRight size={15} /></button>
      </section>
      <section className="rail-box">
        <p className="rail-kicker"><Trophy size={14} /> Holding right now</p>
        {top.map((p, i) => (
          <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
            <span className="rank tnum">{i + 1}</span><Avatar name={p.photographer} size={28} />
            <span className="rail-row-text"><strong>{rated[p.id] != null ? p.photographer : 'Blind frame'}</strong><small>{p.arena}</small></span>
            <strong className="tnum">{rated[p.id] != null ? p.score.toFixed(2) : '—'}</strong>
          </button>
        ))}
      </section>
      <section className="rail-box newcomer">
        <p className="rail-kicker"><Sparkles size={14} /> Newcomer slot</p>
        <h3>First frame today gets judged first.</h3>
        <p className="rail-sub">No followers needed. Blind judging means a nobody can take Austin · Twilight tonight.</p>
        <button className="btn mint" onClick={() => go('/create')}><Plus size={16} /> Put a frame up</button>
        <button className="btn ghost" onClick={() => go('/invite')}>Invite a rival</button>
      </section>
    </aside>
  );
}

function BoardPage({posts, rated, respect, onRate, onRespect, onShare, query, saved, onSave, following}) {
  const arenas = ['All boards', ...new Set(posts.map(p => p.arena))];
  const [arena, setArena] = useState('All boards');
  const [room, setRoom] = useState('All rooms');
  const [sort, setSort] = useState('board');
  const [toolFilter, setToolFilter] = useState(query.get('tool') || '');
  const [q, setQ] = useState(''); const [minScore, setMinScore] = useState(0); const [windowH, setWindowH] = useState(0);
  const [tab, setTab] = useState('foryou');
  useEffect(() => { setToolFilter(query.get('tool') || ''); }, [query]);
  const list = useMemo(() => {
    let l = posts.filter(p => (tab !== 'following' || following.includes(p.photographer)) && (arena === 'All boards' || p.arena === arena) && (room === 'All rooms' || p.category === room) && (!toolFilter || p.toolId === toolFilter)
      && p.score >= minScore && (!windowH || p.hoursAgo <= windowH)
      && (p.title + p.photographer + p.city + p.toolName + p.arena).toLowerCase().includes(q.toLowerCase()));
    if (sort === 'new') l = [...l].sort((a, b) => a.hoursAgo - b.hoursAgo);
    else if (sort === 'recreated') l = [...l].sort((a, b) => b.recreated - a.recreated);
    else if (sort === 'top') l = [...l].sort((a, b) => b.score - a.score);
    return l;
  }, [posts, arena, room, sort, toolFilter, q, minScore, windowH, tab, following]);
  const cd = useCountdown();
  const feedFlip = useRef(null);
  useEffect(() => {
    if (feedFlip.current && !reduced()) {
      Flip.from(feedFlip.current, {duration: .32, ease: 'power3.inOut', stagger: .025, absolute: true, scale: true,
        onEnter: els => gsap.fromTo(els, {opacity: 0, y: 24}, {opacity: 1, y: 0, duration: .45, stagger: .04}),
        onLeave: els => gsap.to(els, {opacity: 0, scale: .97, duration: .25})});
      feedFlip.current = null;
    }
  }, [list]);
  const flipSet = fn => v => { feedFlip.current = Flip.getState('.frame-card'); fn(v); };
  const [sheet, setSheet] = useState(false);
  const resetFilters = () => { setSort('board'); setMinScore(0); setWindowH(0); setQ(''); setArena('All boards'); setRoom('All rooms'); };
  const activePills = [
    ...(sort !== 'board' ? [[{top: 'Top rated', new: 'Freshest', recreated: 'Most recreated'}[sort], () => setSort('board')]] : []),
    ...(minScore ? [[minScore.toFixed(2) + '+', () => setMinScore(0)]] : []),
    ...(windowH ? [[{24: 'Today', 168: 'This week', 720: 'This month'}[windowH], () => setWindowH(0)]] : []),
    ...(q ? [[`“${q}”`, () => setQ('')]] : [])
  ];
  const activeCount = activePills.length;
  return (
    <main className="page board-page">
      <Hero posts={posts} />
      <p className="orient">Blind judging: <strong>compare</strong> by dragging, <strong>rate</strong> 1–5, then the creator <strong>reveals</strong>.</p>
      <div className="feed-tabs" role="tablist" aria-label="Feed">
        {[['foryou','For you'],['following','Following'],['leaders','Leaders']].map(([k,label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''}
            onClick={() => k === 'leaders' ? go('/boards') : setTab(k)}>{label}</button>))}
      </div>
      <header className="board-head">
        <div>
          <h1>Hold the board.</h1>
          <p>Compare raw to edited. Rate it. Then see who made it.</p>
        </div>
        <div className="settle-chip"><span className="live-dot" /> Settles 7 PM · <strong className="tnum">{cd}</strong></div>
      </header>
      {toolFilter && (
        <div className="filter-note">Showing frames made with <strong>{toolById(toolFilter).title}</strong>
          <button onClick={() => go('/')} aria-label="Clear tool filter"><X size={15} /></button></div>
      )}
      <div className="filter-simple" aria-label="Filter frames">
        {[['All rooms','All'],['Twilight','Twilight'],['Interiors','Interiors'],['Exteriors','Exteriors'],['Kitchens','Kitchens']].map(([value,label]) => (
          <button key={value} aria-pressed={room === value} className={'chip' + (room === value ? ' on' : '')}
            onClick={() => flipSet(setRoom)(value)}>{label}</button>
        ))}
        <button className="chip filter-chip" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={15} /> Filter{activeCount ? ` · ${activeCount}` : ''}
        </button>
        <span className="sort-count tnum">{list.length} frame{list.length === 1 ? '' : 's'}</span>
        {activePills.map(([label, clear]) => (
          <button key={label} className="active-pill" onClick={clear}>{label} <X size={13} /></button>))}
      </div>
      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Filter frames" onClick={e => e.stopPropagation()}>
            <div className="sheet-head"><h2>Filter</h2>
              <button onClick={() => setSheet(false)} aria-label="Close filters"><X size={20} /></button></div>
            <label className="search slim"><Search size={16} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search city, photographer, tool…" aria-label="Search feed" /></label>
            <h3>Board</h3>
            <div className="chip-row tight">{arenas.map(a => (
              <button key={a} className={'chip small' + (arena === a ? ' on' : '')} onClick={() => flipSet(setArena)(a)}>{a}</button>))}</div>
            <h3>Kind</h3>
            <div className="chip-row tight">{['All rooms', ...new Set(posts.map(p => p.category))].map(r => (
              <button key={r} className={'chip small' + (room === r ? ' on' : '')} onClick={() => flipSet(setRoom)(r)}>{r === 'All rooms' ? 'All kinds' : r}</button>))}</div>
            <h3>Sort by</h3>
            <div className="chip-row tight">{[['board','Board order'],['top','Top rated'],['new','Freshest'],['recreated','Most recreated']].map(([k,label]) => (
              <button key={k} className={'chip small' + (sort === k ? ' on' : '')} onClick={() => flipSet(setSort)(k)}>{label}</button>))}</div>
            <h3>Rating</h3>
            <div className="chip-row tight">{[[0,'Any'],[4.7,'4.70+'],[4.8,'4.80+'],[4.9,'4.90+']].map(([v,l]) => (
              <button key={l} className={'chip small' + (minScore === v ? ' on' : '')} onClick={() => setMinScore(v)}>{l}</button>))}</div>
            <h3>Posted</h3>
            <div className="chip-row tight">{[[0,'Any time'],[24,'Today'],[168,'This week'],[720,'This month']].map(([v,l]) => (
              <button key={l} className={'chip small' + (windowH === v ? ' on' : '')} onClick={() => setWindowH(v)}>{l}</button>))}</div>
            <div className="sheet-actions">
              <button className="btn ghost" onClick={resetFilters}>Reset</button>
              <button className="btn mint" onClick={() => setSheet(false)}>Show {list.length} frame{list.length === 1 ? '' : 's'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="board-grid">
        <div className="feed">
          {list.map((p, i) => <PostCard key={p.id} post={p} eager={i === 0} coach={p.id === (list.find(x => rated[x.id] == null && !x.film) || {}).id} rated={rated[p.id]} respect={respect[p.id]}
            saved={saved.includes(p.id)} onSave={onSave}
            onRate={onRate} onRespect={onRespect} onShare={onShare} />)}
          {!list.length && <div className="empty"><h2>{tab === 'following' ? 'Nobody you follow is on this board yet.' : 'No frames on this board yet.'}</h2><p>{tab === 'following' ? 'Follow a photographer from their profile and their frames land here.' : "First holder takes it. That's the point."}</p>
            <button className="btn mint" onClick={() => go('/create')}>Put a frame up</button></div>}
        </div>
        <Rail posts={posts} rated={rated} />
      </div>
      <HomeSections posts={posts} />
    </main>
  );
}

/* ---------- Tools ---------- */
const KINDS = ['Photo Models', 'Photo Presets', 'Video Presets', 'Video Templates'];
const KIND_BLURB = {
  'Photo Models': 'A trained look for the whole shoot. Brackets in, finished listing out.',
  'Photo Presets': 'One finished photo in, one unmistakable grade out.',
  'Video Presets': 'A few exact shots in, one moving moment out. Order matters.',
  'Video Templates': 'The whole shoot becomes a tour — cuts, pace, music.'
};
const FEATURED = ['clip-five-shot-sunlit-architecture-montage', 'model-true', 'preset-melt-blue-hour', 'film-vice-city'];
function FeaturedTools() {
  return (
    <section className="featured" aria-label="Featured tools">
      <div className="featured-head"><h2>Start with these four.</h2><p>The tools photographers reach for first — inputs in order, no guessing.</p></div>
      <div className="featured-grid">
        {FEATURED.map(id => { const t = toolById(id); return (
          <button key={id} className="featured-card" onClick={() => go('/tool/' + id)}>
            {videoSrcFor(t) ? <AutoVideo src={videoSrcFor(t)} poster={t.poster} title={t.title + ' film'} /> : <Photo img={t.poster} alt={t.title + ' example'} />}
            <span className="featured-meta"><small>{t.kind}</small><strong>{t.title}</strong>
              <span>by {t.creator} · ★ {t.rating.toFixed(1)}</span></span>
          </button>); })}
      </div>
    </section>
  );
}
function ToolsPage() {
  const [kind, setKind] = useState('Photo Models');
  const [q, setQ] = useState('');
  const searching = q.trim().length > 0;
  const list = TOOLS.filter(t => (searching || t.kind === kind)
    && (t.title + t.summary + t.creator + t.kind).toLowerCase().includes(q.toLowerCase()));
  return (
    <main className="page">
      <header className="page-head">
        <h1>Tools worth stealing.</h1>
        <p>Every tool shows what went in, what came out, and exactly what to upload — before you spend a credit.</p>
      </header>
      <div className="chip-row">
        {KINDS.map(k => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{k} <span className="tnum">{TOOLS.filter(t => t.kind === k).length}</span></button>)}
      </div>
      <FeaturedTools />
      <section className="six-tools" aria-label="Try a tool">
        <h2>Try a tool</h2>
        <div className="six-row">
          {[['model-true','HDR merge'],['model-twilight-golden','Twilight'],['preset-melt-blue-hour','Day to dusk'],
            ['preset-skyfall','Sky swap'],['model-staging','Staging'],['clip-five-shot-sunlit-architecture-montage','Five-shot film']]
            .map(([id,label]) => { const t = toolById(id); return (
              <button key={id} className="six-card" onClick={() => go('/tool/' + id)}>
                {videoSrcFor(t) ? <AutoVideo src={videoSrcFor(t)} poster={t.poster} title={label + ' film'} /> : <Photo img={t.poster} alt={label + ' example'} />}
                <span>{label}<small>Try it →</small></span>
              </button>); })}
        </div>
      </section>
      <p className="kind-blurb">{searching ? `Searching all ${TOOLS.length} tools — ${list.length} match${list.length === 1 ? '' : 'es'}.` : KIND_BLURB[kind]}</p>
      <label className="search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search every tool — try “five shot”…" aria-label="Search all tools" /></label>
      <div className="tool-grid">
        {list.map(t => (
          <button key={t.id} className="tool-card" onClick={() => go('/tool/' + t.id)}>
            <span className="tool-thumb">{videoSrcFor(t) ? <AutoVideo src={videoSrcFor(t)} poster={t.poster} title={t.title + ' film'} /> : <Photo img={t.poster} alt={t.title + ' example'} />}
              <span className="tool-kind">{t.kind.replace('Photo ', '').replace('Video ', '')}</span></span>
            <span className="tool-body">
              <strong>{t.title}</strong>
              <small>{t.summary || KIND_BLURB[t.kind]}</small>
              <span className="tool-foot"><span>by {t.creator}</span><span className="tnum">★ {t.rating.toFixed(1)} · {t.credits} cr</span></span>
            </span>
          </button>
        ))}
      </div>
      {!list.length && <div className="empty"><h2>Nothing matches “{q}”.</h2><button className="btn ghost" onClick={() => setQ('')}>Clear search</button></div>}
    </main>
  );
}

const FIVE_SLOTS = [
  ['Distant view', 'Exterior from down the street. The house small, the setting big.', '0.0–0.8s · opens the film'],
  ['Window view — wide', 'Wide room, windows and sky both visible. This is the establishing window shot.', '0.8–1.5s · first interior'],
  ['Window view — tight', 'Same idea, tighter. Sky still readable through glass. Not a duplicate of slot 2.', '1.5–2.0s · the push-in'],
  ['Sunlit room', 'Window light landing on something — couch, floor, table. No window, no shot.', '2.0–2.6s · light moment'],
  ['Exterior and sky', 'Wide exterior, full sky above the roofline. The closer.', '2.6–4.0s · final frame']
];
function slotsFor(tool) {
  if (tool.id === 'clip-five-shot-sunlit-architecture-montage')
    return FIVE_SLOTS.map((s, i) => ({label: s[0], instruction: s[1], when: s[2], img: tool.inputs[i]}));
  if (tool.inputs?.length > 1)
    return tool.inputs.slice(0, 8).map((inp, i) => ({label: inp.label || 'Shot ' + (i + 1), instruction: tool.requirements[i] || tool.requirements[0] || 'Match the example framing.', when: 'In order · ' + (i + 1) + ' of ' + Math.min(8, tool.inputs.length), img: inp}));
  const ports = tool.ports?.length ? tool.ports : [{label: tool.kind === 'Video Templates' ? 'Full shoot' : 'Your photo', instruction: tool.requirements[0] || 'One clear frame, like the example.'}];
  return ports.map(p => ({label: p.label, instruction: p.instruction, when: tool.kind === 'Photo Models' ? 'Brackets ×3 best · RAW or JPG' : 'One frame is enough', img: tool.before || tool.poster}));
}

function Processing({words, onDone}) {
  const [i, setI] = useState(0);
  const readout = 'brackets ×3 · 16mm · f/8 · ISO 100 · windows found: 6 · verticals: 0.4°';
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (reduced()) { setTyped(readout); return; }
    let n = 0; const id = setInterval(() => { n += 2; setTyped(readout.slice(0, n)); if (n >= readout.length) clearInterval(id); }, 34);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const id = setInterval(() => setI(v => v + 1), 920);
    const end = setTimeout(onDone, 920 * words.length + 350);
    return () => { clearInterval(id); clearTimeout(end); };
  }, [words, onDone]);
  return (
    <div className="processing" role="status" aria-live="polite">
      <div className="proc-seam" />
      <p className="proc-readout" aria-hidden="true">{typed}<span className="proc-caret" /></p>
      <p key={i} className="proc-word">{words[Math.min(i, words.length - 1)]}</p>
      <div className="proc-dots">{words.map((_, d) => <span key={d} className={d <= i ? 'on' : ''} />)}</div>
    </div>
  );
}

function ProofBar({mode, setMode, film}) {
  const opts = [...(film ? [['film','Film']] : []), ['seam','Seam'], ['shot','As shot'], ['finished','Finished'], ['alt','Another look']];
  return <div className="proof-bar" role="group" aria-label="Proof view">
    <span className="proof-label">Proof</span>
    {opts.map(([k,label]) => <button key={k} className={'chip small' + (mode===k?' on':'')}
      aria-pressed={mode===k} onClick={()=>setMode(k)}>{label}</button>)}
  </div>;
}
function ProofStill({img, tag, alt}) {
  return <div className="proof-still stage-seam"><Photo img={img} alt={alt} eager />
    <span className="seam-tag left">{tag}</span></div>;
}

function ToolPage({tool, posts, onPublish, fromPost, saved, onSave}) {
  const [stage, setStage] = useState('example'); // example | processing | result
  const [userImg, setUserImg] = useState(null);
  const [slotIdx, setSlotIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fileError, setFileError] = useState('');
  const [proof, setProof] = useState(null);
  const fileRef = useRef(null);
  const slots = slotsFor(tool);
  const examples = posts.filter(p => p.toolId === tool.id);
  const isVideo = tool.kind.startsWith('Video');
  const videoSrc = videoSrcFor(tool);
  const proofMode = proof || (videoSrc ? 'film' : 'seam');
  const altImg = examples.find(p => p.after && p.after !== tool.after)?.after || tool.poster;
  const words = tool.kind === 'Photo Presets' ? ['Reading the sky…', 'Relighting the exterior…', 'Holding the windows…', 'Balancing blue hour…']
    : isVideo ? ['Matching your shots to the cut…', 'Timing the moves…', 'Grading every frame…', 'Rendering the moment…']
    : ['Blending brackets…', 'Pulling windows…', 'Straightening verticals…', 'Balancing color…'];
  const startWith = img => { setFileError(''); setUserImg(img); setStage('processing'); };
  const onFile = e => {
    const f = e.target.files?.[0]; if (!f) return;
    if (!f.type.startsWith('image/')) { setFileError('That file won’t work — use JPG, PNG or a RAW preview.'); return; }
    startWith({src: URL.createObjectURL(f), w: 1200, h: 900, tone: '#1a2f33', mine: true, name: f.name});
  };
  const sample = () => startWith({...((examples[0] || posts[0]).before), sampleAfter: (examples[0] || posts[0]).after});
  const publish = () => {
    onPublish(tool, userImg);
    go('/');
  };
  return (
    <main className={"page tool-page kind-" + tool.kind.toLowerCase().replace(/ /g,'-')}>
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/tools')}><ArrowLeft size={16} /> Tools</button>
      <div className="tool-layout">
        <section className="tool-main">
          <div className="tool-title">
            <div>
              <h1>{tool.title}</h1>
              <p>{tool.summary || KIND_BLURB[tool.kind]}</p>
              <p className="byline">by <strong>{tool.creator}</strong> · ★ <span className="tnum">{tool.rating.toFixed(1)}</span> · <span className="tnum">{tool.credits}</span> credits
                {fromPost && <> · recreating a frame from the board</>}</p>
            </div>
            <span className="kind-badge">{tool.kind}</span>
          </div>

          <div className="stage">
            {stage === 'processing' && userImg && (
              <div className="stage-frame">
                <Photo img={userImg} alt="Your photo being edited" className="stage-photo" eager />
                <Processing words={words} onDone={() => setStage('result')} />
              </div>
            )}
            {stage === 'result' && userImg && (
              <>
                <Seam before={userImg} after={userImg.sampleAfter || userImg} title="Your result" className="stage-seam" eager />
                <div className="stage-bar">
                  <span><BadgeCheck size={16} /> Your frame, {tool.title} applied. Drag it. Hold to see the raw.</span>
                  <div className="stage-btns">
                    <button className="btn ghost" onClick={() => { setStage('example'); setUserImg(null); }}>Try another</button>
                    <button className="btn mint" onClick={publish}><Trophy size={16} /> Publish</button>
                  </div>
                </div>
              </>
            )}
            {stage === 'example' && proofMode === 'film' && videoSrc && (
              <div className="stage-frame video-stage">
                <AutoVideo src={videoSrc} poster={tool.poster} title={tool.title + ' example film'} progress controls
                  onTime={tool.id === 'clip-five-shot-sunlit-architecture-montage'
                    ? (t, d) => { if (d) setSlotIdx(Math.min(4, Math.floor(t / d * 5))); } : undefined} />
                <span className="video-cap">Creator's example, playing muted. Your shots below, in this order.</span>
              </div>
            )}
            {stage === 'example' && proofMode === 'seam' && (
              <Seam before={tool.before} after={tool.after || tool.poster} title={tool.title} className="stage-seam" eager />
            )}
            {stage === 'example' && proofMode === 'shot' && <ProofStill img={tool.before || tool.poster} tag="AS SHOT" alt={tool.title + ' as shot'} />}
            {stage === 'example' && proofMode === 'finished' && <ProofStill img={tool.after || tool.poster} tag="FINISHED" alt={tool.title + ' finished'} />}
            {stage === 'example' && proofMode === 'alt' && <ProofStill img={altImg} tag="ANOTHER LOOK" alt={tool.title + ' in another look'} />}
            {stage === 'example' && <ProofBar mode={proofMode} setMode={setProof} film={!!videoSrc} />}
          </div>

          <section className="slots" aria-label="What to upload, in order">
            <h2>{slots.length > 1 ? `Upload these ${slots.length}, in this order` : 'What to upload'}</h2>
            <div className="slot-row">
              {slots.map((s, i) => (
                <button key={i} className={'slot' + (slotIdx === i ? ' on' : '')} onClick={() => setSlotIdx(i)} aria-pressed={slotIdx === i}>
                  <span className="slot-img">{s.img ? <Photo img={s.img} alt={s.label + ' example'} /> : <Camera size={22} />}
                    <span className="slot-num tnum">{i + 1}</span></span>
                  <strong>{s.label}</strong><small>{s.when}</small>
                </button>
              ))}
            </div>
            <p className="slot-detail" key={slotIdx}><strong>Slot {slotIdx + 1} — {slots[slotIdx].label}.</strong> {slots[slotIdx].instruction}</p>
            {tool.id === 'clip-five-shot-sunlit-architecture-montage'
              ? <ul className="req-list">
                  <li>Slot 2 is the wide window shot — whole room, sky readable through glass.</li>
                  <li>Slot 3 is the tight window shot — closer framing, same sky, not a copy of slot 2.</li>
                  <li>Order is the edit: distant, wide, tight, sunlit, exterior. The film follows your slots.</li>
                </ul>
              : [...new Set(tool.requirements)].length > 1 &&
                <ul className="req-list">{[...new Set(tool.requirements)].slice(0, 4).map((r, i) => <li key={i}>{r}</li>)}</ul>}
          </section>
        </section>

        <aside className="tool-side">
          <div className="upload-well" onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) onFile({target: {files: [f]}}); }}>
            <Upload size={26} />
            <h2>Drop your shot here</h2>
            <p key={slotIdx}>{slots.length > 1 ? `Slot ${slotIdx + 1}: ${slots[slotIdx].label.toLowerCase()} — ${slots[slotIdx].instruction}` : 'One frame. See it finished before you pay.'}</p>
            <p className="cost-upfront"><strong className="tnum">{tool.credits} credits</strong> per finished photo · balance <span className="tnum">{CREDITS}</span> · preview free, charged on download</p>
            {/twilight|blue hour|melt|dusk/i.test(tool.title + tool.summary + tool.kind) &&
              <p className="mls-label">MLS-ready export · relight labelled “virtually enhanced”</p>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} aria-label="Upload a photo" />
            <button className="btn mint big" onClick={() => fileRef.current?.click()}>Choose a photo</button>
            <button className="btn ghost" onClick={sample}>Use a sample</button>
            {fileError && <p className="inline-error" role="alert">{fileError}</p>}
            <small>{tool.credits} credits per photo · balance {CREDITS} · concept preview, your file never leaves this tab</small>
            <button className="btn ghost" onClick={() => onSave(tool.id)} aria-pressed={saved.includes(tool.id)}>
              <Bookmark size={15} fill={saved.includes(tool.id) ? 'currentColor' : 'none'} /> {saved.includes(tool.id) ? 'Saved' : 'Save'}</button>
          </div>
          <div className="side-box">
            <h3>Honest inputs, better outputs</h3>
            <ul>
              <li><Check size={15} /> Match the example framing, not just the subject</li>
              <li><Check size={15} /> Windows visible in frame = windows we can pull</li>
              <li><X size={15} /> Empty room with no window won't take a sunlight preset</li>
            </ul>
          </div>
          <div className="side-box earnings">
            <h3>Creator economics</h3>
            <p>Recreated <strong className="tnum">{examples.reduce((a,p)=>a+p.recreated,0)}×</strong> from the board so far.
            At {tool.credits} credits a photo, that's about <strong className="tnum">{examples.reduce((a,p)=>a+p.recreated,0)*tool.credits} credits</strong> of demand credited to {tool.creator}.</p>
            <button className="btn ghost" onClick={() => go('/train')}>Train a look</button>
          </div>
          <button className="btn ghost wide" onClick={() => go('/?tool=' + tool.id)} aria-label={'View examples made with ' + tool.title}>
            <Images size={16} /> View examples <ArrowUpRight size={15} />
          </button>
          {!!examples.length && (
            <div className="side-box">
              <h3>From the board</h3>
              {examples.slice(0, 3).map(p => (
                <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
                  <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
                  <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · recreated {p.recreated}×</small></span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

/* ---------- Post ---------- */
function PostPage({post, posts, rated, respect, onRate, onRespect, onShare, shared, saved, onSave, following, onFollow}) {
  const tool = toolById(post.toolId);
  const more = posts.filter(p => p.id !== post.id && (p.photographer === post.photographer || p.toolId === post.toolId)).slice(0, 4);
  const trail = posts.filter(p => p.toolId === post.toolId && p.id !== post.id).slice(0, 4);
  const [mode, setMode] = useState(post.film ? 'film' : 'seam');
  const [flick, setFlick] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  useEffect(()=>{ if(mode!=='flicker'||reduced()) return; const id=setInterval(()=>setFlick(f=>!f),900); return ()=>clearInterval(id); },[mode]);
  return (
    <main className="page post-page">
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/')}><ArrowLeft size={16} /> The Board</button>
      {shared && <p className="orient">Shared frame — compare, rate blind, then recreate it.</p>}
      <div className="post-layout">
        <section>
          {mode === 'film' && post.film && <div className="film-frame post-film">
            <AutoVideo src={videoSrcFor(tool)} poster={post.after} title={post.title + ' film'} progress controls /></div>}
          {mode === 'seam' && <Seam before={post.before} after={post.after} title={post.title} judgeable className="post-seam" eager
            initial={50} hint={rated[post.id] == null} onCompare={() => setRateOpen(true)} />}
          {mode === 'side' && <div className="side-compare">
            <figure><Photo img={post.before} alt="Raw frame"/><figcaption>RAW</figcaption></figure>
            <figure><Photo img={post.after} alt="Edited frame"/><figcaption>EDITED</figcaption></figure></div>}
          {mode === 'flicker' && <div className="flicker post-seam"><Photo img={flick ? post.before : post.after} alt={flick?'Raw':'Edited'} eager/>
            <span className="seam-tag left">{flick?'RAW':'EDITED'}</span></div>}
          {mode === 'shot' && <ProofStill img={post.before} tag="AS SHOT" alt={post.title + ' as shot'} />}
          {mode === 'finished' && <ProofStill img={post.after} tag="FINISHED" alt={post.title + ' finished'} />}
          {mode === 'alt' && <ProofStill img={trail[0]?.after || tool.poster} tag="ANOTHER LOOK" alt={post.title + ' recreated in another look'} />}
          <div className="compare-modes" role="group" aria-label="Compare mode">
            {[...(post.film ? [['film','Film']] : []),['seam','Seam'],['shot','As shot'],['finished','Finished'],['alt','Another look'],['side','Side by side'],['flicker','Flicker A/B']].map(([k,label])=>(
              <button key={k} className={'chip small'+(mode===k?' on':'')} aria-pressed={mode===k} onClick={()=>setMode(k)}>{label}</button>))}
          </div>
          {rated[post.id] == null && !rateOpen &&
            <button className="btn mint wide post-rate" onClick={() => setRateOpen(true)}><Star size={16} /> Rate this frame</button>}
          {rated[post.id] == null && <RateStep open={rateOpen}
            onOpen={() => setRateOpen(true)} onClose={() => setRateOpen(false)}
            onSubmit={stars => onRate(post.id, stars)} />}
          {rated[post.id] != null && <YourRating value={rated[post.id]} />}
        </section>
        <aside className="post-side">
          <span className="glass-pill dark"><Crown size={13} /> {post.arena}</span>
          <h1>{post.title}</h1>
          <div className="post-who">{rated[post.id] != null ? <Avatar name={post.photographer} size={40} />
              : <span className="avatar covered" style={{width: 40, height: 40}} aria-hidden="true"><EyeOff size={17} /></span>}
            <div>{rated[post.id] != null
              ? <><strong>{post.photographer}</strong><small>{post.city}</small></>
              : <span className="blind-meta"><strong>Creator hidden</strong></span>}</div>
            <div className={'score big' + (rated[post.id] != null ? ' revealed' : ' covered')}><strong>{rated[post.id] != null ? <Count value={post.score} decimals={2} animateOnMount duration={760} /> : '•••'}</strong><small>{rated[post.id] != null ? post.judges + ' judges' : 'blind'}</small></div>
          </div>
          <p className="post-note">“{post.note}”</p>
          <dl className="meta-grid">
            <div><dt>Made with</dt><dd>{tool.title}</dd></div>
            <div><dt>Tool by</dt><dd>{tool.creator}</dd></div>
            <div><dt>Capture</dt><dd className="tnum">{post.exif}</dd></div>
            <div><dt>Recreated</dt><dd className="tnum">{post.recreated}×</dd></div>
            <div><dt>Respect</dt><dd className="tnum">{post.respect + (respect[post.id] ? 1 : 0)}</dd></div>
            <div><dt>On board</dt><dd>{post.hoursAgo < 24 ? post.hoursAgo + ' hours' : Math.round(post.hoursAgo / 24) + ' days'}</dd></div>
            <div><dt>Export</dt><dd>{/twilight|blue hour/i.test(post.arena) ? 'MLS-ready · virtually enhanced' : 'MLS-ready'}</dd></div>
          </dl>
          <section className="versions" aria-label="Edit versions">
            <h3 className="side-h">Versions — always a way back</h3>
            {[['v3','Current · on the board',true],['v2','Warmer sky, windows held',false],['v1','First edit',false]].map(([v,label,cur]) => (
              <div key={v} className={'version-row' + (cur ? ' current' : '')}>
                <strong className="tnum">{v}</strong><span>{label}</span>
                {!cur && <button className="btn ghost" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)}>Re-edit from {v}</button>}
              </div>))}
          </section>
          <button className={'btn big wide ' + (rated[post.id] != null ? 'mint' : 'ghost')} onClick={() => go('/tool/' + tool.id + '?from=' + post.id)} aria-label={'Recreate this look with ' + tool.title}>
            <Repeat2 size={18} /> Recreate
          </button>
          <div className="post-btns">
            <button className={'btn ghost' + (respect[post.id] ? ' on' : '')} onClick={() => onRespect(post.id)} aria-pressed={!!respect[post.id]}>
              <Heart size={16} fill={respect[post.id] ? 'currentColor' : 'none'} /> Respect</button>
            <button className="btn ghost" onClick={() => onShare(post)}><Share2 size={16} /> Share</button>
            <button className="btn ghost" onClick={() => onSave(post.id)} aria-pressed={saved.includes(post.id)}>
              <Bookmark size={16} fill={saved.includes(post.id) ? 'currentColor' : 'none'} /> {saved.includes(post.id) ? 'Saved' : 'Save'}</button>
            {rated[post.id] != null && <button className="btn ghost" onClick={() => onFollow(post.photographer)} aria-pressed={following.includes(post.photographer)}>
              {following.includes(post.photographer) ? 'Following' : 'Follow'}</button>}
          </div>
          <section className="how-made" aria-label="How this was made">
            <h3 className="side-h">How this was made</h3>
            <ol>
              <li><span className="how-thumb"><Photo img={post.before} alt="Input frame" /></span>
                <div><strong>1 · Inputs</strong><p>{post.exif}. {slotsFor(tool)[0].instruction}</p></div></li>
              <li><span className="how-thumb"><Photo img={tool.poster} alt={tool.title + ' example'} /></span>
                <div><strong>2 · {tool.title}</strong><p>by {tool.creator} — {tool.summary || KIND_BLURB[tool.kind]}</p></div></li>
              <li><span className="how-thumb"><Photo img={post.after} alt="Finished frame" /></span>
                <div><strong>3 · Result</strong><p>Published to {post.arena}, judged blind, recreated {post.recreated}×.</p></div></li>
            </ol>
            <button className="btn ghost wide" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)}>
              Try it <ArrowRight size={16} /></button>
          </section>
          {posts.some(p => p.photographer === post.photographer && p.id !== post.id) && <>
            <h3 className="side-h">More from {post.photographer}</h3>
            {posts.filter(p => p.photographer === post.photographer && p.id !== post.id).map(p => (
              <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
                <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
                <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · {p.toolName}</small></span>
                <ChevronRight size={16} /></button>))}
            <button className="btn ghost wide" onClick={() => go('/photographer/' + encodeURIComponent(post.photographer))}>
              View profile</button>
          </>}
          {!!trail.length && <>
            <h3 className="side-h">Recreated from this tool</h3>
            <div className="trail">{trail.map(p => (
              <button key={p.id} onClick={() => go('/post/' + p.id)} aria-label={p.title}>
                <Photo img={p.after} alt={p.title} /><small>{p.city.split(',')[0]}</small></button>))}
            </div></>}
          {!!more.length && <>
            <h3 className="side-h">More to judge</h3>
            {more.map(p => (
              <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
                <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
                <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · {p.toolName}</small></span>
                <ChevronRight size={16} /></button>))}
          </>}
        </aside>
      </div>
    </main>
  );
}

/* ---------- Boards / standings ---------- */
function BoardsPage({posts}) {
  const arenas = [...new Set(posts.map(p => p.arena))];
  const [arena, setArena] = useState(arenas[0]);
  const [tick, setTick] = useState(0);
  const cd = useCountdown();
  // "You" is a real row in the same sorted list: ranks always match scores.
  const seed = useCallback(a => {
    const pool = posts.filter(p => p.arena === a).map(p => ({...p, live: p.score, you: false}));
    pool.push({id: 'you', photographer: 'You', title: 'Your frame, first night', toolName: 'Twilight Golden',
      arena: a, recreated: 0, live: 4.71, you: true, after: pool[0]?.after});
    return pool.sort((x, y) => y.live - x.live);
  }, [posts]);
  const [rows, setRows] = useState(() => seed(arenas[0]));
  const [deltas, setDeltas] = useState({});
  const [snapshot, setSnapshot] = useState(() => store.get('settle-snapshot', null));
  const flipState = useRef(null);
  useEffect(() => { setRows(seed(arena)); setTick(0); setDeltas({}); }, [arena, seed]);
  useEffect(() => {
    if (flipState.current && !reduced()) {
      Flip.from(flipState.current, {duration: .42, ease: 'power3.inOut', stagger: .03, absolute: true, nested: true});
      flipState.current = null;
    }
  }, [rows]);
  const doTick = () => {
    flipState.current = Flip.getState('.stand-row');
    setRows(prev => {
      const before = {}; prev.forEach((p, i) => { before[p.id] = i; });
      // Judging tick: decay everyone a touch, then one challenger earns a real
      // boost past the frame above it, so the reorder is always visible.
      const next = prev.map(p => ({...p, live: +(p.live - 0.008).toFixed(3)}));
      const challengerIdx = 1 + (tick % Math.max(1, next.length - 1));
      const challenger = next[challengerIdx], above = next[challengerIdx - 1];
      challenger.live = +Math.min(4.99, above.live + 0.017 + (tick % 3) * 0.006).toFixed(3);
      if (challengerIdx > 1) next[0].live = +(next[0].live - 0.012).toFixed(3); // holder pressure
      const sorted = next.sort((a, b) => b.live - a.live);
      const d = {}; sorted.forEach((p, i) => { d[p.id] = before[p.id] - i; });
      setDeltas(d);
      return sorted;
    });
    setTick(t => t + 1);
  };
  const youIdx = rows.findIndex(r => r.you);
  const youRow = rows[youIdx];
  const aboveYou = youIdx > 0 ? rows[youIdx - 1] : null;
  const gapTo = (a, b) => Math.max(0.01, a.live - b.live).toFixed(2);
  const saveSnapshot = () => {
    const snap = {arena, date: new Date().toLocaleDateString(undefined, {month: 'short', day: 'numeric'}),
      top: rows.slice(0, 3).map(r => r.photographer)};
    store.set('settle-snapshot', snap); setSnapshot(snap);
  };
  return (
    <main className="page">
      <header className="page-head">
        <h1>Boards, not a leaderboard.</h1>
        <p>One global board only motivates the top 1%. Here every city and category has a holder — and a holder can be taken tonight.</p>
      </header>
      <div className="chip-row">{arenas.map(a => (
        <button key={a} className={'chip' + (arena === a ? ' on' : '')} onClick={() => setArena(a)}>{a}</button>))}</div>
      <div className="boards-grid">
        <section className="standings" aria-label={arena + ' standings'}>
          <div className="stand-head">
            <div><h2>{arena}</h2><p>Settles 7:00 PM · <span className="tnum">{cd}</span> left · scores decay hourly</p></div>
            <button className="btn ghost" onClick={doTick}><Flame size={15} /> {tick ? `Tick ${tick} · again` : 'Simulate tick'}</button>
          </div>
          {youRow && <div className="you-pin" aria-label="Your quest on this board">
            <Avatar name="You Shooter" />
            <div className="you-pin-text">
              <strong>{youIdx === 0 ? 'You hold ' + arena + '.' : `+${gapTo(aboveYou, youRow)} to pass ${aboveYou.photographer.split(' ')[0]}`}</strong>
              <small>{youIdx === 0 ? 'Defend it at the 7 PM settle.' : `You're ${youIdx + 1}${youIdx === 1 ? 'nd' : youIdx === 2 ? 'rd' : 'th'} · one strong frame tonight takes it.`}</small>
            </div>
            <strong className="tnum you-pin-score">{youRow.live.toFixed(2)}</strong>
          </div>}
          {rows.map((p, i) => {
            const delta = deltas[p.id] || 0;
            const inner = (<>
              <span className="rank tnum">{i === 0 ? <Crown size={18} /> : i + 1}</span>
              {p.you ? <Avatar name="You Shooter" /> : <span className="mini-thumb"><Photo img={p.after} alt="" /></span>}
              <span className="rail-row-text"><strong>{p.photographer}</strong>
                <small>{p.you ? (i === 0 ? 'Holding this board tonight.' : 'Frames above you are beatable tonight.')
                  : `${p.title} · ${p.toolName} · recreated ${p.recreated}×`}</small></span>
              {i === 0 && <span className="holder-tag">Holder · defends tonight</span>}
              {i > 0 && <span className="gap-tag tnum">+{gapTo(rows[i - 1], p)} to pass {rows[i - 1].photographer.split(' ')[0]}</span>}
              {delta !== 0 && <span className={'move ' + (delta > 0 ? 'up' : 'down')}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta)}</span>}
              <strong className="tnum"><Count value={p.live} decimals={2} /></strong>
            </>);
            return p.you
              ? <div key={p.id} className={'stand-row you' + (i === 0 ? ' holder' : '')} data-flip-id={p.id}>{inner}</div>
              : <button key={p.id} className={'stand-row' + (i === 0 ? ' holder' : '')} data-flip-id={p.id} onClick={() => go('/post/' + p.id)}>{inner}</button>;
          })}
          <section className="settle-artifact" aria-label="Tonight's board snapshot">
            <div className="settle-strip">
              {rows.slice(0, 3).map((r, i) => (
                <span key={r.id} className="settle-frame">
                  <Photo img={r.after} alt="" />
                  <small>{i + 1} · {r.photographer.split(' ')[0]} · <span className="tnum">{r.live.toFixed(2)}</span></small>
                </span>))}
            </div>
            <div className="settle-meta">
              <strong>Tonight's board · {arena}</strong>
              <small>{snapshot && snapshot.arena === arena
                ? `Snapshot kept ${snapshot.date} — ${snapshot.top.join(' · ')}. Tomorrow it defends or falls.`
                : 'Settles 7 PM. The snapshot stays — a record of the night, not points.'}</small>
            </div>
            <button className="btn ghost" onClick={saveSnapshot} aria-live="polite">
              {snapshot && snapshot.arena === arena ? 'Snapshot kept' : 'Keep snapshot'}</button>
          </section>
          <div className="newcomer-row"><Sparkles size={18} />
            <div><strong>Newcomer of the day</strong><p>First frame from a new photographer gets judged before the settle — no audience required.</p></div>
            <button className="btn mint" onClick={() => go('/create')}>Claim slot</button>
          </div>
          <p className="city-regular"><Sparkles size={15} /> City Regular (90 days): <strong>{[...rows].filter(r => !r.you).sort((a,b) => b.recreated - a.recreated)[0]?.photographer}</strong> — most recreated locally, crown beside the holder's.</p>
        </section>
        <aside className="rail">
          <section className="rail-box">
            <p className="rail-kicker"><Trophy size={14} /> Why a year from now</p>
            <ul className="why-list">
              <li><strong>Holders defend weekly.</strong> A crown you keep is a crown you can lose.</li>
              <li><strong>Tool creators climb too.</strong> Every recreate credits the photographer and the tool.</li>
              <li><strong>Blind judging.</strong> Compare, rate 1–5, then the name reveals. Reputation can't sway the score.</li>
              <li><strong>Decay.</strong> Old frames fade, so tonight always matters.</li>
            </ul>
          </section>
          <section className="rail-box">
            <p className="rail-kicker"><BadgeCheck size={14} /> Fair by design</p>
            <ul className="why-list">
              <li><strong>20 blind ratings before ranking.</strong> Every frame earns its place unseen.</li>
              <li><strong>Signals, weighted:</strong> recreate &gt; save &gt; send &gt; blind rating &gt; respect.</li>
              <li><strong>City Regular:</strong> a second crown for the most-recreated local over 90 days — not just tonight's holder.</li>
            </ul>
          </section>
          <section className="rail-box">
            <p className="rail-kicker"><Clock3 size={14} /> The rhythm</p>
            <p className="rail-sub">Shoot in the day. Publish by six. Settle at seven. Check who took your board with coffee.</p>
          </section>
        </aside>
      </div>
    </main>
  );
}

/* ---------- Create ---------- */
const SHOOT_TYPES = [['Twilight exterior', 'model-twilight-golden'], ['Kitchen', 'model-true'], ['Living room', 'model-folio'],
  ['Whole tour', 'film-vice-city'], ['Blue hour', 'preset-melt-blue-hour'], ['Five-shot film', 'clip-five-shot-sunlit-architecture-montage']];
function CreatePage() {
  const [shoot, setShoot] = useState(SHOOT_TYPES[0]);
  const [brackets, setBrackets] = useState({dark: true, mid: true, bright: false});
  return (
    <main className="page">
      <header className="page-head">
        <h1>Put a frame up.</h1>
        <p>Start from the shoot you just did. We'll route you to the tool that fits it — inputs in order, no guessing.</p>
      </header>
      <div className="shoot-grid">
        {SHOOT_TYPES.map(([label, toolId]) => {
          const t = toolById(toolId);
          return (
            <button key={label} className={'shoot-card' + (shoot[0] === label ? ' on' : '')} onClick={() => setShoot([label, toolId])} aria-pressed={shoot[0] === label}>
              <Photo img={t.poster} alt={label + ' example'} />
              <span><strong>{label}</strong><small>with {t.title}</small></span>
              {shoot[0] === label && <span className="shoot-check"><Check size={15} /></span>}
            </button>);
        })}
      </div>
      <div className="create-cta">
        <div><h2>{shoot[0]} → {toolById(shoot[1]).title}</h2>
          <p>{slotsFor(toolById(shoot[1])).length > 1
            ? slotsFor(toolById(shoot[1])).length + ' shots, in order. We show each slot before you upload.'
            : 'One frame in. Finished frame out. Then it faces blind judging.'}</p></div>
        <button className="btn mint big" onClick={() => go('/tool/' + shoot[1])} aria-label={'Start with ' + toolById(shoot[1]).title}>Start <ArrowRight size={17} /></button>
      </div>
      <div className="sample-sets">
        <h2>Or start from a sample set</h2>
        <div className="chip-row">{['Twilight brackets ×3','Kitchen brackets ×5','Whole listing, 24 frames','Blue-hour exterior'].map(label => (
          <button key={label} className="chip" onClick={() => go('/tool/' + shoot[1])}>{label}</button>))}</div>
      </div>
      <section className="bracket-check" aria-label="Bracket completeness check">
        <h2>Bracket check, before you upload</h2>
        <div className="chip-row tight">
          {[['dark','Darkest · windows'],['mid','Mid · room'],['bright','Brightest · shadows']].map(([k,label]) => (
            <button key={k} className={'chip small' + (brackets[k] ? ' on' : '')} aria-pressed={brackets[k]}
              onClick={() => setBrackets(b => ({...b, [k]: !b[k]}))}>{brackets[k] ? '✓ ' : ''}{label}</button>))}
        </div>
        <p role="status">{!brackets.dark ? 'Missing the darkest frame — windows will blow out. Re-shoot it if you can.'
          : !brackets.bright ? 'Missing the brightest frame — shadows may go muddy. You can still publish.'
          : !brackets.mid ? 'Missing the mid frame — the blend has nothing to anchor to.'
          : 'Full set. Windows held, shadows open — ready to edit.'}</p>
      </section>
      <p className="create-note">Your frame joins the board, gets judged blind, and can hold {shoot[0].toLowerCase()} tonight.</p>
    </main>
  );
}


/* ---------- Hero + home sections ---------- */
function Ticker({posts}) {
  const items = posts.slice(0, 10).map(p => `${p.photographer} · ${p.arena} · ${p.score.toFixed(2)} · recreated ${p.recreated}×`);
  const row = [...items, ...items];
  return <div className="ticker" aria-hidden="true"><div className="ticker-track">
    {row.map((t, i) => <span key={i}><span className="live-dot" />{t}</span>)}</div></div>;
}
function Hero({posts}) {
  const heroTool = toolById('preset-melt-blue-hour');
  const p = {before: heroTool.before, after: heroTool.after, arena: 'Austin · Twilight'};
  const root = useRef(null);
  const [seen] = useState(() => { try { return sessionStorage.getItem('board-hero-seen') === '1'; } catch { return false; } });
  useEffect(() => {
    try { sessionStorage.setItem('board-hero-seen', '1'); } catch {}
    if (seen || reduced() || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({defaults: {ease: 'power3.out'}});
      tl.fromTo('.hero-frame', {clipPath: 'inset(3% 3% 3% 3% round 24px)', opacity: .65},
          {clipPath: 'inset(0% 0% 0% 0% round 20px)', opacity: 1, duration: .62, ease: 'power3.inOut'}, 0)
        .fromTo('.hero h1 .line-inner', {yPercent: 115}, {yPercent: 0, duration: .58, ease: 'expo.out', stagger: .055}, .04)
        .fromTo('.hero-kicker, .hero-sub', {y: 14, opacity: 0}, {y: 0, opacity: 1, duration: .45, stagger: .07}, .34)
        .fromTo('.hero-upload', {y: 14, opacity: 0}, {y: 0, opacity: 1, duration: .45}, .48)
        .fromTo('.trust-row span', {y: 10, opacity: 0}, {y: 0, opacity: 1, duration: .4, stagger: .06}, .58);
      const skip = () => tl.progress(1);
      addEventListener('pointerdown', skip, {once: true});
      tl.eventCallback('onComplete', () => removeEventListener('pointerdown', skip));
    }, root);
    return () => ctx.revert();
  }, [seen]);
  const glow = e => { const r = root.current.getBoundingClientRect();
    root.current.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
    root.current.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%'); };
  return (
    <section className="hero" ref={root} onPointerMove={glow}>
      <div className="hero-copy">
        <p className="hero-kicker"><span className="live-dot" /> Live from photographers today</p>
        <h1><span className="split-line"><span className="line-inner">Edit the shoot.</span></span><span className="split-line"><span className="line-inner">Hold the board.</span></span></h1>
        <p className="hero-sub">Brackets in, finished listing out — then blind judging decides who holds your city tonight. Drag the seam.</p>
        <div className="hero-upload" onClick={() => go('/create')} role="button" tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && go('/create')} aria-label="Drop bracketed photos here">
          <Upload size={19} /><span>Drop bracketed photos<small>First 5 free · no card</small></span>
          <span className="btn mint">Start editing</span>
        </div>
        <div className="trust-row">
          <span><strong className="tnum"><Count value={25} animateOnMount={!seen} duration={620} />%</strong><small>of US listings</small></span>
          <span><strong className="tnum"><Count value={7000} animateOnMount={!seen} duration={620} />+</strong><small>photographers daily</small></span>
          <span><strong className="tnum"><Count value={15} animateOnMount={!seen} duration={620} /> min</strong><small>shoot to delivery</small></span>
        </div>
      </div>
      <div className="hero-frame">
        <Seam before={p.before} after={p.after} title="Hero frame" className="hero-seam" eager introSweep />
        <p className="hero-cap">Melt Blue Hour — drag the seam, light spills: the Exposure Bloom.</p>
      </div>
    </section>
  );
}
function PricingCalc() {
  const [photos, setPhotos] = useState(25);
  const price = photos >= 50 ? 1.50 : photos >= 10 ? 1.75 : 2.00;
  const paid = Math.max(0, photos - 5);
  const total = paid * price;
  const tier = photos >= 50 ? 'Studio' : photos >= 10 ? 'Pro' : 'Starter';
  return (
    <div className="calc" id="pricing">
      <div className="calc-head">
        <h2>Pay per photo. First five free.</h2>
        <div className="free-dots" aria-label="First five photos free">
          {[0,1,2,3,4].map(i => <span key={i} className={i < Math.min(5, photos) ? 'on' : ''} />)}
          <small>{photos <= 5 ? 'All free. No card.' : '5 free, then pay per photo.'}</small>
        </div>
      </div>
      <div className="calc-main">
        <div className="calc-count"><strong className="tnum">{photos}</strong><span>photos</span></div>
        <input className="calc-slider" type="range" min="1" max="100" value={photos}
          onChange={e => setPhotos(+e.target.value)} aria-label="How many photos"
          style={{'--fill': photos + '%'}} />
        <div className="calc-scale"><span>1</span><span>10 · price drops</span><span>50 · drops again</span><span>100</span></div>
      </div>
      <div className="calc-out">
        <div><small>Per photo · {tier}</small><strong className="tnum">${price.toFixed(2)}</strong></div>
        <div><small>You pay</small><strong className="tnum mint">${total.toFixed(2)}</strong></div>
        <button className="btn mint big calc-cta" onClick={() => go('/create')}>Start with 5 free <ArrowRight size={17} /></button>
        <small className="calc-balance">Balance {CREDITS} credits · tools cost 1–5 credits a photo</small>
      </div>
      <div className="tier-pills" role="group" aria-label="Jump to a pricing tier">
        {[['Starter','$2.00','1–9',9],['Pro','$1.75','10–49',25],['Studio','$1.50','50+',50]].map(([n,pr,r,set]) => (
          <button key={n} type="button" aria-pressed={tier === n} onClick={() => setPhotos(set)}
            className={'tier-pill' + (tier === n ? ' on' : '')}>{n} <strong className="tnum">{pr}</strong> · {r}</button>))}
      </div>
    </div>
  );
}
function HomeSections({posts}) {
  const cd = useCountdown();
  const top = [...posts].sort((a,b)=>b.score-a.score).slice(0,4);
  const faqs = [
    ['How does blind judging work?', 'Drag to compare raw and edited — that never reveals anything. Then rate 1–5; only after your rating does the creator and score reveal. Skip and it stays blind.'],
    ['What do I upload?', 'Brackets if you have them, one clear frame if you don’t. Each tool shows the exact shots, in order.'],
    ['Can a newcomer win?', 'Yes. Boards are city by category and scores decay nightly.']
  ];
  const [open, setOpen] = useState(-1);
  return (
    <section className="home-sections">
      <section aria-label="Quick starts">
        <h2>Start in one tap.</h2>
        <div className="quick-row">
          {[['Train a look','/train'],['Make a film','/tool/clip-five-shot-sunlit-architecture-montage'],['Day to dusk','/tool/preset-melt-blue-hour'],['HDR merge','/tool/model-true'],['Whole tour','/tool/film-vice-city'],['See pricing','/pricing']].map(([label,href])=>(
            <button key={label} className="quick-chip" onClick={()=>go(href)}>{label}<ArrowRight size={14}/></button>))}
        </div>
        <div className="tonight-card">
          <div><p className="rail-kicker"><Timer size={14}/> Your board tonight</p>
          <h3>Austin · Twilight settles in <span className="tnum">{cd}</span></h3>
          <p>You're 4th at 4.71. One strong frame can take the crown.</p></div>
          <button className="btn mint" onClick={()=>go('/boards')}>Defend it</button>
        </div>
        <div className="shoots-row" aria-label="Your shoots">
          {[['Cedar listing',24],['Blue-hour exterior',18],['Kitchen brackets',12],['Whole tour',31]].map(([name,n],i)=>(
            <button key={name} className="shoot-mini" onClick={()=>go('/files')}>
              <Photo img={posts[i%posts.length].after} alt=""/><span><strong>{name}</strong><small>{n} photos</small></span></button>))}
        </div>
        <h3 className="section-h">Top rated right now</h3>
        <div className="trail top-trail">{top.map(p=>(
          <button key={p.id} onClick={()=>go('/post/'+p.id)} aria-label={p.title}><Photo img={p.after} alt={p.title}/><small>{p.score.toFixed(2)} · {p.arena.split(' · ')[0]}</small></button>))}</div>
      </section>
      <FeaturedTools />
      <div className="how-strip" aria-label="How it works">
        {['Upload brackets', 'We blend + correct', 'Drag the seam', 'Deliver, then compete'].map((t, i) => (
          <span key={t}><strong className="tnum">{i + 1}</strong>{t}</span>))}
      </div>
      <PricingCalc />
      <div className="train">
        <div><h2>Your style, recreated by others.</h2>
          <p>Train a model on your portfolio. Every recreate credits you.</p>
          <button className="btn mint" onClick={() => go('/styles')}>Browse styles <ArrowRight size={15} /></button></div>
        <div className="train-strip">
          {TOOLS.filter(t => t.kind === 'Photo Models' && t.creator !== 'AutoHDR').slice(0, 4).map(t => (
            <button key={t.id} onClick={() => go('/tool/' + t.id)} aria-label={t.title + ' by ' + t.creator}>
              <Photo img={t.poster} alt="" /><small>{t.title} · {t.creator}</small></button>))}
        </div>
      </div>
      <div className="faq">
        {faqs.map(([q, a], i) => (
          <div key={q} className={'faq-item' + (open === i ? ' open' : '')}>
            <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>{q}<ChevronRight size={17} /></button>
            {open === i && <p>{a}</p>}
          </div>))}
      </div>
    </section>
  );
}
function StylesPage() {
  const models = TOOLS.filter(t => t.kind === 'Photo Models');
  const templates = TOOLS.filter(t => t.kind === 'Video Templates');
  const Card = t => (
    <button key={t.id} className="tool-card" onClick={() => go('/tool/' + t.id)}>
      <span className="tool-thumb"><Photo img={t.poster} alt={t.title + ' style example'} />
        <span className="tool-kind">{t.kind.replace('Photo ', '').replace('Video ', '')}</span></span>
      <span className="tool-body"><strong>{t.title}</strong><small>{t.summary}</small>
        <span className="tool-foot"><span>by {t.creator}</span><span className="tnum">★ {t.rating.toFixed(1)} · {t.credits} cr</span></span></span>
    </button>);
  return (
    <main className="page">
      <header className="page-head"><h1>Styles with names on them.</h1>
        <p>Creator-trained models and tour templates. Recreate with one, and the creator gets credited every time.</p></header>
      <h2 className="section-h">Creator models</h2>
      <div className="tool-grid">{models.map(Card)}</div>
      <h2 className="section-h">Tour templates</h2>
      <div className="tool-grid">{templates.map(Card)}</div>
    </main>
  );
}
function ProfilePage({name, posts, rated, respect, onRate, onRespect, onShare, saved, onSave, following, onFollow}) {
  const mine = posts.filter(p => p.photographer === name);
  const city = mine[0]?.city || 'On the board';
  return (
    <main className="page">
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/')}><ArrowLeft size={16} /> Back</button>
      <header className="profile-head">
        <Avatar name={name} size={72} />
        <div><h1>{name}</h1><p>{city} · {mine.length} frame{mine.length === 1 ? '' : 's'} on the board · recreated {mine.reduce((a, p) => a + p.recreated, 0)}×</p></div>
        <div className="profile-btns">
          <button className="btn ghost" onClick={() => onFollow(name)} aria-pressed={following.includes(name)}>{following.includes(name) ? 'Following' : 'Follow'}</button>
          <button className="btn mint" onClick={() => go('/create')}>Challenge them</button></div>
      </header>
      {mine.length
        ? <div className="feed profile-feed">{mine.map(p => (
            <PostCard key={p.id} post={p} rated={rated[p.id]} respect={respect[p.id]} onRate={onRate} onRespect={onRespect} onShare={onShare} saved={saved.includes(p.id)} onSave={onSave} />))}</div>
        : <div className="empty"><h2>No frames up right now.</h2><p>Boards settle nightly. Check back after seven.</p></div>}
    </main>
  );
}
function PricingPage() {
  return (<main className="page"><header className="page-head"><h1>First five are on us.</h1>
    <p>No subscription. No minimum. No card to start.</p></header>
    <PricingCalc /></main>);
}


/* ---------- Trailer: in-site demo reel ---------- */
function Trailer({posts}) {
  const scenes = [
    ['Drag the seam', 'Raw to edited. Light spills from the seam — the Exposure Bloom.'],
    ['Compare, rate, reveal', 'Drag to compare. Rate 1–5. Only then does the name show.'],
    ['Recreate what beats you', 'One tap preloads the exact tool, credited both ways.'],
    ['Hold the board tonight', 'Boards settle at seven. Holders defend or hand over.']
  ];
  const [i, setI] = useState(0); const [playing, setPlaying] = useState(true);
  const box = useRef(null);
  useEffect(() => {
    if (!playing || reduced()) return;
    const id = setInterval(() => setI(v => (v + 1) % scenes.length), 4200);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(es => setPlaying(es[0].isIntersecting), {threshold: .35});
    io.observe(el); return () => io.disconnect();
  }, []);
  const post = posts[i % posts.length];
  return (
    <section className="trailer" ref={box} aria-label="Demo reel">
      <div className="trailer-head"><h2>The loop, frame by frame.</h2>
        <button className="btn ghost" onClick={() => setPlaying(p => !p)} aria-pressed={playing}>{playing ? 'Pause' : 'Play'} reel</button></div>
      <div className="trailer-stage" onPointerDown={()=>setPlaying(false)}>
        <Seam key={post.id + i} before={post.before} after={post.after} title={post.title} className="trailer-seam" introSweep />
        <div className="trailer-cap" key={i}><strong>{scenes[i][0]}</strong><span>{scenes[i][1]}</span></div>
        <div className="trailer-progress" aria-hidden="true">
          {scenes.map((_, d) => <span key={d} className={d === i ? 'on' : d < i ? 'done' : ''} />)}
        </div>
      </div>
      <div className="trailer-cta">
        <button className="btn mint" onClick={() => go('/create')}>Try it</button>
        <button className="btn ghost" onClick={() => go('/case-study')}>Case study</button>
      </div>
    </section>
  );
}

/* ---------- Walkthrough: coach marks, never a gate ---------- */
const WALK_STEPS = [
  {route:'/', sel:'.hero-seam', title:'Drag the seam', body:'Raw left, edited right. Light spills from the seam as it moves — the Exposure Bloom. It follows gently, never jumps.'},
  {route:'/', sel:'.frame-seam', title:'Compare, rate, reveal', body:'Drag to compare raw and edited — dragging never reveals. Rate 1–5 and only then do creator and score show. The work is judged, not the name.'},
  {route:'/', sel:'.frame-actions .act.primary', title:'Recreate what beats you', body:'One tap preloads the exact tool that made the frame, credited to photographer and tool creator.'},
  {route:'/tool/clip-five-shot-sunlit-architecture-montage', sel:'.slots', title:'Inputs, in order', body:'Five shots, numbered. Slot 2 wide window, slot 3 tight window — no guessing what to upload.'},
  {route:'/boards', sel:'.standings', title:'Hold a board tonight', body:'City by category arenas settle at 7 PM. Holders defend, scores decay, a newcomer can take one tonight.'},
  {route:'/pricing', sel:'.calc', title:'Pricing without anxiety', body:'Per-photo math as an instrument. First five free, price drops as volume rises.'},
];
function Walkthrough({open, onClose}) {
  const [step, setStep] = useState(0); const [rect, setRect] = useState(null);
  const [paused, setPaused] = useState(false); const timer = useRef(0);
  useEffect(() => { if (open) { setStep(0); setPaused(false); } }, [open]);
  useEffect(() => {
    if (!open) return;
    const st = WALK_STEPS[step];
    if ((location.hash.replace(/^#/,'').split('?')[0] || '/') !== st.route) go(st.route);
    let tries = 0;
    const place = () => {
      const el = document.querySelector(st.sel);
      if (!el) { if (tries++ < 12) timer.current = setTimeout(place, 180); return; }
      el.scrollIntoView({block:'center', behavior: reduced() ? 'auto' : 'smooth'});
      timer.current = setTimeout(() => { const r = el.getBoundingClientRect(); const pad = 10;
        const left = Math.max(6, r.left - pad), top = Math.max(64, r.top - pad);
        setRect({top, left, small: r.height < 90,
          width: Math.min(innerWidth - left - 6, r.width + pad * 2), height: r.height + pad * 2}); }, reduced() ? 0 : 460);
    };
    const id = setTimeout(place, 120);
    addEventListener('resize', place);
    return () => { clearTimeout(id); clearTimeout(timer.current); removeEventListener('resize', place); };
  }, [open, step]);
  useEffect(() => {
    if (!open || paused || reduced()) return;
    const id = setTimeout(() => step < WALK_STEPS.length - 1 ? setStep(step + 1) : onClose(), 4200);
    return () => clearTimeout(id);
  }, [open, step, paused, onClose]);
  if (!open) return null;
  const last = step === WALK_STEPS.length - 1;
  return (
    <div className="walk" role="dialog" aria-modal="false" aria-label="Walkthrough">
      {rect && <div className={'walk-ring' + (rect.small ? ' small' : '')} style={{top: rect.top, left: rect.left, width: rect.width, height: rect.height}} aria-hidden="true">
        <span className="walk-finger" /></div>}
      <div className="walk-card">
        <div className="walk-progress" aria-hidden="true">{WALK_STEPS.map((_, d) => <span key={d} className={d < step ? 'done' : d === step ? 'on' : ''} />)}</div>
        <h2>{WALK_STEPS[step].title}</h2><p>{WALK_STEPS[step].body}</p>
        <div className="walk-btns">
          <button className="btn ghost" onClick={onClose} aria-label="Stop walkthrough"><X size={16}/> Stop</button>
          <button className="btn ghost" onClick={() => setPaused(p=>!p)} aria-pressed={paused}>{paused ? <Play size={15}/> : <Pause size={15}/>} {paused ? 'Resume' : 'Pause'}</button>
          <button className="btn mint" onClick={() => last ? onClose() : setStep(step + 1)}>
            {last ? 'Start judging' : 'Next'} <ArrowRight size={15} /></button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Case study / handover / parity pages ---------- */
function CaseStudyPage() {
  const hero = toolById('model-twilight-golden');
  const evidence = [
    [toolById('clip-five-shot-sunlit-architecture-montage'), 'Cognitive load', 'Five ordered slots, each named by the shot it wants — wide window vs tight window told apart before upload, not after a failed render.'],
    [toolById('preset-melt-blue-hour'), 'Hick’s law', 'One primary action per card. Blind frames ask you to rate; revealed frames ask you to recreate. Everything else is an icon.'],
    [toolById('model-true'), 'Fitts’s law', 'The seam handle and every action sit at 44px or larger, thumb-reachable, with the drag axis-locked so scrolling never fights judging.'],
  ];
  return (
    <main className="page editorial">
      <p className="rail-kicker">Case study · UI/UX bounty</p>
      <h1>A feed photographers can hold.</h1>
      <p className="lede">The original problem: AutoHDR is a tool people leave. Edit, download, gone — no audience, no status, no reason to return tomorrow. The Board turns delivery into a daily competition photographers can hold.</p>
      <div className="problem-stack">
        {[['Retention','Boards settle nightly — a reason to come back after delivery.'],
          ['Discovery','Arenas and recreate trails surface great work and great tools.'],
          ['Cold start','Small boards + blind judging: work is judged, not the name.'],
          ['Trust','Seam proof, hold-the-raw, how-made on every post.'],
          ['Conversion','Example first, ordered input slots, upload right there.'],
          ['Creator economics','Recreated N× and credits make tool makers visible.'],
          ['Sharing loop','A shared frame opens ready to recreate, then publish back.'],
          ['Pricing anxiety','Per-photo math as a calm instrument, first five free.']]
          .map(([k,v])=><div key={k}><strong>{k}</strong><span>{v}</span></div>)}
      </div>
      <button className="btn ghost" onClick={()=>window.print()}>Save PDF</button>
      <div className="ed-frame"><Seam before={hero.before} after={hero.after} title="Twilight Golden" className="stage-seam" eager /></div>
      <h2>The problem</h2>
      <p>Creative engineers ship tools weekly and market them through influencers. A photographer lands cold, on a phone, mid-scroll. If they cannot tell what to upload — in order, including telling two window shots apart — the loop dies. And a feed of finished work only compounds if posting, judging and recreating feed each other.</p>
      <h2>What the research said</h2>
      <p>We studied the field and the brief, then built our own answer: orientation without a gate, how-made on every post, room filters photographers think in, honest disclosure, and our spikes — blind compare-rate-reveal judging, winnable arenas, and light as the signature. Mechanisms learned, expression ours.</p>
      <h2>The concept</h2>
      <p>City-by-category arenas with a holder who defends nightly. Judging is blind and physical: compare on the raw-to-edit seam, rate 1–5, then the name reveals — 20 blind ratings before any frame can rank. Recreate preloads the exact tool and credits photographer and creator, so status compounds on both sides. Scores decay, boards settle at seven, newcomers get judged first, and a City Regular crown rewards the most-recreated local over 90 days.</p>
      <h2>The signature: Exposure Bloom</h2>
      <p>As the seam carries raw into edited, light spills from the seam into the frame while you compare. Judging is a separate, explicit step — rate 1–5, then the name reveals with a bloom pulse. Compare, rate, reveal: proof first, verdict second, brand throughout.</p>
      <h2>Evidence, annotated</h2>
      <p>Each pair below is the proof surface photographers see — as shot, then finished. The principle named is the one that decided the layout around it.</p>
      <div className="evidence-grid">
        {evidence.map(([t, principle, note]) => (
          <figure key={principle} className="evidence-card">
            <span className="evidence-pair">
              <span><Photo img={t.before || t.poster} alt={t.title + ' as shot'} /><small>As shot</small></span>
              <span><Photo img={t.after || t.poster} alt={t.title + ' finished'} /><small>Finished</small></span>
            </span>
            <figcaption><strong>{principle} — {t.title}.</strong> {note}</figcaption>
          </figure>))}
      </div>
      <h2>Motion, mobile, cuts</h2>
      <p>Studio tokens: one hero motion per screen, interruptible everything, exits faster than enters, transform/opacity/clip-path only. Mobile first at 390px: 46px action pills, opaque bottom nav, near-square crops for landscape frames, blur-up photo loading with zero shift. Cut on purpose: global leaderboard, XP and badge walls, daily streaks, wrapper gates, scroll-jacking, decorative parallax.</p>
      <h2>How we'd know it's working</h2>
      <p>Hypotheses, not vanity metrics. Activation: a social click uploads within one session (target 25%). Recreate rate: share of judged frames recreated within a week (target 12%) — the loop's heartbeat. D7 retention: photographers who return for a settle (target 35% of publishers). Invite rate: challenges sent per holder per week. If recreate rate doesn't move, the feed is a gallery, and we'd kill boards before adding features.</p>
      <h2>First 90 days</h2>
      <p>30: ship boards + blind judging to one city, instrument the seam. 60: creator credits and challenge invites, FCP plugin shares the same seam. 90: agency boards and settle notifications — only if D7 holds. Experiments: settle time (7 PM vs 9 PM), arena size, blind vs named judging. Kill list: global leaderboard, streaks, badge walls, anything that rewards volume over the frame.</p>
      <h2>The experience, timed</h2>
      <p>First 10 seconds: seam, Bloom, one upload well. First minute: judge three frames blind, recreate one. First publish: Bloom burst, board placement, invite a rival. Next day: settle result, holder defense, one frame to beat. Each moment under two seconds, skippable, screenshot-worthy.</p>
      <h2>Next</h2>
      <p>Real judging calibration, creator storefronts, per-arena settle notifications, and the FCP plugin surface sharing the same seam.</p>
      <div className="ed-cta">
        <button className="btn mint big" onClick={() => go('/')}>Judge a frame</button>
        <button className="btn ghost big" onClick={() => go('/handover')}>Handover</button>
      </div>
    </main>
  );
}
function HandoverPage() {
  const rows = [
    ['Canvas / ink / mint', '#05090a / #f1fbff / #30d4f1 (semantic only)'],
    ['Type', 'Geist variable, display -0.04em, tabular numerals for scores/prices'],
    ['Radius', 'Frames 18-20px, pills full, sheets 24-26px'],
    ['Motion tokens', 'press 120 · micro 160 · UI 220 · exit 160 · sheet 380 · page 320 · reveal 640 · sweep/bloom 1100 cap'],
    ['Eases', 'out cubic-bezier(.23,1,.32,1) · inout (.77,0,.175,1) · drawer (.32,.72,0,1) · snappy (.2,.8,.2,1)'],
    ['Seam component', 'Pointer capture, axis-lock vs scroll, elastic ends, keyboard slider contract, hold-to-peek, Bloom spill follows --seam-x'],
    ['Data model', 'Post{arena, category, toolId, score, judges, recreated, respect} · Tool{kind, creator, ports/slots, requirements} · Rating is explicit 1–5 stars, submitted after comparing; drag alone never reveals'],
    ['Tools plug in', 'Catalog entry + ordered input slots + example pair; feed filter, recreate and how-made derive automatically'],
    ['Boards', 'Arena = city × category; score decays hourly; settle 19:00 local; holder = rank 1; tick re-sorts with FLIP'],
    ['Accessibility', '44px+ targets, focus-visible mint ring (keyboard only), reduced-motion dissolves, aria slider/labels, contrast-scrim labels over photos'],
    ['Performance budget', 'Images ~36KB avg WebP + blur-up placeholder, lazy below fold, transform/opacity/clip-path only, JS ~189KB gzip'],
    ['Tap feedback', 'No tap highlight; press scale .97/120ms; touch-action manipulation']
  ];
  return (
    <main className="page editorial">
      <p className="rail-kicker">Handover · for AutoHDR engineering</p>
      <h1>Build it for real.</h1>
      <p className="lede">Everything needed to take The Board from concept to product: tokens, components, data, budgets. Copy the values.</p>
      <div className="spec-table">
        {rows.map(([k, v]) => <div key={k}><strong>{k}</strong><span>{v}</span></div>)}
      </div>
      <h2>Component inventory</h2>
      <p>Seam (sweep/drag/peek/rate/Bloom), PostCard, FilterSheet, Standings with FLIP tick, Pricing calculator instrument, Processing scan, Walkthrough coach marks, Trailer reel, inline action feedback, BottomNav. Each state — hover, focus, active, disabled, loading, empty — is designed, not defaulted.</p>
      <div className="ed-cta">
        <button className="btn mint big" onClick={() => go('/case-study')}>Case study</button>
        <button className="btn ghost big" onClick={() => go('/tools')}>Browse the tools</button>
      </div>
    </main>
  );
}
function TrainPage() {
  const models = TOOLS.filter(t => t.kind === 'Photo Models' && t.creator !== 'AutoHDR');
  return (
    <main className="page">
      <header className="page-head"><h1>Train your style.</h1>
        <p>Your portfolio becomes a model other photographers recreate with. Every recreate credits you and climbs your board.</p></header>
      <div className="how-strip">
        <span><strong>1</strong>Upload a portfolio</span><span><strong>2</strong>We train the look</span>
        <span><strong>3</strong>Publish to the catalog</span><span><strong>4</strong>Earn recreates</span>
      </div>
      <h2 className="section-h">Creator models already earning</h2>
      <div className="tool-grid">{models.slice(0, 8).map(t => (
        <button key={t.id} className="tool-card" onClick={() => go('/tool/' + t.id)}>
          <span className="tool-thumb"><Photo img={t.poster} alt={t.title} /><span className="tool-kind">Model</span></span>
          <span className="tool-body"><strong>{t.title}</strong><small>{t.summary}</small>
            <span className="tool-foot"><span>by {t.creator}</span><span className="tnum">★ {t.rating.toFixed(1)}</span></span></span>
        </button>))}</div>
      <div className="create-cta"><div><h2>Your look, on the board.</h2><p>Start with a shoot you already delivered.</p></div>
        <button className="btn mint big" onClick={() => go('/create')}>Start training</button></div>
    </main>
  );
}
function HowPage() {
  return (
    <main className="page editorial">
      <p className="rail-kicker">How it works</p>
      <h1>Three seconds to get it.</h1>
      <p className="lede">Land from Instagram, see the finished frame, upload the exact shots in order, publish to a board, get judged blind tonight.</p>
      <div className="how-strip">
        <span><strong>1</strong>Upload brackets</span><span><strong>2</strong>We blend + correct</span>
        <span><strong>3</strong>Drag the seam</span><span><strong>4</strong>Deliver, then compete</span>
      </div>
      <h2>Judging</h2><p>Compare by dragging — that never reveals. Rate 1–5, then name and score reveal. Every frame gets 20 blind ratings before it can rank; signals weigh recreate &gt; save &gt; send &gt; blind rating &gt; respect. Boards are city by category, settle at 7 PM, decay so tonight matters, and crown a City Regular over 90 days beside each holder.</p>
      <h2>Recreating</h2><p>Every frame links to the tool that made it, inputs preloaded in order. The photographer and the tool creator both get credited.</p>
      <div className="ed-cta">
        <button className="btn mint big" onClick={() => go('/create')}>Put a frame up</button>
        <button className="btn ghost big" onClick={() => go('/pricing')}>Pricing</button>
      </div>
    </main>
  );
}
function YouPage({posts, rated, respect, saved, following}) {
  const mine = posts.filter(p => p.id.startsWith('post-you-'));
  return (
    <main className="page">
      <header className="profile-head"><Avatar name="You Shooter" size={72} />
        <div><h1>You</h1><p>Austin, TX · {CREDITS} credits · {Object.keys(rated).length} frames judged · {following.length} following · {saved.length} saved</p></div>
        <button className="btn mint" onClick={() => go('/create')}>Put a frame up</button></header>
      <h2 className="section-h">Your frames</h2>
      {mine.length
        ? <div className="feed profile-feed">{mine.map(p => (
            <PostCard key={p.id} post={p} rated={rated[p.id]} respect={respect[p.id]}
              onRate={() => {}} onRespect={() => {}} onShare={() => {}} />))}</div>
        : <div className="empty"><h2>No frames up yet.</h2><p>First frame today gets judged first. No followers needed.</p>
            <button className="btn mint" onClick={() => go('/create')}>Claim slot</button></div>}
      <div className="you-links">
        <button className="btn ghost" onClick={()=>go('/files')}><Folder size={16}/> My files</button>
        <button className="btn ghost" onClick={()=>go('/saved')}><Bookmark size={16}/> Saved ({saved.length})</button>
        <button className="btn ghost" onClick={()=>go('/pricing')}>Credits · {CREDITS}</button>
        <button className="btn ghost" onClick={()=>go('/boards')}>Your boards</button>
      </div>
      <div className="create-cta"><div><h2>Settings</h2><p>Settle reminders 6:30 PM · blind judging on · reduced motion follows your device.</p></div>
        <button className="btn ghost" onClick={() => go('/boards')}>Your boards</button></div>
    </main>
  );
}
function SearchPage({posts, query}) {
  const [q, setQ] = useState(query.get('q') || '');
  const tools = TOOLS.filter(t => (t.title + t.summary + t.creator + t.kind).toLowerCase().includes(q.toLowerCase()));
  const frames = posts.filter(p => (p.title + p.photographer + p.city + p.arena + p.toolName).toLowerCase().includes(q.toLowerCase()));
  return (
    <main className="page">
      <header className="page-head"><h1>Search</h1><p>Tools, frames, photographers, boards — one box.</p></header>
      <label className="search"><Search size={17} />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Try “twilight”, “kitchen”, a city…" aria-label="Search everything" /></label>
      {!!q && !tools.length && !frames.length &&
        <div className="empty"><h2>Nothing matches “{q}”.</h2><p>Try a room, a city, or a tool name.</p>
          <button className="btn ghost" onClick={() => setQ('')}>Clear search</button></div>}
      {!!frames.length && <><h2 className="section-h">Frames</h2>
        {frames.slice(0, 8).map(p => (
          <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
            <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
            <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · {p.toolName}</small></span>
            <ChevronRight size={16} /></button>))}</>}
      {!!tools.length && <><h2 className="section-h">Tools</h2>
        <div className="tool-grid">{tools.slice(0, 12).map(t => (
          <button key={t.id} className="tool-card" onClick={() => go('/tool/' + t.id)}>
            <span className="tool-thumb"><Photo img={t.poster} alt={t.title} /><span className="tool-kind">{t.kind.replace('Photo ', '').replace('Video ', '')}</span></span>
            <span className="tool-body"><strong>{t.title}</strong><small>{t.summary}</small>
              <span className="tool-foot"><span>by {t.creator}</span><span className="tnum">★ {t.rating.toFixed(1)}</span></span></span>
          </button>))}</div></>}
      <div className="ed-cta"><button className="btn mint" onClick={() => go('/tools')}>All tools</button>
        <button className="btn ghost" onClick={() => go('/')}>The Board</button></div>
    </main>
  );
}

function SavedPage({posts, saved, onSave}) {
  const frames = posts.filter(p=>saved.includes(p.id));
  const tools = TOOLS.filter(t=>saved.includes(t.id));
  return (<main className="page"><header className="page-head"><h1>Saved.</h1><p>Frames and tools you bookmarked, grouped. Saving anywhere lands here.</p></header>
    {!frames.length && !tools.length && <div className="empty"><h2>Nothing saved yet.</h2><p>Tap Save on any frame or tool.</p>
      <button className="btn mint" onClick={()=>go('/')}>Browse the board</button></div>}
    {!!frames.length && <><h2 className="section-h">Frames · {frames.length}</h2>
      {frames.map(p=><div key={p.id} className="rail-row saved-row">
        <button className="rail-row-main" onClick={()=>go('/post/'+p.id)}><span className="mini-thumb"><Photo img={p.after} alt=""/></span>
        <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · {p.toolName}</small></span></button>
        <button className="icon-btn" onClick={()=>onSave(p.id)} aria-label="Remove from saved"><Bookmark size={17} fill="currentColor"/></button></div>)}</>}
    {!!tools.length && <><h2 className="section-h">Tools · {tools.length}</h2>
      {tools.map(t=><div key={t.id} className="rail-row saved-row">
        <button className="rail-row-main" onClick={()=>go('/tool/'+t.id)}><span className="mini-thumb"><Photo img={t.poster} alt=""/></span>
        <span className="rail-row-text"><strong>{t.title}</strong><small>{t.kind} · by {t.creator} · {t.credits} cr</small></span></button>
        <button className="icon-btn" onClick={()=>onSave(t.id)} aria-label="Remove from saved"><Bookmark size={17} fill="currentColor"/></button></div>)}</>}
    <div className="ed-cta"><button className="btn mint" onClick={()=>go('/tools')}>All tools</button></div></main>);
}
const FOLDERS = [['cedar','Cedar listing',24],['blue','Blue-hour exterior',18],['kitchen','Kitchen brackets',12],['tour','Whole tour',31],['empty','New shoot',0]];
function FilesPage({posts, folder}) {
  if (folder) { const f = FOLDERS.find(x=>x[0]===folder) || FOLDERS[0];
    return (<main className="page"><button className="back" onClick={()=>go('/files')}><ArrowLeft size={16}/> My files</button>
      <header className="page-head"><h1>{f[1]}</h1><p>{f[2]} photos · ready to edit or publish to a board.</p></header>
      {f[2]===0 ? <div className="empty"><h2>Empty folder.</h2><p>Photos you add to this shoot will show up here.</p>
        <button className="btn mint" onClick={()=>go('/create')}>Add photos</button></div>
      : <div className="trail file-grid">{posts.slice(0,8).map(p=>(
          <button key={p.id} onClick={()=>go('/post/'+p.id)}><Photo img={p.after} alt={p.title}/><small>{p.title}</small></button>))}</div>}
      <div className="ed-cta"><button className="btn mint" onClick={()=>go('/create')}>Edit this shoot</button></div></main>); }
  return (<main className="page"><header className="page-head"><h1>My files.</h1><p>Every shoot in one place. Balance {CREDITS} credits.</p></header>
    {FOLDERS.map(([id,name,n],i)=>(
      <button key={id} className="rail-row folder-row" onClick={()=>go('/files/'+id)}>
        <span className="mini-thumb"><Photo img={posts[i%posts.length].after} alt=""/></span>
        <span className="rail-row-text"><strong>{name}</strong><small>{n} photos{n ? ' · latest v2 · re-edit anytime' : ''}</small></span><ChevronRight size={17}/></button>))}
    <div className="ed-cta"><button className="btn mint" onClick={()=>go('/create')}><Plus size={16}/> New shoot</button></div></main>);
}
function TrailerPlayer() {
  const vid = useRef(null);
  const [portrait, setPortrait] = useState(() => matchMedia('(max-aspect-ratio: 3/4)').matches);
  useEffect(() => { const mq = matchMedia('(max-aspect-ratio: 3/4)'); const f = () => setPortrait(mq.matches);
    mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  const chapters = [['The Board', 0], ['Edit the shoot', 3.2], ['Five shots, one film', 6.2], ['Judge blind', 9.2], ['Day to dusk', 12.2], ['Recreate', 15.2], ['Hold the board', 18.2]];
  return (
    <section className={'trailer-player' + (portrait ? ' portrait' : '')} aria-label="Trailer video">
      <video ref={vid} key={portrait ? '9x16' : '16x9'} controls playsInline preload="metadata"
        poster={portrait ? 'media/trailer-poster-9x16.jpg' : 'media/trailer-poster.jpg'}
        src={portrait ? 'media/trailer-9x16.mp4' : 'media/trailer-16x9.mp4'}>
        <track kind="captions" src="media/trailer.vtt" srcLang="en" label="English" default />
      </video>
      <div className="trailer-chapters" role="group" aria-label="Trailer chapters">
        {chapters.map(([label, t]) => <button key={label} className="chip small"
          onClick={() => { if (vid.current) { vid.current.currentTime = t; vid.current.play?.().catch(() => {}); } }}>{label}</button>)}
      </div>
      <p className="trailer-meta">Motion-graphics sting + real cut from starter media · {portrait ? '9:16 for your phone' : '16:9 for desktop'} · captions burned in + sidecar · scrub, mute, fullscreen in the player.</p>
    </section>);
}
function HookFilm() {
  const [portrait, setPortrait] = useState(() => matchMedia('(max-aspect-ratio: 3/4)').matches);
  useEffect(() => { const mq = matchMedia('(max-aspect-ratio: 3/4)'); const f = () => setPortrait(mq.matches);
    mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  return (
    <section className={'trailer-player hook-film' + (portrait ? ' portrait' : '')} aria-label="7-second hook film">
      <video key={portrait ? 'hook9' : 'hook16'} controls autoPlay muted loop playsInline preload="metadata"
        poster={portrait ? 'media/hook-9x16-poster.jpg' : 'media/hook-16x9-poster.jpg'}
        src={portrait ? 'media/hook-9x16.mp4' : 'media/hook-16x9.mp4'} />
      <p className="trailer-meta">7-second hook: the mark stays pinned, scenes cut around it — Compare, Rate, Reveal, Recreate, Hold. {portrait ? '9:16 for your phone' : '16:9 for desktop'}, silent, loops.</p>
    </section>);
}
function TrailerPage({posts, startWalk}) {
  return (<main className="page"><header className="page-head"><h1>The loop, in 7 seconds.</h1>
    <p>Compare, rate blind, reveal, recreate. Then drive it yourself.</p></header>
    <HookFilm />
    <TrailerPlayer />
    <section className="settle-film" aria-label="Tonight's board settles">
      <h2>Tonight it settles.</h2>
      <video controls playsInline preload="metadata" poster="media/settle-poster.jpg" src="media/settle.mp4" />
      <p className="trailer-meta">Austin · Twilight standings as motion graphics — holder, gap, and your +0.04 to pass.</p>
    </section>
    <Trailer posts={posts}/>
    <div className="ed-cta"><button className="btn mint big" onClick={startWalk}><Play size={16}/> Walkthrough</button>
    <button className="btn ghost big" onClick={()=>go('/case-study')}>Case study</button></div></main>);
}
function Sheet({title, sub, onClose, children}) {
  const [dy, setDy] = useState(0); const drag = useRef(null);
  return (<div className="sheet-backdrop" onClick={onClose}>
    <div className="sheet app-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}
      style={{transform: dy ? `translateY(${dy}px)` : undefined}}>
      <div className="sheet-grab" aria-hidden="true"
        onPointerDown={e=>{drag.current={y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{if(drag.current&&e.pointerId===drag.current.id)setDy(Math.max(0,e.clientY-drag.current.y));}}
        onPointerUp={()=>{if(dy>90)onClose();setDy(0);drag.current=null;}}
        onPointerCancel={()=>{setDy(0);drag.current=null;}}><span/></div>
      <div className="sheet-head"><div><h2>{title}</h2>{sub && <p className="sheet-sub">{sub}</p>}</div>
        <button onClick={onClose} aria-label="Close"><X size={20}/></button></div>
      {children}
    </div></div>);
}

function SearchSheetBody({onClose}) {
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState(() => store.get('recent-search', ['Twilight','Kitchen','Golden hour']));
  const tools = q ? TOOLS.filter(t=>(t.title+t.summary+t.creator).toLowerCase().includes(q.toLowerCase())).slice(0,5) : [];
  const submit = term => { const next=[term,...recent.filter(r=>r!==term)].slice(0,5); store.set('recent-search',next); onClose(); go('/search?q='+encodeURIComponent(term)); };
  return (<div>
    <label className="search"><Search size={17}/><input autoFocus value={q} onChange={e=>setQ(e.target.value)}
      onKeyDown={e=>e.key==='Enter'&&q&&submit(q)} placeholder="Try kitchen, twilight, golden hour…" aria-label="Search"/></label>
    {!q && <><h3 className="sheet-h">Recent</h3><div className="chip-row tight">
      {recent.map(r=><button key={r} className="chip small" onClick={()=>submit(r)}>{r}</button>)}</div></>}
    {tools.map(t=><button key={t.id} className="rail-row" onClick={()=>{onClose();go('/tool/'+t.id);}}>
      <span className="mini-thumb"><Photo img={t.poster} alt=""/></span>
      <span className="rail-row-text"><strong>{t.title}</strong><small>{t.kind} · by {t.creator}</small></span><ChevronRight size={16}/></button>)}
    {!!q && !tools.length && <button className="btn ghost wide" onClick={()=>submit(q)}>Search frames</button>}
  </div>);
}
function InvitePage() {
  const [copied, setCopied] = useState(false);
  const link = location.origin + location.pathname + '#/invite?from=you';
  const cd = useCountdown();
  const holder = [...POSTS0].filter(p => p.arena === 'Austin · Twilight').sort((a, b) => b.score - a.score)[0];
  return (<main className="page invite-page"><header className="page-head"><h1>Boards are better with rivals.</h1>
    <p>Invite a photographer. You both get 25 credits when their first frame is judged.</p></header>
    <section className="challenge-card" aria-label="Challenge a holder">
      <p className="rail-kicker"><Sparkles size={14}/> Challenge a holder</p>
      <h2>“Take Austin · Twilight tonight.”</h2>
      <button className="board-preview" onClick={() => go('/boards')} aria-label="Open the Austin Twilight board">
        <span className="board-thumb"><Photo img={holder.after} alt={holder.title} /></span>
        <span className="board-meta">
          <strong><Crown size={14}/> Austin · Twilight</strong>
          <small>Held by {holder.photographer} · <span className="tnum">{holder.score.toFixed(2)}</span> · {holder.judges} judges</small>
          <small>Settles 7 PM · <span className="tnum">{cd}</span> · You're 4th at 4.71</small>
        </span>
        <ChevronRight size={17}/>
      </button>
      <button className="btn mint" onClick={()=>go('/boards')}>Pick a board</button>
    </section>
    <section className="invite-link-card" aria-label="Your invite link">
      <h2>Your invite link</h2>
      <p className="invite-link tnum">{link}</p>
      <button className="btn mint" aria-live="polite" onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopied(true);setTimeout(()=>setCopied(false),2400);}catch{setCopied(false);}}}>{copied ? 'Copied — 25 credits each' : 'Copy invite link'}</button>
    </section>
    <div className="how-strip steps-grid" aria-label="How invites work">
      <span><strong>1</strong>They publish</span><span><strong>2</strong>Blind judging</span>
      <span><strong>3</strong>Both get 25 credits</span><span><strong>4</strong>Hold the board</span></div>
    <div className="ed-cta"><button className="btn ghost" onClick={()=>go('/')}>Back to the board</button></div></main>);
}
/* ---------- Reviewer landing: one screen, Bloom identity, app one tap away ---------- */
function ReviewLanding({startWalk}) {
  const heroTool = toolById('preset-melt-blue-hour');
  const entries = [
    ['Watch the trailer', '22-second cut, phone + desktop', () => go('/trailer'), Play],
    ['Walk the prototype', 'It drives itself, captions on', startWalk, Sparkles],
    ['Read the case study', 'Problem, research, decisions', () => go('/case-study'), Layers],
    ['Hand over the build', 'Tokens, components, data model', () => go('/handover'), Folder],
  ];
  return (
    <main className="landing">
      <header className="landing-top">
        <span className="wordmark">AutoHDR<span className="wm-seam" /> <em>The Board</em></span>
        <span className="landing-badge">UI/UX bounty entry</span>
      </header>
      <div className="landing-grid">
        <section className="landing-copy">
          <h1>Edit the shoot.<br />Hold the board.</h1>
          <p>Photographers edit, download, and leave. The Board gives them a city crown to defend nightly.</p>
          <p className="verb-seq" aria-label="How it works">Compare <span>→</span> Rate <span>→</span> Reveal <span>→</span> Recreate <span>→</span> Hold</p>
          <button className="btn mint big landing-open" onClick={enterApp}>
            Open prototype <ArrowRight size={18} /></button>
          <small className="landing-note">No sign-in, no gate — the prototype is the product. Mobile + desktop, vertical-record friendly. Frames simulated in-browser, nothing uploads.</small>
          <div className="landing-entries">
            {entries.map(([label, sub, fn, Icon]) => (
              <button key={label} className="landing-entry" onClick={fn}>
                <Icon size={19} /><span><strong>{label}</strong><small>{sub}</small></span>
                <ChevronRight size={16} /></button>))}
            <a className="landing-entry" href="https://rahulraog.com" target="_blank" rel="noreferrer">
              <ArrowUpRight size={19} /><span><strong>Meet the designer</strong><small>Rahul Rao Gannamaneni</small></span>
              <ChevronRight size={16} /></a>
          </div>
        </section>
        <section className="landing-frame" aria-label="Drag the seam">
          <Seam before={heroTool.before} after={heroTool.after} title="Melt Blue Hour, daylight to dusk"
            className="hero-seam landing-seam" eager introSweep />
          <p className="hero-cap">Melt Blue Hour — drag the seam, light spills: the Exposure Bloom.</p>
        </section>
      </div>
    </main>);
}
/* ---------- Shell ---------- */
export default function App() {
  const route = useRoute();
  const [posts, setPosts] = useState(() => [...store.get('published', []), ...POSTS0.slice(0, 3), FILM_POSTS[0], ...POSTS0.slice(3, 9), FILM_POSTS[1], ...POSTS0.slice(9)]);
  const [rated, setRated] = useState(() => store.get('rated-v2', {}));
  const [respect, setRespect] = useState(() => store.get('respect', {}));
  const onRate = useCallback((id, stars) => {
    setRated(prev => {
      if (prev[id] != null) return prev;
      const next = {...prev, [id]: stars}; store.set('rated-v2', next);
      return next;
    });
  }, []);
  const onRespect = useCallback(id => {
    setRespect(prev => { const next = {...prev, [id]: !prev[id]}; store.set('respect', next); return next; });
  }, []);
  const [shareCopied, setShareCopied] = useState(false);
  const onShare = useCallback(post => { setShareCopied(false); setSharePost(post); }, []);
  const onPublish = useCallback((tool, userImg) => {
    const post = {
      id: 'post-you-' + Date.now(), title: 'Your frame, first night', photographer: 'You', city: 'Austin, TX',
      arena: 'Austin · Twilight', category: 'Twilight', toolId: tool.id, toolName: tool.title,
      score: 4.71, judges: 3, respect: 0, recreated: 0, hoursAgo: 0,
      before: userImg, after: userImg.sampleAfter || userImg,
      exif: 'your bracket set', note: 'Just published. Blind judging decides.'
    };
    setPosts(prev => {
      const next = [post, ...prev];
      store.set('published', next.filter(p => p.id.startsWith('post-you-')).slice(0, 3));
      return next;
    });
    navigator.vibrate?.([6, 40, 6]); setCelebrate(k => k + 1); setTimeout(() => setCelebrate(0), 1600);
  }, []);

  const [saved, setSaved] = useState(() => store.get('saved', []));
  const onSave = useCallback(id => setSaved(prev => {
    const next = prev.includes(id) ? prev.filter(x=>x!==id) : [...prev, id];
    store.set('saved', next);
    return next; }), []);
  const [following, setFollowing] = useState(() => store.get('following', []));
  const onFollow = useCallback(name => setFollowing(prev => {
    const next = prev.includes(name) ? prev.filter(x=>x!==name) : [...prev, name];
    store.set('following', next);
    return next; }), []);
  const [sheetKind, setSheetKind] = useState('');
  const [sharePost, setSharePost] = useState(null);
  const [readNotifs, setReadNotifs] = useState(() => store.get('notifs-read', false));
  const [walk, setWalk] = useState(false);
  const startWalk = useCallback(() => { setSheetKind(''); setWalk(true); }, []);
  const closeWalk = useCallback(() => setWalk(false), []);
  const [celebrate, setCelebrate] = useState(0);
  useEffect(() => { // choreographed page enter, no ghost double-render
    if (reduced()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('#main .page', {opacity: 0, y: 10}, {opacity: 1, y: 0, duration: .32, ease: 'power3.out', clearProps: 'transform'});
      // hierarchy reveals only: section heads + featured row. Feed/tool cards do NOT fade-up (amateur tell).
      gsap.utils.toArray('.featured-head, .calc-head, .section-h, .board-head').forEach(el => {
        gsap.from(el, {y: 18, opacity: 0, duration: .55, ease: 'power3.out',
          scrollTrigger: {trigger: el, start: 'top 90%', once: true}});
      });
      gsap.from('.featured-card', {clipPath: 'inset(8% 4% 8% 4% round 20px)', opacity: 0, duration: .64, ease: 'power3.out', stagger: .045,
        scrollTrigger: {trigger: '.featured-grid', start: 'top 88%', once: true}});
      gsap.utils.toArray('.frame-card').slice(0, 5).forEach((el, i) => {
        gsap.from(el, {clipPath: 'inset(6% 3% 6% 3% round 20px)', opacity: 0, duration: .52, delay: i * .045, ease: 'power3.out',
          scrollTrigger: {trigger: el, start: 'top 88%', once: true}});
      });
      gsap.from('.page-head h1, .board-head h1', {y: 26, opacity: 0, duration: .8, ease: 'power4.out'});
    });
    return () => ctx.revert();
  }, [route]);
  useEffect(() => { // magnetic buttons + card tilt/glow (desktop pointers only)
    if (reduced() || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const cleanups = [];
    document.querySelectorAll('.tool-card, .featured-card, .shoot-card').forEach(el => {
      const move = e => { const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', px * 100 + '%'); el.style.setProperty('--my', py * 100 + '%');
        gsap.to(el, {y: -3, duration: .35, ease: 'power2.out'}); };
      const leave = () => gsap.to(el, {y: 0, duration: .3, ease: 'power2.out'});
      el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
      cleanups.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); });
    });
    return () => cleanups.forEach(f => f());
  }, [route]);
  useEffect(() => { // keyboard shortcuts 1-4
    const f = e => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSheetKind('search'); return; }
      if (e.key === '?') { setSheetKind('shortcuts'); return; }
      if (e.key === 'Escape') { setSheetKind(''); setSharePost(null); return; }
      const map = {'1': '/', '2': '/tools', '3': '/boards', '4': '/create'};
      if (map[e.key]) go(map[e.key]);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  const [path, qs] = route.split('?');
  const query = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  let page, active = 'board';
  const isLanding = parts[0] === 'review';
  const isSubmission = ['review', 'case-study', 'handover', 'trailer'].includes(parts[0]);
  if (isLanding) { page = <ReviewLanding startWalk={startWalk} />; active = 'more'; }
  else if (parts[0] === 'tools') { page = <ToolsPage />; active = 'tools'; }
  else if (parts[0] === 'tool') { page = <ToolPage tool={toolById(parts[1])} posts={posts} onPublish={onPublish} fromPost={query.get('from')} saved={saved} onSave={onSave} />; active = 'tools'; }
  else if (parts[0] === 'post') {
    const post = posts.find(p => p.id === parts[1]) || posts[0];
    page = <PostPage post={post} posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} shared={query.get('shared')} saved={saved} onSave={onSave} following={following} onFollow={onFollow} />; active = 'board';
  }
  else if (parts[0] === 'styles') { page = <StylesPage />; active = 'tools'; }
  else if (parts[0] === 'pricing') { page = <PricingPage />; active = 'pricing'; }
  else if (parts[0] === 'photographer') { page = <ProfilePage name={decodeURIComponent(parts[1] || '')} posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} saved={saved} onSave={onSave} following={following} onFollow={onFollow} />; active = 'board'; }
  else if (parts[0] === 'boards') { page = <BoardsPage posts={posts} />; active = 'boards'; }
  else if (parts[0] === 'create') { page = <CreatePage />; active = 'create'; }
  else if (parts[0] === 'case-study') { page = <CaseStudyPage />; active = 'more'; }
  else if (parts[0] === 'handover') { page = <HandoverPage />; active = 'more'; }
  else if (parts[0] === 'train') { page = <TrainPage />; active = 'tools'; }
  else if (parts[0] === 'how') { page = <HowPage />; active = 'more'; }
  else if (parts[0] === 'you') { page = <YouPage posts={posts} rated={rated} respect={respect} saved={saved} following={following} />; active = 'more'; }
  else if (parts[0] === 'saved') { page = <SavedPage posts={posts} saved={saved} onSave={onSave} />; active = 'more'; }
  else if (parts[0] === 'files') { page = <FilesPage posts={posts} folder={parts[1]} />; active = 'more'; }
  else if (parts[0] === 'invite') { page = <InvitePage />; active = 'more'; }
  else if (parts[0] === 'trailer') { page = <TrailerPage posts={posts} startWalk={startWalk} />; active = 'more'; }
  else if (parts[0] === 'search') { page = <SearchPage posts={posts} query={query} />; active = 'tools'; }
  else page = <BoardPage posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} query={query} saved={saved} onSave={onSave} following={following} />;

  const routeKey = parts[0] || 'board';
  const nav = [['board', '/', Home, 'Board'], ['tools', '/tools', Wand2, 'Tools'], ['create', '/create', Plus, 'Create'], ['boards', '/boards', Trophy, 'Boards'], ['pricing', '/pricing', Tag, 'Pricing'], ['more', '/you', Menu, 'More']];
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to frames</a>
      {isSubmission && !isLanding && <header className="topbar submission-bar">
        <button className="wordmark" onClick={() => go('/review')} aria-label="Back to reviewer landing">
          AutoHDR<span className="wm-seam" /> <em>The Board</em>
        </button>
        <nav className="topnav" aria-label="Submission">
          {[['review', '/review', 'Landing'], ['trailer', '/trailer', 'Trailer'], ['case-study', '/case-study', 'Case study'], ['handover', '/handover', 'Handover']].map(([k, href, label]) => (
            <button key={k} className={routeKey === k ? 'on' : ''} onClick={() => go(href)} aria-current={routeKey === k ? 'page' : undefined}>{label}</button>
          ))}
        </nav>
        <button className="btn mint sub-open" onClick={enterApp}>Open prototype <ArrowRight size={15} /></button>
      </header>}
      {!isSubmission && <header className="topbar">
        <button className="wordmark" onClick={() => go('/')} aria-label="AutoHDR The Board home">
          AutoHDR<span className="wm-seam" /> <em>The Board</em>
        </button>
        <nav className="topnav" aria-label="Primary">
          {[['board', '/', 'Board'], ['tools', '/tools', 'Tools'], ['create', '/create', 'Create'], ['boards', '/boards', 'Boards'], ['pricing', '/pricing', 'Pricing']].map(([k, href, label]) => (
            <button key={k} className={routeKey === k ? 'on' : ''} onClick={() => go(href)} aria-current={routeKey === k ? 'page' : undefined}>{label}</button>
          ))}
        </nav>
        <nav className="topnav extra" aria-label="More">
          <button className={routeKey === 'styles' ? 'on' : ''} onClick={() => go('/styles')} aria-current={routeKey === 'styles' ? 'page' : undefined}>Styles</button>
        </nav>
        <button className="icon-btn" onClick={() => setSheetKind('search')} aria-label="Search" title="Search"><Search size={20}/></button>
        <button className="icon-btn bell" onClick={() => setSheetKind('notifs')} aria-label="Notifications" title="Notifications">
          <Bell size={20}/>{!readNotifs && <span className="bell-dot"/>}</button>
        <button className="icon-btn" onClick={() => setSheetKind('menu')} aria-label="Menu" title="Menu"><Menu size={21}/></button>
        <button className="btn mint top-cta" onClick={() => go('/create')}><Camera size={16} /> Put a frame up</button>
      </header>}
      <div id="main">{page}</div>
      {!isSubmission && <footer className="footer">
        <p><strong>AutoHDR · The Board</strong> — compare, rate blind, reveal, recreate what beats you.</p>
        <nav className="footer-links" aria-label="More">
          <button onClick={() => go('/how')}>How it works</button>
          <button onClick={() => go('/train')}>Train your style</button>
          <button onClick={() => go('/search')}>Search</button>
          <button onClick={() => go('/you')}>Your board</button>
          <button onClick={() => go('/pricing')}>Pricing</button>
          <button onClick={() => go('/saved')}>Saved</button>
          <button onClick={() => go('/files')}>My files</button>
          <button onClick={() => go('/invite')}>Invite a rival</button>
        </nav>
        <p className="footer-fine">Boards settle at 7 PM. Scores decay nightly, holders defend, and a newcomer can take a board tonight.</p>
      </footer>}
      <Walkthrough open={walk} onClose={closeWalk} />
      {!isSubmission && <nav className="bottomnav" aria-label="Primary mobile">
        {nav.map(([k, href, Icon, label]) => (
          <button key={k} className={active === k ? 'on' : ''} aria-current={active === k ? 'page' : undefined}
            onClick={() => k === 'more' ? setSheetKind('menu') : go(href)}>
            <Icon size={21} /><span>{label}</span></button>
        ))}
      </nav>}
      {sheetKind === 'menu' && <Sheet title="Menu" onClose={() => setSheetKind('')}>
        <button className="menu-profile" onClick={()=>{setSheetKind('');go('/you');}} aria-label="Your board and profile">
          <Avatar name="You" size={42}/>
          <span className="menu-profile-text"><strong>You</strong><small>Austin, TX · 4th on Austin · Twilight</small></span>
          <span className="menu-credits tnum">{CREDITS} credits</span>
          <ChevronRight size={16}/>
        </button>
        {[['Make',[['Create','/create',Plus],['Tools','/tools',Wand2],['Styles','/styles',Layers],['Train a look','/train',Sparkles]]],
          ['Compete',[['Board','/',Home],['Boards','/boards',Trophy],['Invite a rival','/invite',Flame]]],
          ['Library',[['My files','/files',Folder],['Saved','/saved',Bookmark]]],
          ['Account',[['Pricing','/pricing',Tag],['How it works','/how',Clock3]]]]
          .map(([group, items]) => (
          <div key={group} className="menu-group">
            <h3>{group}</h3>
            <div className="menu-tiles">
              {items.map(([label, href, Icon]) => { const here = (href === '/' ? routeKey === 'board' : routeKey === href.slice(1));
                return <button key={href} className={'menu-tile' + (here ? ' on' : '')} aria-current={here ? 'page' : undefined}
                  onClick={()=>{setSheetKind('');go(href);}}>
                  <span className="menu-tile-icon"><Icon size={18}/></span>{label}
                  {here && <span className="menu-dot" aria-hidden="true"/>}</button>; })}
            </div>
          </div>))}
      </Sheet>}
      {sheetKind === 'notifs' && <Sheet title="Notifications" sub="Likes, saves, recreates and board moves." onClose={() => setSheetKind('')}>
        <div className="notif-list">
          {[['Maren Cole','respected your frame','2m',posts[0]],['Jonah Fields','saved Twilight Golden','14m',posts[1]],
            ['Priya Nair','recreated your look','1h',posts[2]],['Board','You moved up to 4th in Austin · Twilight','3h',posts[3]]]
            .map(([who,what,when,p])=>(
            <button key={who+what} className="rail-row" onClick={()=>{setSheetKind('');go('/post/'+p.id);}}>
              <Avatar name={who} size={34}/><span className="rail-row-text"><strong>{who} {what}</strong><small>{when} ago</small></span>
              <span className="mini-thumb"><Photo img={p.after} alt=""/></span></button>))}
        </div>
        <button className="btn ghost wide" onClick={()=>{setReadNotifs(true);store.set('notifs-read',true);}}>Mark all read</button></Sheet>}
      {sheetKind === 'create' && <Sheet title="Add something" sub="Start from the shoot you just did." onClose={() => setSheetKind('')}>
        <div className="menu-list">
          {[['Upload photos','Add a frame to a shoot','/create'],['Make a film','Five shots, in order','/tool/clip-five-shot-sunlit-architecture-montage'],
            ['Train a look','Teach AutoHDR your style','/train'],['Make a preset','Package a look to share','/styles']]
            .map(([label,sub,href])=><button key={label} onClick={()=>{setSheetKind('');go(href);}}>
              <span className="rail-row-text"><strong>{label}</strong><small>{sub}</small></span><ChevronRight size={16}/></button>)}
        </div></Sheet>}
      {sheetKind === 'search' && <Sheet title="Search AutoHDR" sub="Tools, frames, photographers, boards." onClose={() => setSheetKind('')}>
        <SearchSheetBody onClose={() => setSheetKind('')} /></Sheet>}
      {sheetKind === 'shortcuts' && <Sheet title="Keyboard shortcuts" sub="Move faster around the board." onClose={() => setSheetKind('')}>
        <div className="shortcut-list">
          {[['1 / 2 / 3 / 4','Board · Tools · Boards · Create'],['⌘K','Search'],['← →','Move a focused seam (Shift = bigger step)'],
            ['Home / End','Seam to raw / edited'],['?','This overlay'],['Esc','Close sheet']].map(([k,v])=>(
            <div key={k}><kbd>{k}</kbd><span>{v}</span></div>))}
        </div></Sheet>}
      {sharePost && <Sheet title="Share this frame" sub="Whoever opens it can judge blind, then recreate the look." onClose={() => setSharePost(null)}>
        <div className="share-card"><Photo img={sharePost.after} alt={sharePost.title}/>
          <div><strong>{sharePost.title}</strong><small>{sharePost.arena} · made with {sharePost.toolName}</small>
          <ShareQr url={location.origin + location.pathname + '#/post/' + sharePost.id + '?shared=1'} />
          <small className="qr-note">Scan to open this frame</small></div></div>
        <div className="sheet-actions">
          <button className="btn ghost" aria-live="polite" onClick={async()=>{const url=location.origin+location.pathname+'#/post/'+sharePost.id+'?shared=1';
            try{await navigator.clipboard.writeText(url);setShareCopied(true);setTimeout(()=>setShareCopied(false),2400);}catch{setShareCopied(false);}}}>{shareCopied ? 'Copied' : 'Copy link'}</button>
          <button className="btn mint" onClick={async()=>{const url=location.origin+location.pathname+'#/post/'+sharePost.id+'?shared=1';
            try{if(navigator.share)await navigator.share({title:'The Board — AutoHDR',text:sharePost.title,url});else{await navigator.clipboard.writeText(url);setShareCopied(true);setTimeout(()=>setShareCopied(false),2400);}}catch{}}}>Share…</button>
        </div></Sheet>}
      {celebrate > 0 && <div className="celebrate" key={celebrate} aria-hidden="true">
        <span /><span /><span /><strong>On the board · 4th in Austin · Twilight</strong></div>}
    </div>
  );
}
