import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Camera, Check, ChevronRight, Clock3, Crown, Flame, Heart, Home, Images, Layers, Play, Plus, Repeat2, Search, Share2, SlidersHorizontal, Sparkles, Timer, Trophy, Upload, Wand2, X} from 'lucide-react';
import data from './data.json';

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
export const go = p => { location.hash = '#' + p; };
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
function Photo({img, alt = '', className = '', eager = false, style}) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(null);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setLoaded(true); }, []);
  if (!img) return <div className={'photo ' + className} style={{background: '#1a2f33', ...style}} aria-label={alt} />;
  return (
    <div className={'photo ' + className} style={{background: img.tone || '#1a2f33', ...style}}>
      {img.ph && <img className="ph" src={img.ph} alt="" aria-hidden="true" style={{opacity: loaded ? 0 : 1}} />}
      <img ref={ref} className="sharp" src={img.src} alt={alt} width={img.w} height={img.h}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async"
        onLoad={() => setLoaded(true)} style={{opacity: loaded ? 1 : 0}} />
    </div>
  );
}

/* ---------- The Seam: sweep / drag / peek / rate ---------- */
function Seam({before, after, title, rateable = false, onRate, initial = 50, eager = false, children, className = ''}) {
  const [pos, setPos] = useState(initial);
  const [peek, setPeek] = useState(false);
  const [active, setActive] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const box = useRef(null), drag = useRef(null), swept = useRef(false), raf = useRef(0);
  const posRef = useRef(initial); posRef.current = pos;

  const animateTo = useCallback((from, to, dur, ease, done) => {
    cancelAnimationFrame(raf.current); const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / dur); setPos(from + (to - from) * ease(k));
      if (k < 1) raf.current = requestAnimationFrame(step); else done && done(); };
    raf.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const el = box.current; if (!el || reduced()) return;
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting && !swept.current) {
        swept.current = true; setSweeping(true);
        const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        animateTo(12, 88, 1100, ease, () => animateTo(88, initial, 460, k => 1 - Math.pow(1 - k, 3), () => setSweeping(false)));
      }
    }, {threshold: .45});
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(raf.current); };
  }, [animateTo, initial]);

  const pct = e => { const r = box.current.getBoundingClientRect(); return Math.max(2, Math.min(98, (e.clientX - r.left) / r.width * 100)); };
  const down = e => {
    cancelAnimationFrame(raf.current); setSweeping(false);
    drag.current = {x: e.clientX, y: e.clientY, moved: false, id: e.pointerId};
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
    if (d.moved && rateable && onRate) { navigator.vibrate?.(8); onRate(posRef.current); }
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
    <div ref={box} className={'seam ' + className + (active ? ' active' : '') + (sweeping ? ' sweeping' : '')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="slider" tabIndex={0} aria-label={(title || 'Before and after') + ' — drag to compare' + (rateable ? ', release to rate' : '')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} onKeyDown={key}>
      <Photo img={after} alt={title ? title + ', edited' : 'Edited photo'} className="seam-img" eager={eager} />
      <div className="seam-raw" style={{clipPath: `inset(0 ${100 - shown}% 0 0)`}}>
        <Photo img={before || after} alt="" className={'seam-img' + (before ? '' : ' raw-look')} eager={eager} />
      </div>
      <div className="seam-band" style={{left: shown + '%'}} aria-hidden="true"><span>0101010101</span></div>
      <div className="seam-line" style={{left: shown + '%'}} aria-hidden="true">
        <div className="seam-handle"><ChevronRight size={15} className="flip" /><ChevronRight size={15} /></div>
      </div>
      <span className="seam-tag left" style={{opacity: shown > 16 ? 1 : 0}}>RAW</span>
      <span className="seam-tag right" style={{opacity: shown < 84 ? 1 : 0}}>EDITED</span>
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
function Count({value, decimals = 0}) {
  const [v, setV] = useState(value); const prev = useRef(value);
  useEffect(() => {
    if (reduced() || prev.current === value) { setV(value); prev.current = value; return; }
    const from = prev.current, t0 = performance.now(); let raf;
    const step = t => { const k = Math.min(1, (t - t0) / 520); setV(from + (value - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); prev.current = value; return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tnum">{v.toFixed(decimals)}</span>;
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
          <Avatar name={post.photographer} />
          <span className={'who-text' + (revealed ? '' : ' blind')}>
            <strong>{revealed ? post.photographer : 'Judge blind first'}</strong>
            <small>{revealed ? post.city + ' · ' + post.title : 'Drag the seam. Release to rate.'}</small>
          </span>
        </button>
        <div className={'score' + (revealed ? ' revealed' : '')} aria-label={revealed ? 'Score ' + post.score : 'Score hidden until you rate'}>
          <strong>{revealed ? <Count value={post.score} decimals={2} /> : '?.??'}</strong>
          <small>{revealed ? post.judges + ' judges' : 'blind'}</small>
        </div>
      </div>
      <div className="frame-actions">
        <button className={'act' + (respect ? ' on' : '')} onClick={() => onRespect(post.id)} aria-pressed={!!respect}>
          <Heart size={17} fill={respect ? 'currentColor' : 'none'} /> Respect <Count value={post.respect + (respect ? 1 : 0)} />
        </button>
        <button className="act" onClick={() => go('/post/' + post.id)}><Images size={17} /> Open</button>
        <button className="act" onClick={() => onShare(post)}><Share2 size={17} /> Share</button>
        <button className="act primary" onClick={() => go('/tool/' + tool.id + '?from=' + post.id)}>
          <Repeat2 size={17} /> Recreate · {tool.title}
        </button>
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
            <strong className="tnum">{rated[p.id] != null ? p.score.toFixed(2) : '?.??'}</strong>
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
  const [sort, setSort] = useState('board');
  const [toolFilter, setToolFilter] = useState(query.get('tool') || '');
  useEffect(() => { setToolFilter(query.get('tool') || ''); }, [query]);
  const list = useMemo(() => {
    let l = posts.filter(p => (arena === 'All boards' || p.arena === arena) && (!toolFilter || p.toolId === toolFilter));
    if (sort === 'new') l = [...l].sort((a, b) => a.hoursAgo - b.hoursAgo);
    else if (sort === 'recreated') l = [...l].sort((a, b) => b.recreated - a.recreated);
    else if (sort === 'top') l = [...l].sort((a, b) => b.score - a.score);
    return l;
  }, [posts, arena, sort, toolFilter]);
  const cd = useCountdown();
  return (
    <main className="page board-page">
      <header className="board-head">
        <div>
          <h1>Hold the board.</h1>
          <p>Real frames, judged blind. Drag the seam from raw to edit — where you release is your verdict.</p>
        </div>
        <div className="settle-chip"><span className="live-dot" /> Settles 7 PM · <strong className="tnum">{cd}</strong></div>
      </header>
      {toolFilter && (
        <div className="filter-note">Showing frames made with <strong>{toolById(toolFilter).title}</strong>
          <button onClick={() => go('/')} aria-label="Clear tool filter"><X size={15} /></button></div>
      )}
      <div className="chip-row" role="tablist" aria-label="Boards">
        {arenas.slice(0, 9).map(a => (
          <button key={a} role="tab" aria-selected={arena === a} className={'chip' + (arena === a ? ' on' : '')} onClick={() => setArena(a)}>{a}</button>
        ))}
      </div>
      <div className="sort-row">
        <SlidersHorizontal size={15} />
        {[['board', 'Board order'], ['top', 'Top rated'], ['new', 'Freshest'], ['recreated', 'Most recreated']].map(([k, label]) => (
          <button key={k} className={'sort' + (sort === k ? ' on' : '')} onClick={() => setSort(k)}>{label}</button>
        ))}
        <span className="sort-count tnum">{list.length} frames</span>
      </div>
      <div className="board-grid">
        <div className="feed">
          {list.map((p, i) => <PostCard key={p.id} post={p} eager={i === 0} rated={rated[p.id]} respect={respect[p.id]}
            onRate={onRate} onRespect={onRespect} onShare={onShare} />)}
          {!list.length && <div className="empty"><h2>No frames on this board yet.</h2><p>First holder takes it. That's the point.</p>
            <button className="btn mint" onClick={() => go('/create')}>Put the first frame up</button></div>}
        </div>
        <Rail posts={posts} rated={rated} />
      </div>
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
function ToolsPage() {
  const [kind, setKind] = useState('Photo Models');
  const [q, setQ] = useState('');
  const list = TOOLS.filter(t => t.kind === kind && (t.title + t.summary + t.creator).toLowerCase().includes(q.toLowerCase()));
  return (
    <main className="page">
      <header className="page-head">
        <h1>Tools worth stealing.</h1>
        <p>Every tool shows what went in, what came out, and exactly what to upload — before you spend a credit.</p>
      </header>
      <div className="chip-row">
        {KINDS.map(k => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{k} <span className="tnum">{TOOLS.filter(t => t.kind === k).length}</span></button>)}
      </div>
      <p className="kind-blurb">{KIND_BLURB[kind]}</p>
      <label className="search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={'Search ' + kind.toLowerCase() + '…'} aria-label="Search tools" /></label>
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
  useEffect(() => {
    const id = setInterval(() => setI(v => v + 1), 920);
    const end = setTimeout(onDone, 920 * words.length + 350);
    return () => { clearInterval(id); clearTimeout(end); };
  }, [words, onDone]);
  return (
    <div className="processing" role="status" aria-live="polite">
      <div className="proc-seam" />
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
            {tool.requirements.length > 1 && <ul className="req-list">{tool.requirements.slice(0, 4).map((r, i) => <li key={i}>{r}</li>)}</ul>}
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
            <small>Simulated edit in this concept — nothing uploads anywhere.</small>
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
function PostPage({post, posts, rated, respect, onRate, onRespect, onShare}) {
  const tool = toolById(post.toolId);
  const more = posts.filter(p => p.id !== post.id && (p.photographer === post.photographer || p.toolId === post.toolId)).slice(0, 4);
  const trail = posts.filter(p => p.toolId === post.toolId && p.id !== post.id).slice(0, 4);
  return (
    <main className="page post-page">
      <button className="back" onClick={() => history.length > 1 ? history.back() : go('/')}><ArrowLeft size={16} /> The Board</button>
      <div className="post-layout">
        <section>
          <Seam before={post.before} after={post.after} title={post.title} rateable className="post-seam" eager
            initial={rated[post.id] ?? 50} onRate={p => onRate(post.id, Math.round(p))} />
          <p className="drag-hint">Drag to judge · release to rate · hold to hold the raw</p>
        </section>
        <aside className="post-side">
          <span className="glass-pill dark"><Crown size={13} /> {post.arena}</span>
          <h1>{post.title}</h1>
          <div className="post-who"><Avatar name={post.photographer} size={40} />
            <div><strong>{rated[post.id] != null ? post.photographer : 'Judge blind first'}</strong>
              <small>{rated[post.id] != null ? post.city : 'Name reveals after your verdict'}</small></div>
            <div className="score big"><strong>{rated[post.id] != null ? <Count value={post.score} decimals={2} /> : '?.??'}</strong><small>{post.judges} judges</small></div>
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
  const rows = useMemo(() => {
    const base = posts.filter(p => p.arena === arena);
    const pool = base.length >= 4 ? base : [...base, ...posts.filter(p => p.arena !== arena).slice(0, 6 - base.length)];
    return pool.map((p, i) => ({...p, live: p.score + Math.sin(tick * 1.7 + i * 2.3) * .04}))
      .sort((a, b) => b.live - a.live).slice(0, 6);
  }, [posts, arena, tick]);
  const youAt = 3;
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
            <button className="btn ghost" onClick={() => setTick(t => t + 1)}><Flame size={15} /> Simulate a judging tick</button>
          </div>
          {rows.map((p, i) => (
            <React.Fragment key={p.id}>
              {i === youAt && (
                <div className="stand-row you">
                  <span className="rank tnum">{i + 1}</span><Avatar name="You Shooter" />
                  <span className="rail-row-text"><strong>You</strong><small>Two frames above you. Both beatable tonight.</small></span>
                  <span className="delta">▲ chasing</span><strong className="tnum">4.71</strong>
                </div>)}
              <button className={'stand-row' + (i === 0 ? ' holder' : '')} style={{animationDelay: (i * 45) + 'ms'}} onClick={() => go('/post/' + p.id)}>
                <span className="rank tnum">{i === 0 ? <Crown size={18} /> : i + 1 + (i >= youAt ? 1 : 0)}</span>
                <span className="mini-thumb"><Photo img={p.after} alt="" /></span>
                <span className="rail-row-text"><strong>{p.photographer}</strong>
                  <small>{p.title} · {p.toolName} · recreated {p.recreated}×</small></span>
                {i === 0 && <span className="holder-tag">Holder · defends tonight</span>}
                <strong className="tnum"><Count value={p.live} decimals={2} /></strong>
              </button>
            </React.Fragment>
          ))}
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
      <p className="create-note">Publishing is simulated in this concept. Your frame joins the board, gets judged blind, and can hold {shoot[0].toLowerCase()} tonight.</p>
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
    const url = location.origin + location.pathname + '#/post/' + post.id;
    const text = `${post.title} — ${post.arena} on The Board. Recreate it with ${post.toolName}.`;
    try {
      if (navigator.share) await navigator.share({title: 'The Board — AutoHDR', text, url});
      else { await navigator.clipboard.writeText(url); toast('Link copied. Whoever opens it can recreate the frame.'); }
    } catch {}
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
    navigator.vibrate?.([6, 40, 6]);
  }, []);

  const [path, qs] = route.split('?');
  const query = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  let page, active = 'board';
  if (parts[0] === 'tools') { page = <ToolsPage />; active = 'tools'; }
  else if (parts[0] === 'tool') { page = <ToolPage tool={toolById(parts[1])} posts={posts} onPublish={onPublish} toast={toast} fromPost={query.get('from')} />; active = 'tools'; }
  else if (parts[0] === 'post') {
    const post = posts.find(p => p.id === parts[1]) || posts[0];
    page = <PostPage post={post} posts={posts} rated={rated} respect={respect} onRate={onRate} onRespect={onRespect} onShare={onShare} />;
  }
  else if (parts[0] === 'boards') { page = <BoardsPage posts={posts} />; active = 'boards'; }
  else if (parts[0] === 'create') { page = <CreatePage toast={toast} />; active = 'create'; }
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
        <button className="btn mint top-cta" onClick={() => go('/create')}><Camera size={16} /> Put a frame up</button>
      </header>
      <div id="main">{page}</div>
      <footer className="footer">
        <p><strong>AutoHDR · The Board</strong>, a concept for the UI/UX bounty. Frames simulated with the starter kit; nothing uploads, no account needed.</p>
        <p>Drag the seam. Release to rate. Recreate what beats you.</p>
      </footer>
      <nav className="bottomnav" aria-label="Primary mobile">
        {nav.map(([k, href, Icon, label]) => (
          <button key={k} className={active === k ? 'on' : ''} onClick={() => go(href)} aria-current={active === k ? 'page' : undefined}>
            <Icon size={21} /><span>{label}</span></button>
        ))}
      </nav>
      {toastMsg && <div className="toast" role="status"><Check size={16} /> {toastMsg}</div>}
    </div>
  );
}
