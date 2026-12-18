/* iPhone test driver: injected only by the CI server, never part of MUNJIZ itself */
(function(){
  const P = new URLSearchParams(location.search), RUN = P.get('run') || 'run';
  if (!P.get('run')) return;
  if (P.has('novideo')) HTMLMediaElement.prototype.play = function(){ return Promise.reject(new DOMException('blocked','NotAllowedError')); };
  const post = (path, name, body) => fetch(`/__${path}?run=${encodeURIComponent(RUN)}&name=${encodeURIComponent(name||'')}`, {method:'POST', body: typeof body==='string'?body:JSON.stringify(body||{})});
  const errs = [];
  addEventListener('error', e => errs.push(String(e.message)));
  addEventListener('unhandledrejection', e => errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const vis = el => el && el.offsetParent !== null;
  let n = 0, fails = [];
  function check(label, ok, info){ if (!ok) fails.push(label + (info!==undefined ? ' → ' + info : '')); }
  function layout(){
    const w = innerWidth, sw = document.documentElement.scrollWidth;
    check('no sideways scroll', sw <= w + 1, `${sw} > ${w}`);
  }
  async function shot(name){ layout(); await sleep(700); await post('step', String(++n).padStart(2,'0') + '-' + name); }
  const credits = () => +$('#creditVal').textContent;
  function type(t){ const p = $('#prompt'); p.value = t; p.dispatchEvent(new Event('input', {bubbles:true})); }
  async function waitPhase(cls, ms=6000){ const t = Date.now(); while (!document.body.classList.contains(cls) && Date.now()-t < ms) await sleep(150); return document.body.classList.contains(cls); }
  async function main(){
    await sleep(2500);
    const orb = $('.orb'), v = orb && orb.querySelector('video');
    const orbState = orb.classList.contains('no-video') ? 'still image (no-video)' : (v && !v.paused ? 'video playing' : 'video paused');
    if (P.has('novideo')) check('orb falls back to still image when video is blocked', orb.classList.contains('no-video'), orbState);
    else check('orb video plays', orbState === 'video playing', orbState);
    await post('log', 'start', {ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, theme: document.documentElement.dataset.theme, orb: orbState});
    await shot('home');
    if (P.has('novideo')) return finish();

    const c0 = credits();
    $('[data-reply]').click(); await sleep(500);
    check('reply cost shows 2 points', /نقطتان/.test($('#costText').textContent), $('#costText').textContent);
    $('#cmd').scrollIntoView({block:'center'}); await shot('reply-attached');
    $('#goBtn').click(); await sleep(600); window.scrollTo(0,0); await shot('drafting');
    check('reply finished', await waitPhase('s-review'));
    check('reply costs 2 points', credits() === c0 - 2, `${c0} → ${credits()}`);
    window.scrollTo(0,0); await shot('reply-review');
    const inf = $('#letterBody .inf'); if (inf){ inf.scrollIntoView({block:'center'}); inf.click(); await shot('inferred-tip'); }

    $('#signBtn').click(); await sleep(600); await shot('approve-dialog');
    $('#approveBtn').click(); await sleep(900);
    check('approved', document.body.classList.contains('signed'));
    $('#preview').scrollIntoView({block:'start'}); await shot('approved');

    $('#newBtn').click(); await sleep(500);
    type('اكتب خطابًا لشركة المقاولات نطلب فيه تمديد مدة التنفيذ أسبوعين بسبب تأخر التوريد');
    const c1 = credits(); $('#cmd').requestSubmit(); $('#prompt').blur();
    check('letter finished', await waitPhase('s-review'));
    check('letter costs 1 point', credits() === c1 - 1, `${c1} → ${credits()}`);
    window.scrollTo(0,0); await shot('letter');
    const c2 = credits(); type('خلّيه أقصر'); $('#cmd').requestSubmit();
    await sleep(400); check('edit finished', await waitPhase('s-review'));
    check('first edit is free', credits() === c2, `${c2} → ${credits()}`);
    $('#cmd').scrollIntoView({block:'center'}); await shot('free-edit');

    const lockTab = [...document.querySelectorAll('[data-locked]')].find(vis);
    lockTab.click(); await sleep(600); await shot('upgrade-sheet');
    $('#upgrade [data-close]').click(); await sleep(400);

    const nav = name => [...document.querySelectorAll(`[data-nav="${name}"]`)].find(vis);
    nav('docs').click(); await sleep(700); window.scrollTo(0,0); await shot('docs');
    nav('brand').click(); await sleep(700); window.scrollTo(0,0); await shot('brand');
    nav('home').click(); await sleep(500);
    $('#themeBtn').click(); await sleep(1500); window.scrollTo(0,0);
    const o2 = $('.orb'), v2 = o2.querySelector('video');
    check('orb still alive after theme switch', o2.classList.contains('no-video') || (v2 && !v2.paused));
    await shot('theme-' + document.documentElement.dataset.theme);
    $('#prompt').focus(); await sleep(900); await shot('keyboard');
    return finish();
  }
  async function finish(){
    if (errs.length) fails.push('JS errors: ' + errs.join(' | '));
    await post('done', 'done', {fails, ok: fails.length === 0});
  }
  addEventListener('load', () => main().catch(e => { fails.push('driver crashed: ' + e.message); finish(); }));
})();
