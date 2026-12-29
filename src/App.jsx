import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Camera, Check, ChevronRight, Clock3, Crown, Flame, Heart, Home, Images, Layers, Play, Plus, Repeat2, Search, Share2, SlidersHorizontal, Sparkles, Timer, Trophy, Upload, Wand2, X} from 'lucide-react';
import data from './data.json';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {Flip} from 'gsap/Flip';
gsap.registerPlugin(ScrollTrigger, Flip);

const TOOLS = data.tools, POSTS0 = data.posts;
const toolById = id => TOOLS.find(t => t.id === id) || TOOLS[0];
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('board-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('board-' + k, JSON.stringify(v)); } catch {} }
};
function useRoute() {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => { const f = () => { setHash(location.hash || '#/'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash.replace(/^#/, '');
}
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

/* ---------- The Seam: sweep / drag / peek / rate ---------- */
function Seam({before, after, title, rateable = false, onRate, initial = 50, eager = false, children, className = ''}) {
  const [pos, setPos] = useState(initial);
  const [peek, setPeek] = useState(false);
  const [active, setActive] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const box = useRef(null), drag = useRef(null), swept = useRef(false), raf = useRef(0), touched = useRef(false); const [locked, setLocked] = useState(0);
  const posRef = useRef(initial); posRef.current = pos;

  const tween = useRef(null);
  const animateTo = useCallback((from, to, dur, ease, done) => {
    tween.current?.kill();
    const o = {v: from};
    tween.current = gsap.to(o, {v: to, duration: dur / 1000, ease,
      onUpdate: () => setPos(o.v), onComplete: () => done && done()});
  }, []);

  useEffect(() => {
    const el = box.current; if (!el || reduced()) return;
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting && !swept.current) {
        swept.current = true; setSweeping(true);
        animateTo(12, 88, 1100, 'power3.inOut', () =>
          animateTo(88, initial, 480, 'back.out(1.25)', () => {
            setSweeping(false);
            // idle auto-demo: one gentle nudge if untouched
            setTimeout(() => { if (!drag.current && !touched.current && !reduced())
              animateTo(initial, Math.min(64, initial + 14), 520, 'sine.inOut', () =>
                animateTo(Math.min(64, initial + 14), initial, 520, 'sine.inOut')); }, 6000);
          }));
      }
    }, {threshold: .45});
    io.observe(el); return () => { io.disconnect(); tween.current?.kill(); };
  }, [animateTo, initial]);

  const pct = e => { const r = box.current.getBoundingClientRect(); const raw = (e.clientX - r.left) / r.width * 100;
    // elastic ends: compress beyond 2/98 instead of hard-clamping
    return raw < 2 ? 2 + (raw - 2) * .28 : raw > 98 ? 98 + (raw - 98) * .28 : raw; };
  const down = e => {
    if (e.pointerType === 'mouse') e.preventDefault(); // stop native image/text drag eating the gesture
    touched.current = true; tween.current?.kill(); setSweeping(false);
    drag.current = {x: e.clientX, y: e.clientY, moved: false, id: e.pointerId};
    try { box.current.setPointerCapture(e.pointerId); } catch {}
    if (e.pointerType === 'mouse') { drag.current.moved = true; setActive(true); setPos(pct(e)); }
    drag.current.hold = setTimeout(() => { if (drag.current && !drag.current.moved) setPeek(true); }, 190);
  };
  const move = e => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
      d.moved = true; clearTimeout(d.hold); setPeek(false); setActive(true);
      try { box.current.setPointerCapture(d.id); } catch {}
    }
    if (d.moved) setPos(pct(e));
  };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    clearTimeout(d.hold); setPeek(false); setActive(false);
    if (d.moved) {
      const target = Math.max(2, Math.min(98, posRef.current));
      animateTo(posRef.current, target, 420, 'back.out(1.3)');
      if (rateable && onRate) { navigator.vibrate?.(8); setLocked(k => k + 1); onRate(target); }
    }
  };
  const key = e => {
    const step = e.shiftKey ? 10 : 2; let p = pos;
    if (e.key === 'ArrowLeft') p = Math.max(2, pos - step);
    else if (e.key === 'ArrowRight') p = Math.min(98, pos + step);
    else if (e.key === 'Home') p = 2; else if (e.key === 'End') p = 98; else return;
    e.preventDefault(); setPos(p);
    if (rateable && onRate) onRate(p);
  };
  const shown = peek ? 100 : pos;
  return (
    <div ref={box} style={{'--seam-x': shown + '%'}} className={'seam ' + className + (active ? ' active' : '') + (sweeping ? ' sweeping' : '')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="slider" tabIndex={0} aria-label={(title || 'Before and after') + ' — drag to compare' + (rateable ? ', release to rate' : '')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} onKeyDown={key}>
      <Photo img={after} alt={title ? title + ', edited' : 'Edited photo'} className="seam-img" eager={eager} />
      <div className="seam-raw" style={{clipPath: `inset(0 ${100 - shown}% 0 0)`}}>
        <Photo img={before || after} alt="" className={'seam-img' + (before ? '' : ' raw-look')} eager={eager} />
      </div>
      <div className="seam-line" style={{left: shown + '%'}} aria-hidden="true">
        <div className="seam-handle"><ChevronRight size={15} className="flip" /><ChevronRight size={15} /></div>
        {locked > 0 && <span key={locked} className="lock-ring" />}
      </div>
      <div className="seam-bloom" aria-hidden="true" />
      {locked > 0 && <span key={'b'+locked} className="bloom-pulse" aria-hidden="true" />}
      <span className="seam-tag left">RAW</span>
      <span className="seam-tag right">EDITED</span>
      {peek && <span className="peek-tag">Holding the raw</span>}
      {children}
    </div>
  );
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

/* ---------- Feed card ---------- */
function PostCard({post, rated, respect, onRate, onRespect, onShare, eager}) {
  const tool = toolById(post.toolId);
  const revealed = rated != null;
  return (
    <article className="frame-card">
      <Seam before={post.before} after={post.after} title={post.title} rateable eager={eager}
        initial={revealed ? rated : 50} onRate={p => onRate(post.id, Math.round(p))} className="frame-seam">
        <div className="frame-top">
          <span className="glass-pill"><Crown size={13} /> {post.arena}</span>
          <span className="glass-pill dim">{post.hoursAgo < 24 ? post.hoursAgo + 'h' : Math.round(post.hoursAgo / 24) + 'd'} on the board</span>
        </div>
      </Seam>
      <div className="frame-meta">
        <button className="who" onClick={() => go('/post/' + post.id)} aria-label={'Open ' + post.title}>
          <Avatar name={revealed ? post.photographer : '?'} />
          <span className="who-text" onClick={e => { if (revealed) { e.stopPropagation(); go('/photographer/' + encodeURIComponent(post.photographer)); } }}>
            {revealed ? <><strong>{post.photographer}</strong><small>{post.city} · {post.title}</small></>
              : <><span className="blind-pill">Blind judging</span><small>{post.title}</small></>}
          </span>
        </button>
        <div className={'score' + (revealed ? ' revealed' : '')} aria-label={revealed ? 'Score ' + post.score : 'Score hidden until you rate'}>
          <strong>{revealed ? <Count value={post.score} decimals={2} /> : '—'}</strong>
          <small>{revealed ? post.judges + ' judges' : 'score hidden'}</small>
        </div>
      </div>
      <div className="frame-actions">
        <button className="act primary" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)} aria-label={'Recreate with ' + tool.title}>
          <Repeat2 size={16} /> <span className="act-text">Recreate <span className="act-tool">· {tool.title}</span></span>
        </button>
        <button className={'act' + (respect ? ' on' : '')} onClick={() => onRespect(post.id)} aria-pressed={!!respect} aria-label="Respect this frame">
          <Heart size={16} fill={respect ? 'currentColor' : 'none'} /> <span className="act-word">Respect</span> <Count value={post.respect + (respect ? 1 : 0)} />
        </button>
        <button className="act icon-act" onClick={() => go('/post/' + post.id)} aria-label="Open frame"><Images size={16} /> <span className="act-word">Open</span></button>
        <button className="act icon-act" onClick={() => onShare(post)} aria-label="Share frame"><Share2 size={16} /> <span className="act-word">Share</span></button>
      </div>
      <p className="frame-note">“{post.note}” <span>{post.exif} · recreated {post.recreated}×</span></p>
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
        <button className="btn ghost" onClick={() => go('/boards')}>See every board <ArrowRight size={15} /></button>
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
      </section>
    </aside>
  );
}

