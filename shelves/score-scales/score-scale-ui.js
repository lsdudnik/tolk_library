/* Shared UI for score scales. Subject score tables and calculation stay in their HTML. */
(() => {
  const url = new URL(location.href);
  if (window.self !== window.top && url.searchParams.get('embed') !== '1') {
    url.searchParams.set('embed','1');
    try { history.replaceState(null,'',url); } catch {}
  }
  if (url.searchParams.get('embed') === '1') document.documentElement.classList.add('scale-embed');
  const $ = s => document.querySelector(s);
  function syncCards(){
    document.querySelectorAll('.task').forEach(card=>{
      const sub=[...card.querySelectorAll('.sub-btn')];
      const title=card.querySelector('i').textContent;
      if(sub.length){
        const sum=sub.filter(btn=>btn.classList.contains('on')).length;
        const u=card.querySelector('u');
        if(u){u.textContent=String(sum);u.dataset.max=String(sub.length);u.setAttribute('aria-label',sum+' из '+sub.length+' баллов');}
        sub.forEach((btn,i)=>{
          btn.setAttribute('aria-pressed',String(btn.classList.contains('on')));
          btn.setAttribute('aria-label',title+', балл '+(i+1));
        });
        const minus=card.querySelector('[data-step="-1"]'),plus=card.querySelector('[data-step="1"]');
        if(minus)minus.disabled=sum===0;
        if(plus)plus.disabled=sum===sub.length;
      }else{
        card.setAttribute('aria-pressed',String(card.classList.contains('on')));
        card.setAttribute('aria-label','Задание '+title+': '+card.querySelector('u').textContent+' из 1 балла. '+card.querySelector('.topic').textContent);
      }
    });
    for(const id of ['btnTopics','btnDiff','btnParts']){
      const btn=$('#'+id);if(btn)btn.setAttribute('aria-pressed',String(btn.classList.contains('active-toggle')));
    }
    document.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-pressed',String(t.classList.contains('active'))));
  }
  function initialize(){
    const grid=$('#tasksGrid');
    for(const input of [$('#inpPrim'),$('#inpTest')||$('#inpGrade')]){
      let clearedInitialZero=false;
      input.addEventListener('focus',()=>{clearedInitialZero=input.value==='0';if(clearedInitialZero)input.value='';});
      input.addEventListener('input',()=>{clearedInitialZero=false;});
      input.addEventListener('blur',()=>{if(clearedInitialZero&&input.value==='')input.value='0';clearedInitialZero=false;});
    }
    for(const card of grid.querySelectorAll('.task-multi')){
      const sub=[...card.querySelectorAll('.sub-btn')];
      if(sub.length<3)continue;
      card.classList.add('task-many');
      const step=document.createElement('div');
      step.className='point-stepper';
      for(const [value,label,glyph] of [['-1','Уменьшить балл','−'],['1','Увеличить балл','+']]){
        const btn=document.createElement('button');
        btn.type='button';btn.dataset.step=value;btn.textContent=glyph;
        btn.setAttribute('aria-label',label+', '+card.querySelector('i').textContent);
        step.append(btn);
      }
      card.append(step);
    }
    grid.addEventListener('click',e=>{
      const step=e.target.closest('[data-step]');
      if(step){
        const card=step.closest('.task');
        const candidates=[...card.querySelectorAll('.sub-btn')];
        const candidate=step.dataset.step==='1'?candidates.find(b=>!b.classList.contains('on')):candidates.reverse().find(b=>b.classList.contains('on'));
        if(candidate)candidate.click();
        if(step.disabled&&document.activeElement===step)card.querySelector(step.dataset.step==='1'?'[data-step="-1"]':'[data-step="1"]').focus({preventScroll:true});
      }
      syncCards();
    });
    document.querySelectorAll('.tab,.task-tools button').forEach(btn=>btn.addEventListener('click',syncCards));
    syncCards();
    if (!document.documentElement.classList.contains('scale-embed')) return;
    const app=document.querySelector('main.app'),panel=$('#panel-tasks'),pager=$('#embedPager');
    const cards=[...grid.querySelectorAll('.task')],banners=[...grid.querySelectorAll('.part-banner')];
    const prev=$('#embedPrev'),next=$('#embedNext'),parts=new Map();
    let part=null;
    [...grid.children].forEach(el=>{if(el.matches('.part-banner'))part=el;else if(el.matches('.task'))parts.set(el,part);});
    function setRange(start,end){
      cards.forEach((card,i)=>{card.hidden=i<start||i>=end;});
      banners.forEach(banner=>{banner.hidden=!cards.some((card,i)=>i>=start&&i<end&&parts.get(card)===banner);});
    }
    document.querySelector('[data-embed-workspace]')?.removeAttribute('data-embed-workspace');
    app.setAttribute('data-embed-workspace','');
    $('.embed-heading').hidden=false;
    document.querySelectorAll('.embed-th-label').forEach(el=>el.hidden=false);
    function compactLabels(){
      const narrow=!!$('#btnParts')&&innerWidth<=480;
      const brand=$('.embed-heading a');
      if(brand){brand.textContent=innerWidth<=360?'Методичка ↗':'Толковая методичка ↗';brand.setAttribute('aria-label','Толковая методичка, открыть материал');}
      $('#btnTopics').textContent='Темы';$('#btnDiff').textContent=narrow?'Уровни':'Уровень';
      $('#btnClear').textContent=$('#btnClear').dataset.confirm==='1'?'Точно?':narrow?'Сброс':'Сбросить';
      $('#btnAll').textContent=narrow?'Все':'Все ('+$('#btnAll').dataset.maximum+')';
      $('#btnAll').setAttribute('aria-label','Отметить все задания');
      $('#btnClear').setAttribute('aria-label',$('#btnClear').dataset.confirm==='1'?'Подтвердить сброс':'Сбросить всё');
      if($('#btnParts'))$('#btnParts').textContent='Части';
    }
    compactLabels();
    const compactLegend={'Б':'Б · баз.','П':'П · повыш.','В':'В · выс.'};
    document.querySelectorAll('.legend-item').forEach((el,i)=>{
      el.setAttribute('aria-label',el.textContent.trim());
      el.lastChild.textContent=compactLegend[el.textContent.trim()[0]]||el.lastChild.textContent;
    });
    new MutationObserver(()=>{if(!['Точно?','Сбросить','Сброс'].includes($('#btnClear').textContent))compactLabels();}).observe($('#btnClear'),{childList:true});
    let pages=[],page=0,pending=false;
    function refreshRange(){
      if(!pages.length)return;
      const [start,end]=pages[page];
      const range=$('#embedRange');
      range.textContent=(cards.some(c=>c.dataset.id)?'Карточки ':'Задания ')+(start+1)+(end===start+1?'':'–'+end)+' из '+cards.length;
      if(grid.classList.contains('with-parts')){
        const banner=parts.get(cards[start]);
        if(banner){
          const line=document.createElement('span');line.className='embed-part';
          const fullTitle=banner.querySelector('.part-title').firstChild.textContent.trim();
          const title=innerWidth<=480?(fullTitle.startsWith('Часть')?'Ч. '+(banners.indexOf(banner)+1):fullTitle.replace(' часть','')):fullTitle;
          line.title=fullTitle;
          line.textContent=title+' · '+banner.querySelector('.part-score').textContent;
          range.append(line);
        }
      }
    }
    function showPage(index,moveFocus=false){
      if(!pages.length)return;
      page=Math.max(0,Math.min(index,pages.length-1));
      const [start,end]=pages[page];setRange(start,end);
      prev.disabled=page===0;next.disabled=page===pages.length-1;
      refreshRange();
      if(moveFocus&&(document.activeElement===prev&&prev.disabled||document.activeElement===next&&next.disabled)){
        (prev.disabled?next:prev).focus({preventScroll:true});
      }
    }
    function measurePages(){
      if(panel.classList.contains('hidden')){app.style.minHeight='';return;}
      const oldStart=pages[page]?.[0]||0;
      app.style.minHeight='';
      setRange(0,cards.length);pager.hidden=true;
      const fits=()=>grid.scrollHeight<=grid.clientHeight+1;
      const splitParts=banners.length>0&&grid.classList.contains('with-parts');
      if(fits()&&!splitParts){pages=[[0,cards.length]];showPage(0);return;}
      pager.hidden=false;
      let required=0;
      for(let i=0;i<cards.length;i++){
        setRange(i,i+1);
        required=Math.max(required,Math.ceil(cards[i].getBoundingClientRect().bottom-grid.getBoundingClientRect().top));
      }
      if(required>grid.clientHeight+1)app.style.minHeight=(app.offsetHeight+required-grid.clientHeight+2)+'px';
      pages=[];let start=0;
      while(start<cards.length){
        setRange(start,start+1);let end=start+1;
        while(end<cards.length){
          if(splitParts&&parts.get(cards[end])!==parts.get(cards[start]))break;
          setRange(start,end+1);
          if(!fits()){setRange(start,end);break;}
          end++;
        }
        pages.push([start,end]);start=end;
      }
      const found=pages.findIndex(([a,b])=>oldStart>=a&&oldStart<b);
      showPage(Math.max(0,found));
    }
    function schedulePages(){
      if(pending)return;
      pending=true;requestAnimationFrame(()=>{pending=false;measurePages();});
    }
    prev.addEventListener('click',()=>showPage(page-1,true));
    next.addEventListener('click',()=>showPage(page+1,true));
    for(const button of [...document.querySelectorAll('.tab'),$('#btnTopics'),$('#btnDiff'),$('#btnParts')].filter(Boolean))button.addEventListener('click',()=>{compactLabels();schedulePages();});
    window.addEventListener('resize',()=>{compactLabels();schedulePages();});
    grid.addEventListener('click',refreshRange);
    $('#btnAll').addEventListener('click',refreshRange);
    $('#btnClear').addEventListener('click',refreshRange);
    document.fonts?.ready.then(schedulePages);
    schedulePages();
  }
  window.ScoreScaleUI={initialize,syncCards};
})();
