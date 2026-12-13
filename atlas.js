(() => {
  'use strict';
  const root = document.documentElement;
  const print = document.querySelector('.print-toggle');
  function usePrint(enabled) {
    root.dataset.print = enabled ? 'screen' : 'natural';
    print.setAttribute('aria-pressed',String(enabled));
    window.ObliqueSculpture?.resize();
  }
  try { usePrint(localStorage.getItem('oblique.print')==='screen'); } catch {}
  print.addEventListener('click', () => {
    usePrint(root.dataset.print !== 'screen');
    try { localStorage.setItem('oblique.print',root.dataset.print); } catch {}
  });

  // A single line follows the active option. Reflow from font, locale or
  // window changes is immediate, while explicit choices glide into place.
  function selectionLine(group) {
    const buttons = [...group.querySelectorAll('button')];
    const line = document.createElement('span');
    line.className='selection-line';
    line.setAttribute('aria-hidden','true');
    group.append(line);
    function place(animate) {
      const selected=group.querySelector('[aria-pressed=true]');
      if (!selected) return;
      const box=selected.getBoundingClientRect(), x=box.left-group.getBoundingClientRect().left;
      line.classList.toggle('moving',animate);
      line.style.transform='translateX('+x+'px) scaleX('+box.width+')';
    }
    const size=new ResizeObserver(()=>place(false));
    [group,...buttons].forEach(el=>size.observe(el));
    place(false);
    return ()=>place(true);
  }
  const showYear=selectionLine(document.querySelector('.years'));
  const showRegion=selectionLine(document.querySelector('.regions'));
  const papers = document.querySelectorAll('.paper-card');
  const filters = document.querySelectorAll('.years button');
  for (const button of filters) {
    const key = button.dataset.years;
    const matches = paper => key === 'all' || paper.dataset.era === key;
    button.querySelector('sup').textContent = String(Array.from(papers).filter(matches).length).padStart(2,'0');
    button.addEventListener('click',() => {
      if (button.getAttribute('aria-pressed')==='true') return;
      for (const choice of filters) choice.setAttribute('aria-pressed',String(choice===button));
      for (const paper of papers) paper.hidden = !matches(paper);
      showYear();
    });
  }

  // Names are translated in place by site.js. Only render names for a selected region.
  // Points represent home cities. Nanjing has three partners at one marker.
  const section = document.getElementById('partners');
  const map = document.getElementById('partner-map');
  const groups = [...section.querySelectorAll('[data-region]')];
  const entries = [...section.querySelectorAll('#partner-data [data-org]')];
  const coords = {
    macao:[113.54,22.19], pullman:[-117.17,46.73], hk:[114.18,22.30],
    harbin:[126.64,45.75], beijing:[116.40,39.90], jinan:[117.00,36.65],
    dalian:[121.61,38.91], nanjing:[118.80,32.06], shanghai:[121.47,31.23],
    hangzhou:[120.16,30.27], guangzhou:[113.26,23.13]
  };
  const cityEntries = city => entries.filter(b=>b.dataset.city===city);
  const cityLabel = city => cityEntries(city)[0].querySelector('.org-place').textContent;
  const orgLabel = entry => entry.querySelector('.org-name').textContent;
  const language = (zh,en) => root.lang==='en'?en:zh;
  const svg = map.querySelector('.geography');
  const projection = svg.querySelector('#projection');
  const routes = map.querySelector('.routes');
  const pattern = svg.querySelector('#map-dots');
  const labels = map.querySelector('.labels');
  const status = map.querySelector('.map-status');
  const cityColumns = [['beijing','jinan','nanjing','guangzhou'],['harbin','dalian','shanghai','hangzhou']];
  const views = {
    world:{center:[1,13],span:366, ratio:1.01},
    us:{center:[178,32],span:212, ratio:1.10},
    cn:{center:[119.5,34],land:'east',ratio:1.21},
    hk:{center:[113.85,22.30],span:2.05,land:'delta',ratio:1.08}
  };
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let current=null, animation, lastSize='';
  function attrs(el,props) {
    for (const [name,value] of Object.entries(props)) el.setAttribute(name,value);
    return el;
  }
  function shape(tag,props) {
    const el = attrs(document.createElementNS('http://www.w3.org/2000/svg',tag),props);
    routes.append(el);
    return el;
  }
  function element(parent,tag,cls,text) {
    const el=document.createElement(tag);
    el.className=cls;
    if (text) el.textContent=text;
    parent.append(el);
    return el;
  }
  function path(from,to,bend,cls='arc') {
    const d='M'+from.join(' ')+' Q'+(from[0]+to[0])/2+' '+((from[1]+to[1])/2-bend)+' '+to.join(' ');
    shape('path',{d,class:cls});
    if(cls==='arc') shape('path',{d,class:'pulse',pathLength:1});
  }
  function render() {
    const key=map.dataset.view,view=views[key];
    const w=map.clientWidth,h=map.clientHeight;
    if(!w || !h) return;
    lastSize=w+'x'+h;
    const focus=labels.contains(document.activeElement) ? document.activeElement.dataset : null;
    const narrow=w<550, mainland=key==='cn';
    const scale=mainland?Math.min(w/47,h/35):w/view.span;
    const vertical=scale*view.ratio, dx=w*.5-view.center[0]*scale,dy=h*.5+view.center[1]*vertical;
    map.style.setProperty('--land-height',Math.round(Math.min(h*.56,vertical*21))+'px');
    function project(id) {
      const [lon,lat]=coords[id];
      return [dx+(lon+(key==='us' && lon<0 ? 360 : 0))*scale,dy-lat*vertical];
    }
    const gap=Math.max(2.55,Math.min(5.4,w*.0056));
    attrs(pattern,{width:gap,height:gap});
    attrs(pattern.firstElementChild,{cx:gap/2,cy:gap/2,r:gap*.285});
    attrs(projection,{transform:'translate('+dx+' '+dy+') scale('+scale+' '+vertical+')'});
    attrs(projection.firstElementChild,{href:'#'+(view.land||'land')});
    attrs(projection.lastElementChild,{display:key==='us'?'inline':'none'});
    routes.replaceChildren();
    // Preserve the actual institution buttons when only the route changes.
    const reuse=mainland && labels.querySelector('.map-column') && labels.lang===root.lang;
    if (!reuse) labels.replaceChildren();
    labels.lang=root.lang;
    const start=project('macao');
    function pin([cx,cy],home=false,small=false) {
      const r=small?(narrow?2.45:3.25):(narrow?3.3:4.2);
      const prefix=home?'base ':'';
      if (!small) {
        shape('circle',{cx,cy,r:r*3.3,class:prefix+'fog'});
        shape('circle',{cx,cy,r:r*1.9,class:prefix+'ring'});
      }
      shape('circle',{cx,cy,r,class:prefix+'pin'});
    }
    function tag(text,x,y,area) {
      const el=element(labels,area?'button':'span','map-tag',text);
      if (area) {
        el.type='button';
        el.dataset.target=area;
        el.setAttribute('aria-controls',map.id);
        el.setAttribute('aria-label',language('查看'+text+'的研究伙伴','View research partners in '+(area==='us'?'the ':'')+text));
      }
      const pad=el.offsetWidth/2+3;
      el.style.left=Math.max(pad,Math.min(w-pad,x))+'px';
      el.style.top=Math.min(h-13,Math.max(y,13))+'px';
    }
    const [x,y]=start;
    if (key==='world') {
      const us=project('pullman'),cn=project('beijing');
      path(start,us,w*.213);
      path(start,cn,w*.012,'secondary');
      pin(us);pin(cn,false,narrow);
      tag(language('美国','United States'),us[0],us[1]+(narrow?22:27),'us');
      tag(language('中国大陆','Mainland China'),cn[0],cn[1]-(narrow?20:26),'cn');
      // The Pearl River estuary is only a few pixels wide at world scale.
      const rise=narrow?22:34, east=Math.min(w*.125,115), west=narrow?w*.185:east;
      for (const side of [-1,1]) {
        const run=side<0?west:east;
        shape('path',{d:'M'+x+' '+y+' l'+(side*run*.55)+' '+rise+' h'+(side*run*.45),class:side>0?'leader':'leader base'});
      }
      tag(language('澳门','Macao'),x-west,y+rise+(narrow?15:19));
      tag(language('香港','Hong Kong'),x+east,y+rise+(narrow?15:19),'hk');
    } else if (mainland) {
      // Route each city to its own label. Positions are measured after wrapping
      // so even a three-institution label can switch languages without overlap.
      const selected=current?.dataset.city;
      const callouts=[];
      cityColumns.forEach((ids,index)=>{
        const side=reuse ? labels.children[index] : element(labels,'div','map-column '+(index?'right':'left'));
        for (const city of ids) {
          const group=reuse ? side.querySelector('[data-marker="'+city+'"]') : element(side,'div','map-city');
          if(!reuse) {
            group.dataset.marker=city;
            element(group,'span','city-name',cityLabel(city));
            for(const org of cityEntries(city)) {
              const name=element(group,'button','map-org',orgLabel(org));
              name.type='button';
              name.dataset.pick=org.dataset.org;
            }
          }
          callouts.push({city,index,group,side});
        }
      });
      for (const button of labels.querySelectorAll('[data-pick]')) {
        const pressed=String(button.dataset.pick===current?.dataset.org);
        if (button.getAttribute('aria-pressed')!==pressed) button.setAttribute('aria-pressed',pressed);
      }
      if(selected) path(start,project(selected),0);
      for (const {city,index,group,side} of callouts) {
        const point=project(city), [a,b]=point;
        const end=side.offsetLeft+(index?-9:side.offsetWidth+9);
        const v=side.offsetTop+group.offsetTop+group.offsetHeight/2;
        const mid=a+(end-a)*.73;
        shape('path',{d:'M'+a+' '+b+' L'+mid+' '+v+' H'+end,class:'leader'+(city===selected?' active':'')});
      }
      for (const {city} of callouts) pin(project(city),false,city!==selected);
      const offset = narrow ? Math.max(19,w*.055) : 0;
      labels.querySelector('.map-tag')?.remove();
      tag(language(narrow?'澳门':'澳门大学',narrow?'Macao':'University of Macau'),x+offset,y+(narrow?14:22));
    } else {
      const city=key==='us'?'pullman':'hk',end=project(city);
      path(start,end,w*(key==='us'?.202:.135));
      pin(end);
      const spread=key==='hk' && root.lang==='en' && w<495 ? w*.105 : 0;
      tag(language('澳门大学','University of Macau'),x-spread,y+25);
      const label=element(labels,'div','campus-tag');
      element(label,'span','city-name',cityLabel(city));
      element(label,'strong','campus-name',orgLabel(cityEntries(city)[0]));
      const pad=label.offsetWidth/2+6;
      label.style.left=Math.max(pad,Math.min(w-pad,end[0]+spread*.6))+'px';
      label.style.top=(end[1]+17)+'px';
    }
    pin(start,true,mainland&&narrow);
    if (focus && !reuse) {
      const key=focus.pick?'pick':'target';
      labels.querySelector('[data-'+key+'="'+focus[key]+'"]')?.focus({preventScroll:true});
    }
  }
  function chooseRegion(area,fromMap=false) {
    if(map.dataset.view===area && !current) return;
    const control=groups.find(b=>b.dataset.region===area);
    if(fromMap) control.focus({preventScroll:true});
    for(const b of groups) b.setAttribute('aria-pressed',String(b===control));
    showRegion();
    map.dataset.view=area;
    current=null;
    render();
    // Only announce an explicit region switch, never a resize or font load.
    const count=entries.filter(b=>area==='world' || b.dataset.area===area).length;
    status.textContent=control.textContent+language('，共 '+count+' 家合作机构。',', '+count+(count===1?' partner institution.':' partner institutions.'));
    if (!reduced.matches && map.animate) {
      animation?.cancel();
      animation=map.animate([{opacity:.35,transform:'scale(.988)'},{opacity:1,transform:'scale(1)'}],{duration:360,easing:'cubic-bezier(.2,.7,.15,1)'});
    }
    if (fromMap) {
      // Align the selected map and keep the region controls within reach.
      requestAnimationFrame(()=>section.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'}));
    }
  }
  for(const b of groups) b.addEventListener('click',()=>chooseRegion(b.dataset.region));
  labels.addEventListener('click',e=>{
    const {pick,target}=e.target.dataset;
    if(target) chooseRegion(target,true);
    if(pick) {
      const org=entries.find(b=>b.dataset.org===pick);
      current=org===current?null:org;
      render();
    }
  });
  new IntersectionObserver(([entry])=>{
    map.classList.toggle('in-view',entry.isIntersecting);
  }).observe(map);
  new ResizeObserver(()=>{
    const size=map.clientWidth+'x'+map.clientHeight;
    if (size!==lastSize) render();
  }).observe(map);
  new MutationObserver(()=>{
    status.textContent='';
    render();
  }).observe(root,{attributes:true,attributeFilter:['lang']});
  render();
  if(document.fonts.status==='loading') document.fonts.ready.then(render);
})();