function BoardPage({posts, rated, respect, onRate, onRespect, onShare, query}) {
  const arenas = ['All boards', ...new Set(posts.map(p => p.arena))];
  const [arena, setArena] = useState('All boards');
  const [room, setRoom] = useState('All rooms');
  const [sort, setSort] = useState('board');
  const [toolFilter, setToolFilter] = useState(query.get('tool') || '');
  const [q, setQ] = useState(''); const [minScore, setMinScore] = useState(0); const [windowH, setWindowH] = useState(0);
  useEffect(() => { setToolFilter(query.get('tool') || ''); }, [query]);
  const list = useMemo(() => {
    let l = posts.filter(p => (arena === 'All boards' || p.arena === arena) && (room === 'All rooms' || p.category === room) && (!toolFilter || p.toolId === toolFilter)
      && p.score >= minScore && (!windowH || p.hoursAgo <= windowH)
      && (p.title + p.photographer + p.city + p.toolName + p.arena).toLowerCase().includes(q.toLowerCase()));
    if (sort === 'new') l = [...l].sort((a, b) => a.hoursAgo - b.hoursAgo);
    else if (sort === 'recreated') l = [...l].sort((a, b) => b.recreated - a.recreated);
    else if (sort === 'top') l = [...l].sort((a, b) => b.score - a.score);
    return l;
  }, [posts, arena, room, sort, toolFilter, q, minScore, windowH]);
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
  const resetFilters = () => { setSort('board'); setMinScore(0); setWindowH(0); setQ(''); };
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
      <p className="orient"><strong>The Board is AutoHDR's live feed as a competition.</strong> Drag a seam to judge blind, recreate what beats you, hold your city's board tonight. Designed for phone and desktop — start anywhere, no sign-up.</p>
      <header className="board-head">
        <div>
          <h1>Hold the board.</h1>
          <p>Drag the seam. Where you release is your verdict.</p>
        </div>
        <div className="settle-chip"><span className="live-dot" /> Settles 7 PM · <strong className="tnum">{cd}</strong></div>
      </header>
      {toolFilter && (
        <div className="filter-note">Showing frames made with <strong>{toolById(toolFilter).title}</strong>
          <button onClick={() => go('/')} aria-label="Clear tool filter"><X size={15} /></button></div>
      )}
      <div className="chip-row" role="tablist" aria-label="Boards">
        {arenas.slice(0, 9).map(a => (
          <button key={a} role="tab" aria-selected={arena === a} className={'chip' + (arena === a ? ' on' : '')} onClick={() => flipSet(setArena)(a)}>{a}</button>
        ))}
      </div>
      <div className="chip-row rooms" aria-label="Rooms and property types">
        {['All rooms', ...new Set(posts.map(p => p.category))].map(r => (
          <button key={r} className={'chip small' + (room === r ? ' on' : '')} onClick={() => flipSet(setRoom)(r)}>{r}</button>
        ))}
      </div>
      <div className="filter-bar">
        <button className="btn ghost filter-btn" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={16} /> Filter{activeCount ? ` · ${activeCount}` : ''}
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
          {list.map((p, i) => <PostCard key={p.id} post={p} eager={i === 0} rated={rated[p.id]} respect={respect[p.id]}
            onRate={onRate} onRespect={onRespect} onShare={onShare} />)}
          {!list.length && <div className="empty"><h2>No frames on this board yet.</h2><p>First holder takes it. That's the point.</p>
            <button className="btn mint" onClick={() => go('/create')}>Put the first frame up</button></div>}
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
            <Photo img={t.poster} alt={t.title + ' example'} />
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
                <Photo img={t.poster} alt={label + ' example'} />
                <span>{label}<small>Try it →</small></span>
              </button>); })}
        </div>
      </section>
      <p className="kind-blurb">{searching ? `Searching all ${TOOLS.length} tools — ${list.length} match${list.length === 1 ? '' : 'es'}.` : KIND_BLURB[kind]}</p>
      <label className="search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search every tool — try “five shot”…" aria-label="Search all tools" /></label>
      <div className="tool-grid">
        {list.map(t => (
          <button key={t.id} className="tool-card" onClick={() => go('/tool/' + t.id)}>
            <span className="tool-thumb"><Photo img={t.poster} alt={t.title + ' example'} />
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

function ToolPage({tool, posts, onPublish, toast, fromPost}) {
  const [stage, setStage] = useState('example'); // example | processing | result
  const [userImg, setUserImg] = useState(null);
  const [slotIdx, setSlotIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const fileRef = useRef(null);
  const slots = slotsFor(tool);
  const examples = posts.filter(p => p.toolId === tool.id);
  const isVideo = tool.kind.startsWith('Video');
  const videoSrc = tool.id === 'clip-five-shot-sunlit-architecture-montage' ? 'media/five-shot.mp4'
    : tool.id === 'film-vice-city' ? 'media/vice-city.mp4' : null;
  const words = tool.kind === 'Photo Presets' ? ['Reading the sky…', 'Relighting the exterior…', 'Holding the windows…', 'Balancing blue hour…']
    : isVideo ? ['Matching your shots to the cut…', 'Timing the moves…', 'Grading every frame…', 'Rendering the moment…']
    : ['Blending brackets…', 'Pulling windows…', 'Straightening verticals…', 'Balancing color…'];
  const startWith = img => { setUserImg(img); setStage('processing'); };
  const onFile = e => {
    const f = e.target.files?.[0]; if (!f) return;
    if (!f.type.startsWith('image/')) { toast('That file won’t work — JPG, PNG or RAW preview.'); return; }
    startWith({src: URL.createObjectURL(f), w: 1200, h: 900, tone: '#1a2f33', mine: true, name: f.name});
  };
  const sample = () => startWith({...((examples[0] || posts[0]).before), sampleAfter: (examples[0] || posts[0]).after});
  const publish = () => {
    onPublish(tool, userImg);
    toast('On the board. Blind judging starts now.');
    go('/');
  };
  return (
    <main className="page tool-page">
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
                    <button className="btn mint" onClick={publish}><Trophy size={16} /> Publish to the board</button>
                  </div>
                </div>
              </>
            )}
            {stage === 'example' && videoSrc && (
              <div className="stage-frame video-stage">
                {playing
                  ? <video src={videoSrc} poster={tool.poster?.src} autoPlay muted controls playsInline className="stage-video" />
                  : <button className="video-poster" onClick={() => setPlaying(true)} aria-label={'Play ' + tool.title + ' example'}>
                      <Photo img={tool.poster} alt={tool.title + ' example frame'} className="stage-photo" eager />
                      <span className="play-btn"><Play size={26} fill="currentColor" /></span>
                      <span className="video-cap">Creator's example — tap to play. Your shots below, in this order.</span>
                    </button>}
              </div>
            )}
            {stage === 'example' && !videoSrc && (
              <Seam before={tool.before} after={tool.after || tool.poster} title={tool.title} className="stage-seam" eager />
            )}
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
            <p>{slots.length > 1 ? `Start with slot 1: ${slots[0].label.toLowerCase()}.` : 'One frame. See it finished before you pay.'}</p>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} aria-label="Upload a photo" />
            <button className="btn mint big" onClick={() => fileRef.current?.click()}>Choose a photo</button>
            <button className="btn ghost" onClick={sample}>No file handy? Use a sample shot</button>
            <small>Concept preview — your file never leaves this tab.</small>
          </div>
          <div className="side-box">
            <h3>Honest inputs, better outputs</h3>
            <ul>
              <li><Check size={15} /> Match the example framing, not just the subject</li>
              <li><Check size={15} /> Windows visible in frame = windows we can pull</li>
              <li><X size={15} /> Empty room with no window won't take a sunlight preset</li>
            </ul>
          </div>
          <button className="btn ghost wide" onClick={() => go('/?tool=' + tool.id)}>
            <Images size={16} /> View examples made with {tool.title} <ArrowUpRight size={15} />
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
function PostPage({post, posts, rated, respect, onRate, onRespect, onShare, shared}) {
  const tool = toolById(post.toolId);
  const more = posts.filter(p => p.id !== post.id && (p.photographer === post.photographer || p.toolId === post.toolId)).slice(0, 4);
  const trail = posts.filter(p => p.toolId === post.toolId && p.id !== post.id).slice(0, 4);
  return (
    <main className="page post-page">
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/')}><ArrowLeft size={16} /> The Board</button>
      {shared && <p className="orient"><strong>A friend shared this frame.</strong> Drag the seam to judge it blind, then recreate the look on your own shoot — no sign-up.</p>}
      <div className="post-layout">
        <section>
          <Seam before={post.before} after={post.after} title={post.title} rateable className="post-seam" eager
            initial={rated[post.id] ?? 50} onRate={p => onRate(post.id, Math.round(p))} />
          <p className="drag-hint">Drag to judge · release to rate · hold to hold the raw</p>
        </section>
        <aside className="post-side">
          <span className="glass-pill dark"><Crown size={13} /> {post.arena}</span>
          <h1>{post.title}</h1>
          <div className="post-who"><Avatar name={rated[post.id] != null ? post.photographer : '?'} size={40} />
            <div>{rated[post.id] != null
              ? <><strong>{post.photographer}</strong><small>{post.city}</small></>
              : <><span className="blind-pill">Blind judging</span><small>Name + score after your verdict</small></>}</div>
            <div className="score big"><strong>{rated[post.id] != null ? <Count value={post.score} decimals={2} /> : '—'}</strong><small>{rated[post.id] != null ? post.judges + ' judges' : 'score hidden'}</small></div>
          </div>
          <p className="post-note">“{post.note}”</p>
          <dl className="meta-grid">
            <div><dt>Made with</dt><dd>{tool.title}</dd></div>
            <div><dt>Tool by</dt><dd>{tool.creator}</dd></div>
            <div><dt>Capture</dt><dd className="tnum">{post.exif}</dd></div>
            <div><dt>Recreated</dt><dd className="tnum">{post.recreated}×</dd></div>
            <div><dt>Respect</dt><dd className="tnum">{post.respect + (respect[post.id] ? 1 : 0)}</dd></div>
            <div><dt>On board</dt><dd>{post.hoursAgo < 24 ? post.hoursAgo + ' hours' : Math.round(post.hoursAgo / 24) + ' days'}</dd></div>
          </dl>
          <button className="btn mint big wide" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)}>
            <Repeat2 size={18} /> Recreate this look with {tool.title}
          </button>
          <div className="post-btns">
            <button className={'btn ghost' + (respect[post.id] ? ' on' : '')} onClick={() => onRespect(post.id)} aria-pressed={!!respect[post.id]}>
              <Heart size={16} fill={respect[post.id] ? 'currentColor' : 'none'} /> Respect</button>
            <button className="btn ghost" onClick={() => onShare(post)}><Share2 size={16} /> Share frame</button>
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
            <button className="btn mint wide" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)}>
              Try {tool.title} on your photos <ArrowRight size={16} /></button>
          </section>
          {posts.some(p => p.photographer === post.photographer && p.id !== post.id) && <>
            <h3 className="side-h">More from {post.photographer}</h3>
            {posts.filter(p => p.photographer === post.photographer && p.id !== post.id).map(p => (
              <button key={p.id} className="rail-row" onClick={() => go('/post/' + p.id)}>
                <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
                <span className="rail-row-text"><strong>{p.title}</strong><small>{p.arena} · {p.toolName}</small></span>
                <ChevronRight size={16} /></button>))}
            <button className="btn ghost wide" onClick={() => go('/photographer/' + encodeURIComponent(post.photographer))}>
              {post.photographer}'s board profile</button>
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
            <button className="btn ghost" onClick={doTick}><Flame size={15} /> {tick ? `Judging tick ${tick} — tick again` : 'Simulate a judging tick'}</button>
          </div>
          {rows.map((p, i) => {
            const delta = deltas[p.id] || 0;
            const inner = (<>
              <span className="rank tnum">{i === 0 ? <Crown size={18} /> : i + 1}</span>
              {p.you ? <Avatar name="You Shooter" /> : <span className="mini-thumb"><Photo img={p.after} alt="" /></span>}
              <span className="rail-row-text"><strong>{p.photographer}</strong>
                <small>{p.you ? (i === 0 ? 'Holding this board tonight.' : 'Frames above you are beatable tonight.')
                  : `${p.title} · ${p.toolName} · recreated ${p.recreated}×`}</small></span>
              {i === 0 && <span className="holder-tag">Holder · defends tonight</span>}
              {delta !== 0 && <span className={'move ' + (delta > 0 ? 'up' : 'down')}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta)}</span>}
              <strong className="tnum"><Count value={p.live} decimals={2} /></strong>
            </>);
            return p.you
              ? <div key={p.id} className={'stand-row you' + (i === 0 ? ' holder' : '')} data-flip-id={p.id}>{inner}</div>
              : <button key={p.id} className={'stand-row' + (i === 0 ? ' holder' : '')} data-flip-id={p.id} onClick={() => go('/post/' + p.id)}>{inner}</button>;
          })}
          <div className="newcomer-row"><Sparkles size={18} />
            <div><strong>Newcomer of the day</strong><p>First frame from a new photographer gets judged before the settle — no audience required.</p></div>
            <button className="btn mint" onClick={() => go('/create')}>Claim the slot</button>
          </div>
        </section>
        <aside className="rail">
          <section className="rail-box">
            <p className="rail-kicker"><Trophy size={14} /> Why a year from now</p>
            <ul className="why-list">
              <li><strong>Holders defend weekly.</strong> A crown you keep is a crown you can lose.</li>
              <li><strong>Tool creators climb too.</strong> Every recreate credits the photographer and the tool.</li>
              <li><strong>Blind judging.</strong> Reputation doesn't rate the frame. The seam does.</li>
              <li><strong>Decay.</strong> Old frames fade, so tonight always matters.</li>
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
function CreatePage({toast}) {
  const [shoot, setShoot] = useState(SHOOT_TYPES[0]);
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
        <button className="btn mint big" onClick={() => go('/tool/' + shoot[1])}>Start with {toolById(shoot[1]).title} <ArrowRight size={17} /></button>
      </div>
      <div className="sample-sets">
        <h2>Or start from a sample set</h2>
        <div className="chip-row">{['Twilight brackets ×3','Kitchen brackets ×5','Whole listing, 24 frames','Blue-hour exterior'].map(label => (
          <button key={label} className="chip" onClick={() => go('/tool/' + shoot[1])}>{label}</button>))}</div>
      </div>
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
  const heroTool = toolById('model-twilight-golden');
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
        <h1><span className="split-line"><span className="line-inner">Your bracketed photos in.</span></span><span className="split-line"><span className="line-inner">A finished listing out.</span></span></h1>
        <p className="hero-sub">Drag the seam. Raw to edited, judged blind.</p>
        <div className="hero-upload" onClick={() => go('/create')} role="button" tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && go('/create')} aria-label="Drop bracketed photos here">
          <Upload size={19} /><span>Drop bracketed photos here<small>JPG, PNG or RAW · first 5 free · no card</small></span>
          <span className="btn mint">Start editing</span>
        </div>
        <div className="trust-row">
          <span><strong className="tnum"><Count value={25} animateOnMount={!seen} duration={620} />%</strong> of US listings</span>
          <span><strong className="tnum"><Count value={7000} animateOnMount={!seen} duration={620} />+</strong> photographers daily</span>
          <span><strong className="tnum"><Count value={15} animateOnMount={!seen} duration={620} /> min</strong> shoot to delivery</span>
        </div>
      </div>
      <div className="hero-frame">
        <Seam before={p.before} after={p.after} title="Hero frame" className="hero-seam" eager />
        {!seen && <div className="bloom-intro" aria-hidden="true" />}
        <p className="hero-cap">Twilight Golden, raw to finished. The board below is judged blind.</p>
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
        <div className="calc-count"><strong className="tnum"><Count value={photos} /></strong><span>photos</span></div>
        <input className="calc-slider" type="range" min="1" max="100" value={photos}
          onChange={e => setPhotos(+e.target.value)} aria-label="How many photos"
          style={{'--fill': photos + '%'}} />
        <div className="calc-scale"><span>1</span><span>10 · price drops</span><span>50 · drops again</span><span>100</span></div>
      </div>
      <div className="calc-out">
        <div><small>Per photo · {tier}</small><strong className="tnum">$<Count value={price} decimals={2} /></strong></div>
        <div><small>You pay</small><strong className="tnum mint">$<Count value={total} decimals={2} /></strong></div>
        <button className="btn mint big calc-cta" onClick={() => go('/create')}>Start with 5 free <ArrowRight size={17} /></button>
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
  const faqs = [
    ['How does blind judging work?', 'Names and scores stay hidden until you drag the seam and release.'],
    ['What do I upload?', 'Brackets if you have them, one clear frame if you don’t. Each tool shows the exact shots, in order.'],
    ['Can a newcomer win?', 'Yes. Boards are city by category and scores decay nightly.']
  ];
  const [open, setOpen] = useState(-1);
  return (
    <section className="home-sections">
      <Trailer posts={posts} />
      <FeaturedTools />
      <div className="how-strip" aria-label="How it works">
        {['Upload brackets', 'We blend + correct', 'Drag the seam', 'Deliver, then compete'].map((t, i) => (
          <span key={t}><strong className="tnum">{i + 1}</strong>{t}</span>))}
      </div>
      <PricingCalc />
      <div className="train">
        <div><h2>Your style, recreated by others.</h2>
          <p>Train a model on your portfolio. Every recreate credits you.</p>
          <button className="btn mint" onClick={() => go('/styles')}>Browse creator styles <ArrowRight size={15} /></button></div>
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
        <span className="tool-foot"><span>by {t.creator}</span><span className="tnum">★ {t.rating.toFixed(1)}</span></span></span>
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
function ProfilePage({name, posts, rated, respect, onRate, onRespect, onShare}) {
  const mine = posts.filter(p => p.photographer === name);
  const city = mine[0]?.city || 'On the board';
  return (
    <main className="page">
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/')}><ArrowLeft size={16} /> Back</button>
      <header className="profile-head">
        <Avatar name={name} size={72} />
        <div><h1>{name}</h1><p>{city} · {mine.length} frame{mine.length === 1 ? '' : 's'} on the board · recreated {mine.reduce((a, p) => a + p.recreated, 0)}×</p></div>
        <button className="btn mint" onClick={() => go('/create')}>Challenge them</button>
      </header>
      {mine.length
        ? <div className="feed profile-feed">{mine.map(p => (
            <PostCard key={p.id} post={p} rated={rated[p.id]} respect={respect[p.id]} onRate={onRate} onRespect={onRespect} onShare={onShare} />))}</div>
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
    ['Release to judge blind', 'No names, no scores. Your release is the verdict.'],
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
      <div className="trailer-head"><h2>16 seconds. The whole loop.</h2>
        <button className="btn ghost" onClick={() => setPlaying(p => !p)} aria-pressed={playing}>{playing ? 'Pause' : 'Play'} reel</button></div>
      <div className="trailer-stage">
        <Seam key={post.id + i} before={post.before} after={post.after} title={post.title} className="trailer-seam" />
        <div className="trailer-cap" key={i}><strong>{scenes[i][0]}</strong><span>{scenes[i][1]}</span></div>
        <div className="trailer-progress" aria-hidden="true">
          {scenes.map((_, d) => <span key={d} className={d === i ? 'on' : d < i ? 'done' : ''} />)}
        </div>
      </div>
      <div className="trailer-cta">
        <button className="btn mint" onClick={() => go('/create')}>Try it on your shoot</button>
        <button className="btn ghost" onClick={() => go('/case-study')}>Read the case study</button>
      </div>
    </section>
  );
}

/* ---------- Walkthrough: coach marks, never a gate ---------- */
const WALK_STEPS = [
  ['.hero-seam', 'Drag the seam', 'Raw on the left, edited on the right. Light spills from the seam as it moves — that is the Exposure Bloom.'],
  ['.frame-seam', 'Release to judge blind', 'Names and scores stay hidden until you let go. Where you release is your verdict.'],
  ['.frame-actions .act.primary', 'Recreate what beats you', 'One tap preloads the exact tool that made the frame, credited to photographer and creator.'],
  ['.settle-chip', 'Hold a board', 'City by category arenas settle at 7 PM. A newcomer can take one tonight.'],
  ['.hero-upload', 'Try a tool', 'Drop brackets, see the finished frame, publish straight to a board. First five free.']
];
function Walkthrough({open, onClose}) {
  const [step, setStep] = useState(0); const [rect, setRect] = useState(null);
  useEffect(() => { if (open) setStep(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = document.querySelector(WALK_STEPS[step][0]);
      if (!el) { setRect(null); return; }
      el.scrollIntoView({block: 'center', behavior: reduced() ? 'auto' : 'smooth'});
      setTimeout(() => { const r = el.getBoundingClientRect();
        setRect({top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16}); }, reduced() ? 0 : 420);
    };
    place(); addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [open, step]);
  if (!open) return null;
  const last = step === WALK_STEPS.length - 1;
  return (
    <div className="walk" role="dialog" aria-modal="false" aria-label="Walkthrough">
      {rect && <div className="walk-ring" style={rect} aria-hidden="true" />}
      <div className="walk-card">
        <div className="walk-dots">{WALK_STEPS.map((_, d) => <span key={d} className={d <= step ? 'on' : ''} />)}</div>
        <h2>{WALK_STEPS[step][1]}</h2><p>{WALK_STEPS[step][2]}</p>
        <div className="walk-btns">
          <button className="btn ghost" onClick={onClose}>Skip tour</button>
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
  return (
    <main className="page editorial">
      <p className="rail-kicker">Case study · UI/UX bounty</p>
      <h1>A feed photographers can hold.</h1>
      <p className="lede">AutoHDR edits a quarter of US listings and needs a first designer. The brief: tool pages an Instagram click can use in three seconds, and a live feed photographers return to daily, forever. We built The Board.</p>
      <div className="ed-frame"><Seam before={hero.before} after={hero.after} title="Twilight Golden" className="stage-seam" eager /></div>
      <h2>The problem</h2>
      <p>Creative engineers ship tools weekly and market them through influencers. A photographer lands cold, on a phone, mid-scroll. If they cannot tell what to upload — in order, including telling two window shots apart — the loop dies. And a feed of finished work only compounds if posting, judging and recreating feed each other.</p>
      <h2>What the research said</h2>
      <p>We dissected the four ranked entries live. The leader won on completeness and legibility: a guided wrapper, plain headline, room-filter chips, a how-this-was-made post, honest disclosure. His holes: blank photo loading, generic styling, no gamification. The others each had a missing limb — placeholders, no post flow, no hero. So we stole his clarity layer and kept our spikes: orientation without a gate, how-made on every post, more-from, closing tool CTA, disclosure in our voice.</p>
      <h2>The concept</h2>
      <p>City-by-category arenas with a holder who defends nightly. Judging is blind and physical: drag the raw-to-edit seam, release where the edit earns it. Recreate preloads the exact tool and credits photographer and creator, so status compounds on both sides. Scores decay, boards settle at seven, newcomers get judged first.</p>
      <h2>The signature: Exposure Bloom</h2>
      <p>As the seam carries raw into edited, light spills from the seam into the frame. Release and the bloom pulses as the name reveals. One gesture is proof, rating and brand at once — repeatable on hero, feed, tool, publish, and owned by nobody else in the field.</p>
      <h2>Motion, mobile, cuts</h2>
      <p>Studio tokens: one hero motion per screen, interruptible everything, exits faster than enters, transform/opacity/clip-path only. Mobile first at 390px: 46px action pills, opaque bottom nav, near-square crops for landscape frames, blur-up photo loading with zero shift. Cut on purpose: global leaderboard, XP and badge walls, daily streaks, wrapper gates, scroll-jacking, decorative parallax.</p>
      <h2>Next</h2>
      <p>Real judging calibration, creator storefronts, per-arena settle notifications, and the FCP plugin surface sharing the same seam.</p>
      <div className="ed-cta">
        <button className="btn mint big" onClick={() => go('/')}>Judge a frame</button>
        <button className="btn ghost big" onClick={() => go('/handover')}>Engineering handover</button>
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
    ['Data model', 'Post{arena, category, toolId, score, judges, recreated, respect} · Tool{kind, creator, ports/slots, requirements} · Rating is seam position 2-98'],
    ['Tools plug in', 'Catalog entry + ordered input slots + example pair; feed filter, recreate and how-made derive automatically'],
    ['Boards', 'Arena = city × category; score decays hourly; settle 19:00 local; holder = rank 1; tick re-sorts with FLIP'],
    ['Accessibility', '44px+ targets, focus-visible mint ring (keyboard only), reduced-motion dissolves, aria slider/labels, contrast-scrim labels over photos'],
    ['Performance budget', 'Images ~36KB avg WebP + blur-up placeholder, lazy below fold, transform/opacity/clip-path only, JS ~178KB gzip'],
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
      <p>Seam (sweep/drag/peek/rate/Bloom), PostCard, FilterSheet, Standings with FLIP tick, Pricing calculator instrument, Processing scan, Walkthrough coach marks, Trailer reel, Toast/activity, BottomNav. Each state — hover, focus, active, disabled, loading, empty — is designed, not defaulted.</p>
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
      <h2>Judging</h2><p>Names and scores hide until you release the seam. Boards are city by category, settle at 7 PM, and decay so tonight always matters.</p>
      <h2>Recreating</h2><p>Every frame links to the tool that made it, inputs preloaded in order. The photographer and the tool creator both get credited.</p>
      <div className="ed-cta">
        <button className="btn mint big" onClick={() => go('/create')}>Put a frame up</button>
        <button className="btn ghost big" onClick={() => go('/pricing')}>Pricing</button>
      </div>
    </main>
  );
}
function YouPage({posts, rated, respect}) {
  const mine = posts.filter(p => p.id.startsWith('post-you-'));
  return (
    <main className="page">
      <header className="profile-head"><Avatar name="You Shooter" size={72} />
        <div><h1>You</h1><p>Austin, TX · {Object.keys(rated).length} frames judged · {Object.values(respect).filter(Boolean).length} respects given</p></div>
        <button className="btn mint" onClick={() => go('/create')}>Put a frame up</button></header>
      <h2 className="section-h">Your frames</h2>
      {mine.length
        ? <div className="feed profile-feed">{mine.map(p => (
            <PostCard key={p.id} post={p} rated={rated[p.id]} respect={respect[p.id]}
              onRate={() => {}} onRespect={() => {}} onShare={() => {}} />))}</div>
        : <div className="empty"><h2>No frames up yet.</h2><p>First frame today gets judged first. No followers needed.</p>
            <button className="btn mint" onClick={() => go('/create')}>Claim the newcomer slot</button></div>}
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

/* ---------- Shell ---------- */
export default function App() {
  const route = useRoute();
  const [posts, setPosts] = useState(() => [...store.get('published', []), ...POSTS0]);
  const [rated, setRated] = useState(() => store.get('rated', {}));
  const [respect, setRespect] = useState(() => store.get('respect', {}));
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef(0);
  const toast = useCallback(msg => {
    setToastMsg(msg); clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);
  const onRate = useCallback((id, pos) => {
    setRated(prev => {
      if (prev[id] != null) return prev;
      const next = {...prev, [id]: pos}; store.set('rated', next);
      const p = posts.find(x => x.id === id);
      if (p) toast(`Rated. ${p.photographer} · ${p.score.toFixed(2)} — ${p.arena}`);
      return next;
    });
  }, [posts, toast]);
  const onRespect = useCallback(id => {
    setRespect(prev => { const next = {...prev, [id]: !prev[id]}; store.set('respect', next); return next; });
  }, []);
  const onShare = useCallback(async post => {
    const url = location.origin + location.pathname + '#/post/' + post.id + '?shared=1';
    const text = `${post.title} — ${post.arena} on The Board. Recreate it with ${post.toolName}.`;
    try {
      if (navigator.share) await navigator.share({title: 'The Board — AutoHDR', text, url});
      else { await navigator.clipboard.writeText(url); toast('Link copied. Whoever opens it can recreate the frame.'); }
    } catch { toast(url); }
  }, [toast]);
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

  const [activity, setActivity] = useState('');
  const [walk, setWalk] = useState(false);
  const startWalk = useCallback(() => { go('/'); setTimeout(() => setWalk(true), 350); }, []);
  const closeWalk = useCallback(() => { setWalk(false); try { localStorage.setItem('board-walkthrough-done', '1'); } catch {} }, []);
  useEffect(() => {
    let done = false; try { done = localStorage.getItem('board-walkthrough-done') === '1'; } catch {}
    if (done || (location.hash && location.hash !== '#/')) return;
    const id = setTimeout(() => setWalk(true), 1600);
    return () => clearTimeout(id);
  }, []);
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
  useEffect(() => { // live activity moments
    const msgs = ['Maya just took Austin · Twilight', 'A frame was recreated 12× in the last hour',
      'Denver · Interiors settles at 7 PM', 'Newcomer slot: first frame gets judged first'];
    let i = 0, show, hide;
    const cycle = () => {
      if (i >= msgs.length) return;
      setActivity(msgs[i++]);
      hide = setTimeout(() => setActivity(''), 4200);
      show = setTimeout(cycle, 16000);
    };
    show = setTimeout(cycle, 9000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);
  useEffect(() => { // keyboard shortcuts 1-4
    const f = e => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      const map = {'1': '/', '2': '/tools', '3': '/boards', '4': '/create'};
      if (map[e.key]) go(map[e.key]);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  const [path, qs] = route.split('?');
  const query = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  let page, active = 'board';
  if (parts[0] === 'tools') { page = <ToolsPage />; active = 'tools'; }
  else if (parts[0] === 'tool') { page = <ToolPage tool={toolById(parts[1])} posts={posts} onPublish={onPublish} toast={toast} fromPost={query.get('from')} />; active = 'tools'; }
  else if (parts[0] === 'post') {
    const post = posts.find(p => p.id === parts[1]) || posts[0];
    page = <PostPage post={post} posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} shared={query.get('shared')} />;
  }
  else if (parts[0] === 'styles') { page = <StylesPage />; active = 'styles'; }
  else if (parts[0] === 'pricing') { page = <PricingPage />; active = 'pricing'; }
  else if (parts[0] === 'photographer') { page = <ProfilePage name={decodeURIComponent(parts[1] || '')} posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} />; }
  else if (parts[0] === 'boards') { page = <BoardsPage posts={posts} />; active = 'boards'; }
  else if (parts[0] === 'create') { page = <CreatePage toast={toast} />; active = 'create'; }
  else if (parts[0] === 'case-study') { page = <CaseStudyPage />; }
  else if (parts[0] === 'handover') { page = <HandoverPage />; }
  else if (parts[0] === 'train') { page = <TrainPage />; active = 'styles'; }
  else if (parts[0] === 'how') { page = <HowPage />; }
  else if (parts[0] === 'you') { page = <YouPage posts={posts} rated={rated} respect={respect} />; }
  else if (parts[0] === 'search') { page = <SearchPage posts={posts} query={query} />; }
  else page = <BoardPage posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} query={query} />;

  const nav = [['board', '/', Home, 'Board'], ['tools', '/tools', Wand2, 'Tools'], ['boards', '/boards', Trophy, 'Boards'], ['create', '/create', Plus, 'Create']];
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to frames</a>
      <header className="topbar">
        <button className="wordmark" onClick={() => go('/')} aria-label="AutoHDR The Board home">
          AutoHDR<span className="wm-seam" /> <em>The Board</em>
        </button>
        <nav className="topnav" aria-label="Primary">
          {nav.map(([k, href, Icon, label]) => (
            <button key={k} className={active === k ? 'on' : ''} onClick={() => go(href)} aria-current={active === k ? 'page' : undefined}>{label}</button>
          ))}
        </nav>
        <nav className="topnav extra" aria-label="More">
          <button className={active === 'styles' ? 'on' : ''} onClick={() => go('/styles')}>Styles</button>
          <button className={active === 'pricing' ? 'on' : ''} onClick={() => go('/pricing')}>Pricing</button>
        </nav>
        <button className="btn ghost walk-btn" onClick={startWalk}>Walkthrough</button>
        <button className="btn mint top-cta" onClick={() => go('/create')}><Camera size={16} /> Put a frame up</button>
      </header>
      <div id="main">{page}</div>
      <footer className="footer">
        <p><strong>AutoHDR · The Board</strong> — drag the seam, release to rate, recreate what beats you.</p>
        <nav className="footer-links" aria-label="More">
          <button onClick={startWalk}>Walkthrough</button>
          <button onClick={() => go('/how')}>How it works</button>
          <button onClick={() => go('/train')}>Train your style</button>
          <button onClick={() => go('/search')}>Search</button>
          <button onClick={() => go('/you')}>Your board</button>
          <button onClick={() => go('/case-study')}>Case study</button>
          <button onClick={() => go('/handover')}>Handover</button>
          <button onClick={() => go('/pricing')}>Pricing</button>
        </nav>
        <p className="footer-fine">Built for the AutoHDR UI/UX bounty. Frames simulated with the starter kit, edits run in-browser, nothing uploads. Researched the ranked entries, then built the clarity layer and the Bloom on top.</p>
      </footer>
      <Walkthrough open={walk} onClose={closeWalk} />
      <nav className="bottomnav" aria-label="Primary mobile">
        {nav.map(([k, href, Icon, label]) => (
          <button key={k} className={active === k ? 'on' : ''} onClick={() => go(href)} aria-current={active === k ? 'page' : undefined}>
            <Icon size={21} /><span>{label}</span></button>
        ))}
      </nav>
      {celebrate > 0 && <div className="celebrate" key={celebrate} aria-hidden="true">
        <span /><span /><span /><strong>On the board</strong></div>}
      {activity && <div className="activity" role="status"><span className="live-dot" /> {activity}
        <button onClick={() => setActivity('')} aria-label="Dismiss"><X size={14} /></button></div>}
      {toastMsg && <div className="toast" role="status"><Check size={16} /> {toastMsg}</div>}
    </div>
  );
}
