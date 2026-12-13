(() => {
  'use strict';

  const words = window.portfolioEnglish;
  const requested = new URL(location.href).searchParams.get('lang');
  let language = 'zh';
  try {
    if (localStorage.getItem('oblique.language') === 'en') language = 'en';
  } catch {}
  if (requested === 'en' || requested === 'zh') language = requested;
  const choose = (zh, en) => language === 'en' ? en : zh;
  const label = key => choose(key, words[key] || key);

  // Bind the original text nodes once. Switching languages preserves open
  // details, keyboard focus and the zoom level of each image.
  function bindLanguage(scope) {
    const updates = [];
    const nodes = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      if (node.parentElement.matches('script,style,[translate=no]')) continue;
      const original = node.data;
      const key = original.trim();
      if (!Object.hasOwn(words, key)) continue;
      const english = original.replace(key, () => words[key]);
      updates.push(() => { node.data = choose(original, english); });
    }
    for (const el of scope.querySelectorAll('[alt],[aria-label],meta[name="description"]')) {
      for (const attr of ['alt','aria-label','content']) {
        const original = el.getAttribute(attr);
        if (Object.hasOwn(words,original)) {
          updates.push(() => el.setAttribute(attr,label(original)));
        }
      }
    }
    // The English quartile can have a different data year and source.
    // Scope the year change to the ranking so publication and IF years stay intact.
    for (const year of scope.querySelectorAll('[data-en-year]')) {
      const original = year.textContent;
      updates.push(() => { year.textContent = choose(original, year.dataset.enYear); });
    }
    for (const link of scope.querySelectorAll('a[data-en-href]')) {
      const original = link.getAttribute('href');
      updates.push(() => link.setAttribute('href', choose(original, link.dataset.enHref)));
    }
    return () => updates.forEach(update => update());
  }
  const renderPage = bindLanguage(document);
  let renderDetail = null;

  const palettes = { verm:'#9c2e1c', cobalt:'#193889', carbon:'#101113' };
  const inkTool = document.querySelector('.ink-tool');
  const inkToggle = inkTool.querySelector('.ink-toggle');
  const inkMenu = document.getElementById('inks');
  const inkChoices = [...inkMenu.querySelectorAll('[data-color]')];
  const inkStorageKey = 'oblique.ink.glass';

  function applyInk(key) {
    const color = palettes[key];
    document.documentElement.dataset.ink = key;
    document.documentElement.style.setProperty('--ink', color);
    document.querySelector('meta[name="theme-color"]').content = color;
    inkChoices.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.color === key)));
  }

  try {
    const savedInk = localStorage.getItem(inkStorageKey);
    if (Object.hasOwn(palettes, savedInk)) applyInk(savedInk);
  } catch {
    // The ink picker still works when the browser blocks local storage.
  }

  // One reversible transition keeps the menu attached to its button even
  // when a second tap arrives partway through opening or closing.
  let menuMotion=null;
  const menuOpen=()=>inkToggle.getAttribute('aria-expanded')==='true';
  function markChoice(item) {
    if (!item || inkMenu.hidden) return;
    inkMenu.style.setProperty('--choice-y',item.offsetTop+'px');
    inkMenu.style.setProperty('--choice-height',item.offsetHeight+'px');
  }
  const chosen=()=>inkMenu.querySelector('[aria-pressed="true"]');
  function setInkMenu(open, focus=false) {
    if (open===menuOpen()) return;
    inkToggle.setAttribute('aria-expanded',String(open));
    if (open) inkMenu.hidden=false;
    if (!open && focus) inkToggle.focus({preventScroll:true});
    inkMenu.inert=!open;
    markChoice(chosen());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !inkMenu.animate) {
      menuMotion?.cancel(); menuMotion=null; inkMenu.hidden=!open;
    } else {
      if (!menuMotion) {
        menuMotion=inkMenu.animate([
          {opacity:0,transform:'translateY(-13px) scale(.88)',clipPath:'inset(0 0 78% 60% round 32px)'},
          {opacity:1,offset:.58},
          {opacity:1,transform:'none',clipPath:'inset(0 round 28px)'}
        ],{duration:285,easing:'cubic-bezier(.22,.74,.22,1)'});
        menuMotion.onfinish=()=>{
          inkMenu.hidden=!menuOpen();
          if (inkMenu.hidden) { menuMotion.cancel(); menuMotion=null; }
        };
      }
      menuMotion.playbackRate=open ? 1 : -1.55;
      menuMotion.play();
    }
    if (open && focus) chosen().focus({preventScroll:true});
  }
  inkToggle.addEventListener('click',()=>setInkMenu(!menuOpen(),true));
  inkMenu.addEventListener('pointerover',e=>markChoice(e.target.closest('button[data-color]') || chosen()));
  inkMenu.addEventListener('pointerleave',()=>markChoice(chosen()));
  inkMenu.addEventListener('focusin',e=>markChoice(e.target.closest('button[data-color]') || chosen()));
  inkChoices.forEach(choice=>choice.addEventListener('click',()=>{
    const key=choice.dataset.color;
    applyInk(key);
    try {localStorage.setItem(inkStorageKey,key);} catch {}
    setInkMenu(false,true);
  }));
  document.addEventListener('pointerdown',e=>{
    if (!inkTool.contains(e.target)) setInkMenu(false);
  });
  inkTool.addEventListener('focusout',e=>{
    if (!inkTool.contains(e.relatedTarget)) setInkMenu(false);
  });
  inkTool.addEventListener('keydown',e=>{
    if (!menuOpen()) return;
    if (e.key==='Escape') { e.preventDefault(); setInkMenu(false,true); }
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      const items=[...inkMenu.querySelectorAll('button:not([hidden])')];
      const i=items.indexOf(document.activeElement);
      items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
    }
  });

  const root = document.documentElement;
  const poster = document.querySelector('.poster');
  const scrollCue = poster.querySelector('.scroll-cue');
  const frame = document.querySelector('.sculpture-frame');
  const stage = document.querySelector('.sculpture-stage');
  const phoneScreen = matchMedia('(max-width:700px)');
  const spinToggle = inkMenu.querySelector('.spin-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowScreen = matchMedia('(max-width:700px), (max-width:950px) and (orientation:portrait)');
  const navigation = [...document.querySelectorAll('.masthead nav a')];
  const rail = document.querySelector('.masthead nav');
  const capsule = document.createElement('span');
  capsule.className = 'nav-lens';
  capsule.setAttribute('aria-hidden','true');
  const glint = document.createElement('i');
  capsule.append(glint);
  rail.prepend(capsule);

  // Long English labels need a vertical layout on phones. There is only
  // one set of real links, so keyboard order, deep links and history agree.
  const sectionToggle=document.querySelector('.section-toggle');
  const sectionCaption=sectionToggle.querySelector('span');
  const compactWidth=matchMedia('(max-width:619px)');
  const compactNav=()=>compactWidth.matches && root.lang==='en';
  const sectionsOpen=()=>sectionToggle.getAttribute('aria-expanded')==='true';
  function updateSectionTitle(chapter) {
    sectionCaption.textContent=navigation[chapter-1]?.textContent.trim() || 'Menu';
  }
  function setSections(open,restore=false) {
    sectionToggle.setAttribute('aria-expanded',String(open));
    if (open) setInkMenu(false);
    if (restore) sectionToggle.focus({preventScroll:true});
  }
  sectionToggle.addEventListener('click',()=>setSections(!sectionsOpen()));
  sectionToggle.addEventListener('keydown',e=>{
    if (e.key!=='ArrowDown' && e.key!=='ArrowUp') return;
    e.preventDefault();
    setSections(true);
    navigation[e.key==='ArrowDown'?0:navigation.length-1].focus();
  });
  rail.addEventListener('click',e=>{
    if (sectionsOpen() && e.target.closest('a')) setSections(false);
  });
  rail.addEventListener('keydown',e=>{
    if (!sectionsOpen() || !['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const i=navigation.indexOf(document.activeElement), count=navigation.length;
    const dest=e.key==='Home'?0:e.key==='End'?count-1:(i+(e.key==='ArrowUp'?-1:1)+count)%count;
    navigation[dest].focus();
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && sectionsOpen()) { e.preventDefault(); setSections(false,true); }
  });
  function dismissSections(e) {
    if (sectionsOpen() && !rail.contains(e.target) && !sectionToggle.contains(e.target)) setSections(false);
  }
  document.addEventListener('pointerdown',dismissSections);
  document.addEventListener('focusin',dismissSections);
  compactWidth.addEventListener('change',()=>{
    setSections(false);
    clearHover();
    if (compactNav()) updateSectionTitle(currentChapter);
    measureRail();
  });


  // Measure only on layout changes. During a gesture only the lens and its
  // reflection move. Labels, hit areas and the refracting backdrop stay still.
  let slots = [], origin = 0, baseWidth = 1, railWidth = 0;
  let tracking = null, hover = null, destination = null;
  let settleTimer, scrollTimer, fadeTimer, suppressTap = false;
  const bound = (x,a,b) => Math.max(a,Math.min(b,x));
  const at = link => slots.find(s => s.link === link);
  const nearest = x => slots.reduce((a,b) => Math.abs(x-a.x) < Math.abs(x-b.x) ? a : b);
  function measureRail() {
    if (compactNav()) {
      cancelAnimationFrame(frameId);
      slots=[]; frameId=0; shown=false; tracking=null;
      capsule.classList.remove('visible');
      rail.classList.remove('held');
      return;
    }
    const rect = rail.getBoundingClientRect();
    origin = rect.left + rail.clientLeft;
    railWidth = rail.clientWidth;
    slots = navigation.map(link => {
      const box = link.getBoundingClientRect();
      return {link, x:box.left-origin+box.width/2, w:box.width};
    });
    baseWidth = Math.max(1,slots.reduce((n,s)=>n+s.w,0)/slots.length);
    capsule.style.width = baseWidth+'px';
    placeLens();
  }

  // Interpolate unequal widths in English. Mouse hover is attracted gently
  // to each centre, while a held pointer can move freely between centres.
  function sample(x, held) {
    const first=slots[0], last=slots[slots.length-1];
    if (x<=first.x || x>=last.x) {
      const edge=x<=first.x ? first : last;
      return {x:edge.x+(held ? 3*Math.tanh((x-edge.x)/24) : 0),w:edge.w};
    }
    const i=slots.findIndex(s=>s.x>=x), a=slots[i-1], b=slots[i];
    const t=(x-a.x)/(b.x-a.x), smooth=t*t*(3-2*t);
    const u=held ? t : .26*t+.74*smooth;
    return {x:a.x+(b.x-a.x)*u,w:a.w+(b.w-a.w)*smooth};
  }

  // Exact critically damped spring step. Retargeting preserves velocity,
  // including when the pointer reverses between two display frames.
  const axis = () => ({value:0,velocity:0});
  const position=axis(), breadth=axis(), lift=axis(), stretch=axis(), light=axis();
  let target=null, frameId=0, previous=0, shown=false;
  function spring(s,goal,rate,dt,snap=false) {
    const d=s.value-goal, c=s.velocity+rate*d, decay=Math.exp(-rate*dt);
    s.value=goal+(d+c*dt)*decay;
    s.velocity=(s.velocity-rate*c*dt)*decay;
    if (snap || Math.abs(s.value-goal)+Math.abs(s.velocity)/rate<.0007) {
      s.value=goal; s.velocity=0; return false;
    }
    return true;
  }
  function animateLens(now, snap=false) {
    frameId=0;
    const dt=Math.max(0,Math.min(.08,(now-previous)/1000));
    previous=now;
    const held=!!tracking, free=tracking?.dragged || hover?.moving;
    const rate=free ? (held ? 108 : 71) : 30;
    let moving=spring(position,target.x,rate,dt,snap);
    moving=spring(breadth,target.w,rate,dt,snap)||moving;
    moving=spring(lift,held ? 1 : 0,held ? 38 : 24,dt,snap)||moving;
    const speed=Math.tanh(position.velocity/(baseWidth*15));
    moving=spring(stretch,Math.abs(speed),35,dt,snap)||moving;
    const shine=bound(.58*speed+.42*(2*position.value/railWidth-1),-1,1);
    moving=spring(light,shine,24,dt,snap)||moving;
    const width=breadth.value*(1+.115*stretch.value+.034*lift.value);
    const x=bound(position.value-width/2,1,railWidth-width-1);
    const sy=1+.13*lift.value-.055*stretch.value;
    capsule.style.transform='translate3d('+x+'px,0,0) scale('+(width/baseWidth)+','+sy+')';
    glint.style.transform='translate3d('+(light.value*34)+'%,0,0)';
    if (moving) frameId=requestAnimationFrame(animateLens);
  }
  function placeLens() {
    if (!slots.length) return;
    const focused=rail.querySelector('a:focus-visible');
    const next=tracking?.point || hover?.point || at(destination) || at(focused) || at(rail.querySelector('[aria-current]'));
    capsule.classList.toggle('visible',!!next);
    if (!next) {
      // Keep the last transform during the fade, including on the cover.
      clearTimeout(fadeTimer);
      fadeTimer=setTimeout(()=>{shown=false;},160);
      return;
    }
    clearTimeout(fadeTimer);
    target=next;
    if (!shown || reducedMotion.matches) {
      cancelAnimationFrame(frameId);
      animateLens(performance.now(),true);
    } else if (!frameId) {
      previous=performance.now();
      frameId=requestAnimationFrame(animateLens);
    }
    shown=true;
  }
  function clearHover() {
    clearTimeout(settleTimer);
    hover=null;
  }
  function releaseDestination() {
    clearTimeout(scrollTimer);
    destination=null;
    placeLens();
  }
  // Keep the chosen tab through an anchor scroll. Intermediate sections still
  // update aria-current, but never pull the moving lens back across the rail.
  function holdDestination(link) {
    clearHover();
    clearTimeout(scrollTimer);
    destination=link;
    // Only a fallback for an unreachable fragment. Slow frames and delayed
    // scroll events must not be interpreted as arrival.
    if (link) scrollTimer=setTimeout(releaseDestination,4000);
    placeLens();
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    holdDestination(navigation.find(a=>a.hash===link.hash) || null);
  });
  function interruptNavigation() {
    clearHover();
    releaseDestination();
  }
  window.addEventListener('wheel',interruptNavigation,{passive:true});
  // Browsers also fire popstate for native same-document anchor clicks.
  // Only a different history target should interrupt the chosen destination.
  window.addEventListener('popstate',()=>{
    if (!destination || location.hash!==destination.hash) interruptNavigation();
  });
  document.addEventListener('pointerdown',e=>{
    if (!rail.contains(e.target)) interruptNavigation();
  },true);
  document.addEventListener('keydown',e=>{
    if (['Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(e.key)) interruptNavigation();
  });
  rail.addEventListener('focusin',placeLens);
  rail.addEventListener('focusout',()=>requestAnimationFrame(placeLens));
  rail.addEventListener('pointerleave',()=>{clearHover();placeLens();});
  rail.addEventListener('dragstart',e=>e.preventDefault());
  rail.addEventListener('pointerdown',e=>{
    if (compactNav()) return;
    const link=e.target.closest('a');
    if (!link || !e.isPrimary || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    clearHover();
    clearTimeout(scrollTimer); destination=null; suppressTap=false;
    tracking={id:e.pointerId,x:e.clientX,y:e.clientY,link,point:at(link),dragged:false};
    // Capture on the anchor to preserve native taps, modified links and history.
    link.setPointerCapture(e.pointerId);
    rail.classList.add('held');
    placeLens();
  });
  rail.addEventListener('pointermove',e=>{
    if (compactNav()) return;
    const x=e.clientX-origin;
    if (tracking) {
      if (tracking.id!==e.pointerId) return;
      if (!tracking.dragged) {
        const dx=Math.abs(e.clientX-tracking.x), dy=Math.abs(e.clientY-tracking.y);
        if (dx<4 || dx<dy) return;
        tracking.dragged=true;
      }
      tracking.point=sample(x,true);
    } else {
      if (e.pointerType!=='mouse' || e.buttons || !e.isPrimary) return;
      clearHover();
      hover={point:sample(x,false),moving:true};
      settleTimer=setTimeout(()=>{hover={point:nearest(x),moving:false};placeLens();},125);
    }
    placeLens();
  });
  rail.addEventListener('click',e=>{
    if (suppressTap && e.detail) {
      e.preventDefault(); e.stopImmediatePropagation(); suppressTap=false;
    }
  },true);
  function finishSlide(e) {
    if (!tracking || (e.pointerId!=null && e.pointerId!==tracking.id)) return;
    const {dragged,link}=tracking;
    tracking=null;
    rail.classList.remove('held');
    const commit=e.type==='pointerup';
    if (commit && dragged) {
      const selected=nearest(e.clientX-origin).link;
      suppressTap=true;
      holdDestination(selected);
      selected.focus({preventScroll:true});
      selected.click();
    } else if (commit) {
      holdDestination(link);
    }
    placeLens();
  }
  window.addEventListener('pointerup',finishSlide);
  window.addEventListener('pointercancel',finishSlide);
  rail.addEventListener('lostpointercapture',finishSlide);
  window.addEventListener('blur',e=>{finishSlide(e);interruptNavigation();});
  const railSizes=new ResizeObserver(measureRail);
  [rail,...navigation].forEach(el=>railSizes.observe(el));
  window.addEventListener('resize',measureRail,{passive:true});
  document.fonts.ready.then(measureRail);
  reducedMotion.addEventListener('change',placeLens);
  measureRail();

  // Bend only the backdrop, never the labels. A rounded-rectangle distance
  // field describes the bevel. Snell's law gives the sample offset for a ray
  // crossing that surface. The flat centre has a neutral displacement.
  const lowTransparency=matchMedia('(prefers-reduced-transparency: reduce)');
  const ns='http://www.w3.org/2000/svg';
  const svgNode=(tag,attrs={})=>{
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    return node;
  };
  const filters=svgNode('svg',{'aria-hidden':'true',width:0,height:0,focusable:'false'});
  filters.style.cssText='position:absolute;overflow:hidden;pointer-events:none';
  const defs=svgNode('defs'); filters.append(defs); document.body.append(filters);
  const maps=new Map();
  let nextId=0;
  function makeLens(w,h,r,depth) {
    const key=[w,h,r,depth].join('-');
    if (maps.has(key)) return maps.get(key);
    const size=Math.min(1,480/w,200/h);
    const canvas=document.createElement('canvas');
    const W=canvas.width=Math.max(2,Math.round(w*size)),H=canvas.height=Math.max(2,Math.round(h*size));
    const ctx=canvas.getContext('2d');
    const map=ctx.createImageData(W,H);
    const edge=Math.min(r*.77,depth*1.55),scale=depth*2.8;
    for(let j=0;j<H;j++) for(let i=0;i<W;i++) {
      const x=(i+.5)*w/W-w/2,y=(j+.5)*h/H-h/2;
      const qx=Math.abs(x)-w/2+r,qy=Math.abs(y)-h/2+r;
      const ax=Math.max(qx,0),ay=Math.max(qy,0),len=Math.hypot(ax,ay);
      const d=r-len-Math.min(Math.max(qx,qy),0);
      let dx=0,dy=0;
      if(d>=0 && d<edge) {
        const t=d/edge, angle=Math.asin(1-t);
        const bend=angle-Math.asin(Math.sin(angle)/1.48);
        const shift=depth*Math.tan(bend)*(.54+.46*Math.sqrt(t*(2-t)));
        dx=-Math.sign(x)*(len?ax/len:Number(qx>qy))*shift;
        dy=-Math.sign(y)*(len?ay/len:Number(qy>=qx))*shift;
      }
      const k=(j*W+i)*4;
      map.data[k]=127.5+255*dx/scale; map.data[k+1]=127.5+255*dy/scale;
      map.data[k+2]=128;map.data[k+3]=255;
    }
    ctx.putImageData(map,0,0);
    const id='optics-'+(++nextId);
    const filter=svgNode('filter',{id,x:0,y:0,width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
    const field=svgNode('feImage',{x:0,y:0,width:'100%',height:'100%',preserveAspectRatio:'none',href:canvas.toDataURL(),result:'normals'});
    filter.append(field,svgNode('feDisplacementMap',{in:'SourceGraphic',in2:'normals',scale,xChannelSelector:'R',yChannelSelector:'G'}));
    defs.append(filter);
    const item={id,filter,key,uses:0}; maps.set(key,item);return item;
  }
  const assignments=new WeakMap();
  function releaseLens(el) {
    const old=assignments.get(el);
    if (!old) return;
    if (--old.uses===0) { old.filter.remove(); maps.delete(old.key); }
    assignments.delete(el); el.style.removeProperty('--refraction');
  }
  const supportsLens=CSS.supports('backdrop-filter','url("#lens") blur(1px)') && typeof SVGFEDisplacementMapElement!=='undefined';
  function fitGlass(el) {
    const w=el.offsetWidth,h=el.offsetHeight;
    if (!supportsLens || lowTransparency.matches || !el.isConnected || !w || !h) { releaseLens(el); return; }
    const menu=el===inkMenu, r=Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||22);
    const item=makeLens(w,h,r,menu?18:Math.min(12,h*.24));
    if (assignments.get(el)===item) return;
    releaseLens(el); item.uses++; assignments.set(el,item);
    el.style.setProperty('--refraction','url("#'+item.id+'")');
  }
  const opticalSelector='.glass';
  const lensSizes=new ResizeObserver(entries=>entries.forEach(({target})=>fitGlass(target)));
  // Only persistent floating controls have optics. Hidden controls are
  // measured by ResizeObserver when the menu or viewer opens.
  if (supportsLens) {
    const controls=document.querySelectorAll(opticalSelector);
    controls.forEach(el=>lensSizes.observe(el));
    lowTransparency.addEventListener('change',()=>controls.forEach(fitGlass));
  }

  // Reflections follow the pointer only on the active surface. The artwork
  // and type remain on a flat plane and are never displaced by the lighting.
  let lit = null;
  let lightFrame = 0;
  let pointerX = 0, pointerY = 0;
  function clearLight() {
    if (!lit) return;
    for (const key of ['--lit-x','--lit-y','--rim-angle']) lit.style.removeProperty(key);
    lit = null;
  }
  function reflect(event) {
    if (reducedMotion.matches || (event.type === 'pointermove' && event.pointerType !== 'mouse')) return;
    const surface = event.target.closest(opticalSelector);
    if (surface===rail) { clearLight(); return; }
    if (lit !== surface) clearLight();
    if (!surface) return;
    lit = surface;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!lightFrame) lightFrame = requestAnimationFrame(() => {
      lightFrame = 0;
      if (!lit) return;
      const box = lit.getBoundingClientRect();
      const x=(pointerX-box.left)/box.width, y=(pointerY-box.top)/box.height;
      lit.style.setProperty('--lit-x',x*100+'%');
      lit.style.setProperty('--lit-y',y*100+'%');
      lit.style.setProperty('--rim-angle',(150+62*(x-.5)-24*(y-.5))+'deg');
    });
  }
  document.addEventListener('pointermove', reflect, {passive:true});
  document.addEventListener('pointerdown', reflect, {passive:true});
  document.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') clearLight(); });
  document.documentElement.addEventListener('pointerleave', clearLight);
  window.addEventListener('blur', clearLight);

  const readingLine=document.querySelector('.reading-line');
  const chapters = [document.getElementById('top'), ...navigation.map(link => document.querySelector(link.hash))];
  const turn = 2 * Math.PI;
  const initialYaw = .20;
  const sway = .25;
  const cycleSeconds = 38;
  let phase = Math.asin(initialYaw / sway);
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  let layout;
  let currentChapter = -1;
  let pending = 0;
  let yaw = initialYaw;
  let visible = true;
  let spinEnabled = !reducedMotion.matches;
  let rotationFrame = 0;
  let previousTime = null;
  try {
    if (localStorage.getItem('oblique.rotation') === 'paused') spinEnabled = false;
  } catch {}

  const art = poster.querySelector('.hero-art');
  const opening = poster.querySelector('.opening');
  const signature = document.querySelector('.masthead .brand');
  const coverName = document.getElementById('cover-heading');
  const partnerSection = document.getElementById('partners');
  function measureScene() {
    const width = root.clientWidth;
    const height = window.innerHeight;
    const mobile = narrowScreen.matches;
    const mast = document.querySelector('.masthead').offsetHeight;
    const hero = poster.offsetHeight;
    // On narrow screens reserve the real text height, including wrapped translations.
    const stacked = art.offsetLeft < width*.6;
    const copyBottom = opening.offsetTop + opening.offsetHeight;
    art.style.setProperty('--clearance', (stacked ? copyBottom+16 : 0) + 'px');
    const frameHeight = art.offsetHeight;
    const frameWidth = frameHeight * .81;
    const phone = phoneScreen.matches;
    const dockHeight = Math.min((height - mast) * .71, width * (phone ? .455 : .46));
    layout = {
      hero, frameWidth, frameHeight, dockHeight, stacked,
      signedFrom:coverName.getBoundingClientRect().bottom + window.scrollY - mast,
      startCenter: art.offsetLeft + art.offsetWidth/2,
      startY: art.offsetTop,
      mast,
      dockCenter: width * (phone ? .812 : .795),
      dockY: mast + (height - mast - dockHeight) * .46,
      mapStart: partnerSection.getBoundingClientRect().top + window.scrollY,
      mapSize: partnerSection.offsetHeight, height,
      length: Math.max(1, root.scrollHeight - height),
      // The introduction can be shorter than the scroll marker on tall displays.
      marker: Math.min(mobile ? mast + (height - mast) * .32 : height * .46,
                       mast + chapters[1].offsetHeight * .85),
      stops: chapters.map(node => node.getBoundingClientRect().top + window.scrollY)
    };
    frame.style.width = frameWidth + 'px';
    frame.style.height = frameHeight + 'px';
    cancelAnimationFrame(pending);
    updateScene();
  }

  function updateScene() {
    pending = 0;
    const m = layout;
    const y = Math.max(0, window.scrollY);
    // Hide the cue once scrolling has begun. Visibility also removes the
    // faded link from keyboard navigation and hit testing.
    scrollCue.classList.toggle('past-cover', y > 24);
    // Show the full name only after the large cover name has passed the header.
    signature.classList.toggle('is-signed', y >= m.signedFrom);
    const progress = clamp(y / m.length, 0, 1);
    // Reduced motion keeps the final position, skipping the animated flight.
    const still = reducedMotion.matches;
    const travel = clamp(y / (m.hero * (m.stacked ? .62 : .85)), 0, 1);
    const dock = still ? Number(travel >= .55) : travel * travel * (3 - 2 * travel);
    const scale = mix(1, m.dockHeight / m.frameHeight, dock);
    const x = mix(m.startCenter, m.dockCenter, dock) - m.frameWidth * scale / 2;
    const lift = still ? y : (m.stacked ? y * .68 : y * .13);
    const top = mix(m.startY + m.mast - lift, m.dockY, dock);
    // Clear the reading column only while the full-width map crosses the portrait.
    const center = y + m.dockY + m.dockHeight * .5;
    const buffer = m.dockHeight * .6;
    const edge = Math.max(m.mapStart-center,center-m.mapStart-m.mapSize);
    const exposure = clamp((edge - buffer*.23) / (buffer*.77),0,1);
    stage.style.opacity = still ? Number(exposure>.5) : exposure.toFixed(3);
    const covered = exposure <= .5;
    if (stage.inert !== covered) {
      stage.inert = covered;
      syncRotation();
    }
    frame.style.transform = 'translate3d(' + x + 'px,' + top + 'px,0) scale(' + scale + ')';
    readingLine.style.transform='scaleX('+progress+')';
    let chapter = 0;
    for (let i = 1; i < chapters.length; i++) {
      if (m.stops[i] <= y + m.marker) chapter = i;
    }
    if (m.length - y <= 2) {
      // On tall screens several links can share the last scroll position.
      // Respect the requested section when there is no more room to scroll.
      const selected = navigation.findIndex(link => link.hash === location.hash) + 1;
      chapter = selected && m.stops[selected] - m.mast >= m.length - 2
        ? selected : chapters.length - 1;
    }
    if (destination) {
      const index=navigation.indexOf(destination)+1;
      const goal=clamp(m.stops[index]-m.mast,0,m.length);
      if (Math.abs(y-goal)<2 && chapter===index) {
        clearTimeout(scrollTimer);
        destination=null;
      }
    }
    if (chapter === currentChapter) return;
    currentChapter = chapter;
    if (compactNav()) updateSectionTitle(chapter);
    navigation.forEach(link => {
      if (link.hash === '#' + chapters[chapter].id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    placeLens();
  }

  // The portrait follows a slow, front-facing orbit. Pointer and touch
  // gestures remain available to the page, including over the portrait.
  function rotate(now) {
    const elapsed = previousTime === null ? 0 : now - previousTime;
    const interval = frame.dataset.renderer === 'software' ? 1000 / 15 : 1000 / 40;
    if (previousTime === null || elapsed >= interval) {
      previousTime = now;
      const dt = Math.min(elapsed, 100) / 1000;
      phase -= turn * dt / cycleSeconds;
      const follow = 1 - Math.exp(-dt * 1.35);
      yaw = mix(yaw, sway * Math.sin(phase), follow);
      window.ObliqueSculpture?.setPose(yaw, 0);
    }
    rotationFrame = requestAnimationFrame(rotate);
  }

  function syncRotation() {
    const ready = frame.classList.contains('ready');
    const running = ready && !stage.inert && spinEnabled && visible && !document.hidden && !dialog.open;
    if (running && !rotationFrame) {
      previousTime = null;
      rotationFrame = requestAnimationFrame(rotate);
    } else if (!running && rotationFrame) {
      cancelAnimationFrame(rotationFrame);
      rotationFrame = 0;
    }
    spinToggle.hidden = !ready;
    spinToggle.textContent = spinEnabled ? choose('暂停头像转动','Pause rotation') : choose('开启头像转动','Start rotation');
  }

  function toggleRotation() {
    spinEnabled = !spinEnabled;
    try { localStorage.setItem('oblique.rotation', spinEnabled ? 'playing' : 'paused'); } catch {}
    syncRotation();
  }
  spinToggle.addEventListener('click', toggleRotation);

  frame.addEventListener('oblique:sculpture-state', syncRotation);
  document.addEventListener('visibilitychange', syncRotation);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncRotation();
  }).observe(stage);
  function scheduleScene() {
    if (!pending) pending = requestAnimationFrame(updateScene);
  }
  window.addEventListener('scroll', scheduleScene, {passive:true});
  window.addEventListener('hashchange', scheduleScene);
  window.addEventListener('resize', measureScene, {passive:true});
  reducedMotion.addEventListener('change', () => {
    spinEnabled = !reducedMotion.matches;
    measureScene();
    syncRotation();
  });
  const layoutObserver = new ResizeObserver(measureScene);
  layoutObserver.observe(document.body);
  layoutObserver.observe(opening);

  const dialog = document.getElementById('viewer');
  const cards = [...document.querySelectorAll('button[data-work]')];
  const caseContent = dialog.querySelector('.case-content');
  const viewerLabel = dialog.querySelector('.viewer-head .kicker');
  const languageButtons = [...document.querySelectorAll('.language')];
  let opener = null;

  function refreshDetail() {
    if (!opener) return;
    renderDetail();
    const section = opener.closest('section').id;
    viewerLabel.textContent = label({papers:'研究论文',projects:'技术作品',profile:'我的经历'}[section]);
  }
  function renderLanguage() {
    setSections(false);
    root.lang = choose('zh-CN','en');
    renderPage();
    clearHover();
    measureRail();
    refreshDetail();
    for (const button of languageButtons) {
      button.textContent = choose('EN','中文');
      button.lang = choose('en','zh-CN');
      button.title = choose('Switch to English','切换到中文');
      button.setAttribute('aria-label',button.title);
    }
    syncRotation();
    currentChapter = -1;
    measureScene();
  }
  function replaceURL(url) {
    try { history.replaceState(history.state, '', url); } catch {}
  }
  for (const button of languageButtons) button.addEventListener('click', () => {
    // A translated paragraph may be much taller than its original. Keep
    // either the selected chapter heading or the passage being read in view.
    const selected=chapters.slice(1).find(el=>'#'+el.id===location.hash);
    const start=selected?.getBoundingClientRect().top;
    const atHeading=!opener && selected && start>=layout.mast-2 && start<window.innerHeight*.58;
    const acrossMarker=node=>{
      const r=node.getBoundingClientRect();
      return r.top<=layout.marker && r.bottom>layout.marker;
    };
    const reading=chapters[1];
    const passage=acrossMarker(reading) &&
      ([...reading.querySelectorAll('.story p,.interests')].find(acrossMarker) || reading);
    const anchor=firstCard || (atHeading && selected) || passage ||
      (acrossMarker(partnerSection) && partnerSection) ||
      cards.find(card=>!card.hidden && acrossMarker(card)) ||
      chapters.slice(1).find(acrossMarker);
    const top=atHeading ? layout.mast : anchor?.getBoundingClientRect().top;
    const preserve=anchor && (atHeading || window.scrollY>layout.hero*.6);
    language = choose('en','zh');
    try { localStorage.setItem('oblique.language', language); } catch {}
    const url = new URL(location.href);
    url.searchParams.set('lang', language);
    replaceURL(url);
    renderLanguage();
    if (preserve) {
      const align = () => {
        const shift = anchor.getBoundingClientRect().top - top;
        if (Math.abs(shift) > 1) window.scrollBy({top:shift,behavior:'instant'});
      };
      align();
      // Allow the new type metrics to settle before releasing the anchor.
      requestAnimationFrame(align);
    }
  });
  window.addEventListener('popstate', () => {
    const value = new URL(location.href).searchParams.get('lang');
    if (['en','zh'].includes(value) && value !== language) {
      language = value;
      renderLanguage();
    }
  });
  // One image travels from the visible part of its figure to a fitted,
  // uncropped view. Keep the original in layout so reading position is stable.
  const photo=document.getElementById('photo');
  const plane=photo.querySelector('.photo-plane');
  const picture=plane.querySelector('img');
  const shade=photo.querySelector('.photo-shade');
  const chrome=[photo.querySelector('.photo-head'),photo.querySelector('.photo-tools')];
  const closePhoto=photo.querySelector('.photo-close');
  const fitButton=photo.querySelector('.photo-fit');
  const smaller=photo.querySelector('[data-step="-1"]');
  const larger=photo.querySelector('[data-step="1"]');
  const fingers=new Map();
  const maxZoom=6;
  let source=null, returnButton=null, scrollBefore=0, closing=false, area;
  let w=0,h=0,z=1,dx=0,dy=0,gesture=null,lastTap=null;
  const fitClip='inset(0% 0% 0% 0% round 0px)';
  const easing='cubic-bezier(.2,.8,.18,1)';
  function tween(el,from,to,ms,ease=easing) {
    el.getAnimations().forEach(a=>a.cancel());
    Object.assign(el.style,to);
    if (reducedMotion.matches || !ms) return null;
    return el.animate([from,to],{duration:ms,easing:ease});
  }
  function fade(el,opacity,ms) {
    return tween(el,{opacity:getComputedStyle(el).opacity},{opacity:String(opacity)},ms);
  }
  function transformAt(x,y,scale) {
    return 'translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
  }
  function destinationPose(drop=0) {
    const s=z*(1-Math.min(.16,Math.abs(drop)/Math.max(area.height,1)*.32));
    return {transform:transformAt((area.width-w*s)/2+dx,(area.height-h*s)/2+dy+drop,s),clipPath:fitClip};
  }
  function originPose() {
    const r=source.getBoundingClientRect(), d=dialog.getBoundingClientRect();
    const top=Math.max(d.top,dialog.querySelector('.viewer-head').getBoundingClientRect().bottom);
    const cutTop=clamp((top-r.top)/r.height,0,1);
    const cutBottom=clamp((r.bottom-d.bottom)/r.height,0,1-cutTop);
    const scale=r.width/w;
    return {
      transform:transformAt(r.left-area.left,r.top-area.top,scale),
      clipPath:'inset('+cutTop*100+'% 0% '+cutBottom*100+'% 0% round '+14/scale+'px)'
    };
  }
  function currentPose() {
    const s=getComputedStyle(picture);
    return {transform:s.transform,clipPath:s.clipPath};
  }
  function fitDimensions() {
    area=plane.getBoundingClientRect();
    const ratio=source.naturalWidth/source.naturalHeight;
    w=Math.max(1,Math.min(area.width,area.height*ratio));
    h=w/ratio;
    picture.style.width=w+'px';
    picture.style.height=h+'px';
  }
  function renderPhoto(ms=0) {
    z=clamp(z,1,maxZoom);
    const limitX=Math.max(0,(w*z-area.width)/2),limitY=Math.max(0,(h*z-area.height)/2);
    dx=clamp(dx,-limitX,limitX);
    dy=clamp(dy,-limitY,limitY);
    plane.classList.toggle('magnified',z>1.001);
    const percent=Math.round(z*100)+'%';
    if (fitButton.textContent!==percent) fitButton.textContent=percent;
    fitButton.setAttribute('aria-label',choose('适应屏幕，当前 ','Fit to screen, currently ')+percent);
    fitButton.title=choose('适应屏幕','Fit to screen');
    // Keep a usable keyboard target when a zoom control reaches its limit.
    if ((z<=1.001 && document.activeElement===smaller) ||
        (z>=maxZoom-.001 && document.activeElement===larger)) fitButton.focus({preventScroll:true});
    smaller.disabled=z<=1.001;
    larger.disabled=z>=maxZoom-.001;
    tween(picture,ms?currentPose():{},destinationPose(),ms);
  }
  function zoomAt(next,x=0,y=0,ms=255) {
    const k=clamp(next,1,maxZoom)/z;
    dx=x-(x-dx)*k; dy=y-(y-dy)*k; z*=k;
    renderPhoto(ms);
  }
  function openPhoto(image,button) {
    if (photo.open || !image.naturalWidth || !dialog.open) return;
    source=image; returnButton=button; scrollBefore=dialog.scrollTop;
    closing=false; z=1; dx=dy=0; lastTap=gesture=null; fingers.clear();
    picture.src=image.currentSrc || image.src;
    picture.alt=image.alt;
    photo.querySelector('#photo-caption').textContent=image.closest('figure').querySelector('figcaption span').textContent;
    photo.showModal();
    fitDimensions();
    const start=originPose();
    renderPhoto();
    source.style.visibility='hidden';
    tween(shade,{opacity:'0'},{opacity:'1'},335);
    for (const el of chrome) tween(el,{opacity:'0'},{opacity:'1'},395,'cubic-bezier(.5,0,.18,1)');
    tween(picture,start,destinationPose(),425,'cubic-bezier(.22,.78,.16,1)');
  }
  function dismissPhoto() {
    if (!photo.open || closing) return;
    closing=true; fingers.clear(); gesture=lastTap=null;
    for (const el of chrome) fade(el,0,145);
    fade(shade,0,310);
    const flight=tween(picture,currentPose(),originPose(),315,'cubic-bezier(.32,0,.18,1)');
    const finish=()=>{
      source.style.removeProperty('visibility');
      photo.close();
      picture.removeAttribute('src');
      if (dialog.open && returnButton.isConnected) {
        returnButton.focus({preventScroll:true});
        dialog.scrollTop=scrollBefore;
      }
      source=returnButton=null;
      closing=false;
    };
    if (flight) flight.finished.then(finish,finish); else finish();
  }
  caseContent.addEventListener('click',event=>{
    const trigger=event.target.closest('.figure-scroll img,.zoom');
    if (!trigger) return;
    const figure=trigger.closest('figure'), image=figure.querySelector('.figure-scroll img');
    const show=()=>{if (image.isConnected) openPhoto(image,figure.querySelector('.zoom'));};
    if (image.naturalWidth) show(); else image.decode().then(show,()=>{});
  });
  closePhoto.addEventListener('click',dismissPhoto);
  photo.addEventListener('cancel',e=>{e.preventDefault();dismissPhoto();});
  fitButton.addEventListener('click',()=>{if(!closing) zoomAt(1);});
  smaller.addEventListener('click',()=>{if(!closing) zoomAt(z/1.6);});
  larger.addEventListener('click',()=>{if(!closing) zoomAt(z*1.6);});
  photo.addEventListener('keydown',e=>{
    if (closing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key==='+' || e.key==='=') zoomAt(z*1.6);
    else if (e.key==='-') zoomAt(z/1.6);
    else if (e.key==='0') zoomAt(1);
    else if (z>1 && ['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)) {
      dx+=e.key==='ArrowLeft'?60:e.key==='ArrowRight'?-60:0;
      dy+=e.key==='ArrowUp'?60:e.key==='ArrowDown'?-60:0;
      renderPhoto(115);
    } else return;
    e.preventDefault();
  });
  const point=e=>({x:e.clientX-area.left-area.width/2,y:e.clientY-area.top-area.height/2});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function pair() {
    const [a,b]=fingers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,distance(a,b))};
  }
  function resetFade(ms=180) {
    fade(shade,1,ms);
    chrome.forEach(el=>fade(el,1,ms));
  }
  photo.addEventListener('pointerdown',e=>{
    if (closing || e.button!==0 || e.target.closest('button') || fingers.size>=2) return;
    photo.setPointerCapture(e.pointerId);
    const p=point(e); fingers.set(e.pointerId,p);
    if (fingers.size===2) {
      lastTap=null;
      gesture={pair:pair(),z,dx,dy,moved:true};
      resetFade(); renderPhoto();
    } else {
      gesture={start:p,dx,dy,time:e.timeStamp,onImage:e.target===picture,moved:false,drop:0};
    }
  });
  photo.addEventListener('pointermove',e=>{
    if (closing || !gesture || !fingers.has(e.pointerId)) return;
    const p=point(e); fingers.set(e.pointerId,p);
    if (fingers.size===2) {
      const now=pair(), start=gesture.pair;
      z=clamp(gesture.z*now.d/start.d,1,maxZoom);
      dx=now.x-(start.x-gesture.dx)*z/gesture.z;
      dy=now.y-(start.y-gesture.dy)*z/gesture.z;
      renderPhoto();
      return;
    }
    if (!gesture.moved && distance(p,gesture.start)<5) return;
    gesture.moved=true; lastTap=null;
    const mx=p.x-gesture.start.x,my=p.y-gesture.start.y;
    if (z>1.001) {
      dx=gesture.dx+mx; dy=gesture.dy+my;
      renderPhoto();
    } else if (!gesture.afterPinch && (my>0 || gesture.drop)) {
      gesture.drop=Math.max(0,my);
      const f=clamp(gesture.drop/Math.max(120,area.height*.48),0,1);
      tween(picture,{},destinationPose(gesture.drop),0);
      fade(shade,1-f*.72,0);
      chrome.forEach(el=>fade(el,1-f,0));
    }
  });
  function endGesture(e) {
    if (!gesture || !fingers.delete(e.pointerId)) return;
    if (fingers.size) {
      gesture={start:[...fingers.values()][0],dx,dy,moved:true,afterPinch:true,drop:0};
      return;
    }
    const g=gesture,p=point(e); gesture=null;
    if (g.drop) {
      const speed=g.drop/Math.max(1,e.timeStamp-g.time);
      if (e.type==='pointerup' && (g.drop>Math.min(135,area.height*.18) || (g.drop>36 && speed>.48))) dismissPhoto();
      else {resetFade();renderPhoto(235);}
      return;
    }
    if (e.type!=='pointerup' || g.moved || distance(p,g.start)>10) return;
    if (!g.onImage) {dismissPhoto();return;}
    if (lastTap && e.timeStamp-lastTap.time<325 && distance(p,lastTap)<32) {
      lastTap=null; zoomAt(z>1.001?1:2.5,p.x,p.y);
    } else lastTap={...p,time:e.timeStamp};
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) photo.addEventListener(type,endGesture);
  photo.addEventListener('wheel',e=>{
    if (closing || e.target.closest('button')) return;
    e.preventDefault();
    const p=point(e), delta=e.deltaY*(e.deltaMode===1?16:1);
    zoomAt(z*Math.exp(-clamp(delta,-120,120)*.004),p.x,p.y,60);
  },{passive:false});
  new ResizeObserver(()=>{
    if (!photo.open || closing || !source) return;
    const r=plane.getBoundingClientRect();
    if (r.width===area.width && r.height===area.height && r.top===area.top && r.left===area.left) return;
    fingers.clear(); gesture=null; lastTap=null;
    scrollBefore=dialog.scrollTop;
    fitDimensions(); resetFade(0); renderPhoto();
  }).observe(plane);

  const siblings = () => [...opener.closest('section').querySelectorAll('.work-card:not([hidden])')];
  const pager = dialog.querySelector('.case-nav');
  let firstCard;
  function openWork(card) {
    if (!dialog.open) firstCard = card;
    opener = card;
    const template = document.getElementById('detail-' + card.dataset.work);
    const content = template.content.cloneNode(true);
    // Reuse the original artwork, including in the single-file offline edition.
    const artwork = content.querySelector('img[data-card-image]');
    if (artwork) artwork.src = card.querySelector('.artwork img').src;
    caseContent.replaceChildren(content);
    renderDetail = bindLanguage(caseContent);
    refreshDetail();
    const list = siblings();
    pager.hidden = list.length < 2;
    pager.querySelector('output').value = (list.indexOf(card)+1) + ' / ' + list.length;
    if (!dialog.open) dialog.showModal();
    else {
      const title = caseContent.querySelector('h2');
      title.tabIndex = -1;
      title.focus({preventScroll:true});
      const url = new URL(location.href);
      if (url.searchParams.has('work')) {
        url.searchParams.set('work',card.dataset.work);
        replaceURL(url);
      }
    }
    syncRotation();
    dialog.scrollTop = 0;
  }
  for (const button of pager.querySelectorAll('[data-move]')) button.addEventListener('click', () => {
    const list = siblings();
    const index = (list.indexOf(opener) + Number(button.dataset.move) + list.length) % list.length;
    openWork(list[index]);
  });
  cards.forEach(card => card.addEventListener('click', () => openWork(card)));
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    syncRotation();
    const url = new URL(location.href);
    const fromLink = url.searchParams.get('work') === opener.dataset.work;
    if (fromLink) {
      url.searchParams.delete('work');
      url.hash = opener.closest('section').id;
      replaceURL(url);
    }
    renderDetail = null;
    caseContent.replaceChildren();
    (fromLink ? opener : firstCard).focus({preventScroll:true});
    firstCard = null;
    if (fromLink) opener.scrollIntoView({block:'center',behavior:'instant'});
    opener = null;
  });
  renderLanguage();
  const linkedWork = new URLSearchParams(location.search).get('work');
  const linkedCard = cards.find(card => card.dataset.work === linkedWork);
  if (linkedCard) requestAnimationFrame(() => {
    linkedCard.closest('section').scrollIntoView({behavior:'instant'});
    openWork(linkedCard);
  });
})();
