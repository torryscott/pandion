/* All trial controls are deliberately outside the chart and the saved analysis. */
(()=>{
'use strict'
const doc=document,body=doc.body,type=body.dataset.design,studio=type==='studio',seminar=type==='seminar',classic=type==='classic'
const $=id=>doc.getElementById(id),q=(s,e=doc)=>e.querySelector(s),all=(s,e=doc)=>[...e.querySelectorAll(s)]
const icons={
project:'M3 4h18v16H3zM9 4v16M5.8 9H6m-.2 4H6',
search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
keep:'M6 3h12v18l-6-4-6 4zM9 9h6m-3-3v6',
focus:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',
exit:'M8 3v5H3M16 3v5h5M3 16h5v5M21 16h-5v5',
pages:'M6 7h13v14H6zM3 17V3h13M9 11h7m-7 4h5',
data:'M3 4h18v16H3zM3 9h18M3 14h18M10 4v16',
chart:'M3 3v18h18M7 15l4-6 4 3 6-8M7 14v2M11 8v2m4 1v2m6-10v2',
pinboard:'M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18m3-14h5m-5 4h3',
layout:'M3 3h18v18H3zM11 3v18m0-8h10',
sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
lesson:'M3 5q6-2 9 1 3-3 9-1v14q-6-2-9 1-3-3-9-1zM12 6v14',
down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',plus:'M12 4v16M4 12h16',back:'M20 12H4M11 5l-7 7 7 7',
list:'M5 7h14M5 12h14M5 17h14',home:'M3 11l9-8 9 8v10h-7v-6h-4v6H3Z',
close:'M5 5l14 14M5 19L19 5'
}
function icon(key){return '<svg class="pd-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>'}
function button(id,key,title,fn,label=title){const x=doc.createElement('button');x.type='button';x.id='pd-'+id;x.className='pd-control';x.setAttribute('aria-label',title);x.title=title;x.innerHTML=icon(key)+(label?'<span>'+label+'</span>':'');x.addEventListener('click',e=>{if(['wide','stats','stats-side','colors','more','find','view','keep','anatomy','check','terms','glossary','question'].includes(id))e.stopPropagation();fn(e)});return x}
function div(cls,id){let x=doc.createElement('div');x.className=cls;if(id)x.id=id;return x}
function text(parent,tag,value,cls=''){let a=doc.createElement(tag);a.textContent=value;if(cls)a.className=cls;parent.append(a);return a}
function art(){
 const band=studio?'#233d44':seminar?'#f5e8cb':'#184b89',line=studio?'#92e4d0':seminar?'#194836':'#dfedff',point=studio?'#b2e8cd':seminar?'#1e6356':'#a6deff',warm=seminar?'#b04a26':'#ffbd78'
 let a='<svg viewBox="0 0 350 164" preserveAspectRatio="xMidYMid meet" role="presentation"><g fill="none" stroke="'+point+'" stroke-opacity=".23">'
 for(let j=0;j<5;j++)a+='<path d="M20 '+(20+31*j)+'H334" />'
 for(let j=0;j<9;j++)a+='<path d="M'+(24+j*38)+' 14V145" opacity=".5"/>'
 a+='</g>'
 for(let i=0;i<113;i++){const x=42+(i*117.34)%276,f=i%4===0,y=128-x*.26+Math.cos(i*8.755)*24+Math.sin(i*.807)*18+(f?-12:0);a+='<circle cx="'+x+'" cy="'+y+'" r="'+(2.2+(i%3)*.65)+'" fill="'+(f?warm:point)+'" opacity=".82"/>'}
 a+='<path d="M32 121L320 46" stroke="'+line+'" stroke-width="2.4" fill="none"/><path d="M34 119L319 23" stroke="'+warm+'" stroke-width="2" fill="none"/></svg>'
 q('.pd-art').innerHTML=a
}
art()
/* Navigation is supplemental. Native drawer and touch behavior takes over at small widths. */
let app,api,raf=0,ws='',navOpen=classic,read=seminar,focus=false,ready=false,noteKey='',lastDock=false
const pane=$('ps-settings-panel'),frame=q('.ps-app-body'),commands=q('.ps-commandbar'),bar=q('.ps-appbar'),work=$('ps-workcard')
function resync(){if(!ready)return;requestAnimationFrame(()=>{api.refresh()})}
function setClass(s,v){body.classList.toggle(s,!!v)}
function flipNav(){if(api.narrow()){api.narrowSet('nav');return}navOpen=!body.classList.contains('pd-has-nav');sync();resync()}
const nav=button('nav','project','Show or hide Documents',flipNav,'Documents')
const search=button('search','search','Find a command',()=>app.showCommandPalette(),studio?'':'Commands')
const keep=button('keep','keep','Keep this figure and its statistics in the Notebook',()=>api.keep(keep),'Keep')
const present=button('present','focus','Show figure without editor controls',()=>full(true),seminar?'Present':studio?'Focus':'')
const home=button('home','home','Return to the start screen',()=>app.showWelcome(),'')
const done=button('exit','exit','Leave focus view',()=>full(false),'Back to editing')
const dest=div('pd-dest','pd-dest');dest.setAttribute('role','navigation');dest.setAttribute('aria-label','Workspaces')
const outline=div('pd-outline','pd-outline')
const dock=div('pd-switch','pd-switch')
const learn=div('pd-learn','pd-learn')
const small=div('pd-mini','pd-mini')
const extras=div('pd-more','pd-more')
const explore=button('read','lesson','Explore this figure',()=>setRead(true),'Explore')
const edit=button('edit','sliders','Assign variables and adjust chart',()=>setRead(false),'Setup')
function setRead(val){
 read=val
 if(val&&$('ps-inspector-chart').classList.contains('ps-dock-live'))$('ps-dock-done').click()
 pane.scrollTop=0;noteKey='';schedule()
}
function full(val){
 if(val&&(body.classList.contains('ps-phone')||app.workspace()!=='chart'))return
 focus=val;setClass('pd-full',val);done.hidden=!val
 if(val){if($('ps-inspector-chart').classList.contains('ps-dock-live'))$('ps-dock-done').click();app.coachDismiss();done.focus()}
 else present.focus({preventScroll:true})
 resync()
}
doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus){e.preventDefault();e.stopImmediatePropagation();full(false)}},true)
function chartBtn(t){return q('[data-role="chart-toolbar"] button[title="'+t+'"]')}
function showStats(){if(api.narrow())api.narrowSet(null,true);if(seminar)setRead(false);if(body.classList.contains('pd-slim')){setClass('pd-slim',false);resync()}chartBtn('Statistics')?.click();schedule()}
function start(){
 app=window.PS_SHELL;api=window.PDapi
 if(!app||!api)return
 ready=true
 const opened=()=>app.showWelcome()
 q('.ps-brand').title='Show start screen';q('.ps-brand').setAttribute('role','button');q('.ps-brand').tabIndex=0;q('.ps-brand').setAttribute('aria-label','Show the Pandion start screen');q('.ps-brand').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();opened()}})
 q('.ps-brand').addEventListener('click',opened)
 for(let [key,n] of [['data','Data'],['chart','Charts'],['pinboard','Notebook'],['layout','Layouts']]){
  const btn=button('to-'+key,key,n,()=>q('[data-ps-workspace="'+key+'"]').click(),n);btn.dataset.dest=key;dest.append(btn)
 }
 extras.append(search,keep,present)
 if(classic){commands.prepend(home,nav);commands.insertBefore(extras,$('ps-export'))}
 if(studio){
   outline.append(dest,nav,home);frame.prepend(outline);commands.insertBefore(extras,$('ps-export'))
   const clean=button('tidy','sliders','Show or hide the inspector',()=>{if(api.narrow()){api.narrowSet('inspector');return}if($('ps-inspector-chart').classList.contains('ps-dock-live'))$('ps-dock-done').click();setClass('pd-slim',!body.classList.contains('pd-slim'));schedule();resync()},'Inspector')
   outline.append(clean,button('stats-side','chart','Show chart statistics',showStats,'Statistics'))
   const shortcuts=div('pd-standard','pd-standard')
   text(shortcuts,'div','Figure tools','pd-eyebrow')
   const picks=div('pd-links')
   for(const [id,n,ico,k] of [['colors','Theme','sliders','Colors and chart style'],['more','Add','plus','Add to chart'],['find','Find setting','search','Find a setting (Ctrl/Cmd+F)'],['view','Visibility','list','Show / hide elements']]){
     picks.append(button(id,ico,k,()=>chartBtn(k)?.click(),n))
   }
   shortcuts.append(picks,button('reset-chart','back','Reset chart styling',()=>$('ps-reset').click(),'Reset styling'))
   $('ps-inspector-chart').append(shortcuts)
 }
 if(seminar){
  const compact=button('compact-read','lesson','Explore this chart',()=>{setRead(true);api.narrowSet('inspector')},'Explore');extras.prepend(compact);commands.prepend(dest);commands.insertBefore(extras,$('ps-export'));commands.insertBefore(nav,$('ps-load'))
  pane.prepend(dock);dock.append(explore,edit);pane.append(learn)
  const quick=button('question','lesson','Choose an analysis for a question',()=>{if(api.narrow())api.narrowSet(null,true);app.showHelpMeChoose()},'Help me choose')
  small.append(quick,button('glossary','pages','Look up a statistical term',()=>{if(api.narrow())api.narrowSet(null,true);app.runCommand('help-glossary')},'Glossary'))
  $('ps-inspector-chart').append(small)
  const back=button('begin','home','Open the start screen',()=>app.showWelcome(),'');bar.append(back)
 }
 body.append(done);done.hidden=true
 const artButton=$('pd-sample')
 artButton.addEventListener('click',()=>{app.coachDismiss();read=seminar;noteKey='';schedule()})
 q('#ps-welcome .ps-welcome-card').setAttribute('aria-label','Pandion Studio · Preview')
 if(classic){
  const wider=button('wide','focus','Expand the statistics inspector',()=>{frame.classList.toggle('pd-wide');schedule();resync()},'Expand table')
  q('.ps-engine-dock .ps-dock-bar')?.prepend(wider)
 }
 initVariation()
 window.PDsync=schedule
 window.addEventListener('resize',schedule);new MutationObserver(schedule).observe(frame,{attributes:true,attributeFilter:['class']})
 new MutationObserver(schedule).observe($('ps-status-selection'),{childList:true,subtree:true,characterData:true})
 new MutationObserver(schedule).observe($('ps-inspector-chart'),{attributes:true,attributeFilter:['class']})
 new MutationObserver(schedule).observe($('ps-engine-dock-slot'),{childList:true,subtree:true})
 new MutationObserver(()=>{if(read&&seminar){noteKey='';schedule()}}).observe($('psroot'),{childList:true})
 doc.addEventListener('click',e=>{if(e.target.closest('#psroot, #ps-module, #ps-tabs, #ps-project-nav, .pd-dest'))schedule()},true)
 sync()
}
function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync()})}
function sync(){
 if(!ready)return
 let narrow=api.narrow(),w=app.workspace(),card=api.card(),live=$('ps-inspector-chart').classList.contains('ps-dock-live'),chart=w==='chart'&&!!card
 if(ws!==w){ws=w;body.dataset.pdWs=w;noteKey='';if(!classic&&w==='pinboard')navOpen=true;else if(!classic)navOpen=false;frame.classList.remove('pd-wide')}
 if(focus&&(body.classList.contains('ps-phone')||!chart||innerWidth<650))full(false)
 if(live&&chart&&!lastDock){read=false;setClass('pd-slim',false)}
 lastDock=live&&chart
 const active=!narrow&&!body.classList.contains('ps-phone')
 setClass('pd-compact',!active&&!body.classList.contains('ps-phone'));setClass('pd-desktop',active);setClass('pd-has-nav',navOpen)
 if(w!=='chart'||!active)setClass('pd-slim',false)
 nav.setAttribute('aria-expanded',String(navOpen))
 if(studio)$('pd-tidy').setAttribute('aria-pressed',String(!body.classList.contains('pd-slim')))
 for(const e of all('[data-dest]')){if(e.dataset.dest===w)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')}
 const isStats=live&&!!q('[data-st-pane], [data-role=st-close-btn]',$('ps-engine-dock-slot'))
 if($('pd-wide')){
  $('pd-wide').hidden=!isStats
  if(!isStats&&frame.classList.contains('pd-wide')){frame.classList.remove('pd-wide');resync()}
  const label=frame.classList.contains('pd-wide')?'Reduce table':'Expand table'
  if(q('span',$('pd-wide')).textContent!==label)q('span',$('pd-wide')).textContent=label
  $('pd-wide').setAttribute('aria-label',label)
 }
 const hasGraph=chart&&!!q('svg[data-role=gb2-chart-svg]',$('psroot'))
 keep.hidden=present.hidden=!chart
 keep.disabled=present.disabled=!hasGraph;for(const e of all('#pd-standard button'))e.disabled=!hasGraph;
 updateVariation(w,card,hasGraph,live,active)
 if(studio){outline.inert=!!q('.ps-narrow-nav-open,.ps-narrow-inspector-open');$('pd-tidy').hidden=!chart;$('pd-standard').hidden=!chart;$('pd-stats-side').hidden=!chart;$('pd-stats-side').disabled=!hasGraph;}
 if(seminar){
  const eligible=(active||body.classList.contains('pd-compact'))&&chart&&!live&&hasGraph;const on=eligible&&read;$('pd-compact-read').hidden=!eligible;
  setClass('pd-reading',on);setClass('pd-can-read',eligible)
  explore.setAttribute('aria-pressed',String(on));edit.setAttribute('aria-pressed',String(!on))
  if(on)explain(card)
 }
}
const topics={
 xyplotbuilder:['What relationship do you see?','Trace a point to its two measurements. If groups are present, consider the pattern inside each group.','Would combining groups necessarily preserve the direction of an association?','No. Differences between group averages can strengthen, weaken or reverse a pattern. Compare within-group and pooled results before interpreting it.'],
 plotbuilder:['How do the groups differ?','Read the outcome and its units first. Compare the values within each group as well as the summaries.','Could two groups have the same average and very different scores?','Yes. Reveal the individual values or try a box plot. Compare the spread and look for unusual observations.'],
 rmplotbuilder:['Who changed over time?','Follow each person across visits. Check the missing-data note before comparing a line with a paired result.','Does a rising average mean that every person’s value increased?','No. Compare the same individuals across visits. Visit averages can also change when the set of people changes.'],
 distplotbuilder:['Where are most values?','Read the units. Look for gaps, clusters and long tails. Compare a second display of the same values.','Could a different bin width change the appearance of a peak?','Yes. Compare histograms with different widths. The observations stay fixed.'],
 freqplotbuilder:['What is the denominator?','Count the categories and identify the total behind each percentage.','Can a larger group have a smaller percentage but a higher count?','Yes. Compare 20 out of 100 with 15 out of 30. A comparison of proportions answers a different question from a comparison of counts.'],
 corrplotbuilder:['Which variables move together?','Read one cell away from the diagonal. Identify both variables, the coefficient and the people included.','Do all cells necessarily use the same observations?','Missing values can leave different pairs available. Check the sample size and inspect a scatterplot before interpreting a coefficient.'],
 likertplotbuilder:['How are responses distributed?','Check the offered scale, the order of the response levels and any reverse scoring.','Can the same average describe both agreement and polarization?','Yes. A split between the extremes and a cluster at the midpoint can have the same mean. Compare the full responses.']
}
const remembered=new Set()
function explain(card){
 let source=$('ps-status-selection').innerText,serial=JSON.stringify([app.project.id,card.id,card.module,card.name,card.roles[card.module],source])
 if(noteKey===serial)return
 noteKey=serial
 const prev=$('pd-how')?.open
 const p=topics[card.module]||topics.plotbuilder
 const facts=app.chartProvenance(), entries=facts.filter(x=>x[0]!=='Drawn with'),tag=entries[0]?.[1]||'Figure'
 learn.replaceChildren()
 text(learn,'div',tag,'pd-eyebrow');text(learn,'h2',p[0]);text(learn,'p',p[1])
 if(source.trim()){
  const rows=div('pd-count');text(rows,'b','Shown in this figure');text(rows,'p',source);learn.append(rows)
 }
 const prompt=div('pd-prompt');text(prompt,'div','Try a prediction','pd-eyebrow')
 text(prompt,'p',p[2]);const check=button('answer','lesson','Reveal a discussion prompt',()=>{if(remembered.has(serial))remembered.delete(serial);else remembered.add(serial);reveal()},'Reveal')
 const rationale=text(prompt,'p',p[3],'pd-answer');prompt.append(check)
 function reveal(){let v=remembered.has(serial);rationale.hidden=!v;check.setAttribute('aria-expanded',String(v));q('span',check).textContent=v?'Hide explanation':'Reveal explanation'}
 reveal();learn.append(prompt)
 const details=doc.createElement('details');details.id='pd-how';text(details,'summary','How this figure was made')
 for(let [name,val] of entries){let row=div('pd-fact');text(row,'b',name);text(row,'span',val);details.append(row)}
 if(prev)details.open=true;learn.append(details)
 const links=div('pd-links')
 links.append(button('stats','chart','Inspect statistics',showStats,'Statistics'),button('terms','lesson','Open glossary',()=>{if(api.narrow())api.narrowSet(null,true);app.runCommand('help-glossary')},'Glossary'),button('anatomy','sliders','Label chart parts',()=>{if(api.narrow())api.narrowSet(null,true);app.runCommand('help-anatomy')},'Chart parts'),button('check','search','Check the current chart',()=>{if(api.narrow())api.narrowSet(null,true);app.runCommand('help-lint')},'Check chart'))
 learn.append(links)
}
// Each edition keeps the native controls and the same project. Only the view changes.
const edition=body.dataset.edition,isR=edition==='refined',isM=edition==='modern',isP=edition==='professional'
Object.assign(icons,{
 columns:'M3 4h18v16H3zM9 4v16M15 4v16M3 9h18',panel:'M3 4h18v16H3zM15 4v16M18 8h.1M18 12h.1',
 arrow:'M6 12h12M13 7l5 5-5 5',corner:'M6 18 18 6M7 6h11v11',
 out:'M12 15V3m-4 4 4-4 4 4M4 13v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6',
 page:'M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5',
 size:'M4 4h16v16H4zM7 4v4m3-4v2m3-2v4m3-4v2M4 11h2m-2 3h4m-4 3h2',
 dot:'M4 19V5m0 14h16M7 14l11-7M8 9h.2M13 14h.2M18 11h.2M11 6h.2',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',step:'m9 6 6 6-6 6'
})
// Studio + Statistics. The panel is the existing engine inspector. Switching tools
// never copies the table, recalculates a statistic, or edits a chart option.
let statsTab,detailsBox,detailFields,detailsTitle,detailsCases,detailOwner=null,detailKey='',returnScroll=0
const workspace=$('ps-main-workspace')
function dockShowingStats(){
 return chartPane.classList.contains('ps-dock-live')&&!!q('[data-st-pane],[data-role=st-close-btn]',editorDock)
}
function belowStats(){
 return all('[data-gb2-inspector]', $('psroot')).find(el=>el.offsetHeight>0&&q('[data-st-pane],[data-role=st-close-btn]',el))
}
function closeStats(){
 const lower=belowStats()
 if(dockShowingStats()||lower){
    const close=q('[data-role=st-close-btn]',lower||editorDock)
    if(close)close.click()
    else if(dockShowingStats())$('ps-dock-done').click()
    else if(window.__gb2_inspectorClear)window.__gb2_inspectorClear()
 }
}
let requestedPanel=null
function usePanel(value){
 value=false // Studio core: Explain is off
 // The engine clears its live dock asynchronously. Apply the requested tab
 // when that same chart's dock actually closes, even if it takes two frames.
 requestedPanel=value&&dockShowingStats()?api.card()?.id:null
 if(requestedPanel&&['rmplotbuilder','plotbuilder'].includes(api.card()?.module))window.notebookBridge?.flush()
 closeStats()
 if(requestedPanel===null)switchMode(value)
 else schedule()
}
function revealLowerStatistics(){
 const id=api.card()?.id
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!id||id!==api.card()?.id||app.workspace()!=='chart'||!body.classList.contains('pd-compact'))return
   const panel=belowStats()
   if(!panel||!workspace.contains(panel))return
   const region=q('.gb2-panel',panel)||panel
   const tab=q('button[data-st-tab][aria-pressed=true]',region)||q('[data-role=st-close-btn]',region)
   const rect=region.getBoundingClientRect(),view=workspace.getBoundingClientRect()
   if(rect.bottom>view.bottom||rect.top<view.top){
     workspace.scrollTop+=Math.min(rect.top-view.top-8,rect.bottom-view.bottom+8)
   }
   if(tab&&(!doc.activeElement||doc.activeElement===doc.body||doc.activeElement===$('psroot')||doc.activeElement===chartBtn('Statistics')||
       doc.activeElement===$('ps-narrow-inspector')||doc.activeElement===statsTab))tab.focus({preventScroll:true})
 }))
}
doc.addEventListener('click',e=>{
 if(!body.classList.contains('pd-compact'))return
 if(e.target.closest?.('[data-role=chart-toolbar] button[title="Statistics"]')){
   revealLowerStatistics()
 }else if(e.target.closest?.('[data-role=st-close-btn]')&&belowStats()?.contains(e.target)){
   restoreCompactToolbar()
 }
},true)
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&body.classList.contains('pd-compact')&&belowStats()?.contains(e.target))restoreCompactToolbar(true)
},true)
function restoreCompactToolbar(escape){
 // The inspector may finish its exit animation after the focus target disappears.
 const id=api.card()?.id,until=performance.now()+750
 const tracking=new AbortController(),cancel=()=>tracking.abort()
 for(const event of ['pointerdown','keydown'])window.addEventListener(event,cancel,{signal:tracking.signal,capture:true})
 requestAnimationFrame(function restore(){
   if(tracking.signal.aborted)return
   if(id!==api.card()?.id||app.workspace()!=='chart'||!body.classList.contains('pd-compact')||performance.now()>=until)return cancel()
   if(belowStats())return requestAnimationFrame(restore)
   cancel()
   if(doc.activeElement===doc.body||doc.activeElement===$('psroot')||
      (escape&&doc.activeElement?.matches('svg[data-role=gb2-chart-svg]')))chartBtn('Statistics')?.focus()
 })
}
function goStatistics(){
 requestedPanel=null
 if(dockShowingStats())return
 if(belowStats()){
   if(api.narrow())api.narrowSet(null,true)
   revealLowerStatistics()
   return
 }
 const trigger=chartBtn('Statistics')
 if(!trigger||trigger.disabled)return
 if(mode)window.studioExplain?.rememberWidth()
 if(mode)switchMode(false)
 pane.scrollTop=0
 showStats()
}
// Studio editor experiment. Keep the Format surface mounted so editing a field,
// redrawing the SVG or navigating by keyboard doesn't discard focus or scroll.
const studioFormat=(()=>{
 const home=div('sf-home','sf-home'),inputs=new Map(),choices=new WeakMap()
 const layers={legend:'legend',legendTitle:'legendTitle',errorBarType:'errorBars',chartGrid:'grid',barValueLabels:'barValueLabels',
   showDataPoints:'dataPoints',xyShowFit:'xyFit',xyShowCI:'xyCI'}
 const hidden=k=>Array.isArray(read('hiddenElements'))&&read('hiddenElements').includes(layers[k])
 let tab,cardRef=null,wanted=false,afterDock=null
 let previousBars='',editing=false
 const make=(parent,name,klass,label)=>{
   const el=doc.createElement(name)
   if(klass)el.className=klass
   if(label!=null)el.textContent=label
   parent.append(el)
   return el
 }
 function mount(){
   icons.paint='M4 4h13v6H4z M17 7h3v6H10v3 M8.5 16h3v5h-3z'
   icons.pick='M4 3l16 7-7 2 5 6-2 2-6-5-2 6z'
   icons.rightMini='m9 6 6 6-6 6'
   tab=button('format','paint','Format chart',()=>{},'Format')
   tab.setAttribute('aria-controls',home.id)
   tools.insertBefore(tab,action)
   tools.addEventListener('click',navigate,true)
   home.setAttribute('aria-label','Format chart')
   home.setAttribute('role','region')
   chartPane.append(home)
   home.hidden=true
   const heading=make(home,'div','sf-head')
   make(heading,'h2','','Whole chart')
   make(heading,'button','sf-find','Find a setting').addEventListener('click',()=>native('Find a setting'))
   heading.lastChild.insertAdjacentHTML('afterbegin',icon('search'))
   make(heading,'p','','Select a chart element to edit it directly.')
   const axis=group('Axis titles')
   for(const [k,label] of [['xTitle','X'],['yTitle','Y']]){
     const row=make(axis,'div','sf-axis')
     make(row,'span','',label)
     const field=control(row,'input',k,label+' axis title')
     field.type='text';field.spellcheck=false;field.placeholder='Add title'
     const axisEdit=make(row,'button','sf-edit-axis')
     axisEdit.type='button'
     axisEdit.title='Format '+label+' axis'
     axisEdit.setAttribute('aria-label',axisEdit.title)
     axisEdit.innerHTML=icon('rightMini')
     axisEdit.addEventListener('click',()=>barFormat.openAxis(label.toLowerCase()))
     field.addEventListener('keydown',e=>{
       if(e.key==='Enter'){e.preventDefault();field.blur()}
       if(e.key==='Escape'){
         e.preventDefault();e.stopPropagation()
         field.value=axisText(k);field.blur()
       }
     })
   }
   const elements=group('Chart elements')
   menu(elements,'summaryFunc','Summary',[['mean','Mean'],['median','Median']])
   menu(elements,'errorBarType','Error bars',[['ci95','95% CI'],['ci99','99% CI'],['se','±1 SE'],['sd','±1 SD'],['ci95c','Adjusted 95%'],['none','None']])
   menu(elements,'histBins','Bins',[['-1','Automatic'],['5','5'],['10','10'],['15','15'],['20','20'],['30','30']])
   menu(elements,'chartGrid','Gridlines',[['none','None'],['horizontal','Horizontal'],['vertical','Vertical'],['both','Both']])
   const distribution=make(elements,'button','sf-line sf-distribution')
   distribution.type='button'
   distribution.innerHTML='<span></span>'+icon('rightMini')+'<small></small>'
   distribution.addEventListener('click',()=>barFormat.distribution.open(false))
   const points=make(elements,'button','sf-line sf-scatter sf-xy')
   points.type='button'
   points.innerHTML='<span>Scatter points</span>'+icon('rightMini')+'<small></small>'
   points.addEventListener('click',()=>barFormat.scatter.open('points'))
   for(const [key,title] of [['barValueLabels','Value labels'],['showDataPoints','Individual points'],['xyShowFit','Fitted line'],['xyShowCI','Confidence band']]){
     const row=make(elements,'div','sf-line sf-switch')
     const link=make(row,'button','sf-error-link',title)
     link.type='button'
     link.setAttribute('aria-label','Format '+title.toLowerCase())
     link.innerHTML+=icon('rightMini')
     link.addEventListener('click',()=>{
       if(key.startsWith('xy'))barFormat.scatter.open(key==='xyShowFit'?'fit':'band')
       else if(key==='showDataPoints')barFormat.points.open()
       else barFormat.values.open()
     })
     const field=control(row,'input',key,title)
     field.type='checkbox';field.setAttribute('role','switch')
   }
   const lines=make(elements,'button','sf-line sf-lines')
   lines.type='button'
   lines.innerHTML='<span>Lines and markers</span><small></small>'+icon('rightMini')
   lines.addEventListener('click',()=>barFormat.lines.open())
   const legend=make(elements,'button','sf-line sf-legend')
   legend.type='button'
   legend.setAttribute('aria-label','Format legend')
   legend.innerHTML='<span>Legend</span><small></small>'+icon('rightMini')
   legend.addEventListener('click',()=>barFormat.openLegend())
   const colors=group('Bar colors');colors.id='sf-colors'
   colors.parentElement.hidden=true
   make(home,'button','sf-more','All chart settings').addEventListener('click',()=>native('Chart settings'))
   home.lastChild.insertAdjacentHTML('beforeend',icon('rightMini'))
   barFormat.mount(home)
 }
 function group(name){
   const section=make(home,'section','sf-group')
   make(section,'h3','',name)
   return make(section,'div','sf-box')
 }
 function control(row,type,key,label){
   const input=make(row,type)
   input.dataset.format=key;input.setAttribute('aria-label',label)
   inputs.set(key,input)
   input.addEventListener('change',()=>{
     if(!cardRef||cardRef!==api.card()||!row.isConnected||home.hidden)return
     let value=input.type==='checkbox'?input.checked:input.value
     if(key==='barValueLabels'||key==='showDataPoints'){
       window.studioFormatWidget?.set((key==='showDataPoints'?barFormat.points:barFormat.values).show(value))
       schedule()
       return
     }
     const updates={}
     let target=key
     if(key.endsWith('Title')){
       target=titleKey(key)
       value=value.trim()
       if((!value&&input.value.length)||value===axisText(key)){input.value=axisText(key);return}
       updates[target+'Override']=true
     }
     if(layers[key]&&hidden(key)&&value&&value!=='none'){
       updates.hiddenElements=read('hiddenElements').filter(id=>id!==layers[key])
     }
     updates[target]=key==='histBins'?Number(value):value
     window.studioFormatWidget?.set(updates)
     schedule()
   })
   return input
 }
 function menu(group,key,title,items){
   const errors=key==='errorBarType'||key==='chartGrid'
   const row=make(group,errors?'div':'label','sf-line')
   if(errors){
     const link=make(row,'button','sf-error-link',title)
     link.type='button'
     link.title='Format '+title.toLowerCase()
     link.setAttribute('aria-label',link.title)
     link.innerHTML+=icon('rightMini')
     link.addEventListener('click',()=>key==='chartGrid'?barFormat.jump('grid'):barFormat.openErrors())
   }else make(row,'span','',title)
   const sel=control(row,'select',key,title)
   for(const [val,label] of items)make(sel,'option','',label).value=val
 }
 function native(label){
   requestAnimationFrame(()=>q('#psroot [data-role=chart-toolbar] button[aria-label="'+label+'"]')?.click())
 }
 const read=k=>window.studioFormatWidget?.read(k)
 // The renderer keeps titles with their variables. The panel's X and Y
 // always refer to the bottom and left axes. Scatter ignores orientation.
 function titleKey(axis){
   if(read('chartOrientation')!=='horizontal'||read('graphType')==='scatter')return axis
   return axis==='xTitle'?'yTitle':'xTitle'
 }
 function axisText(axis){
   const k=titleKey(axis)
   return String((read(k+'Override')?read(k):read(k[0]+'Label'))??'')
 }
 function fields(card){
   const type=read('graphType'),cg=['plotbuilder','rmplotbuilder'].includes(card.module),xy=card.module==='xyplotbuilder'
   const bar=cg&&type==='bar'
   const otherMean=cg&&['line','dot'].includes(type)
   const special=['corrplotbuilder','likertplotbuilder'].includes(card.module)
   const interval=read('errorBarType')
   if(barFormat.supportsErrors()&&interval&&interval!=='none')
     window.PS_SHELL.chartEditorSession().lastInterval=interval
   const axes=!special&&!(card.module==='freqplotbuilder'&&['pie','donut'].includes(type))
   const links=barFormat.specialLinks(true)
     .filter(([key])=>special||['connectors','tiles','slices','sliceText','pareto','percent','facets','histogram','density','normal','distRug','ecdf','qq','reference','qqBand'].includes(key))
   const box=q('.sf-legend',home).parentElement
   const signature=JSON.stringify(links)
   if(box.dataset.links!==signature){
     box.dataset.links=signature
     for(const item of all('[data-format-layer]',box))item.remove()
     for(const [key,title] of links){
       const row=make(box,'button','sf-line sf-legend')
       row.type='button'
       row.dataset.formatLayer=key
       make(row,'span','',title)
       row.insertAdjacentHTML('beforeend',icon('rightMini'))
       row.addEventListener('click',()=>barFormat.jump(key))
     }
   }
   const show={
     xTitle:axes,yTitle:axes,chartGrid:axes,
     summaryFunc:bar||otherMean,barValueLabels:barFormat.values.supported(),showDataPoints:barFormat.points.supported(),
     errorBarType:barFormat.supportsErrors(),
     xyShowFit:xy&&type==='scatter',xyShowCI:xy&&type==='scatter'&&read('xyFitType')!=='loess',
     histBins:card.module==='distplotbuilder'&&['histogram','histdensity'].includes(type)
   }
   for(const [k,field] of inputs){
     const axis=k.endsWith('Title')
     const val=k==='showDataPoints'?barFormat.points.showing():k==='barValueLabels'?barFormat.values.showing():axis?axisText(k):hidden(k)?(field.type==='checkbox'?false:'none'):read(k)
     field.parentElement.hidden=!show[k]||axis&&!val&&!barFormat.supportsAxes()
     if(field.parentElement.hidden)continue
     if(axis){
       q('button',field.parentElement).hidden=!barFormat.supportsAxes()
       if(doc.activeElement!==field&&field.value!==val)field.value=val
       if(field.title!==val)field.title=val
     }else if(field.type==='checkbox')field.checked=!!val
     else{
       const next=String(val??(k==='histBins'?-1:'none'))
       if(field.value!==next){
         const extra=q('[data-extra]',field)
         if(extra)extra.remove()
         if(!Array.from(field.options).some(item=>item.value===next)){
           const opt=make(field,'option','',next);opt.value=next;opt.dataset.extra=''
         }
         field.value=next
       }
     }
   }
   const distribution=q('.sf-distribution',home)
   distribution.hidden=!barFormat.distribution.supported()
   if(!distribution.hidden)q('span',distribution).textContent=barFormat.distribution.title()+' appearance'
   const scatter=q('.sf-xy',home)
   scatter.hidden=!barFormat.scatter.supported()||read('xyBin')==='square'&&!read('xyBinShowPoints')
   if(!scatter.hidden)q('small',scatter).textContent=barFormat.scatter.count()
   const lines=q('.sf-lines',home)
   lines.hidden=!barFormat.lines.supported()
   if(!lines.hidden){
     const text=barFormat.lines.dot()?'Markers':'Lines and markers'
     const label=q('span',lines),sample=q('small',lines)
     if(label.textContent!==text)label.textContent=text
     const art=barFormat.lines.summary()
     if(sample.dataset.sample!==art){sample.dataset.sample=art;sample.innerHTML=art}
   }
   const link=q('.sf-legend',home)
   link.hidden=!barFormat.supportsLegend()
   if(!link.hidden){
     const label=q('small',link)
     const state=hidden('legend')?'Hidden':hidden('legendTitle')?'Shown':read('groupLabel')||'Shown'
     if(label.textContent!==state)label.textContent=state
   }
   for(const section of all('.sf-group',home)){
     if(!section.contains($('sf-colors')))section.hidden=!q(':is(label,.sf-axis,.sf-line):not([hidden])',section)
   }
   barColors(bar||card.module==='freqplotbuilder'&&['bar','pareto'].includes(type))
 }
 function barColors(show){
   const host=$('sf-colors'),unique=new Map()
   if(show)for(const node of all('#psroot svg[data-role=gb2-chart-svg] :is(path,rect)[data-bar-cat][data-bar-group]:not([data-role]):not([data-halo-for])')){
     const name=node.dataset.barGroup||node.dataset.barCat
     if(!name||unique.has(name))continue
     unique.set(name,node)
     if(unique.size>8)break
   }
   const visible=unique.size>0&&unique.size<=8
   host.parentElement.hidden=!visible
   if(!visible)return
   const entries=Array.from(unique,([name,node])=>[name,window.studioFormatWidget.color(name),node])
   const key=JSON.stringify(entries.map(([name,fill])=>[name,fill]))
   if(key!==previousBars){
     host.replaceChildren()
     for(const [name,fill] of entries){
       const row=make(host,'button','sf-swatch')
       row.type='button';row.title=name;row.setAttribute('aria-label','Edit bars for '+name)
       make(row,'i').style.backgroundColor=fill
       make(row,'span','',name);row.insertAdjacentHTML('beforeend',icon('rightMini'))
       row.addEventListener('click',()=>requestAnimationFrame(()=>pick(choices.get(row))))
     }
     previousBars=key
   }
   entries.forEach((entry,i)=>choices.set(host.children[i],entry[2]))
 }
 // Use the mark's existing press handler, including its scope, selection
 // outline, keyboard behavior and native access to advanced formatting.
 function pick(node){
   if(!node?.isConnected)return
   const r=node.getBoundingClientRect()
   for(const kind of ['pointerdown','mousedown','pointerup','mouseup','click']){
     const C=kind.startsWith('pointer')?PointerEvent:MouseEvent
     node.dispatchEvent(new C(kind,{view:window,bubbles:true,cancelable:true,
       clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerType:'mouse',
       isPrimary:true,buttons:kind.endsWith('down')?1:0,detail:1}))
   }
 }
 function navigate(e){
   const btn=e.target.closest('button')
   if(!btn||tab.hidden||btn.disabled)return
   if(btn===baseTab)wanted=false
   if(btn===tab)wanted=true
   if(editing){
     e.preventDefault();e.stopImmediatePropagation()
     afterDock={card:cardRef,btn}
     $('ps-dock-done').click()
     schedule()
   }else if(btn===tab)usePanel(false)
 }
 function updateDetail(){
   barFormat.sync(cardRef,editing,!home.hidden)
 }
 function sync(chart,card,desktop,graph,live){
   if(!tab)return
   const ready=!!(desktop&&chart&&graph&&window.studioFormatWidget)
   if(cardRef!==card){
     cardRef=card
     wanted=!!card?.firstChart
     afterDock=null
   }
   editing=!!(ready&&live&&!dockShowingStats())
   tab.hidden=!desktop
   tab.disabled=!ready
   if(editing){
     wanted=true
     action.disabled=false
     const trigger=chartBtn('Statistics')
     statsTab.disabled=!trigger||trigger.disabled
     if(!statsTab.disabled)body.classList.add('sl-tab-ready')
   }
   const active=ready&&wanted&&!mode&&!live&&statsTab.getAttribute('aria-pressed')!=='true'
   tab.setAttribute('aria-pressed',String(active||editing))
   if(active||editing)baseTab.setAttribute('aria-pressed','false')
   chartPane.classList.toggle('sf-format',active)
   chartPane.classList.toggle('sf-editing',editing)
   home.hidden=!active
   if(active)fields(card)
   updateDetail()
   if(afterDock&&(!live||!ready)){
     const dest=afterDock
     afterDock=null
     if(ready&&dest.card===card)requestAnimationFrame(()=>{
       if(dest.card!==api.card()||app.workspace()!=='chart')return
       dest.btn.click()
       dest.btn.focus({preventScroll:true})
     })
   }
 }
 return {mount,sync,updateDetail,setup:()=>{wanted=false},get tab(){return tab}}
})()

// Inline bar editor. Appearance has one explicit scope. Both entry points
// share a single arrangement form with chart-wide option keys.
const barFormat=(()=>{
function studioMovementKeys(parent,guides){
   const details=document.createElement('details')
   details.className='sr-keys'
   const alt=/Mac|iPhone|iPad/.test(navigator.platform)?'Option':'Alt'
   const heading=document.createElement('summary')
   heading.textContent='Move precisely'
   details.append(heading)
   for(const [key,label] of [['Arrow','Move 1 px'],['Shift + Arrow','Move 10 px'],[alt+' + Shift + Arrow','Move ¼ px']]){
     const row=document.createElement('div')
     const code=document.createElement('kbd')
     code.textContent=key
     row.append(code,label)
     details.append(row)
   }
   const help=document.createElement('p')
   help.textContent='Select the element on the chart first.'+(guides?' Drag near an edge or center to align. Hold Space during a drag to skip snapping.':'')
   details.append(help)
   parent.append(details)
   return details
}
window.studioReviewOpen=(key,field,node)=>{
   const chart=api.card()
   if(key==='bar'&&node?.isConnected){
     barScope.pick(node)
     elementPicker.jump(key,node.dataset.barGroup)
   }else elementPicker.jump(key)
   let remaining=45
   function show(){
     if(api.card()!==chart)return
     const pane=document.getElementById('ps-engine-dock')
     const target=field&&pane?.querySelector(field)
     if(field&&!target?.getClientRects().length&&remaining-->0)return requestAnimationFrame(show)
     if(target){
       if(target.matches('button[aria-expanded=false]'))target.click()
       target.scrollIntoView({block:'nearest'})
       if(target.matches('button,input'))target.focus({preventScroll:true})
     }else{
       document.querySelector('#psroot [data-role=gb2-chart-svg]')?.focus({preventScroll:true})
     }
   }
   requestAnimationFrame(()=>requestAnimationFrame(show))
}

// Keep Option-drag available for copying an annotation. While a pointer
// is down on a movable object Space releases the magnetic guides instead.
let studioDragging=null
const releaseGuides=()=>{
  studioDragging=null
  window.studioFreeDrag=false
}
window.addEventListener('pointerdown',event=>{
  releaseGuides()
  window.studioDismissPreview?.()
  const target=event.target
  if(event.button!==0||!target.closest?.('#psroot svg[data-role=gb2-chart-svg]'))return
  if(target.closest('[data-ann-id],[data-role=legend-bg],[data-role=legend-swatch],text'))
    studioDragging=event.pointerId
},true)
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,event=>{
  if(event.pointerId===studioDragging)setTimeout(releaseGuides,0)
},true)
window.addEventListener('blur',releaseGuides)
for(const type of ['keydown','keyup'])window.addEventListener(type,event=>{
  if(type==='keydown'&&event.key.startsWith('Arrow'))window.studioDismissPreview?.()
  if(studioDragging==null||event.key!==' '||event.metaKey||event.ctrlKey)return
  if(event.target.matches?.('input,select,textarea,[contenteditable=true]'))return
  event.preventDefault()
  event.stopImmediatePropagation()
  window.studioFreeDrag=type==='keydown'
},true)


 const widget=()=>window.studioFormatWidget, read=k=>widget()?.read(k)
 const list=k=>Array.isArray(read(k))?read(k):[]
 const row=(key,name)=>list(key).find(x=>x?.original===name)||{}
 const grouped=()=>widget().grouped()
 const cap=k=>k[0].toUpperCase()+k.slice(1)
 const groups={color:'groupColors',opacity:'groupOpacities',cornerRadius:'groupCornerRadii'}
 const texture=['pattern','patternColor','density','angle','thickness']
 const patternNames=['none','stripes','diagonal','crosshatch','dots','plus','checkerboard','triangles','waves','zigzag']
 const patternLabels=['Solid','Stripes','Lines','Crosshatch','Dots','Plus marks','Checkerboard','Triangles','Waves','Zigzag']
 const prop=k=>k.startsWith('border')?k[6].toLowerCase()+k.slice(7):k
 const globalKey=k=>['angle','thickness','density'].includes(k)?'barPattern'+cap(k):'bar'+cap(k)
 const storeKey=k=>!grouped()?'categoryStyles':groups[k]||(texture.includes(k)?'groupPatterns':'groupBorders')
 const get=(k,name)=>{
   const entry=row(storeKey(k),name)
   const value=entry[grouped()?prop(k):k]
   if(value!==''&&value!=null&&value!==-1)return value
   if(k==='color')return widget().color(name)
   if(k==='pattern')return read('barPattern')||'none'
   return read(globalKey(k))
 }
 const rounded=n=>Math.round(n*1000)/1000
 const palette=['#31639b','#21847d','#bc6942','#902634','#da9044','#627f37','#655294','#5aafbf','#172e4c','#9baabd','#ffffff','transparent']
 const pens={fill:'M4 15 14 5l5 5-10 10H4zM12 7l5 5M16 3l2-2 5 5-2 2',space:'M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3',order:'M5 4v16m-3-3 3 3 3-3M11 6h10m-10 6h7m-7 6h4',upright:'M3 3v17h18M8 15v-4m5 4V5m5 10V8',sideways:'M3 3v17h18M8 6h5m-5 5h12m-12 5h9',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',check:'m5 12 4 4 10-10',corner:'M4 19V9a5 5 0 0 1 5-5h10M5 14h5v5M15 4v5h5',border:'M4 4h16v16H4z',drop:'M6 11l6-8 6 8a7 7 0 1 1-12 0Z'}
 const icon=k=>'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+pens[k]+'"/></svg>'
 const edit=div('bf','bf-edit'),arr=div('bf','bf-arrange')
 const el=(sel,root=edit)=>q(sel,root)
 let activeTitle=false,scopeAll=false,selected='',lastChart=null,lastWidget=null,home,first=false,gapPicked=false,priorPanel='',active=false
 const appearance=div('bf-appearance')
 // One inline color editor. Adapters supply the target and own each change.
// Until release, only the renderer sees a trial color.
const colors=(()=>{
 const tools=()=>widget().colorTools
 const normal=v=>{
   const s=String(v||'').trim().replace(/^#/,'').toLowerCase()
   return /^[\da-f]{6}$/.test(s)?'#'+s:/^[\da-f]{3}$/.test(s)?'#'+s.replace(/./g,'$&$&'):''
 }
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
 const glyph=d=>'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
 const rgbHex=rgb=>tools().hex(rgb.r,rgb.g,rgb.b)
 const fromHex=(value,fn)=>{
   const {r,g,b}=tools().rgb(value)
   return fn(r,g,b)
 }
 const channelNames={RGB:['Red','Green','Blue'],HSL:['Hue in degrees','Saturation in percent','Lightness in percent']}
 const light=hex=>fromHex(hex,(r,g,b)=>r*.299+g*.587+b*.114)>150
 const unique=items=>[...new Set(items.map(normal).filter(Boolean))]
 let target=null,mode='HEX',view='swatches',session=0,gesture=null
 let hsv,hex,base,before,chosen,frame=0,exactHSL=null
 const box=div('cp','studio-color')
 box.setAttribute('role','group')
 const find=s=>el(s,box)
 const field=k=>find('[data-cp="'+k+'"]')
 const stop=e=>e.stopPropagation()
 const opacityHints=new Map()
 function visibility(input){
   const item=opacityHints.get(input.dataset.bf)
   if(!item)return
   // An empty numeric field means a mixed selection, not zero opacity.
   item.note.hidden=item.row.hidden||input.value!=='0'
 }
 function mount(){
   for(const [key,part] of Object.entries({'bv-opacity':'fill','xy-opacity':'point fill','xy-shading':'confidence band','ln-lineOpacity':'line','pt-opacity':'point fill',opacity:'bar fill',borderOpacity:'bar border'})){
     const row=el('[data-row="'+key+'"]'),note=div('cp-visibility','cp-hint-'+key)
     note.hidden=true
     note.setAttribute('role','status')
     note.innerHTML=glyph('m3 3 18 18M9.4 5.5c5.7-1.6 10.2 2.4 12.6 6.5-.8 1.4-1.9 2.8-3.1 3.9M6 6.8C4.4 8 3 9.9 2 12c3 5 8.3 8.7 14.3 5.5M10 10a3 3 0 0 0 4 4')+
       'At 0% opacity, the '+part+' is hidden.'
     row.after(note)
     const input=el('input[type=number]',row)
     opacityHints.set(key,{row,note,input})
   }
   for(const [name,k] of [['custom','color'],['eb-custom','errorBarColor']]){
     const button=el('[data-act="'+name+'"]')
     button.dataset.paint=k
     button.setAttribute('aria-expanded','false')
   }
   box.innerHTML='<div class="cp-chips" data-cp="chart"><span>Chart</span><div></div></div>'+
     '<div class="cp-chips" data-cp="recent" hidden><span>Recent</span><div></div></div>'+
     '<div class="cp-tabs" role="tablist" aria-label="Choose color visually">'+
     '<button type="button" role="tab" id="cp-swatches-tab" aria-controls="cp-library" data-cp="swatches">Swatches</button>'+
     '<button type="button" role="tab" id="cp-spectrum-tab" aria-controls="cp-spectrum" data-cp="spectrum">Spectrum</button></div>'+
     '<div class="cp-grid cp-chips" role="tabpanel" id="cp-library" aria-labelledby="cp-swatches-tab" data-cp="library" hidden><div></div></div>'+
     '<div class="cp-spectrum" role="tabpanel" id="cp-spectrum" aria-labelledby="cp-spectrum-tab" hidden>'+
     '<div class="cp-square" data-cp="sv" tabindex="0" role="group" aria-label="Saturation and brightness. Use left and right for saturation, up and down for brightness."><i></i></div>'+
     '<div class="cp-hue" data-cp="hue" tabindex="0" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="360"><i></i></div></div>'+
     '<div class="cp-entry"><select aria-label="Color format" data-cp="mode"><option>HEX</option><option>RGB</option><option>HSL</option></select>'+
     '<input type="text" data-cp="hex" aria-label="Hex color" autocomplete="off" autocapitalize="characters" spellcheck="false">'+
     '<div class="cp-values" hidden>'+[0,1,2].map(i=>'<label><span></span><input type="text" inputmode="numeric" autocomplete="off" data-cp="'+i+'"></label>').join('')+'</div>'+
     '<button type="button" data-cp="eye" title="Sample a color from the screen" aria-label="Sample a color from the screen">'+glyph('m13 6 4-4a3 3 0 0 1 4 4l-4 4m-6-5 7 7M3 18l10-10 3 3L6 21H3z')+'</button></div>'+
     '<div class="cp-note" role="status" hidden></div>'+
     '<div class="cp-foot"><button type="button" data-cp="before">'+
     glyph('M4 5v6h6M4.5 10A8 8 0 1 1 6 17')+'<i></i><span>Original</span></button>'+
     glyph('M4 12h16m-6-6 6 6-6 6')+'<span data-cp="after"><i></i>New</span>'+
     '<button type="button" data-cp="done">Close</button></div>'
   window.studioAdvancedColor=advanced
   field('eye').hidden=typeof window.EyeDropper!=='function'
   for(const k of ['sv','hue']){
     const bar=field(k)
     bar.addEventListener('pointerdown',e=>begin(bar,e,k))
     bar.addEventListener('pointermove',e=>move(e))
     bar.addEventListener('pointerup',e=>{
       if(gesture?.pointer!==e.pointerId)return
       move(e)
       finish(true)
     })
     for(const type of ['pointercancel','lostpointercapture'])bar.addEventListener(type,e=>{
       if(gesture?.pointer===e.pointerId)finish(false)
     })
     bar.addEventListener('keydown',e=>arrows(e,k))
     bar.addEventListener('keyup',e=>{
       if(gesture?.keyboard&&e.key.startsWith('Arrow'))finish(true)
     })
     bar.addEventListener('blur',()=>{if(gesture?.keyboard)finish(true)})
   }
   box.addEventListener('click',e=>{
     e.stopPropagation()
     const b=e.target.closest('button')
     if(!b)return
     if(b.dataset.color)return choose(b.dataset.color)
     if(b.dataset.cp==='done')return close(true)
     if(b.dataset.cp==='before'){
       if(target.auto)return target.apply(target.key==='pt-color'?null:'')
       if(before)return choose(before)
       if(['color','bv-color','fd-fill'].includes(target.key)&&target.value==='transparent')quick(target.key,'transparent')
       return
     }
     if(b.getAttribute('role')==='tab')return showView(b.dataset.cp)
     if(b.dataset.cp==='eye')sample()
   })
   find('.cp-tabs').addEventListener('keydown',e=>{
     const other=view==='swatches'?'spectrum':'swatches'
     const next={ArrowLeft:other,ArrowRight:other,Home:'swatches',End:'spectrum'}[e.key]
     if(!next)return
     e.preventDefault()
     showView(next)
     field(next).focus({preventScroll:true})
   })
   // Tab stops once per palette. Arrows move focus without applying a color.
   for(const row of all('.cp-chips',box))row.addEventListener('keydown',e=>{
     const items=all('button',row),index=items.indexOf(e.target)
     if(index<0)return
     const across=row===field('library')?12:items.length
     const next={ArrowRight:index+1,ArrowLeft:index-1,ArrowDown:index+across,ArrowUp:index-across,Home:0,End:items.length-1}[e.key]
     if(next===undefined)return
     e.preventDefault()
     const b=items[clamp(next,0,items.length-1)]
     e.target.tabIndex=-1;b.tabIndex=0;b.focus()
   })
   box.addEventListener('change',e=>{
     e.stopPropagation()
     if(e.target===field('mode')){
       if(box.contains(doc.activeElement)&&doc.activeElement.tagName==='INPUT')doc.activeElement.blur()
       mode=e.target.value
       displayMode()
       render()
     }else if(e.target.tagName==='INPUT')typed(e.target)
   })
   box.addEventListener('input',e=>{e.stopPropagation();note('')})
   box.addEventListener('keydown',e=>{
     e.stopPropagation()
     if(e.key==='Enter'&&e.target.tagName==='INPUT'){
       e.preventDefault()
       typed(e.target)
       e.target.select()
     }
   })
   for(const type of ['pointerdown','mousedown'])box.addEventListener(type,stop)
   window.addEventListener('blur',()=>finish(false))
 }
 function note(message){
   const n=find('.cp-note')
   n.textContent=message
   n.hidden=!message
 }
 function displayMode(){
   const single=mode==='HEX'
   field('mode').value=mode
   field('hex').dataset.mode='HEX'
   field('hex').hidden=!single
   find('.cp-values').hidden=single
   if(!single)channelNames[mode].forEach((label,i)=>{
     const input=field(i)
     input.dataset.mode=mode
     input.setAttribute('aria-label',label)
     input.title=label
     el('span',input.parentElement).textContent=mode[i]
   })
   note('')
 }
 function typed(input){
   // A format switch can deliver the previous field's blur after it hides.
   if(!target||input.closest('[hidden]')||input.dataset.mode!==mode)return
   if(mode==='HEX'){
     const color=normal(input.value)
     if(!color){note('Enter 3 or 6 hex digits, like #21847D.');return}
     choose(color)
   }else{
     const index=Number(input.dataset.cp),limit=mode==='RGB'?255:index===0?360:100
     if(!/^\d+$/.test(input.value)||Number(input.value)>limit){
       note('Enter a value from 0 to '+limit+'.')
       return
     }
     const {r,g,b}=tools().rgb(hex)
     if(mode==='RGB'){
       const rgb=[r,g,b]
       rgb[index]=Number(input.value)
       choose(tools().hex(...rgb))
     }else{
       const hsl=tools().hsl(r,g,b)
       if(!hsl.s)hsl.h=hsv.h
       // Black and white do not encode hue or saturation. Preserve what
       // was typed so H, S and L can be entered in any order.
       const parts=exactHSL?.slice()||[hsl.h,hsl.s,hsl.l]
       parts[index]=Number(input.value)/(index===0?1:100)
       hsv.h=parts[0]
       choose(rgbHex(tools().fromHSL(...parts)),false,parts)
     }
   }
 }
 async function sample(){
   const version=session
   try{
     const {sRGBHex}=await new window.EyeDropper().open()
     if(version===session&&target&&normal(sRGBHex))choose(normal(sRGBHex))
   }catch(e){
     if(version===session&&e.name!=='AbortError')note('Screen sampling is unavailable here.')
   }
 }
 function shortcuts(host,value,isError,initial=[]){
   const theme=tools().theme()
   // Keep each shortcut in place between consecutive color edits.
   const signature=JSON.stringify([theme,lastChart?.id,grouped(),read('graphType'),selected])
   if(host.dataset.scheme!==signature){
     const accents=read('chartPalette')==='default'?palette.slice(0,8):theme
     const grays=isError?['#1a304a','#000000','#555e6b','#9baabd','#cedbea','#ffffff']:palette.slice(8,11)
     const colors=unique([...initial,...tools().colors().slice(0,3),...accents,...theme,...palette])
       .filter(c=>!grays.includes(c))
     if(isError&&read('chartPalette')==='default'){
       // Reserve the last two accent slots for the garden green and violet.
       colors.splice(4,colors.length,...palette.slice(5,7).filter(c=>!colors.slice(0,4).includes(c)))
       for(const c of accents)if(colors.length<6&&!colors.includes(c))colors.push(c)
     }
     const row=isError?[...grays,...colors.slice(0,6)]:[...colors.slice(0,8),...grays,'transparent']
     host.replaceChildren()
     for(const c of row){
       const clear=c==='transparent'
       const label=clear?'No fill':(isError?'Error bar color ':'Fill ')+c.toUpperCase()
       host.insertAdjacentHTML('beforeend',button(isError?'eb-ink':'fill',icon('check'),label,clear?'bf-clear':''))
       const b=host.lastChild
       b.dataset[isError?'ink':'fill']=c
       b.style.backgroundColor=c
       b.style.color=clear||light(c)?'#102844':'#fff'
     }
     host.dataset.scheme=signature
   }
   for(const b of host.children)b.setAttribute('aria-pressed',String((b.dataset.fill||b.dataset.ink)===value))
 }
 function shade(list,items,label){
   const line=field(list),host=el('div',line)
   // Reserve the row from the first opening. A first color should never
   // move the grid, spectrum or entry fields under a pointer.
   line.hidden=list!=='recent'&&!items.length
   const id=items.join(',')
   if(host.dataset.items===id)return
   host.dataset.items=id
   const focus=host.contains(doc.activeElement)?doc.activeElement.dataset.color:null
   host.replaceChildren()
   for(const c of items){
     const b=doc.createElement('button')
     b.type='button';b.dataset.color=c
     b.title=c.toUpperCase()
     b.setAttribute('aria-label',label+' '+b.title)
     b.style.backgroundColor=c
     b.style.color=light(c)?'#123355':'#fff'
     b.innerHTML=icon('check')
     host.appendChild(b)
     if(focus===c)b.focus({preventScroll:true})
   }
 }
 function showView(next){
   view=next
   for(const name of ['swatches','spectrum']){
     field(name).setAttribute('aria-selected',String(view===name))
     field(name).tabIndex=view===name?0:-1
   }
   if(view==='swatches')shade('library',tools().swatches(),'Swatch')
   field('library').hidden=view!=='swatches'
   find('.cp-spectrum').hidden=view!=='spectrum'
   render()
 }
 function swatches(){
   const palette=tools()
   // Freeze the source palette for a gesture so targets don't move.
   shade('chart',target.chart,'Chart color')
   shade('recent',unique(palette.recent()).slice(0,8),'Recent color')
 }
 function setHSV(color){
   exactHSL=null
   const next=fromHex(color,tools().hsv)
   if(!next.s&&hsv)next.h=hsv.h
   hsv=next
   hex=color
 }
 function render(){
   const {h,s,v}=hsv
   const square=field('sv'),hue=field('hue')
   square.style.backgroundColor=rgbHex(tools().fromHSV(h,1,1))
   square.style.setProperty('--x',(100*s)+'%')
   square.style.setProperty('--y',(100*(1-v))+'%')
   square.setAttribute('aria-description','Saturation '+Math.round(s*100)+'%, brightness '+Math.round(v*100)+'%')
   hue.style.setProperty('--x',h/3.6+'%')
   hue.setAttribute('aria-valuenow',Math.round(h))
   hue.setAttribute('aria-valuetext',Math.round(h)+' degrees')
   field('hex').value=chosen?hex.toUpperCase():''
   field('hex').placeholder=target.value==='transparent'?'No fill':'Varies'
   if(mode!=='HEX'){
     const {r,g,b}=tools().rgb(hex)
     const hsl=tools().hsl(r,g,b)
     const channels=mode==='RGB'?[r,g,b]:exactHSL&&!gesture?
       [exactHSL[0],100*exactHSL[1],100*exactHSL[2]]:[h,100*hsl.s,100*hsl.l]
     channels.forEach((val,i)=>field(i).value=chosen?Math.round(val):'')
   }
   const current=chosen?hex:''
   // A color may be present in the chart, history and grid at once.
   // Keep one visible check, preferring the active palette.
   let checked=false
   for(const row of [field('library'),field('chart'),field('recent')]){
     if(row.hidden)continue
     const buttons=all('button',row)
     const focus=buttons.includes(doc.activeElement)?doc.activeElement:null
     const entry=focus||buttons.find(b=>b.dataset.color===current)||buttons[0]
     for(const b of buttons){
       const match=b.dataset.color===current
       if(String(match)!==b.getAttribute('aria-pressed'))b.setAttribute('aria-pressed',String(match))
       b.classList.toggle('cp-selected',match&&!checked)
       if(match)checked=true
       const index=b===entry?0:-1
       if(b.tabIndex!==index)b.tabIndex=index
     }
   }
   const after=field('after')
   el('i',after).style.backgroundColor=current
   el('i',after).className=chosen?'':el('i',field('before')).className
   after.title=current.toUpperCase()
   const clearable=['color','bv-color','fd-fill'].includes(target.key)&&target.value==='transparent'
   field('before').disabled=target.auto?automatic(target.key):clearable?!chosen:!before||before===current
   if(target.button&&chosen)paintChip(target.button,hex)
 }
 function paintChip(button,value){
   const chip=el('i',button)||button
   const color=normal(value)
   chip.classList.toggle('bf-mixed',value==='mixed')
   chip.classList.toggle('bf-clear',value==='transparent')
   chip.style.backgroundColor=color
   // Reflect a point color while dragging. Pale colors need a contrasting
   // edge on the white shape control, even when the chart uses no outline.
   if(['xy-color','xy-fitColor','pt-color','ln-color','ln-linePointColor'].includes(button.dataset.paint)){
     const pair=button.closest('.pt-pair,.xy-ink')
     pair.style.setProperty('--pt-sample',color)
     pair.classList.toggle('pt-pale',!!color&&light(color))
   }
 }
 function quick(key,v){
   if(!widget())return
   if(normal(v))tools().remember(v)
   if(key.startsWith('fd-'))family.paint(key,v)
   else if(key.startsWith('bv-'))distribution.change(key,v)
   else if(key.startsWith('xy-'))scatter.change(key,v)
   else if(key.startsWith('ln-'))lines.change(key,v)
   else if(key.startsWith('pt-'))points.change(key,v)
   else if(key.startsWith('vl-'))values.change(key,v)
   else if(key.startsWith('lg-'))legend.change(key,v)
   else if(key.startsWith('ax-'))axes.change(key,v)
   else if(key==='errorBarColor')errors.change(key,v)
   else style(key,v)
 }
 function choose(value,keepHSV=false,parts=null){
   if(!target||!value)return
   note('')
   const changed=!chosen||value!==base
   if(!keepHSV)setHSV(value)
   // A quick tap can release before the first animation frame.
   hex=value
   exactHSL=parts
   base=value
   chosen=true
   if(changed)target.apply(value)
   if(!target)return
   swatches()
   render()
 }
 function begin(bar,e,k){
   if(!target||gesture||e.button!==0)return
   e.preventDefault()
   bar.focus({preventScroll:true})
   bar.setPointerCapture(e.pointerId)
   gesture={pointer:e.pointerId,k,bounds:bar.getBoundingClientRect(),initial:{...hsv},chosen}
   move(e)
 }
 function move(e){
   if(!gesture||gesture.pointer!==e.pointerId)return
   const {bounds:r,k}=gesture
   const x=clamp((e.clientX-r.left)/r.width)
   if(k==='sv'){
     hsv.s=x
     hsv.v=clamp(1-(e.clientY-r.top)/r.height)
   }else hsv.h=x*360
   queue()
 }
 function arrows(e,k){
   if(!e.key.startsWith('Arrow')||!target||gesture?.pointer!=null)return
   e.preventDefault()
   gesture??={keyboard:true,k,initial:{...hsv},chosen}
   const amount=(e.shiftKey?10:1)*(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)
   if(k==='hue')hsv.h=clamp(hsv.h+amount,0,360)
   else if(['ArrowUp','ArrowDown'].includes(e.key))hsv.v=clamp(hsv.v+amount/100)
   else hsv.s=clamp(hsv.s+amount/100)
   queue()
 }
 function paint(){
   if(!gesture||!target)return
   hex=rgbHex(tools().fromHSV(hsv.h,hsv.s,hsv.v))
   chosen=true
   render()
   gesture.renderer??=target.preview()
   gesture.renderer?.paint(hex)
 }
 function queue(){
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})
 }
 function finish(accept){
   if(!gesture)return
   cancelAnimationFrame(frame);frame=0
   const prior=gesture
   gesture=null
   if(!target)return
   const next=rgbHex(tools().fromHSV(hsv.h,hsv.s,hsv.v))
   chosen=prior.chosen
   if(!accept||next===base&&chosen){
     prior.renderer?.restore()
     if(!accept)hsv=prior.initial
     else exactHSL=null
     hex=base
     refresh()
     render()
   }else choose(next,true)
 }
 // Restoring an inherited color must also restore its link to the chart.
 // Some editors show an Auto toggle, others hide their reset link in Auto.
 function automatic(key){
   if(key.startsWith('fd-'))return family.auto(key)
   if(key.startsWith('xy-'))return scatter.auto(key)
   if(key.startsWith('ln-'))return lines.auto(key)
   if(key==='pt-color'||key==='vl-Color'){
     const name=key==='pt-color'?'pt-auto':'vl-Auto'
     return el('[data-act="'+name+'"]').getAttribute('aria-pressed')==='true'
   }
   if(key==='patternColor')return el('[data-act=auto]').hidden
   if(key==='ax-AxisColor'||key==='ax-TickColor')return el('[data-act="'+key+'Auto"]').hidden
   return false
 }
 function start(options){
   session++
   target=options
   const k=target.key
   if(k==='color'||k==='errorBarColor')field('hex').dataset.bf=k
   else delete field('hex').dataset.bf
   box.setAttribute('aria-label',target.label)
   // Inline pickers stay open across edits. Original belongs to the
   // starting selection, including the single-bar vs all-bars scope.
   target.scopeAll=scopeAll
   target.auto=target.original?.auto??automatic(k)
   const current=normal(target.value)
   if(target.original)target.value=target.original.value
   before=normal(target.value)
   chosen=!!current
   base=current||'#31639b'
   hsv=null
   setHSV(base)
   const original=field('before')
   el('i',original).className=before?'':target.value==='transparent'?'cp-none':'cp-mixed'
   el('i',original).style.backgroundColor=before
   original.title=target.auto?'Restore automatic color':before?'Restore original color '+before.toUpperCase():
     target.value==='transparent'?'Restore no fill':'Original colors vary. Use Undo to reverse a change.'
   el('span',original).textContent=target.auto||before||target.value==='transparent'?'Original':'Varies'
   original.setAttribute('aria-label',original.title)
   const c=tools(),source=unique(c.colors())
   const accents=unique([...source,...c.theme()]).filter(c=>!['#000000','#8191a3','#ffffff'].includes(c))
   target.chart=['color','fd-fill','errorBarColor'].includes(k)?[]:[...accents.slice(0,5),'#000000','#8191a3','#ffffff']
   target.engine=widget()
   target.host.append(box)
   box.classList.toggle('cp-series',k.startsWith('lg-Series-'))
   displayMode()
   swatches()
   showView(view)
 }
 function advanced(host,value,paint,apply,dismiss){
   if(target?.button||active)return
   // The renderer can reuse the same host when changing targets. Its new
   // callbacks are already registered, so never dismiss it on that handoff.
   if(target?.host===host||target&&!box.isConnected){
     cancelAnimationFrame(frame);frame=0;gesture=null;target=null
   }else close()
   chartSettings.placePicker(host)
   const original=annotationPanel.placePicker(host,value)
   start({host,value,original,key:'advanced',label:'Custom color',dismiss,apply,
     preview:()=>paint?{paint,restore:()=>paint(base)}:null})
   reveal(box)
 }
 function click(button,restoring=false){
   const k=button.dataset.paint
   if(!k)return false
   const wasOpen=target?.button===button
   close()
   if(wasOpen)return true
   visuals.close()
   let host=button.getAttribute('aria-controls')&&$(button.getAttribute('aria-controls'))
   if(!host){
     host=div('cp-host','cp-'+k)
     button.closest('.bf-inline,.ax-font,.lg-entry').after(host)
     button.setAttribute('aria-controls',host.id)
   }
   host.hidden=false
   button.setAttribute('aria-expanded','true')
   start({host,button,key:k,value:button.value,original:restoring?.original,label:button.getAttribute('aria-label'),
     apply:value=>quick(k,value),
     preview:()=>k.startsWith('fd-')?family.preview(k):distributionActive?distribution.preview(k):scatterActive?scatter.preview(k):lineActive?lines.preview(k):pointsActive?points.preview(k):valuesActive?values.preview(k):legendActive?legend.preview(k):axisActive?axes.preview(k):barScope.preview(k,scopeAll?'':selected)})
   if(restoring)return true
   reveal(host)
   if(button.matches(':focus-visible'))field(view).focus({preventScroll:true})
   return true
 }
 function close(focus=false){
   if(!target)return
   finish(false)
   const prev=target
   target=null
   session++
   box.remove()
   if(prev.button){
     prev.host.hidden=true
     prev.button.setAttribute('aria-expanded','false')
     if(focus)prev.button.focus({preventScroll:true})
   }else if(prev.host.isConnected){annotationPanel.dismissPicker(prev.host);prev.dismiss()}
 }
 function keydown(e){
   if(!target||e.key!=='Escape'||!box.isConnected||preview||!box.offsetWidth)return false
   e.preventDefault();e.stopPropagation()
   if(gesture)finish(false)
   else if(e.target.tagName==='INPUT'&&box.contains(e.target)){
     note('');render()
     field(view==='swatches'?'mode':'sv').focus({preventScroll:true})
   }
   else close(true)
   return true
 }
 function refresh(){
   for(const b of all('.bf-chip',edit)){
     const input=el('input[type=text]',b.parentElement)
     if(input?.dataset.bf===b.dataset.paint){
       b.value=input.classList.contains('bf-varies')?'mixed':normal(input.value)
       if(!b.value&&b.dataset.paint==='patternColor'){
         const inks=unique((scopeAll?tools().colors():[widget().color(selected)]).map(c=>tools().inkForFill(c)))
         b.value=inks.length===1?inks[0]:'mixed'
       }
     }
     paintChip(b,b.value)
   }
   for(const b of all('.bf-palette [data-paint]',edit)){
     const i=el('i',b)
     i.className=b.value==='mixed'?'bf-mixed':b.value==='transparent'?'bf-clear':''
     i.style.backgroundColor=normal(b.value)
   }
 }
 function sync(){
   for(const {input} of opacityHints.values())visibility(input)
   refresh()
   if(!target?.button)return
   if(target.scopeAll!==scopeAll||target.button.closest('[hidden]'))return close()
   if(gesture){
     if(widget()!==target.engine){gesture.renderer=null;target.engine=widget();queue()}
     return
   }
   const next=normal(target.button.value)
   if(next&&(!chosen||next!==base)){
     base=next;chosen=true;setHSV(next)
   }else if(!next)chosen=false
   swatches()
   if(!box.contains(doc.activeElement)||doc.activeElement.tagName!=='INPUT')render()
 }
 function snapshot(){
   if(target?.button)return {key:target.key,view,mode,original:{value:target.value,auto:target.auto}}
 }
 function resume(saved){
   const b=Array.from(all('[data-paint]',edit)).find(n=>n.dataset.paint===saved.key&&n.offsetHeight)
   if(!b)return
   view=saved.view;mode=saved.mode
   click(b,saved)
 }
 return {snapshot,resume,mount,sync,click,close,keydown,quick,shortcuts,visibility}
})()

 // Samples are shortcuts to the same fields as typing or dragging. Keep their
// buttons mounted across native redraws so keyboard focus and scroll survive.
const visuals=(()=>{
 const rows=new Map()
 const strokes={solid:'none',dashed:'6 4',longdash:'11 5',dotted:'2 3'}
 const menus=new Map()
 let open=null
 const svg=(width,height,inside)=>'<svg viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" aria-hidden="true">'+inside+'</svg>'
 const stroke=(style,width=2)=>svg(42,12,'<path d="M1 6H41" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="'+width+'" stroke-dasharray="'+(strokes[style]||'none')+'"/>')
 const angle=v=>svg(27,25,'<text text-anchor="middle" x="13.5" y="16.5" fill="currentColor" font-size="11" font-weight="600" transform="rotate('+v+' 13.5 12.5)">Abc</text>')
 const ticks=(v,width=1.6)=>{
   const from=v==='out'?12:5,to=v==='in'?12:19
   return svg(42,24,'<g class="vs-tick"><path fill="currentColor" opacity=".105" d="M5 1H37V12H5Z"/>'+
     '<path fill="none" stroke="currentColor" stroke-width="'+width+'" d="M5 12H37'+[10,21,32].map(x=>'M'+x+' '+from+'V'+to).join('')+'"/></g>')
 }
 const fieldFor=k=>el('[data-bf="'+k+'"]:not([type=range])')
 const apply=(input,v)=>{
   // Choosing the remembered group also exits the All groups scope.
   if(input.value===v&&!['xy-scope','bv-scope'].includes(input.dataset.bf))return
   input.value=v
   input.dispatchEvent(new Event('change',{bubbles:true}))
 }
 function art(node,source){
   if(node.dataset.art!==source){node.innerHTML=source;node.dataset.art=source}
 }
 // Only the current sample is visible until the picker opens. Keep the
 // select as the single source of option labels and of committed values.
 function picker(key,label,draw){
   const input=fieldFor(key),pattern=key==='pattern'||key==='fd-barPattern'
   const host=div('vs-picker '+(pattern?'vs-pattern':'vs-line'))
   const id='vs-'+key
   host.innerHTML='<button type="button" class="vs-trigger" data-picker="'+key+'" role="combobox" aria-label="'+label+
     '" aria-controls="'+id+'" aria-expanded="false" aria-haspopup="listbox"><i aria-hidden="true">'+
     (pattern?'<svg width="100%" height="100%"><defs></defs><rect width="100%" height="100%"/></svg>':'')+
     '</i><span></span>'+icon('down')+'</button><div class="vs-list" id="'+id+'" role="listbox" aria-label="'+label+'" hidden></div>'
   input.after(host)
   const trigger=el('button',host),group=el('.vs-list',host)
   const menu={input,host,trigger,group,draw,items:[],index:0}
   menus.set(key,menu)
   fillOptions(key)
   // Keep focus on the combobox while a pointer selects a list item.
   // In WebKit a second click can blur the trigger before its click fires.
   trigger.addEventListener('mousedown',e=>{if(e.button===0&&open===menu)e.preventDefault()})
   group.addEventListener('mousedown',e=>e.preventDefault())
   group.addEventListener('pointermove',e=>{
     if(open!==menu||e.pointerType!=='mouse')return
     const i=menu.items.indexOf(e.target.closest('[role=option]'))
     if(i>=0&&i!==menu.index)point(i,false)
   })
   group.addEventListener('click',e=>{
     const item=e.target.closest('[role=option]')
     if(!item||open!==menu)return
     e.stopPropagation()
     close()
     trigger.focus({preventScroll:true})
     apply(input,item.dataset.v)
   })
   trigger.addEventListener('blur',()=>{if(open===menu)close()})
 }
 // Point groups can change as columns are reassigned or renamed. Keep
 // the same focused trigger and never use a dataset label as an HTML id.
 function fillOptions(key){
   const menu=menus.get(key)
   if(open===menu)close()
   const {input,group,draw,items}=menu,pattern=key==='pattern'||key==='fd-barPattern',scope=key.endsWith('-scope')
   group.replaceChildren()
   items.length=0
   for(const option of input.options){
     const item=div('vs-option')
     item.setAttribute('role','option')
     item.id=group.id+'-'+(scope?items.length:option.value)
     item.dataset.vKey=key
     item.dataset.v=option.value
     const example=scope?'':draw?draw(option.value):pattern?'<svg width="100%" height="100%" aria-hidden="true"><defs></defs><rect width="100%" height="100%"/></svg>':stroke(option.value,1.6)
     item.innerHTML='<i aria-hidden="true">'+example+'</i><span></span>'+icon('check')
     el('span',item).textContent=option.text
     group.append(item)
     items.push(item)
   }
 }
 function patternOptions(color,key='pattern'){
   const {group,items}=menus.get(key)
   const fill=/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(color)?color:'#536e8b'
   if(group.dataset.fill===fill)return
   for(const item of items){
     const v=item.dataset.v,rect=el('svg>rect',item)
     if(v==='none'){rect.setAttribute('fill',fill);continue}
     const id='vs-tile-'+key+'-'+v
     el('defs',item).replaceChildren(widget().patternSample(id,v,fill))
     rect.setAttribute('fill','url(#'+id+')')
   }
   group.dataset.fill=fill
 }
 function close(){
   if(!open)return
   open.group.hidden=true
   open.trigger.setAttribute('aria-expanded','false')
   open.trigger.removeAttribute('aria-activedescendant')
   open=null
 }
 function point(index,reveal=true){
   const {trigger,items,group}=open
   open.index=Math.max(0,Math.min(index,items.length-1))
   const item=items[open.index]
   for(const node of items)node.classList.toggle('vs-active',item===node)
   trigger.setAttribute('aria-activedescendant',item.id)
   if(!reveal)return
   const y=item.offsetTop
   if(y<group.scrollTop+4)group.scrollTop=y-4
   else if(y+item.offsetHeight>group.scrollTop+group.clientHeight-4)
     group.scrollTop=y+item.offsetHeight-group.clientHeight+4
 }
 function show(menu){
   close()
   const {trigger,group,items,input}=menu
   trigger.focus({preventScroll:true})
   open=menu
   menu.scrollTop=pane.scrollTop
   trigger.setAttribute('aria-expanded','true')
   const r=trigger.getBoundingClientRect()
   const below=Math.min(innerHeight,pane.getBoundingClientRect().bottom)-r.bottom-10
   const head=el('.ps-dock-bar',$('ps-engine-dock'))
   const above=r.top-Math.max(tools.getBoundingClientRect().bottom,head.getBoundingClientRect().bottom)-10
   const flip=below<items.length*32+10&&above>below
   group.classList.toggle('vs-up',flip)
   const available=Math.max(60,flip?above:below)
   group.style.maxHeight=(trigger.dataset.picker.endsWith('-scope')?Math.min(240,available):available)+'px'
   group.hidden=false
   const current=input.value||input.dataset.remembered||''
   point(items.findIndex(n=>n.dataset.v===current))
 }
 function keydown(e){
   const menu=menus.get(e.target?.dataset?.picker)
   if(!menu||e.target!==menu.trigger||e.ctrlKey||e.metaKey||e.altKey)return false
   const key=e.key
   if(key==='Tab'){close();return false}
   if(key==='Escape'&&!open)return false
   const letter=/^[a-z]$/i.test(key)
   if(!letter&&!['ArrowDown','ArrowUp','Home','End','Enter',' ','Escape'].includes(key))return false
   e.preventDefault()
   e.stopPropagation()
   if(key==='Escape')close()
   else if(key==='Enter'||key===' '){
     if(!open)show(menu)
     else{
       const value=menu.items[menu.index].dataset.v
       close()
       apply(menu.input,value)
     }
   }else{
     const wasOpen=!!open
     if(!open)show(menu)
     if(letter){
       const n=menu.items.length
       for(let i=1;i<=n;i++){
         const j=(menu.index+i)%n
         if(menu.items[j].textContent.toLowerCase().startsWith(key.toLowerCase())){point(j);break}
       }
     }else if(key==='Home'||key==='End')point(key==='Home'?0:menu.items.length-1)
     else if(wasOpen)point(menu.index+(key==='ArrowUp'?-1:1))
   }
   return true
 }
 function choices(key,name,values,draw,format,cls){
   const input=fieldFor(key)
   const parent=input.closest('.bf-field,.bf-line')
   const group=div('bf-seg vs-group vs-'+cls)
   group.setAttribute('role','toolbar')
   group.setAttribute('aria-label',name)
   const options=values||Array.from(input.options).map(o=>o.value)
   for(const [i,v] of options.entries()){
     const label=format?format(v):input.options[i].text
     const item=doc.createElement('button')
     item.type='button'
     item.dataset.vKey=key
     item.dataset.v=v
     item.setAttribute('aria-label',name+' '+label)
     item.title=label
     item.innerHTML=draw(v)+'<span>'+label+'</span>'
     group.append(item)
   }
   group.addEventListener('keydown',e=>{
     const buttons=Array.from(group.children),i=buttons.indexOf(e.target),n=buttons.length
     const target={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key]
     if(i<0||!Number.isInteger(target)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
     e.preventDefault();e.stopPropagation()
     buttons[target].focus()
   })
   parent.after(group)
   if(input.tagName==='SELECT')parent.hidden=true
   rows.set(key,{input,group})
 }
 function mount(){
   picker('bv-scope','Choose a category or group')
   picker('bv-outShape','Outlier shape',points.sample)
   for(const k of ['border','median','whisker'])picker('bv-'+k+'Style',cap(k)+' style',v=>v?stroke(v,1.8):'')
   picker('xy-scope','Choose a group')
   picker('xy-shape','Point shape',points.sample)
   picker('xy-style','Fit line style',v=>v?stroke(v,1.8):'')
   picker('xy-model','Fitted model',scatter.curve)
   picker('ln-scope','Choose a series')
   picker('ln-lineStyle','Line style',v=>v?stroke(v,1.8):'')
   picker('ln-linePointShape','Marker shape',lines.sample)
   picker('pt-scope','Choose a point group')
   picker('pt-shape','Point shape',points.sample)
   picker('pattern','Pattern')
   picker('borderStyle','Border style')
   picker('ax-AxisStyle','Axis line style')
   choices('ax-TickDirection','Tick direction',null,ticks,null,'direction')
   choices('ax-Rotation','Label angle',[0,-30,-45,-90],angle,v=>String(v).replace('-','−')+'°','angle')
   for(const k of ['Line','Ticks'])el('[data-act=ax-'+k+']').insertAdjacentHTML('afterbegin','<i class="vs-current" aria-hidden="true"></i>')
   el('.ax-limits').insertAdjacentHTML('beforebegin','<svg class="vs-ruler" viewBox="0 0 260 29" preserveAspectRatio="none" aria-hidden="true"></svg>')
   doc.addEventListener('pointerdown',e=>{if(open&&!open.host.contains(e.target))close()},true)
   // A queued scroll that brought the trigger into view can arrive after
   // click. Close only if the panel has moved since the menu opened.
   pane.addEventListener('scroll',()=>{
     if(open&&pane.scrollTop!==open.scrollTop)close()
   },{passive:true})
   window.addEventListener('resize',close)
   window.addEventListener('blur',close)
 }
 function click(btn){
   const menu=menus.get(btn.dataset.picker)
   if(menu){
     if(open===menu)close()
     else show(menu)
     return true
   }
   const row=rows.get(btn.dataset.vKey)
   if(!row)return false
   apply(row.input,btn.dataset.v)
   return true
 }
 // These previews read the transient numbers already painted by the slider.
 // No additional options, selections or undo entries are written.
 function lineWidth(axis){
   const {trigger,input}=menus.get(axis?'ax-AxisStyle':'borderStyle')
   const width=fieldFor(axis?'ax-AxisThickness':'borderWidth').value
   const sample=width===''||input.value==='mixed'?'':stroke(input.value,Math.min(7,+width))
   art(el('i',trigger),sample)
   if(axis){
     art(el('[data-act=ax-Line] .vs-current'),sample)
     same(el('[data-act=ax-Line] small'),(input.selectedOptions[0]?.text||'Custom')+' · '+width+' px')
   }
 }
 function tickStyle(){
   const w=fieldFor('ax-TickThickness').value
   const sample=ticks(fieldFor('ax-TickDirection').value,Math.min(5,+w))
   art(el('[data-act=ax-Ticks] .vs-current'),sample)
 }
 function errorSample(){
   const node=el('.vs-whisker'),caps=fieldFor('caps')
   const bar=read('graphType')==='bar'
   const width=fieldFor('errorBarThickness').value
   const size=fieldFor(bar?'errorBarCapSize':'errorBarCapSizeLine').value
   // Mixed weights must not suppress a shared cap preview. Keep the field
   // marked "Varies" and draw the example in a neutral weight in that case.
   const weight=width===''?1.5:Math.min(+width,5)
   const mixed=caps.indeterminate||caps.checked&&size===''
   const end=caps.checked?Math.min(14,2+12*(+size/(bar?100:30))):0
   const cap=end&&!mixed?'M'+(15-end)+' 5h'+(2*end):''
   const half='<path d="M15 15V5'+cap+'"/>'+(mixed?'<path d="M9 5h12" stroke-dasharray="1.5 2" opacity=".6"/>':'')
   const side=read('errorBarDirection')
   const parts=(side==='below'?'':half)+(side==='above'?'':'<g transform="rotate(180 15 15)">'+half+'</g>')
   const rotation=read('chartOrientation')==='horizontal'?90:0
   art(node,svg(30,30,'<g transform="rotate('+rotation+' 15 15)" stroke="currentColor" stroke-width="'+weight+'">'+parts+'</g><circle cx="15" cy="15" r="2.2" fill="currentColor"/>'))
 }
 function live(key,v){
   if(key==='ax-AxisThickness'||key==='borderWidth')return lineWidth(axisActive)
   if(key==='ax-TickThickness')return tickStyle()
   if(key.startsWith('errorBar'))return errorSample()
   const row=rows.get(key)
   if(!row)return
   let tab=row.group.firstElementChild
   for(const btn of row.group.children){
     const on=String(v!==''&&btn.dataset.v===String(v))
     if(on==='true')tab=btn
     if(btn.getAttribute('aria-pressed')!==on)btn.setAttribute('aria-pressed',on)
   }
   for(const btn of row.group.children)btn.tabIndex=btn===tab?0:-1
 }
 function sync(){
   if(errorActive)return errorSample()
   const section=!family.root.hidden?family.root:distributionActive?distribution.root:scatterActive?scatter.root:lineActive?lines.root:pointsActive?points.root:axisActive?axes.root:appearance
   for(const {input,trigger,items,draw} of menus.values()){
     if(!section.contains(trigger))continue
     same(el('span',trigger),input.selectedOptions[0]?.text||(draw?'Varies':'Custom'))
     if(draw)art(el('i',trigger),draw(input.value))
     for(const node of items)node.setAttribute('aria-selected',String(node.dataset.v===input.value))
   }
   if(!family.root.hidden||distributionActive||scatterActive||lineActive||pointsActive)return
   lineWidth(axisActive)
   if(axisActive){
     for(const [key,row] of rows)live(key,row.input.value)
     section.classList.toggle('vs-y',el('[data-act=ax-y]').getAttribute('aria-pressed')==='true')
     tickStyle()
   }
 }
 function ruler([min,max,step],log,reverse){
   const node=el('.vs-ruler')
   const intervals=(max-min)/step
   // Tick spacing is drawn to scale. Skip an illegible bracket on dense
   // scales, and never present a logarithmic axis as regularly spaced.
   const valid=!log&&intervals>=1&&intervals<=32
   node.style.display=valid?'':'none'
   if(!valid)return
   const signature=[min,max,step,reverse].join('/')
   if(node.dataset.scale===signature)return
   // Match the renderer's first multiple of step, even for a custom
   // minimum between ticks. Dots mark the limits, not the outer ticks.
   const offset=(Math.ceil(min/step)*step-min)/step
   const last=Math.floor(intervals-offset+1e-6)
   const x=i=>reverse?252-(offset+i)*244/intervals:8+(offset+i)*244/intervals
   let marks=''
   for(let i=0;i<=last;i++)marks+='M'+x(i)+' 15v10'
   const a=Math.floor((last-1)/2)
   const bracket=last<1?'':'M'+x(a)+' 2v8m0 -4H'+x(a+1)+'m0 -4v8'
   node.innerHTML='<path stroke="currentColor" stroke-width="1.4" d="M8 20H252'+marks+'"/>'+
     '<path class="vs-step" stroke="var(--br-blue)" stroke-width="1.85" fill="none" d="'+bracket+'"/>'+
     '<circle cx="8" cy="20" r="3.1"/><circle cx="252" cy="20" r="3.1"/>'
   node.dataset.scale=signature
 }
 return {mount,sync,click,live,ruler,patternOptions,keydown,close,fillOptions,picker,stroke,
   clearFamily(){for(const k of menus.keys())if(k.startsWith('fd-'))menus.delete(k)}}
})()

 let errorActive=false
 // A single inspector for mean charts. Interval and side belong to the chart.
// Only ink, stroke and caps can vary by category or series.
const errors=(()=>{
 const root=div('bf-errors','bf-errors')
 const find=s=>el(s,root)
 const types={
   ci95:['95% confidence interval','95% CI','Shows uncertainty around each mean.'],
   ci99:['99% confidence interval','99% CI','Uses a wider interval than a 95% confidence interval.'],
   se:['Standard error (SE)','1 SE','Shows one standard error of each mean.'],
   sd:['Standard deviation (SD)','1 SD','Shows how spread out individual scores are around each mean.'],
   ci95c:['Difference-adjusted 95%','Adjusted 95%','Widens each 95% interval by √2. Use the pairwise tests to compare means.'],
   none:['No error bars','None','Choose an interval to show error bars.']
 }
 const supported=()=>['plotbuilder','rmplotbuilder','distplotbuilder'].includes(api.card()?.module)&&
   ['bar','line','dot'].includes(read('graphType'))&&read('summaryFunc')!=='median'&&typeof read('errorBarType')==='string'
 const type=()=>list('hiddenElements').includes('errorBars')?'none':read('errorBarType')||'none'
 const isBar=()=>read('graphType')==='bar'
 const capKey=()=>isBar()?'errorBarCapSize':'errorBarCapSizeLine'
 const keys={errorBarThickness:'thickness',errorBarCapSize:'capSize',errorBarCapSizeLine:'capSizeLine',errorBarColor:'color'}
 const chartValue=k=>k==='errorBarColor'?read(k)||'#222222':k==='errorBarThickness'?read(k)>0?read(k):1.4:read(k)>=0?read(k):10
 const table=()=>grouped()?'groupErrorBars':'categoryStyles'
 const prop=k=>grouped()?keys[k]:k
 const value=(k,name)=>{
   const v=row(table(),name)[prop(k)]
   return v==null||v===''||v<0||k==='errorBarThickness'&&v===0?chartValue(k):v
 }
 const widths=new Map()
 const rememberKey=()=>JSON.stringify([capKey(),grouped(),scopeAll,scopeAll?'':selected])
 const directions=['both','above','below']
 const sideNames=[['Both','Above','Below'],['Both','Right','Left']]
 const glyph=i=>'<svg width="16" height="18" viewBox="0 0 20 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">'+
   (i!==2?'<path d="M4 3h12 M10 3v8"/>':'')+(i!==1?'<path d="M4 19h12 M10 19v-8"/>':'')+
   '<circle cx="10" cy="11" r="2" fill="currentColor"/></svg>'
 let link
 function mount(){
   appearance.insertAdjacentHTML('beforeend',button('errors',glyph(0)+'<span>Error bars</span><small></small>'+icon('down'),'Format error bars','bf-card eb-shortcut'))
   link=el('[data-act=errors]')
   edit.append(root)
   root.innerHTML='<section><h3>Interval and display<small>Entire chart</small></h3><div class="bf-card eb-interval">'+
     '<select aria-label="Error bar interval" data-bf="errorBarType" aria-describedby="eb-note">'+
     Object.entries(types).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select>'+
     '<p id="eb-note"></p><label class="eb-method" hidden>Method<select data-bf="errorBarMethod" aria-label="Error bar method">'+
     '<option value="within">Within subjects</option><option value="between">Unadjusted</option></select></label>'+
     '<div class="eb-dir"><span>Direction</span><div class="bf-seg" role="group" aria-label="Direction">'+
     directions.map((d,i)=>button('eb-'+d,glyph(i)+'<span></span>',sideNames[0][i])).join('')+'</div></div>'+
     '<label class="eb-match"><span>Match bar colors</span><input type="checkbox" role="switch" data-bf="errorBarColorMatch" aria-controls="eb-palette"></label></div></section>'+
     '<section class="eb-style"><h3>Appearance<small></small></h3>'+
     '<div class="bf-scope"><span>Apply to</span><div class="bf-seg">'+button('eb-one','Selected','Selected error bars')+button('eb-all','All bars','All error bars')+'</div></div>'+
     '<div class="bf-card">'+
     '<div id="eb-palette"><div class="bf-palette">'+button('eb-custom','<i></i>'+icon('down'),'Custom error bar color')+'<div class="bf-colors"></div></div>'+
     '<div id="eb-custom" hidden></div></div>'+
     field('errorBarThickness','Line width',.1,5,.1,'px',20)+'</div>'+
     '<section class="bf-card bf-border eb-caps"><label class="bf-line"><i class="vs-whisker" aria-hidden="true"></i><strong>End caps</strong><small hidden>Some bars</small>'+
     '<input type="checkbox" role="switch" data-bf="caps" aria-label="Show end caps" aria-controls="eb-size"></label>'+
     '<div id="eb-size" class="bf-details">'+field('errorBarCapSize','Cap width',1,100,1,'%',200)+field('errorBarCapSizeLine','Cap width',1,30,1,'px',200)+'</div></section></section>'
   find('[data-act=eb-custom]').setAttribute('aria-controls','eb-custom')
   find('[data-row=errorBarCapSize]').title='Percentage of the bar’s thickness'
 }
 function shortcut(){
   link.hidden=!supported()
   same(el('small',link),types[type()]?.[1]||'')
 }
 function open(name){
   if(!supported())return
   const card=api.card()
   requestAnimationFrame(()=>{
     if(card!==api.card()||!supported())return
     first=true;gapPicked=false
     widget().openErrors(name)
   })
 }
 function start(){
   widget().errorScope(scopeAll)
 }
 function style(k,v){
   const key=table(),attr=prop(k)
   const data={},records=list(key).map(x=>({...x}))
   if(scopeAll){
     // Clearing one override must preserve unrelated category and series edits.
     data[k]=v
     for(const item of records)delete item[attr]
   }else{
     let item=records.find(x=>x.original===selected)
     if(!item){item={original:selected};records.push(item)}
     item[attr]=v
   }
   const next=records.filter(item=>Object.keys(item).some(k=>k!=='original'))
   if(JSON.stringify(next)!==JSON.stringify(list(key)))data[key]=next
   commit(data)
 }
 function click(btn){
   const act=btn.dataset.act.slice(3)
   if(act==='one'||act==='all'){
     scopeAll=act==='all'
     widget().errorScope(scopeAll)
     syncValues(true)
   }else if(act==='ink')colors.quick('errorBarColor',btn.dataset.ink)
   else if(directions.includes(act))commit({errorBarDirection:act})
 }
 function change(k,v){
   if(k==='errorBarType'){
     const changes={errorBarType:v}
     if(v!=='none'&&list('hiddenElements').includes('errorBars'))changes.hiddenElements=list('hiddenElements').filter(x=>x!=='errorBars')
     return commit(changes)
   }
   if(k==='errorBarMethod'||k==='errorBarColorMatch')return commit({[k]:v})
   if(k==='caps'){
     const key=capKey(),id=rememberKey()
     const current=scopeAll?Number(find('input[type=number][data-bf='+key+']').value)||chartValue(key):value(key,selected)
     if(!v&&current>0)widths.set(id,current)
     style(key,v?widths.get(id)||chartValue(key)||10:0)
     return
   }
   if(keys[k])style(k,v)
 }
 function sync(force){
   const t=type(),hide=t==='none',horizontal=read('chartOrientation')==='horizontal'
   setField(find('[data-bf=errorBarType]'),t,force)
   const method=find('[data-bf=errorBarMethod]')
   method.parentElement.hidden=hide||!read('isRepeatedMeasures')||!['within','between'].includes(read('errorBarMethod'))
   if(!method.parentElement.hidden)method.value=read('errorBarMethod')
   const within=!method.parentElement.hidden&&method.value==='within'
   const hint=within?(t==='sd'?'Shows adjusted within-person variation.':t==='ci95c'?'Widens the within-subject interval by √2.':'Shows uncertainty in within-person comparisons.')+
     ' Uses complete cases and the Cousineau–Morey correction.':types[t]?.[2]||''
   same(find('#eb-note'),hint)
   find('.eb-style').hidden=find('.eb-dir').hidden=find('.eb-match').hidden=hide
   if(hide)return
   find('.eb-dir').classList.toggle('eb-horizontal',horizontal)
   directions.forEach((d,i)=>{
     const b=find('[data-act=eb-'+d+']'),name=sideNames[+horizontal][i]
     same(el('span',b),name)
     b.title=name
     b.setAttribute('aria-label',name)
     b.setAttribute('aria-pressed',String(d===(read('errorBarDirection')||'both')))
   })
   const one=find('[data-act=eb-one]'),allBtn=find('[data-act=eb-all]')
   find('.bf-scope').hidden=!selected
   same(find('.eb-style h3 small'),selected?'':'Entire chart')
   same(one,selected)
   same(allBtn,isBar()?'All bars':'All points')
   one.title='Error bars for '+selected
   one.setAttribute('aria-label',one.title)
   one.setAttribute('aria-pressed',String(!scopeAll))
   allBtn.setAttribute('aria-pressed',String(scopeAll))
   const match=find('[data-bf=errorBarColorMatch]')
   same(el('span',match.parentElement),isBar()?'Match bar colors':'Match point colors')
   match.checked=find('#eb-palette').hidden=read('errorBarColorMatch')!==false
   const order=widget().order(),names=scopeAll?(grouped()?order.groups:order.categories):[selected]
   for(const k of ['errorBarColor','errorBarThickness',capKey()]){
     const vals=names.map(name=>value(k,name))
     const varied=new Set(vals).size>1,v=varied||!vals.length?chartValue(k):vals[0]
     if(k==='errorBarColor'){
       find('[data-act=eb-custom]').value=varied?'mixed':v
       const chip=find('[data-act=eb-custom] i')
       chip.className=varied?'bf-mixed':''
       chip.style.backgroundColor=varied?'':v
       colors.shortcuts(find('.bf-colors'),varied?'mixed':v.toLowerCase(),true)
     }
     if(k===capKey()){
       const caps=find('[data-bf=caps]')
       caps.checked=vals.length?vals.every(x=>x>0):v>0
       caps.indeterminate=!caps.checked&&vals.some(x=>x>0)
       find('.eb-caps small').hidden=!caps.indeterminate
       find('#eb-size').hidden=!caps.checked
       find('[data-row=errorBarCapSize]').hidden=!isBar()
       find('[data-row=errorBarCapSizeLine]').hidden=isBar()
     }
     for(const node of all('[data-bf="'+k+'"]',root)){
       if(node.closest('.cp'))continue
       node.classList.toggle('bf-varies',varied)
       if(node.type==='number'||node.type==='text'){
         node.title=varied?'Values differ across error bars':''
         if(varied){node.value='';node.placeholder='Varies';continue}
         node.placeholder=''
       }
       setField(node,v,force)
     }
   }
 }
 return {root,mount,start,open,click,change,sync,shortcut,supported,types,clear:()=>widths.clear()}
})()

 let axisActive=false
 // The axis line is physical (bottom or left). The range, title and text
// belong to the plotted variable, even when the user rotates the chart.
const axes=(()=>{
 const root=div('ax','bf-axes')
 const find=s=>el(s,root), input=k=>find('[data-bf="ax-'+k+'"]')
 const action=k=>find('[data-act="ax-'+k+'"]')
 const btn=(k,html,title,cls)=>button('ax-'+k,html,title,cls)
 const parts=['Min','Max','Interval']
 const dataPlots=['plotbuilder','rmplotbuilder','distplotbuilder']
 const continuous=()=>['scatter','histogram','density','histdensity','ecdf','qq'].includes(read('graphType'))
 const supported=()=>{
   const mod=api.card()?.module
   return !!widget()&&(dataPlots.includes(mod)||mod==='freqplotbuilder'&&['bar','pareto'].includes(read('graphType'))||
     ['distplotbuilder','xyplotbuilder'].includes(mod)&&continuous())
 }
 const flip=key=>!continuous()&&read('chartOrientation')==='horizontal'?(key==='x'?'y':'x'):key
 const physical=id=>id.endsWith('Axis')?id[0]:flip(id[5])
 const hidden=key=>list('hiddenElements').includes(key)
 let side='x',variable='x',category=false,focusName='',individual=false,nativeId=''
 const titleKey=()=>variable+'Title'
 const labelIds=()=>category?(individual?[focusName]:widget().order().categories).map(n=>'xCat:'+n):[variable+'TickLabel']
 const styleIds=k=>k==='Title'?[titleKey()]:labelIds()
 const axisName=()=>side==='x'?'X':'Y'
 const title=()=>String((read(titleKey()+'Override')?read(titleKey()):read(variable+'Label'))??'')
 const displayName=()=>row('xCategoryRelabels',focusName).relabel??focusName
 const showKey=k=>({Title:variable+'AxisTitle',Labels:variable+'AxisTickLabels',Line:side+'AxisLine',Ticks:side+'AxisTicks'})[k]
 const hex=v=>/^#[a-f0-9]{3}$/i.test(v)?v.replace(/[a-f0-9]/gi,'$&$&'):v||'#222222'
 const sign=k=>k==='x'?'X · Bottom':'Y · Left'
 const lineNames={solid:'Solid',dashed:'Dashed',longdash:'Long dash',dotted:'Dotted'}
 const dirNames={out:'Outside',in:'Inside',both:'Both'}
 const axisGlyph=k=>'<svg aria-hidden="true" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path opacity=".35" d="M3 2v13h13"/><path d="'+
   (k==='x'?'M3 15h13M6 12v3m4-3v3m4-3v3':'M3 2v13M3 4h3m-3 4h3m-3 4h3')+'"/></svg>'
 const switcher=(key,label)=>'<input role="switch" aria-label="'+label+'" type="checkbox" data-bf="ax-'+key+'">'
 const dropdown=(key,label,opts)=>'<div class="bf-line"><span>'+label+'</span><select hidden data-bf="ax-'+key+'">'+Object.entries(opts).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('')+'</select></div>'
 const textBox=(key,label)=>'<input data-bf="ax-'+key+'" aria-label="'+label+'" class="ax-text" spellcheck="false" type="text">'
 const fontRow=(key,label)=>textControls('ax-',key,label)
 const section=(k,label,body)=>'<section class="ax-'+k+'"><h3><label>'+label+switcher('Show'+k,k==='Title'?'Show axis title':'Show labels')+'</label></h3><div class="bf-card ax-body">'+body+'</div></section>'
 const fold=(k,label,body)=>'<div class="ax-fold ax-'+k+'">'+
    '<div class="ax-fold-head">'+btn(k,'<span>'+label+'</span><small></small>'+icon('down'),'Format '+label.toLowerCase())+switcher('Show'+k,'Show '+label.toLowerCase())+'</div>'+
    '<div class="bf-details" id="ax-'+k+'" hidden>'+body+'</div></div>'
 const ink=(k,label)=>'<div class="bf-inline"><span>Color</span>'+btn(k+'Auto','Auto','Use automatic '+label+' color','bf-link')+colorBox('ax-'+k,label+' color')+'</div>'
 function mount(){
   root.hidden=true
   edit.append(root)
   $('psroot').addEventListener('pointerdown',e=>{
     if(e.target.closest?.('svg[data-role=gb2-chart-svg] text')){
       nativeId=''
       if(axisActive){first=true;gapPicked=false}
     }
   },true)
   root.innerHTML='<div class="bf-seg ax-choose" role="group" aria-label="Axis">'+['x','y'].map(k=>btn(k,axisGlyph(k)+sign(k),'Edit '+k.toUpperCase()+' axis')).join('')+'</div>'+
     section('Title','Axis title','<div class="ax-title-row">'+textBox('Name','Axis title text')+'</div>'+fontRow('Title','title'))+
     '<section class="ax-scale"><h3>Scale'+btn('auto','Reset to auto','Reset limits and tick spacing to automatic','bf-link')+'</h3>'+
       '<div class="bf-card"><div class="ax-limits">'+parts.map((k,i)=>'<label>'+['Minimum','Maximum','Step'][i]+
       '<input aria-describedby="ax-msg" data-bf="ax-'+k+'" class="ax-text" inputmode="decimal" type="text"></label>').join('')+'</div>'+
       '<p id="ax-msg" role="status"></p><label class="bf-line ax-break">Show axis break'+switcher('AxisBreak','Show axis break')+'</label></div></section>'+
     section('Labels','<span>Tick labels</span>',
       '<div class="ax-rename"><label>Selected label'+textBox('Rename','Selected category label')+'</label>'+
       '<div class="bf-seg">'+btn('each','This label','Style the selected label')+btn('every','All labels','Style all category labels')+'</div></div>'+
       fontRow('Labels','label')+field('ax-Rotation','Angle',-90,90,1,'°'))+
     '<section class="bf-card ax-strokes">'+fold('Line','Axis line',
        dropdown('AxisStyle','Style',lineNames)+field('ax-AxisThickness','Width',0,5,.25,'px',30)+ink('AxisColor','Axis line'))+
        fold('Ticks','Tick marks',dropdown('TickDirection','Direction',dirNames)+field('ax-TickLength','Length',0,20,1,'px',100)+
        field('ax-TickThickness','Width',0,5,.25,'px',30)+ink('TickColor','Tick mark')+
        '<label class="bf-line ax-minor">Minor ticks'+switcher('MinorTicks','Minor ticks')+'</label>'+field('ax-MinorTickCount','Per step',1,9,1))+
        '<label class="bf-line ax-grid">Gridlines'+switcher('Grid','Gridlines at these ticks')+'</label></section>'+
     btn('more','<span></span>'+icon('down'),'Advanced axis settings','ax-more')
   for(const k of ['Line','Ticks'])action(k).setAttribute('aria-controls','ax-'+k)

 }
 function resolve(id,changed){
   if(changed||id!==nativeId)nativeId=''
   return !!(id&&!nativeId&&/^(?:[xy]Axis|text:(?:[xy]Title|[xy]Tick:.+|xCat:.+))$/.test(id)&&supported())
 }
 function open(key){
   const card=api.card()
   requestAnimationFrame(()=>{
     if(card!==api.card()||!supported())return
     nativeId=''
     widget().openAxis(key)
   })
 }
 function start(id){
   side=physical(id)
   variable=flip(side)
   category=variable==='x'&&!continuous()
   focusName=id.startsWith('text:xCat:')?id.slice(10):''
   individual=!!focusName
   for(const k of ['Line','Ticks'])navigation.fold(action(k),false,false)
 }
 function setText(key,v,force){
   const node=input(key)
   if(!force&&doc.activeElement===node)return
   if(node.value!==v)node.value=v
 }
 function meter(k,v,force){
   for(const node of all('[data-bf="ax-'+k+'"]',root)){
     if(!force&&doc.activeElement===node&&node.type!=='range')continue
     if(node.type==='checkbox')node.checked=v
     else setField(node,v,force)
   }
 }
 function pressed(k,on){action(k).setAttribute('aria-pressed',String(on))}
 function syncText(k,force){
   const ids=styleIds(k)
   const styles=ids.map(id=>widget().textStyle(id))
   if(!styles.length)return
   const wanted=new Set(ids)
   action(k+'Default').hidden=!list('textStyles').some(item=>wanted.has(item.id))
   const values=fn=>new Set(styles.map(fn))
   const sizes=values(s=>Math.round(s.baseFontSize*75)/100)
   setText(k+'Size',sizes.size>1?'':String([...sizes][0]),force)
   input(k+'Size').placeholder=sizes.size>1?'Varies':''
   for(const p of ['bold','italic'])action(k+cap(p)).setAttribute('aria-pressed',values(s=>s[p]).size>1?'mixed':String(styles[0][p]))
   const colors=values(s=>hex(s.color))
   const chip=find('[data-paint="ax-'+k+'Color"]')
   chip.value=colors.size>1?'mixed':[...colors][0]
   if(k==='Labels'){
     const angles=values(s=>s.rotation||0)
     meter('Rotation',styles[0].rotation||0,force)
     for(const node of all('[data-bf=ax-Rotation]',root)){
       node.classList.toggle('bf-varies',angles.size>1)
       if(node.type==='number'&&angles.size>1){node.value='';node.placeholder='Varies'}
     }
   }
 }
 function message(txt='',invalid=false){
   const note=find('#ax-msg')
   same(note,txt)
   note.hidden=!txt;note.classList.toggle('ax-invalid',invalid)
 }
 function syncScale(force){
   const scale=find('.ax-scale')
   scale.hidden=category
   if(category)return
   const vals=widget().range(variable)
   const log=read('graphType')==='scatter'&&read('xy'+variable.toUpperCase()+'Scale')==='log10'
   visuals.ruler(vals,log,!!read('xyReverse'+variable.toUpperCase())&&read('graphType')==='scatter')
   const any=parts.some(k=>read(variable+k+'Override'))
   const focused=scale.contains(doc.activeElement)&&doc.activeElement?.type==='text'
   action('auto').hidden=!any
   for(const [i,k] of parts.entries()){
     const field=input(k),key=variable+k
     const manual=read(key+'Override')
     field.placeholder=Number.isFinite(vals[i])?String(+vals[i].toPrecision(8)):'Auto'
     field.title=manual?'Clear this field for automatic scaling':'Automatic value'
     field.disabled=log
     setText(k,manual?String(read(key)):'',force)
   }
   const bar=read('graphType')==='bar'
   const warn=bar&&vals[0]>0
   const logHint=selected.startsWith('text:')?'Select the axis line to edit the log scale.':'Choose Scale and direction to edit the log scale.'
   if(force||!focused)message(log?logHint:warn?'Starting above zero can exaggerate differences between bars.':any?'Clear a field to restore its automatic value.':'Automatic limits and tick spacing.')
   find('.ax-break').hidden=log||!vals[0]
   input('AxisBreak').checked=!!read(side+'AxisBreak')
 }
 function gridKey(){return side==='x'?'vertical':'horizontal'}
 function sync(force){
   pressed('x',side==='x');pressed('y',side==='y')
   const text=selected.startsWith('text:')
   const more=action('more'),label=text?'Advanced text settings':read('graphType')==='scatter'?'Scale and direction':'Advanced axis settings'
   more.hidden=!text&&!continuous()
   same(el('span',more),label)
   more.setAttribute('aria-label',label)
   more.title=label
   for(const k of ['Title','Labels','Line','Ticks']){
     const on=!hidden(showKey(k))
     input('Show'+k).checked=on
     if(k==='Title'||k==='Labels')find('.ax-'+k+' .ax-body').hidden=!on
     else{
       action(k).disabled=!on
       if(!on)navigation.fold(action(k),false,false)
     }
   }
   setText('Name',title(),force)
   input('Name').setAttribute('aria-label',axisName()+' axis title text')
   syncText('Title',force)
   syncScale(force)
   same(find('.ax-Labels h3 span'),category?'Category labels':'Tick labels')
   find('.ax-rename').hidden=!focusName
   if(focusName){
     setText('Rename',displayName(),force)
     pressed('each',individual);pressed('every',!individual)
   }
   syncText('Labels',force)
   const base=hex(read(side+'AxisColor')),tick=hex(read(side+'TickColor')||base)
   const params={AxisStyle:'solid',AxisColor:base,TickColor:tick,AxisThickness:1.5,TickThickness:1,TickDirection:'out',TickLength:6,MinorTickCount:1,MinorTicks:false}
   for(const [k,fallback] of Object.entries(params))meter(k,k.endsWith('Color')?fallback:read(side+k)??fallback,force)
   for(const k of ['AxisColor','TickColor'])action(k+'Auto').hidden=!read(side+k)
   same(el('small',action('Ticks')),(dirNames[input('TickDirection').value]||'')+' · '+input('TickLength').value+' px')
   find('.ax-minor').hidden=category
   find('[data-row=ax-MinorTickCount]').hidden=category||!input('MinorTicks').checked
   input('Grid').checked=!hidden('grid')&&['both',gridKey()].includes(read('chartGrid'))
 }

 function changeStyle(k,changes){
   const ids=new Set(styleIds(k)),styles=list('textStyles').filter(row=>!ids.has(row.id))
   const previous=new Map(list('textStyles').map(item=>[item.id,item]))
   if(changes)for(const id of ids){
     const current=widget().textStyle(id)
     const before=previous.get(id)
     styles.push({id,bold:current.bold,italic:current.italic,...before,...changes})
   }
   commit({textStyles:styles})
 }
 function click(node){
   const k=node.dataset.act.slice(3)
   if(k==='x'||k==='y'){
     if(k!==side)open(k)
     return
   }
   if(k==='Line'||k==='Ticks')return navigation.fold(node)
   if(k==='each'||k==='every'){
     const next=k==='each'
     if(next!==individual&&find('.ax-Labels .cp'))colors.close()
     individual=next
     syncValues(true);return
   }
   if(k==='more'){
     nativeId=selected
     studioFormat.updateDetail()
     pane.scrollTop=0
     return
   }
   if(k==='auto')return commit(Object.fromEntries(parts.map(p=>[variable+p+'Override',false])))
   if(k.endsWith('Auto'))return commit({[side+k.slice(0,-4)]:''})
   const m=k.match(/^(Title|Labels)(Bold|Italic|Default)$/)
   if(m)changeStyle(m[1],m[2]==='Default'?null:{[m[2].toLowerCase()]:node.getAttribute('aria-pressed')!=='true'})
 }
 function changeRange(k,value){
   const n=Number(value),i=parts.indexOf(k),key=variable+k
   const vals=widget().range(variable)
   if(!value.trim())return commit({[key+'Override']:false})
   const reject=txt=>{syncScale(true);message(txt,true)}
   if(!Number.isFinite(n)||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))return reject('Enter a number or leave the field blank for Auto.')
   vals[i]=n
   const [lo,hi,step]=vals
   if(hi<=lo)return reject('Maximum must be greater than minimum.')
   if(step<=0)return reject('Tick spacing must be greater than zero.')
   if((k==='Interval'||read(variable+'IntervalOverride'))&&((hi-lo)/step>500||lo+step===lo))return reject('Choose a larger step for this range.')
   if(!Number.isFinite(hi-lo))return reject('Enter a smaller range.')
   commit({[key+'Override']:true,[key]:n})
 }
 function change(k,v){
   k=k.slice(3)
   if(parts.includes(k))return changeRange(k,v)
   if(k==='Name'){
     v=v.trim()
     if((!v&&input('Name').value.length)||v===title())return sync(true)
     return commit({[titleKey()]:v,[titleKey()+'Override']:true})
   }
   if(k==='Rename'){
     v=v.trim()
     if(!v||!focusName||v===displayName())return sync(true)
     const labels=list('xCategoryRelabels').filter(item=>item.original!==focusName)
     if(v!==focusName)labels.push({original:focusName,relabel:v})
     return commit({xCategoryRelabels:labels})
   }
   if(k.startsWith('Show')){
     const target=showKey(k.slice(4))
     const names=list('hiddenElements').filter(id=>id!==target)
     if(!v)names.push(target)
     return commit({hiddenElements:names})
   }
   if(k==='Grid'){
     const other=side==='x'?'horizontal':'vertical'
     const keep=!hidden('grid')&&['both',other].includes(read('chartGrid'))
     const updates={chartGrid:v?keep?'both':gridKey():keep?other:'none'}
     if(v&&hidden('grid'))updates.hiddenElements=list('hiddenElements').filter(id=>id!=='grid')
     return commit(updates)
   }
   if(k==='Rotation')return changeStyle('Labels',{rotation:v})
   const m=k.match(/^(Title|Labels)(Color|Size)$/)
   if(m)return changeStyle(m[1],m[2]==='Color'?{color:v}:{fontSize:v*4/3})
   commit({[side+k]:v})
 }
 function preview(k){
   if(k==='ax-TitleColor'||k==='ax-LabelsColor')return widget().axisPreview('color',styleIds(k.slice(3,-5)))
   if(k==='ax-Rotation')return widget().axisPreview('rotation',labelIds())
   return widget().axisPreview(side+k.slice(3))
 }
 return {resume:()=>{nativeId=''},individual:(v=individual)=>individual=v,root,mount,supported,start,open,sync,click,change,preview,resolve}
})()

 let legendActive=false
 // The grouping key has one home, whether a user picks its background,
// a swatch, a label, the title or the Whole chart shortcut.
const legend=(()=>{
 const root=div('ax lg','bf-legend')
 const find=s=>el(s,root)
 const input=k=>find('[data-bf="lg-'+k+'"]')
 const action=k=>find('[data-act="lg-'+k+'"]')
 const btn=(k,html,label,cls='')=>button('lg-'+k,html,label,cls)
 const toggle=(k,label)=>'<input type="checkbox" role="switch" data-bf="lg-'+k+'" aria-label="'+label+'">'
 const text=(k,label)=>'<input class="ax-text" data-bf="lg-'+k+'" type="text" aria-label="'+label+'" spellcheck="false" autocomplete="off">'
 const hidden=k=>list('hiddenElements').includes(k)
 const reordered=()=>read('legendLayoutCustom')&&JSON.stringify(order())!==JSON.stringify(chartOrder())
 const custom=()=>!!read('legendLayoutCustom')||list('legendItemOffsets').length>0
 const chartOrder=()=>{
   const visible=new Set(Array.from(doc.querySelectorAll('#psroot svg[data-role=gb2-chart-svg] [data-legend-row]'),row=>row.dataset.legendRow))
   return widget().order().groups.filter(n=>visible.has(n))
 }
 const order=()=>{
   const groups=chartOrder()
   if(!read('legendLayoutCustom'))return groups
   const names=new Set(groups)
   return [...new Set([...list('legendOrder').filter(n=>names.has(n)),...groups])]
 }
 const isSeries=()=>read('graphType')==='bar'&&['plotbuilder','rmplotbuilder'].includes(api.card()?.module)
 const supported=()=>!!(widget()&&grouped()&&widget().order().groups.length&&
   (hidden('legend')||q('#psroot svg[data-role=gb2-chart-svg] [data-role=legend-bg]')))
 const settings={
   Swatch:['Swatch size','legendSwatchSize',6,28,12],
   Spacing:['Row spacing','legendRowSpacing',12,40,18],
   Gap:['Label gap','legendSwatchGap',0,20,6]
 }
 const value=k=>read(settings[k][1])??settings[k][4]
 const positions=['top','middle','bottom']
 const diagram=i=>'<svg viewBox="0 0 23 18" width="22" height="18" fill="none" aria-hidden="true">'+
   '<path d="M2 2v14h10" stroke="currentColor" opacity=".45"/><path d="M4.5 14V9m3 5V5m3 9v-7" stroke="currentColor" stroke-width="1.6" opacity=".45"/>'+
   '<rect x="14" y="'+(2+4*i)+'" width="8" height="6" rx="1.3" fill="currentColor"/><path d="M16 '+(4+4*i)+'h4m-4 2h4" stroke="white" stroke-width=".9"/></svg>'
 let native='',focusName='',focusTitle=false,swatchName='',colorRequest='',signature='',entries=[],positionFrame=0
 let angleTarget='all'
 const rotationIds=()=>angleTarget==='all'?labels('Labels'):[angleTarget]
 const labels=kind=>kind==='Title'?['groupTitle']:entries.map(n=>'groupItem:'+n)
 const isLegend=id=>id==='groupTitle'||id?.startsWith('groupItem:')
 const moved=()=>list('textOffsets').some(item=>isLegend(item.id))
 function mount(){
   root.hidden=true
   edit.append(root)
   root.innerHTML='<label class="lg-show"><span>Show legend</span>'+toggle('Show','Show legend')+'</label>'+
     '<div class="lg-body"><section class="lg-title"><h3><label>Title'+toggle('ShowTitle','Show legend title')+'</label></h3>'+
     '<div class="bf-card"><div class="ax-title-row">'+text('Name','Legend title')+'</div>'+textControls('lg-','Title','legend title')+'</div></section>'+
     '<section class="lg-items"><h3>Labels'+btn('Follow','Use chart order','Match the chart order and reset manual row positions','bf-link')+'</h3>'+
     '<div class="bf-card"><div class="lg-list"></div><div class="lg-type">'+textControls('lg-','Labels','all legend labels')+'</div></div>'+
     '<div class="lg-order-note" hidden>Only the legend order has changed.</div></section>'+
     '<section class="lg-opacity"><h3>Marker opacity<small></small></h3>'+
     '<div class="bf-seg" role="group" aria-label="Legend marker opacity">'+
     btn('match','Match chart','Match chart')+btn('custom','Custom','Custom')+'</div>'+
     '<div class="bf-card lg-alpha-value" role="group" aria-label="All legend markers" hidden>'+field('lg-Opacity','Opacity',0,100,1,'%')+'</div></section>'+
     '<section class="bf-card lg-rotate"><div class="bf-line"><label for="lg-rotate-for">Rotate</label>'+
     '<select id="lg-rotate-for" aria-label="Rotate legend text" data-bf="lg-Target"></select></div>'+
     field('lg-Rotation','Angle',-180,180,1,'°')+
     '<div class="lg-straight">'+btn('Straight','Reset angle','Set the selected text to zero degrees','bf-link')+'</div></section>'+
     '<section class="lg-location"><h3>Position<small>Right margin</small></h3>'+
     '<div class="bf-seg lg-place" role="group" aria-label="Move legend in right margin">'+
     positions.map((k,i)=>btn(k,diagram(i)+cap(k),'Move legend to '+k+' right')).join('')+'</div>'+
     '<div class="lg-drag">Drag anywhere on the legend to move it.</div></section>'+
     '<section class="bf-card lg-size"><div class="ax-fold-head">'+btn('open',icon('space')+'<span>Size and spacing</span><small></small>'+icon('down'),'Size and spacing')+'</div>'+
     '<div id="lg-spacing" class="bf-details" hidden>'+
     Object.entries(settings).map(([k,[label,,lo,hi]])=>field('lg-'+k,label,lo,hi,1,'px')).join('')+'</div></section>'+
     '<section class="lg-arrange">'+btn('arrange','<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v16M2 10h16M7 5l3-3 3 3m0 10-3 3-3-3M5 7l-3 3 3 3m10-6 3 3-3 3"/></svg>Arrange individual elements','Arrange individual elements')+
     '<div id="lg-instructions" hidden><div><strong>Arranging elements</strong>'+btn('finish','Done','Done arranging legend elements')+'</div>'+
     '<p>Drag a swatch to move its row. Drag the title or a label to move just that text.</p>'+
     btn('resetParts','Reset element positions','Keep the legend location, order and styling','bf-link')+'</div>'+
     '<small><kbd>Shift</kbd> + drag to move one part.</small></section>'+
     '<div class="lg-note" role="status" hidden></div>'+
     '<div class="lg-footer">'+btn('layout','Reset layout','Restore default positioning, order and spacing','bf-link')+
     btn('more','Advanced text settings'+icon('down'),'Advanced settings for selected legend text','bf-link')+'</div></div>'
   root.addEventListener('focusin',e=>{
     const k=e.target.dataset.bf
     if(k==='lg-Name'||k?.startsWith('lg-Entry-')){
       angleTarget=k==='lg-Name'?'groupTitle':'groupItem:'+entries[Number(k.slice(9))]
       syncRotation(true)
     }
   })
   find('.lg-alpha-value').id='lg-alpha-value'
   action('custom').setAttribute('aria-controls','lg-alpha-value')
   studioMovementKeys(find('.lg-drag').parentElement,true)
   action('arrange').setAttribute('aria-controls','lg-instructions')
   $('psroot').addEventListener('studio-legend-move',()=>{
     swatchName=colorRequest=''
     colors.close()
   })
   const scope=doc.createElement('small')
   scope.textContent='All labels'
   find('.lg-type .ax-font').append(scope)
   action('open').setAttribute('aria-controls','lg-spacing')
   action('open').setAttribute('aria-expanded','false')
   // A swatch and the background share a native selection id. Keep a
   // separate visual cue for the row without changing the widget's drag,
   // solo or multi-select behavior.
   $('psroot').addEventListener('pointerdown',e=>{
     colorRequest=''
     const target=e.target.closest?.('[data-role=legend-swatch],[data-role=legend-bg]')
     if(!target||e.button!==0||e.altKey)return
     swatchName=e.ctrlKey||e.metaKey||e.shiftKey?'':target.closest('[data-legend-row]')?.dataset.legendRow||''
   },true)
   // Moving the legend is still handled by the chart, including on touch.
   $('psroot').addEventListener('pointerup',e=>{
     const picked=e.target.closest?.('[data-role=legend-swatch]')
     if(picked&&e.button===0&&!e.shiftKey&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!arranging()&&swatchName&&isSeries()){
       colorRequest=swatchName
       requestAnimationFrame(showRequestedColor)
     }
     if(legendActive&&e.target.closest?.('[data-role=rotate-handle]'))requestAnimationFrame(()=>{
       if(legendActive){syncRotation(true);requestPosition()}
     })
     if(e.target.closest?.('g:has(> [data-role=legend-bg])'))requestPosition()
   },true)
 }
 // Opening a new inspector selection closes the previous picker. Wait
 // for the selected row to be current, even when opening from Whole chart.
 function showRequestedColor(){
   if(!colorRequest||!legendActive||arranging()||colorRequest!==swatchName||selected!=='legend:'+colorRequest)return
   const chip=find('[data-paint="lg-Series-'+entries.indexOf(colorRequest)+'"]')
   colorRequest=''
   if(chip&&chip.getAttribute('aria-expanded')!=='true')colors.click(chip)
 }
 const arranging=()=>root.classList.contains('lg-arranging')
 function arrange(on){
   root.classList.toggle('lg-arranging',on)
   action('arrange').hidden=on
   find('#lg-instructions').hidden=!on
   find('.lg-drag').textContent=on?'Drag empty space to move the whole legend.':'Drag anywhere on the legend to move it.'
   widget()?.refreshLegend()
   if(on){
     colors.close()
     requestPosition()
     reveal(find('.lg-arrange'))
     action('finish').focus({preventScroll:true})
   }
 }
 function finish(focus=false){
   if(!arranging())return false
   arrange(false)
   if(focus)action('arrange').focus({preventScroll:true})
   return true
 }
 function resolve(id,changed){
   if(changed)swatchName=colorRequest=''
   if(changed||native!==id)native=''
   if(native||!(id==='legend'||id==='text:groupTitle'||id.startsWith('text:groupItem:')))return false
   if(id==='legend'&&window.__gb2_lastClickedLegendRow==='\0markKey')return false
   return supported()
 }
 function open(){
   const card=api.card()
   requestAnimationFrame(()=>{
     if(card!==api.card()||!supported())return
     native=''
     swatchName=''
     widget().openLegend()
   })
 }
 function start(id,already){
   focusTitle=id==='text:groupTitle'
   focusName=id.startsWith('text:groupItem:')?id.slice('text:groupItem:'.length):''
   if(id!=='legend')swatchName=''
   angleTarget=focusTitle?'groupTitle':focusName?'groupItem:'+focusName:'all'
   if(!already){
     signature=''
     navigation.fold(action('open'),false,false)
   }
 }
 function revealTarget(already){
   if(!already)pane.scrollTop=0
   const name=focusName||swatchName
   const target=focusTitle?input('Name'):name?input('Entry-'+entries.indexOf(name)):null
   if(!target||target.closest('[hidden]'))return
   requestAnimationFrame(()=>{
     if(!legendActive||!target.isConnected)return
     target.scrollIntoView({block:'nearest',inline:'nearest'})
     showRequestedColor()
   })
 }
 function setText(node,v,force){
   if((force||doc.activeElement!==node)&&node.value!==String(v))node.value=v
 }
 function buildEntries(){
   const series=isSeries()
   const next=JSON.stringify([series,entries])
   if(signature===next)return
   signature=next
   const host=find('.lg-list')
   if(host.querySelector('.cp'))colors.close()
   host.replaceChildren()
   entries.forEach((name,i)=>{
     const r=div('lg-entry')
     r.innerHTML=(series?swatch('lg-Series-'+i,'Series color'):'<i class="lg-sample" aria-hidden="true"></i>')+
       text('Entry-'+i,'Legend label')+'<div class="lg-moves">'+
       btn('up-'+i,icon('up'),'Move up')+btn('down-'+i,icon('down'),'Move down')+'</div>'
     host.append(r)
     if(series){
       const b=el('.bf-chip',r)
       b.title='Change '+name+' in the chart and legend'
       b.setAttribute('aria-label','Series color for '+name)
     }
     const t=input('Entry-'+i)
     t.setAttribute('aria-label','Legend label for '+name)
     t.placeholder=name
     for(const [dir,limit] of [['up',0],['down',entries.length-1]]){
       const b=action(dir+'-'+i)
       b.disabled=i===limit
       b.title='Move '+name+' '+dir+' in the legend'
       b.setAttribute('aria-label',b.title)
     }
   })
 }
 function syncRotation(force){
   const select=input('Target')
   const opts=[['all','All labels']]
   if(!hidden('legendTitle')&&input('Name').value)opts.push(['groupTitle','Title'])
   entries.forEach((name,i)=>opts.push(['groupItem:'+name,input('Entry-'+i).value||name]))
   if(!opts.some(([key])=>key===angleTarget))angleTarget='all'
   if(select.options.length!==opts.length||opts.some(([id,name],i)=>select.options[i].value!==id||select.options[i].text!==name)){
     select.replaceChildren(...opts.map(([id,name])=>new Option(name,id)))
   }
   select.value=angleTarget
   select.title=select.selectedOptions[0]?.text||''
   const angles=new Set(rotationIds().map(id=>widget().textStyle(id).rotation||0))
   const mixed=angles.size>1,deg=mixed?0:[...angles][0]||0
   for(const n of all('[data-bf=lg-Rotation]',root)){
     if(n.type==='range'||force||doc.activeElement!==n)setField(n,mixed&&n.type==='number'?'':deg,true)
     n.classList.toggle('bf-varies',mixed)
     if(n.type==='number')n.placeholder=mixed?'Varies':''
   }
   find('.lg-straight').hidden=!mixed&&!deg
 }
 function syncFont(kind,force){
   const ids=labels(kind)
   if(!ids.length)return
   const styles=ids.map(id=>widget().textStyle(id))
   const values=fn=>new Set(styles.map(fn))
   const sizes=values(s=>Math.round(s.baseFontSize*75)/100)
   const size=input(kind+'Size')
   size.placeholder=sizes.size===1?'':'Varies'
   size.classList.toggle('bf-varies',sizes.size>1)
   setText(size,sizes.size===1?[...sizes][0]:'',force)
   for(const k of ['bold','italic']){
     const state=values(s=>s[k])
     action(kind+cap(k)).setAttribute('aria-pressed',state.size>1?'mixed':String(!!styles[0][k]))
   }
   const inks=values(s=>s.color||'#000000')
   find('[data-paint="lg-'+kind+'Color"]').value=inks.size>1?'mixed':[...inks][0]
   action(kind+'Default').hidden=!list('textStyles').some(s=>ids.includes(s.id))
 }
 function sync(force){
   input('Show').checked=!hidden('legend')
   find('.lg-body').hidden=hidden('legend')
   if(hidden('legend')){finish();return}
   entries=order()
   buildEntries()
   input('ShowTitle').checked=!hidden('legendTitle')
   find('.lg-title .bf-card').hidden=hidden('legendTitle')
   const title=input('Name')
   setText(title,(read('groupTitleOverride')&&read('groupTitle'))||read('groupLabel')||'',force)
   title.classList.toggle('lg-selected',focusTitle)
   syncFont('Title',force)
   entries.forEach((name,i)=>{
     const t=input('Entry-'+i)
     const v=row('groupItemRelabels',name).relabel??name
     setText(t,v,force)
     t.title=v===name?name:'Original label · '+name
     t.classList.toggle('lg-selected',name===focusName||name===swatchName)
     const sample=el('.bf-chip,.lg-sample',t.parentElement)
     if(sample.tagName==='BUTTON')sample.value=widget().color(name)
     else sample.style.backgroundColor=widget().color(name)
   })
   syncFont('Labels',force)
   syncRotation(force)
   action('Follow').hidden=find('.lg-order-note').hidden=!reordered()
   same(find('.lg-order-note'),'The chart keeps its own group order.')
   action('more').hidden=focusTitle?hidden('legendTitle'):!focusName
   syncMarkerOpacity()
   for(const k of Object.keys(settings))meter(k,value(k))
   requestPosition()
 }
 const lastOpacity=new WeakMap()
 const isCustomOpacity=n=>Number.isFinite(n)&&n>=0&&n<=1
 const legendGlyphs=()=>all('#psroot svg[data-role=gb2-chart-svg] [data-legend-row] [data-legend-marker]',doc)
 function syncMarkerOpacity(){
   const glyphs=legendGlyphs(),option=read('legendMarkerOpacity'),manual=isCustomOpacity(option)
   find('.lg-opacity').hidden=!glyphs.length
   action('match').setAttribute('aria-pressed',String(!manual))
   action('custom').setAttribute('aria-pressed',String(manual))
   action('custom').setAttribute('aria-expanded',String(manual))
   find('.lg-alpha-value').hidden=!manual
   const alphas=new Set(Array.from(glyphs,n=>Math.round(100*Number(n.getAttribute(n.dataset.legendMarker)??1))))
   same(find('.lg-opacity small'),manual?'All markers':alphas.size===1?[...alphas][0]+'%':'By group')
   if(manual)meter('Opacity',Math.round(100*option))
 }
 function markerPreview(){
   const saved=Array.from(legendGlyphs(),n=>{
     const attr=n.dataset.legendMarker
     return {n,attr,original:n.getAttribute(attr)}
   })
   return {
     paint(v){for(const {n,attr} of saved)n.setAttribute(attr,v/100)},
     restore(){for(const {n,attr,original} of saved){
       if(original===null)n.removeAttribute(attr)
       else n.setAttribute(attr,original)
     }}
   }
 }

 function meter(k,v){
   for(const n of all('[data-bf="lg-'+k+'"]',root))setField(n,v,true)
 }
 function requestPosition(){
   cancelAnimationFrame(positionFrame)
   positionFrame=requestAnimationFrame(()=>{
     if(!legendActive||hidden('legend')||!widget())return
     const bounds=widget().legendBounds()
     if(!bounds)return
     if(focusTitle||focusName)widget().refreshLegend()
     const x=read('legendOffsetX')||0,y=read('legendOffsetY')||0
     const current=!x&&positions.find(k=>Math.abs(y-bounds[k])<.5)
     same(find('.lg-location small'),current?'Right margin':'Custom')
     for(const k of positions){
       action(k).setAttribute('aria-pressed',String(current===k))
       action(k).disabled=k!=='top'&&(!bounds.bottom||!!q('#psroot [data-role=mark-legend] [data-role]'))
     }
     const note=find('.lg-note')
     note.hidden=!bounds.clipped
     same(note,bounds.clipped?'Part of the legend extends beyond the chart. Shorten a label or move the legend inward.':'')
     const defaults=Object.entries(settings).every(([k,s])=>value(k)===s[4])
     action('resetParts').hidden=!list('legendItemOffsets').length&&!moved()
     action('layout').hidden=!x&&!y&&!custom()&&!moved()&&defaults
     same(find('.lg-size small'),defaults?'':value('Swatch')+' px swatch')
   })
 }
 function font(kind,changes){
   const ids=new Set(kind==='Rotation'?rotationIds():labels(kind)),old=list('textStyles')
   const rows=old.filter(s=>!ids.has(s.id))
   if(changes)for(const id of ids){
     const current=widget().textStyle(id)
     rows.push({id,bold:current.bold,italic:current.italic,...old.find(r=>r.id===id),...changes})
   }
   commit({textStyles:rows})
 }
 function restoreOrder(){
   return {legendItemOffsets:[],legendLayoutCustom:false,legendOrder:[]}
 }
 function move(dir,i){
   const names=order(),j=i+(dir==='up'?-1:1)
   if(j<0||j>=names.length)return
   colors.close()
   names.splice(j,0,names.splice(i,1)[0])
   // The order belongs exclusively to the key. Never reorder the data.
   commit({legendOrder:names,legendLayoutCustom:true,legendItemOffsets:[]})
   requestAnimationFrame(()=>{
     const b=action(dir+'-'+j)
     if(b)(b.disabled?input('Entry-'+j):b)?.focus({preventScroll:true})
   })
 }
 function click(b){
   const k=b.dataset.act.slice(3)
   if(k==='Straight')return font('Rotation',{rotation:0})
   if(k==='arrange')return arrange(true)
   if(k==='finish')return finish(true)
   if(k==='match'||k==='custom'){
     const current=read('legendMarkerOpacity')
     if(isCustomOpacity(current)===(k==='custom'))return
     if(k==='match')lastOpacity.set(api.card(),current)
     return commit({legendMarkerOpacity:k==='match'?-1:(lastOpacity.get(api.card())??1)})
   }
   if(k==='resetParts'){
     // Moving a row also freezes the order. Keep it only for a real reorder.
     const rows=reordered()?{legendItemOffsets:[]}:restoreOrder()
     return commit({...rows,textOffsets:list('textOffsets').filter(o=>!isLegend(o.id))})
   }
   if(k==='open')return navigation.fold(b)
   if(k==='more'){
     native=selected
     studioFormat.updateDetail()
     pane.scrollTop=0
     return
   }
   if(k==='layout')return commit({...restoreOrder(),legendOffsetX:0,legendOffsetY:0,
     legendSwatchSize:12,legendRowSpacing:18,legendSwatchGap:6,
     textOffsets:list('textOffsets').filter(o=>!isLegend(o.id))})
   if(k==='Follow')return commit(restoreOrder())
   if(positions.includes(k)){
     const bounds=widget().legendBounds()
     if(bounds)commit({legendOffsetX:0,legendOffsetY:bounds[k]})
     return
   }
   const moveKey=k.match(/^(up|down)-(\d+)$/)
   if(moveKey)return move(moveKey[1],Number(moveKey[2]))
   const m=k.match(/^(Title|Labels)(Bold|Italic|Default)$/)
   if(m)return font(m[1],m[2]==='Default'?null:{[m[2].toLowerCase()]:b.getAttribute('aria-pressed')!=='true'})
 }
 function spacing(k,v){
   const patch={[settings[k][1]]:v}
   if(k==='Swatch'){
     // Match the native inspector's coupling between key and row height.
     patch.legendRowSpacing=Math.min(40,Math.max(12,v+Math.max(2,value('Spacing')-value('Swatch'))))
   }
   return patch
 }
 function preview(k){
   k=k.slice(3)
   if(k==='Opacity')return markerPreview()
   if(k==='Rotation')return widget().axisPreview('rotation',rotationIds())
   const ink=k.match(/^(Title|Labels)Color$/)
   if(ink)return widget().axisPreview('color',labels(ink[1]))
   if(k.startsWith('Series-'))return widget().barPreview('color',entries[Number(k.slice(7))])
   const paint=widget().legendPreview(v=>spacing(k,v))
   return {paint(v){paint.paint(v);if(k==='Swatch')meter('Spacing',spacing(k,v).legendRowSpacing)},restore:paint.restore}
 }
 function change(k,v){
   k=k.slice(3)
   if(k==='Target'){
     angleTarget=v
     syncRotation(true)
     widget().selectLegendText(v==='all'?'':v)
     return
   }
   if(k==='Opacity')return commit({legendMarkerOpacity:v/100})
   if(k==='Rotation')return font('Rotation',{rotation:v})
   if(k==='Show'||k==='ShowTitle'){
     const key=k==='Show'?'legend':'legendTitle'
     const names=list('hiddenElements').filter(n=>n!==key)
     if(!v)names.push(key)
     return commit({hiddenElements:names})
   }
   if(k==='Name'){
     v=v.trim()
     if(!v||v===read('groupLabel'))return sync(true)
     return commit({groupTitleOverride:true,groupTitle:v})
   }
   if(k.startsWith('Entry-')){
     const name=entries[Number(k.slice(6))]
     v=v.trim()||name
     const next=list('groupItemRelabels').filter(s=>s.original!==name)
     if(v!==name)next.push({original:name,relabel:v})
     return commit({groupItemRelabels:next,hiddenElements:list('hiddenElements').filter(n=>n!=='groupItemLabel:'+name)})
   }
   if(k.startsWith('Series-')){
     const name=entries[Number(k.slice(7))]
     if(!name||!isSeries())return
     return commit({groupColors:[...list('groupColors').filter(s=>s.original!==name),{original:name,color:v}]})
   }
   const m=k.match(/^(Title|Labels)(Size|Color)$/)
   if(m)return font(m[1],m[2]==='Color'?{color:v}:{fontSize:v*4/3})
   if(settings[k])return commit(spacing(k,v))
 }
 function selection(id){
   return id==='legend'&&swatchName?'legend:'+swatchName:id
 }
 return {resume:()=>{native=''},angle:(v=angleTarget)=>angleTarget=v,mount,root,resolve,finish,selection,supported,open,start,sync,change,preview,click,revealTarget}
})()

 let valuesActive=false
 // Values are calculated by the chart. The text style belongs to the
// displayed set, while drag offsets still belong to individual labels.
const values=(()=>{
 const root=div('ax vl','bf-values')
 const find=s=>el(s,root)
 const input=k=>find('[data-bf="vl-'+k+'"]')
 const act=k=>find('[data-act="vl-'+k+'"]')
 const btn=(k,html,label,cls='')=>button('vl-'+k,html,label,cls)
 const id='barValueLabel'
 const freq=()=>api.card()?.module==='freqplotbuilder'
 const countsOnly=()=>['box','violin','raincloud'].includes(read('graphType'))
 const supported=()=>{
   const mod=api.card()?.module
   if(!widget())return false
   if(freq())return ['bar','pareto'].includes(read('graphType'))
   if(countsOnly())return ['plotbuilder','rmplotbuilder','distplotbuilder'].includes(mod)
   return read('graphType')==='bar'&&['plotbuilder','rmplotbuilder'].includes(mod)
 }
 const positioned=()=>read('graphType')==='bar'&&!(freq()&&grouped()&&['stack','fill'].includes(read('freqPosition')))
 const offsets=()=>list('textOffsets').filter(o=>!o.id?.startsWith(id+':'))
 const content=()=>countsOnly()?'n':freq()?'value':read('barNLabels')?read('barValueLabels')?'both':'n':'value'
 const showing=()=>!list('hiddenElements').includes('barValueLabels')&&
   (!!read('barValueLabels')&&!countsOnly()||!!read('barNLabels')&&!freq())
 const show=visible=>{
   const names=list('hiddenElements').filter(n=>n!=='barValueLabels')
   const patch={hiddenElements:visible?names:names.concat('barValueLabels')}
   if(visible){
     if(countsOnly())patch.barNLabels=true
     else if(!read('barValueLabels')&&(freq()||!read('barNLabels')))patch.barValueLabels=true
   }
   return patch
 }
 const positions=['outside','inside','center','bottom']
 const example=(i,horizontal)=>{
   const dot=[3,8.5,12.5,16.5][i]
   const bar=horizontal?'<rect x="1" y="5" width="14" height="10" rx="1"/>':'<rect x="5" y="6" width="10" height="13" rx="1"/>'
   return '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><g opacity=".35">'+bar+
    '</g><rect x="'+(horizontal?18-dot:7)+'" y="'+(horizontal?8:dot-1.4)+'" width="'+(horizontal?2.5:6)+'" height="'+(horizontal?4:2.8)+'" rx=".5"/></svg>'
 }
 let advanced=false
 function mount(){
   root.hidden=true
   edit.append(root)
   // Direct drag and Alt-arrow nudges can update offsets without a remount.
   const moved=()=>requestAnimationFrame(()=>{
     if(valuesActive)act('ResetMoves').hidden=offsets().length===list('textOffsets').length
   })
   $('psroot').addEventListener('pointerup',e=>{
     if(e.target.closest?.('[data-role=bar-value-label]'))moved()
   },true)
   window.addEventListener('keydown',e=>{
     if(valuesActive&&e.altKey&&e.key.startsWith('Arrow'))moved()
   },true)
   root.innerHTML='<label class="vl-show">Show labels<input type="checkbox" role="switch" data-bf="vl-Show" aria-label="Show labels"></label>'+
     '<p class="vl-off">Turn on Show labels to choose their content, style and position.</p>'+
     '<div class="vl-body"><section class="vl-content"><h3>Label content</h3><div class="bf-card">'+
     '<div class="vl-choice"><div role="group" aria-label="Label content" class="bf-seg">'+
     btn('value','Value','Show the plotted value')+btn('n','Sample size','Show the sample size')+btn('both','Both','Show the value and sample size')+'</div></div>'+
     '<label class="bf-line"><span>Decimals</span><select data-bf="vl-Decimals" aria-label="Decimal places"></select></label>'+
     '</div></section>'+
     '<section class="vl-look"><h3>Text<small>All labels</small></h3><div class="bf-card">'+
     '<div class="ax-font">'+btn('Bold','<b>B</b>','Bold labels','ax-type')+btn('Italic','<i>I</i>','Italic labels','ax-type')+
     '<span>Color</span>'+swatch('vl-Color','Label color')+btn('Auto','Auto','Restore automatic label color','bf-link')+'</div>'+
     field('vl-Size','Size',5,28,.25,'pt',200)+'</div></section>'+
     '<section class="vl-place"><h3>Position</h3><div class="bf-card">'+
     '<div class="vl-choice"><div class="bf-seg" role="group" aria-label="Label position">'+positions.map(k=>btn(k,cap(k),cap(k)+' bars')).join('')+'</div></div>'+
     field('vl-Gap','Gap',0,24,1,'px',40)+'</div></section>'+
     '<p class="vl-fit" role="status" hidden></p>'+
     '<div class="vl-foot"><p>Drag a label on the chart to move it individually.</p>'+
     btn('ResetMoves','Reset moved labels','Reset individual label positions','bf-link')+
     btn('ResetStyle','Reset formatting','Restore automatic number format, style and placement','bf-link')+'</div>'+
     btn('more','Advanced text settings'+icon('down'),'Advanced text settings','ax-more')+'</div>'
   for(let i=-1;i<=6;i++)input('Decimals').add(new Option(i<0?'Automatic':String(i),String(i)))
 }
 function resolve(key,changed){
   if(key!=='text:'+id||changed)advanced=false
   return key==='text:'+id&&!advanced&&supported()
 }
 function open(){
   const card=api.card()
   advanced=false
   requestAnimationFrame(()=>{if(api.card()===card&&supported())widget().openValues()})
 }
 function sync(force){
   const on=input('Show').checked=showing()
   find('.vl-body').hidden=!on
   if(!on)return
   const mode=content()
   const locked=freq()||countsOnly()
   find('.vl-content').hidden=countsOnly()
   find('.vl-content .vl-choice').hidden=locked
   for(const k of ['value','n','both'])act(k).setAttribute('aria-pressed',String(mode===k))
   input('Decimals').parentElement.hidden=mode==='n'
   const dec=read('barLabelDecimals')??-1
   const number=list('bars').find(b=>Number.isFinite(b.mean))?.mean
   const options=input('Decimals').options
   for(let i=0;i<=6;i++){
     const sample=number==null?'':number.toLocaleString('en-US',{minimumFractionDigits:i,maximumFractionDigits:i,useGrouping:false})
     same(options[i+1],i+(sample?'  ·  '+sample:''))
   }
   input('Decimals').value=String(dec)
   const s=widget().textStyle(id)
   const current=list('textStyles').find(item=>item.id===id)
   for(const k of ['Bold','Italic'])act(k).setAttribute('aria-pressed',String(s[k.toLowerCase()]))
   const ink=find('[data-paint=vl-Color]')
   const inks=new Set(Array.from(doc.querySelectorAll('#psroot svg[data-role=gb2-chart-svg] [data-role=bar-value-label]'),node=>node.getAttribute('fill')))
   ink.value=current?.color||(!inks.size?s.color:inks.size===1?[...inks][0]:'mixed')
   act('Auto').setAttribute('aria-pressed',String(!current?.color))
   const pos=read('barLabelPosition')||'outside'
   const gap=read('barLabelGap')??6
   const horizontal=read('chartOrientation')==='horizontal'
   find('.vl-place').hidden=!positioned()
   for(const [i,k] of positions.entries()){
     const b=act(k)
     if(b.dataset.side!==String(horizontal)){
       b.dataset.side=String(horizontal)
       const label=k==='bottom'&&horizontal?'Base':cap(k)
       b.innerHTML=example(i,horizontal)+label
       b.title=k==='bottom'?'Inside the bar near the baseline':label+' bars'
       b.setAttribute('aria-label',k==='bottom'?label+' of bars':b.title)
     }
     b.setAttribute('aria-pressed',String(pos===k))
   }
   find('[data-row=vl-Gap]').hidden=pos==='center'
   for(const k of ['Size','Gap'])for(const n of all('[data-bf=vl-'+k+']',root)){
     setField(n,k==='Size'?Math.round(s.baseFontSize*75)/100:gap,force)
   }
   act('ResetMoves').hidden=offsets().length===list('textOffsets').length
   act('ResetStyle').hidden=!current&&dec===-1&&pos==='outside'&&gap===6
   requestAnimationFrame(()=>{
     if(!valuesActive)return
     const note=find('.vl-fit'),scope='#psroot [data-role=gb2-chart-svg] [data-value-fit='
     const tight=q(scope+'tight]'),adjusted=q(scope+'adjusted]')
     note.hidden=!(tight||adjusted)
     same(note,tight?'Space is tight. Try smaller text or a wider chart.':adjusted?'Some labels moved to fit the available space.':'')
   })
 }
 function stylePatch(changes){
   const rest=list('textStyles').filter(item=>item.id!==id)
   if(changes){
     const current=widget().textStyle(id)
     rest.push({id,bold:current.bold,italic:current.italic,...list('textStyles').find(item=>item.id===id),...changes})
   }
   return {textStyles:rest}
 }
 function click(b){
   const k=b.dataset.act.slice(3)
   if(k==='more'){advanced=true;studioFormat.updateDetail();pane.scrollTop=0;return}
   if(['value','n','both'].includes(k))return commit({barValueLabels:k!=='n',barNLabels:k!=='value'})
   if(positions.includes(k))return commit({barLabelPosition:k})
   if(k==='ResetMoves')return commit({textOffsets:offsets()})
   if(k==='ResetStyle')return commit({...stylePatch(),barLabelPosition:'outside',barLabelGap:6,barLabelDecimals:-1})
   if(k==='Auto')return commit(stylePatch({color:''}))
   if(k==='Bold'||k==='Italic')return commit(stylePatch({[k.toLowerCase()]:b.getAttribute('aria-pressed')!=='true'}))
 }
 function change(k,v){
   if(k==='vl-Show')return commit(show(v))
   if(k==='vl-Decimals')return commit({barLabelDecimals:+v})
   if(k==='vl-Gap')return commit({barLabelGap:v})
   if(k==='vl-Size')return commit(stylePatch({fontSize:v*4/3}))
   if(k==='vl-Color')return commit(stylePatch({color:v}))
 }
 function preview(k){
   if(k==='vl-Gap')return widget().axisPreview('barLabelGap')
   if(k==='vl-Color')return widget().axisPreview('color',[id])
   const size=widget().axisPreview('fontSize',[id])
   return {paint:v=>size.paint(v*4/3),restore:size.restore}
 }
 return {resume:()=>{advanced=false},root,mount,open,resolve,sync,click,change,preview,supported,show,showing}
})()

 let pointsActive=false
 // Individual observations on a summary chart. The scope is shared by
// every visible style control. Visibility always applies to the layer.
const points=(()=>{
 const root=div('ax','bf-points')
 const find=s=>el(s,root)
 const input=k=>find('[data-bf="pt-'+k+'"]')
 const action=k=>find('[data-act="pt-'+k+'"]')
 const btn=(k,text,label,cls='')=>button('pt-'+k,text,label,cls)
 const keys={color:'pointColor',shape:'pointShape',size:'pointSize',opacity:'pointOpacity',
   outlineColor:'pointOutlineColor',outlineWidth:'pointOutlineWidth',scatter:'pointScatter',spread:'pointSpreadWidth'}
 const defaults={color:'',shape:'circle',size:3,opacity:.6,outlineColor:'#000000',outlineWidth:.25,scatter:'jitter',spread:.15}
 const names=()=>widget().order()[grouped()?'groups':'categories'].filter(Boolean)
 const label=n=>row(grouped()?'groupItemRelabels':'xCategoryRelabels',n).relabel||n
 const supported=()=>{
   const type=read('graphType'),mod=api.card()?.module
   if(!widget())return false
   if(['box','violin','raincloud'].includes(type))return ['plotbuilder','rmplotbuilder','distplotbuilder'].includes(mod)
   return ['bar','line','dot'].includes(type)&&['plotbuilder','rmplotbuilder','distplotbuilder'].includes(mod)
 }
 const rain=()=>read('graphType')==='raincloud'
 const showing=()=>!list('hiddenElements').includes('dataPoints')&&(rain()||!!read('showDataPoints'))&&read('pointScatter')!=='none'
 const show=on=>{
   const hidden=list('hiddenElements').filter(n=>n!=='dataPoints')
   const patch=rain()?{hiddenElements:on?hidden:hidden.concat('dataPoints')}:{showDataPoints:on}
   if(on&&list('hiddenElements').includes('dataPoints'))patch.hiddenElements=hidden
   if(on&&read('pointScatter')==='none')patch.pointScatter='jitter'
   return patch
 }
 const shapes={circle:'<circle cx="10" cy="10" r="6"/>',square:'<rect x="4" y="4" width="12" height="12"/>',
   triangle:'<path d="M10 3L3 16H17Z"/>',diamond:'<path d="M10 2L17 10L10 18L3 10Z"/>'}
 const sample=k=>{
   if(!k)return ''
   const open=k.endsWith('Open')
   return '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" '+
     (open?'stroke="currentColor" stroke-width="1.7" fill="none"':'fill="currentColor"')+'>'+shapes[k.replace('Open','')]+'</svg>'
 }
 const modes={jitter:[[6,3],[13,5],[3,10],[10,12],[15,16],[6,17]],beeswarm:[[10,2],[7,7],[13,7],[7,13],[13,13],[10,18]],strip:[[10,2],[10,6],[10,10],[10,14],[10,18]]}
 const caption={jitter:'Spread moves points sideways within each category.',beeswarm:'Points spread out where values cluster.',strip:'Points line up at the center. Equal values can overlap.'}
 const mapIcon=k=>'<svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">'+
   modes[k].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="1.65"/>').join('')+'</svg>'
 const percent=k=>k==='spread'||k==='opacity'
 const actual=(k,v)=>percent(k)?v/100:v
 const special=v=>v!==''&&v!=null&&v!==-1
 const widths=new Map()
 let target='',advanced=false,scopeSig=''
 function mount(){
   root.hidden=true
   edit.append(root)
   root.innerHTML='<label class="pt-show">Show points<input type="checkbox" role="switch" data-bf="pt-show" aria-label="Show points"></label>'+
     '<p class="bv-points-off">Turn on Show points to adjust their appearance and placement.</p>'+
     '<div class="pt-body"><div class="pt-scope"><span>Apply to</span><div class="bf-seg" role="group" aria-label="Apply point formatting to">'+
     '<div class="pt-one">'+btn('one','','Selected group')+'<select data-bf="pt-scope" hidden></select></div>'+
     btn('all','All points','All points')+'</div></div>'+
     '<section><h3>Appearance<small aria-live="polite"></small></h3><div class="bf-card">'+
     '<div class="pt-pair"><div><strong>Shape</strong><select data-bf="pt-shape" hidden></select></div>'+
     '<div><strong>Color</strong><div class="pt-ink">'+swatch('pt-color','Point color')+btn('auto','Auto','Use the chart color','bf-link')+'</div></div></div>'+
     '<div id="cp-pt-color" class="cp-host" hidden></div>'+
     field('pt-size','Size',1,20,.5,'px')+field('pt-opacity','Opacity',0,100,1,'%')+'</div></section>'+
     '<section class="pt-edge"><h3 class="pt-outline"><label for="pt-outline">Outline</label>'+swatch('pt-outlineColor','Point outline color')+
     '<input id="pt-outline" type="checkbox" role="switch" data-bf="pt-outline" aria-label="Show point outlines" aria-controls="pt-width"></h3>'+
     '<div id="pt-width" class="bf-card"><div id="cp-pt-outlineColor" class="cp-host" hidden></div>'+
     field('pt-outlineWidth','Width',0,3,.25,'px',999)+'</div></section>'+
     '<section class="pt-placement"><h3>Placement</h3><div class="bf-card"><div class="pt-choice"><div class="bf-seg" role="group" aria-label="Point placement">'+
     Object.keys(modes).map(k=>btn(k,mapIcon(k)+(k==='beeswarm'?'Swarm':cap(k)),k==='beeswarm'?'Beeswarm':cap(k))).join('')+
     '</div></div>'+field('pt-spread','Spread',0,100,1,'%')+'</div><p id="pt-note"></p></section>'+
     '</div><section class="bf-card pt-lines"><div class="bf-line"><button class="bf-link" data-fd-next="connectors" type="button">Subject lines'+icon('down')+'</button><small></small></div></section>'+
     '<section class="pt-excluded" hidden><h3>Excluded observations<small aria-live="polite"></small></h3>'+
     '<div class="bf-card"><label class="bf-line"><span>Show excluded points</span>'+
     '<input type="checkbox" role="switch" data-bf="pt-excluded" aria-describedby="pt-marker-note"></label>'+
     '<p id="pt-marker-note"></p>'+
     btn('review','Review exclusions'+icon('down'),'Review exclusions','bf-link')+
     '<div id="pt-review" hidden><p>Including a value restores it in Data and every chart that uses it.</p>'+
     '<ul class="pt-rows" aria-label="Excluded values on this chart"></ul></div></div></section>'+
     '<div class="pt-footer">'+btn('reset','Reset formatting','Reset point formatting','bf-link')+
     btn('more','Advanced point settings'+icon('down'),'Advanced point settings','ax-more')+'</div>'
   action('review').setAttribute('aria-controls','pt-review')
   toggleReview(false)
   for(const b of all('.bf-chip',root)){
     b.innerHTML='<i aria-hidden="true"></i>'+icon('down')
     b.setAttribute('aria-controls','cp-'+b.dataset.paint)
   }
   for(const suffix of ['','Open'])for(const k of Object.keys(shapes)){
     input('shape').add(new Option((suffix?'Open ':'')+(suffix?k:cap(k)),k+suffix))
   }
   // The native selection id is shared across every observation, including
   // consecutive clicks within one series. A new click always returns here.
   $('psroot').addEventListener('click',e=>{
     const hit=e.target.closest?.('[data-point-idx]')
     if(!hit||!supported()||hit.dataset.pointMark!=null)return
     advanced=false
     first=true
     requestAnimationFrame(()=>studioFormat.updateDetail())
   },true)
 }
 function resolve(id,changed){
   if(changed){
     widths.clear()
     delete input('scope').dataset.remembered
   }
   if(changed||id!=='dataPoints'){
     advanced=false
     target=''
   }
   if(id!=='dataPoints'||!supported()||advanced||widget().markedPoints()||window.__gb2_dpActiveTab==='connectors')return false
   // The host can briefly report the previous selection while opening the
   // dock. Read the native hit after that transition, including a first click.
   if(window.__gb2_selectedPointKey)target=window.__gb2_dpClickedGroup||''
   if(target&&!names().includes(target))target=''
   return true
 }
 function open(scope=''){
   target='';advanced=false
   const card=api.card()
   requestAnimationFrame(()=>{
     if(api.card()!==card||!supported())return
     target=names().includes(scope)?scope:''
     widget().openPoints()
   })
 }
 const value=(name,k)=>{
   const specific=name?row('groupDataPoints',name)[k]:null
   if(special(specific))return specific
   if(k==='color'&&(read('pointColorMatch')!==false||!read('pointColor')))return read('pointColorMatch')!==false?widget().color(grouped()?name:null):'#222222'
   return read(keys[k])??defaults[k]
 }
 // An all-points edit clears overrides for just that property. Changing
 // size, for example, leaves any group-specific shapes and colors intact.
 function patch(k,v){
   const records=list('groupDataPoints').map(r=>({...r}))
   const updates={}
   if(target){
     let record=records.find(r=>r.original===target)
     if(!record){record={original:target};records.push(record)}
     if(v==null)delete record[k]
     else record[k]=v
   }else{
     for(const record of records)delete record[k]
     updates[keys[k]]=v??defaults[k]
     if(k==='color')updates.pointColorMatch=v==null
   }
   const next=records.filter(r=>Object.keys(r).some(field=>field!=='original'&&special(r[field])))
   if(JSON.stringify(next)!==JSON.stringify(list('groupDataPoints')))updates.groupDataPoints=next
   return updates
 }
 let reviewedChart,reviewedModule,reviewKey=''
 function toggleReview(open){
   action('review').setAttribute('aria-expanded',String(open))
   find('#pt-review').hidden=!open
   if(open)reveal(find('.pt-excluded'))
 }
 function syncExclusions(on){
   const rows=window.PS_SHELL.excludedObservations()
   const section=find('.pt-excluded'),list=find('.pt-rows')
   const sw=input('excluded'),card=api.card()
   const count=rows.length
   section.hidden=!count
   if(!count||reviewedChart!==card||reviewedModule!==card?.module){
     toggleReview(false)
     reviewedChart=card
     reviewedModule=card?.module
     list.scrollTop=0
     reviewKey=''
     list.replaceChildren()
   }
   if(!count)return
   same(find('.pt-excluded small'),count+' excluded')
   sw.disabled=!on
   sw.checked=on&&read('studioShowExcluded')===true
   same(find('#pt-marker-note'),!on?'Turn on Show points to display markers.':
     sw.checked?'Marked on this chart and in exports.':'Hidden on this chart and in exports.')
   if(find('#pt-review').hidden)return
   const key=JSON.stringify(rows)
   if(reviewKey===key)return
   reviewKey=key
   const oldScroll=list.scrollTop
   const focused=all('button',list).indexOf(document.activeElement)
   const fragment=document.createDocumentFragment()
   for(const r of rows){
     const item=document.createElement('li')
     const text=document.createElement('div')
     const heading=document.createElement('strong')
     const detail=document.createElement('span')
     const name='Row '+(r.row+1)+' · '+r.col+' = '+r.value
     heading.textContent=name
     detail.textContent=[r.cat,r.group].filter(s=>s!=null&&s!==''&&s!==r.col).join(' · ')
     text.append(heading)
     if(detail.textContent)text.append(detail)
     const include=document.createElement('button')
     include.type='button'
     include.className='bf-link'
     include.dataset.act='pt-include'
     include.dataset.caseId=r.caseId
     include.dataset.column=r.col
     include.textContent='Include'
     include.setAttribute('aria-label','Include '+name+' in Data and all charts')
     item.append(text,include)
     fragment.append(item)
   }
   list.replaceChildren(fragment)
   list.scrollTop=oldScroll
   if(focused>=0)list.children[Math.min(focused,count-1)].querySelector('button').focus({preventScroll:true})
 }
 function sync(force){
   const on=input('show').checked=showing()
   find('.pt-body').hidden=find('.pt-footer').hidden=!on
   find('.pt-lines').hidden=api.card()?.module!=='rmplotbuilder'
   same(find('.pt-lines small'),on&&read('connectSubjects')&&!list('hiddenElements').includes('subjectConnectors')?'On':'Off')
   syncExclusions(on)
   if(!on)return
   const ordered=names()
   const options=ordered.map(n=>[n,label(n)])
   const sig=JSON.stringify(options)
   const scope=input('scope')
   if(sig!==scopeSig){
     scopeSig=sig
     scope.replaceChildren(...options.map(([n,text])=>new Option(text,n)))
     visuals.fillOptions('pt-scope')
   }
   // The arrow chooses a group. The name recalls it without changing
   // any formatting, even after switching back to All points.
   scope.value=target
   find('.pt-scope').hidden=ordered.length<2
   const remembered=target||(ordered.includes(scope.dataset.remembered)?scope.dataset.remembered:ordered[0])
   scope.dataset.remembered=remembered||''
   const one=action('one'),title=remembered?label(remembered):''
   same(one,title)
   one.title=title
   one.setAttribute('aria-label',title)
   one.setAttribute('aria-pressed',String(!!target))
   action('all').setAttribute('aria-pressed',String(!target))
   const arrow=find('[data-picker=pt-scope]')
   arrow.title=grouped()?'Choose a series':'Choose a category'
   arrow.setAttribute('aria-label',arrow.title)
   const subset=target?[target]:ordered.length?ordered:['']
   const values=k=>subset.map(name=>value(name,k))
   const only=k=>{const set=new Set(values(k));return set.size===1?[...set][0]:null}
   const auto=target?!special(row('groupDataPoints',target).color):read('pointColorMatch')!==false&&!list('groupDataPoints').some(r=>r.color)
   action('auto').setAttribute('aria-pressed',String(auto))
   action('auto').title=target?'Use the all-points color':'Use the chart color'
   action('auto').setAttribute('aria-label',action('auto').title)
   for(const k of ['color','outlineColor'])find('[data-paint=pt-'+k+']').value=only(k)??'mixed'
   const shape=only('shape')
   input('shape').value=shape||''
   const hollow=values('shape').every(v=>v.endsWith('Open'))
   find('[data-row=pt-opacity]').hidden=hollow
   const outline=input('outline')
   const states=values('outlineWidth').map(v=>v>0)
   outline.checked=states.every(Boolean)
   outline.indeterminate=!outline.checked&&states.some(Boolean)
   find('.pt-outline').hidden=hollow
   const hasEdge=outline.checked||outline.indeterminate
   find('[data-paint=pt-outlineColor]').hidden=!hasEdge
   find('#pt-width').hidden=!hollow&&!hasEdge
   same(find('[data-row=pt-outlineWidth]>span'),hollow?'Stroke':'Width')
   const mode=only('scatter')
   const current=mode==='stacked'?'beeswarm':mode
   for(const k of Object.keys(modes))action(k).setAttribute('aria-pressed',String(k===current))
   find('.pt-placement').classList.toggle('pt-horizontal',read('chartOrientation')==='horizontal')
   find('[data-row=pt-spread]').hidden=current!=='jitter'
   same(find('#pt-note'),current==='jitter'&&read('chartOrientation')==='horizontal'?'Spread moves points up and down within each category.':caption[current]||(mode==='none'?'Select a placement to show these points.':'Placement varies by group.'))
   for(const k of ['size','opacity','outlineWidth','spread']){
     const v=only(k),mixed=v==null
     const width=k==='outlineWidth'&&hollow
     for(const node of all('[data-bf=pt-'+k+']',root)){
       if(k==='outlineWidth')node.min=width?1:0
       node.classList.toggle('bf-varies',mixed)
       if(node.type==='number')node.placeholder=mixed?'Varies':''
       const val=mixed&&node.type==='number'?'':Math.max(+node.min,rounded((v??defaults[k])*(percent(k)?100:1)))
       setField(node,val,force)
     }
   }
   action('reset').hidden=!!target&&!list('groupDataPoints').some(r=>r.original===target)
   const reset=target?'Use all-points formatting':'Reset formatting'
   same(action('reset'),reset)
   action('reset').title=reset
   action('reset').setAttribute('aria-label',reset)
   requestAnimationFrame(()=>{
     if(!pointsActive)return
     const n=all('#psroot svg[data-role=gb2-chart-svg] [data-role=data-point]').filter(node=>!target||node.dataset[grouped()?'pointGroup':'pointCat']===target).length
     same(find('.pt-body h3 small'),n+' shown')
   })
 }
 function click(b){
   const k=b.dataset.act?.slice(3)
   if(k==='review'){
     toggleReview(find('#pt-review').hidden)
     syncExclusions(showing())
     return
   }
   if(k==='include'){
     if(lastChart!==api.card())return
     const removed=window.PS_SHELL.includeObservation(b.dataset.caseId,b.dataset.column)
     syncExclusions(showing())
     if(removed&&find('.pt-excluded').hidden){
       const next=showing()?action('more'):input('show')
       next.focus({preventScroll:true})
     }
     return
   }
   if(k==='one'||k==='all'){
     const next=k==='one'?input('scope').dataset.remembered:''
     if(next!==target)change('pt-scope',next)
     return
   }
   if(k==='more'){
     advanced=true
     studioFormat.updateDetail()
     widget().pointScope(target,false)
     pane.scrollTop=0
   }else if(k==='reset'){
     widths.delete(target)
     if(target)return commit({groupDataPoints:list('groupDataPoints').filter(r=>r.original!==target)})
     widths.clear()
     const update={groupDataPoints:[],pointColorMatch:true}
     for(const [key,name] of Object.entries(keys))update[name]=defaults[key]
     commit(update)
   }else if(k==='auto')commit(patch('color',null))
   else if(Object.hasOwn(modes,k))commit(patch('scatter',k))
 }
 function change(key,v){
   const k=key.slice(3)
   if(k==='show')return commit(show(v))
   if(k==='excluded')return commit({studioShowExcluded:v})
   if(k==='scope'){
     navigation.rescope('pt-scope',()=>{
       target=v
       widget().pointScope(v,true)
       studioFormat.updateDetail()
     })
     return
   }
   if(k==='outline'){
     const width=value(target,'outlineWidth')
     if(!v&&width>0)widths.set(target,width)
     return commit(patch('outlineWidth',v?widths.get(target)||1:0))
   }
   if(Object.hasOwn(keys,k))commit(patch(k,actual(k,v)))
 }
 function returnFromDetail(){
   advanced=false
   first=true
   studioFormat.updateDetail()
 }
 function preview(key){
   const k=key.slice(3),renderer=widget().pointPreview(k,target)
   return {paint:v=>renderer.paint(actual(k,v)),restore:renderer.restore}
 }
 return {root,mount,open,returnFromDetail,resolve,sync,click,change,preview,supported,show,showing,sample,
   target:()=>target,start:()=>widget().pointScope(target,false)}
})()

 let distributionActive=false
 // Linked formatting for the grouped bar trial. Only an explicit choice
// changes scope. Pointer and keyboard previews live outside the figure.
const linkedFormat=(()=>{
 const charts='#psroot svg[data-role="gb2-chart-svg"]'
 const selectors={
   bar:':is(path,rect)[data-bar-cat][data-bar-group]:not([data-role]):not([data-halo-for])',
   point:'[data-role="data-point"]',
   error:'[data-role="error-bar"]'
 }
 const nouns={bar:'bars',error:'error bars',point:'points'}
 const boxes=new Map()
 const name=key=>row('groupItemRelabels',key).relabel||key
 const available=()=>!!widget()&&['plotbuilder','rmplotbuilder','freqplotbuilder'].includes(api.card()?.module)&&read('graphType')==='bar'&&grouped()
 const elements=(parent,selector)=>Array.from(parent.querySelectorAll(selector))
 const group=(node,kind)=>kind==='point'?node.dataset.pointGroup:node.dataset.barGroup
 const targets=(kind,key)=>elements(doc,charts+' '+selectors[kind]).filter(n=>typeof key==='object'?barScope.matches(n,key):!key||group(n,kind)===key)
 const on=(node,attr,value)=>{if(node.getAttribute(attr)!==String(value))node.setAttribute(attr,value)}
 const scope=kind=>kind==='point'?points.target():scopeAll?'':selected
 const count=(kind,n,total)=>n===total?'All '+total+' '+nouns[kind]:n+' of '+total+' '+nouns[kind]
 const line=(a,b,c,d)=>'M'+a+' '+b+'L'+c+' '+d
 let layer,ink,hint,status,timer,job,keyboard=false,refresh
 function choose(event){
   const b=event.target.closest('button[data-scope]')
   if(!b||!available())return
   if(b.dataset.level)return barScope.choose(b,event)
   event.stopPropagation()
   clear()
   const key=b.dataset.scope,kind=b.closest('.fp-scope').dataset.kind
   if(scope(kind)===key)return
   if(kind==='point')points.change('pt-scope',key)
   else if(!key||key===selected){
     scopeAll=!key
     if(kind==='error')widget().errorScope(scopeAll)
     else widget().scope(scopeAll)
     syncValues(true)
   }else navigation.rescope('pt-scope',()=>{
     if(kind==='error')widget().openErrors(key)
     else{widget().scope(false);widget().openBars(key)}
     studioFormat.updateDetail()
   },b)
 }
 function addScope(kind,original){
   const root=div('fp-scope')
   root.hidden=true
   root.dataset.kind=kind
   root.innerHTML='<div class="fp-header"><span>Apply to</span><small></small></div>'+
     '<div class="bf-seg" role="group" aria-label="Apply formatting to">'+
     '<button type="button"></button>'.repeat(3)+'</div>'
   root.addEventListener('click',choose)
   original.after(root)
   boxes.set(kind,{original,root})
 }
 function sync(){
   const kind=priorPanel==='points'?'point':priorPanel
   const record=boxes.get(kind)
   if(!record)return
   const {original,root}=record
   const keys=available()?widget().order().groups:[]
   const visible=kind==='bar'?keys.length>1:keys.length===2
   original.classList.toggle('fp-replaced',visible)
   root.hidden=!visible
   cancelAnimationFrame(refresh)
   if(!visible)return
   if(kind==='bar')return barScope.paint(root)
   const current=scope(kind)
   const buttons=elements(root,'button')
   const counts=()=>{
     const nodes=targets(kind,'')
     const n=key=>key?nodes.filter(node=>group(node,kind)===key).length:nodes.length
     const tally=key=>nodes.length?count(kind,n(key),nodes.length):'None shown'
     same(root.querySelector('small'),tally(current))
     for(const b of buttons)on(b,'aria-label',b.dataset.scope?b.textContent+', '+tally(b.dataset.scope):tally(''))
   }
   ;[...keys,''].forEach((key,i)=>{
     const b=buttons[i]
     on(b,'data-scope',key)
     same(b,key?name(key):kind==='point'?'All points':'All bars')
     on(b,'aria-pressed',current===key)
     if(key){
       const color=widget().color(key)
       if(b.style.getPropertyValue('--group-ink')!==color)b.style.setProperty('--group-ink',color)
     }
   })
   counts()
   // The widget can replace the SVG a frame after updating its options.
   refresh=requestAnimationFrame(counts)
 }
 // Resolve the control's actual write target. A chart-wide setting can
 // sit alongside the appearance settings for a single series.
 function resolve(node){
   if(!node?.closest||!node.closest('#bf-edit,#sf-home,#bf-arrange')||!available())return
   const match=s=>node.closest(s)
   const choice=match('.fp-scope button')
   if(choice?.dataset.level)return [choice,'bar',barScope.target(choice.dataset.level)]
   if(choice)return [choice,choice.closest('.fp-scope').dataset.kind,choice.dataset.scope]
   const key=scopeAll?'':selected
   const related=match('#bf-related button,#bf-related input')
   if(related){
     if(related.dataset.act==='errors')return [related,'error',key]
     if(related.dataset.act==='related-points')return [related,'point',key]
     if(related.dataset.bf==='related-points')return [related,'point','']
     if(/values/.test(related.dataset.act||related.dataset.bf))return [related,'labels','']
     return
   }
   const link=match('.sf-swatch')
   if(link)return [link,'bar',link.title]
   const field=match('.sf-line,.sf-axis')
   if(field){
     const k=field.querySelector('[data-format]')?.dataset.format
     if(k==='xTitle'||k==='yTitle')return [field,match('button')?'axis':'title',k[0]]
     const type={showDataPoints:'point',errorBarType:'error',summaryFunc:'bar',barValueLabels:'labels',chartGrid:'grid'}[k]
     if(type)return [field,type,'']
   }
   if(arr.contains(node)){
     const gap=match('[data-row=barGap],[data-row=categoryGap],[data-act=space]')
     if(gap)return [gap,gap.dataset.row==='barGap'?'within':'between','']
     const mode=match('.bf-orient,[data-act=order]')
     if(mode)return [mode,'bar','']
     return
   }
   if(match('.fp-scope,#bf-related,.ax-more,.pt-excluded'))return
   if(match('#bf-axes')){
     const side=el('.ax-choose [aria-pressed=true]',axes.root)?.dataset.act.slice(-1)
     const axis=match('.ax-choose button')
     if(axis)return [axis,'axis',axis.dataset.act.slice(-1)]
     for(const [cls,type] of [['Ticks','ticks'],['Line','axis'],['Title','title'],['Labels','ticktext'],['scale','scale'],['grid','grid']]){
       const panel=match('.ax-'+cls)
       if(panel)return [panel,type,side]
     }
     return
   }
   const control=match('.bf-field,.bf-palette,.bf-inline,.bf-line,.bf-card,.pt-show,.pt-outline,.pt-choice,.bf-link,.cp-host')
   if(!control)return
   if(match('#bf-errors')){
     if(match('.eb-interval'))return [control,'error','']
     if(match('.eb-style'))return [control,match('.eb-caps')?'caps':'error',key]
   }
   if(match('#bf-points'))return [control,'point',match('.pt-show')?'':points.target()]
   if(match('.bf-appearance'))return [control,'bar',barScope.single()||key]
 }
 // Use viewport coordinates throughout so panel resizing, chart zoom,
 // orientation and the renderer's own translations agree.
 function paint(tag,attrs){
   const node=doc.createElementNS('http://www.w3.org/2000/svg',tag)
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
   ink.append(node)
   return node
 }
 function trace(d,width=2){
   if(!d)return
   paint('path',{d,stroke:'#fff','stroke-width':width+2.5,'stroke-opacity':.95})
   paint('path',{d,'stroke-width':width})
 }
 function frameMark(node,pad=2){
   const r=node.getBoundingClientRect()
   const attrs={x:r.x-pad,y:r.y-pad,width:r.width+2*pad,height:r.height+2*pad,rx:3}
   paint('rect',{...attrs,stroke:'#fff','stroke-width':3.5,'stroke-opacity':.95})
   paint('rect',{...attrs,'stroke-width':1.65})
 }
 function segment(node){
   const r=node.getBoundingClientRect()
   return line(r.left,r.top,r.right,r.bottom)
 }
 function gaps(within,horizontal){
   const start=horizontal?'top':'left',end=horizontal?'bottom':'right'
   const coord=(a,b)=>horizontal?[b,a]:[a,b]
   let d='',n=0
   for(const svg of elements(doc,charts)){
     const origin=svg.querySelector('[data-role="'+(horizontal?'y':'x')+'-axis-line"]')?.getBoundingClientRect()
     if(!origin)continue
     const bars=elements(svg,selectors.bar).map(b=>({category:b.dataset.barCat,r:b.getBoundingClientRect()})).sort((a,b)=>a.r[start]-b.r[start])
     const cross=horizontal?origin.x+22:origin.y-22
     for(let i=1;i<bars.length;i++){
       const a=bars[i-1],b=bars[i]
       if((a.category===b.category)!==within)continue
       const left=a.r[end],right=b.r[start],w=right-left
       const move=(x,y)=>coord(left+x,cross+y).join(' ')
       const add=(x,y,u,v)=>{d+='M'+move(x,y)+'L'+move(u,v)}
       for(const x of [0,w])add(x,-7,x,7)
       if(w>=16)add(0,0,w,0)
       for(const side of [0,1]){
         const x=side?w:0,sign=(side?-1:1)*(w>=16?1:-1)
         if(w<16)add(x,0,x+sign*12,0)
         for(const y of [-3,3])add(x+sign,0,x+sign*4,y)
       }
       n++
     }
   }
   trace(d,1.7)
   return n
 }
 // Carry only geometry into the overlay, never handlers or element IDs.
 function outline(n,dots,draw){
   const r=n.getBoundingClientRect()
   const shape=n.localName
   if(dots||shape==='circle'){
     draw('circle',{cx:r.left+r.width/2,cy:r.top+r.height/2,r:Math.max(4,Math.max(r.width,r.height)/2+1.7)})
   }else if(shape==='path'||shape==='line'||shape==='ellipse'){
     const m=n.getScreenCTM()
     if(!m)return
     const attrs={'vector-effect':'non-scaling-stroke',transform:'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')'}
     const keys=shape==='path'?['d']:shape==='line'?['x1','y1','x2','y2']:['cx','cy','rx','ry']
     for(const key of keys)attrs[key]=n.getAttribute(key)||0
     draw(shape,attrs)
   }else draw('rect',{x:r.left-1,y:r.top-1,width:r.width+2,height:r.height+2,rx:2})
 }
 function render(kind,key,extra){
   const horizontal=read('chartOrientation')==='horizontal'
   const svg=doc.querySelector(charts)
   if(!svg?.getBoundingClientRect().width)return
   // The guides are static. Draw them only after the moving marks settle.
   if(svg.__studioIntervalRest){
     const pending=job
     requestAnimationFrame(()=>{if(job&&pending===job)render(kind,key,extra)})
     return
   }
   const marks=sel=>elements(doc,charts+' '+sel)
   ink.replaceChildren()
   let label='',size=0
   if(extra){
     label=extra.title
     size=extra.nodes.length
     const draw=(tag,attrs)=>{
       paint(tag,{...attrs,stroke:'#fff','stroke-width':3.6,'stroke-opacity':.88})
       paint(tag,{...attrs,'stroke-width':1.6})
     }
     for(const n of extra.nodes){
       const pts=n.studioPoints
       if(!pts){outline(n,extra.dots,draw);continue}
       // One overlay path keeps large point clouds out of the DOM.
       size+=pts.xs.length-1
       const r=n.getBoundingClientRect(),sx=r.width/pts.w,sy=r.height/pts.h
       let d=''
       for(let i=0;i<pts.xs.length;i++){
         const radius=Math.max(3,pts.ss[i]*sx+1)
         d+='M'+(r.x+sx*pts.xs[i]-radius)+' '+(r.y+sy*pts.ys[i])+'a'+radius+' '+radius+' 0 1 0 '+(2*radius)+' 0a'+radius+' '+radius+' 0 1 0 '+(-2*radius)+' 0'
       }
       trace(d,1.3)
     }
   }else if(kind==='whole'||kind==='legend'){
     const node=kind==='whole'?svg:svg.querySelector('[data-role=legend-bg]')?.parentElement
     if(node?.getBoundingClientRect().width){frameMark(node,3);size=1}
     label=kind==='whole'?'Whole chart':'Legend'
   }else if(kind==='between'||kind==='within'){
     size=gaps(kind==='within',horizontal)
     label=kind==='within'?'Space within each group':'Space between categories'
   }else if(kind==='labels'){
     const labels=marks('[data-role=bar-value-label]')
     size=labels.length
     labels.forEach(n=>frameMark(n))
     label='Value labels'
   }else if(kind==='grid'){
     const lines=marks('[data-role=grid] line').filter(n=>{
       const r=n.getBoundingClientRect()
       return !key||(key==='x'?r.height>r.width:r.width>r.height)
     })
     size=lines.length
     trace(lines.map(segment).join(''),1.2)
     label='Gridlines'
   }else if(['ticks','axis','title','scale','ticktext'].includes(kind)){
     const side=key==='x'?'Bottom':'Left'
     label=side+' axis'+({ticks:' · Tick marks',title:' · Title',ticktext:' · Tick labels',scale:' · Scale'}[kind]||'')
     const axis=marks('[data-role="'+key+'-axis-line"]')
     if(kind==='title'||kind==='ticktext'){
       const text=[]
       for(const line of axis){
         for(let n=line.nextElementSibling;n&&!n.dataset.role?.endsWith('-axis-line');n=n.nextElementSibling){
           if(n.localName!=='text')continue
           const tick=n.dataset.role==='x-cat-label'||n.previousElementSibling?.dataset.role===key+'-tick'
           if(tick===(kind==='ticktext'))text.push(n)
         }
       }
       size=text.length
       text.forEach(n=>frameMark(n,3))
     }else{
       const lines=kind==='axis'?axis:marks('[data-role="'+key+'-tick"]')
       size=lines.length
       trace(lines.map(segment).join(''),kind==='axis'?2.3:3)
     }
   }else{
     const part=kind==='caps'?'error':kind
     const nodes=targets(part,key)
     const total=key?targets(part,'').length:nodes.length
     size=nodes.length
     label=(typeof key==='object'?barScope.label(key)+' · ':key?name(key)+' · ':'')+count(part,size,total)
     if(kind==='bar')nodes.forEach(n=>frameMark(n))
     else if(kind==='point'){
       for(const n of nodes){
         const r=n.getBoundingClientRect()
         const attrs={cx:r.x+r.width/2,cy:r.y+r.height/2,r:Math.max(3.4,Math.max(r.width,r.height)/2+1)}
         paint('circle',{...attrs,stroke:'white','stroke-width':2.6,'stroke-opacity':.85})
         paint('circle',{...attrs,'stroke-width':1.25})
       }
     }else{
       const lines=nodes.flatMap(n=>elements(n,'line').slice(kind==='caps'?1:0))
       if(kind==='caps'){label=(key?name(key)+' · ':'')+'End caps';size=lines.length}
       trace(lines.map(segment).join(''),kind==='caps'?3.3:2.6)
     }
   }
   if(!size)return
   layer.dataset.preview=kind
   layer.dataset.count=size
   hint.textContent=label
   layer.hidden=false
   const r=svg.getBoundingClientRect()
   const frame=doc.querySelector('#psroot [data-role=chart-toolbar]')?.getBoundingClientRect()
   const compact=r.top-37<(frame?.bottom||0)
   const axisX=svg.querySelector('[data-role=y-axis-line]')?.getBoundingClientRect().x
   hint.classList.toggle('fp-compact',compact)
   const left=compact&&axisX?axisX+8:r.left+6
   hint.style.left=Math.round(Math.max(left,frame?.left||0))+'px'
   hint.style.top=Math.round(compact?frame.bottom+3:r.top-38)+'px'
   if(keyboard)same(status,label)
   doc.body.classList.add('fp-previewing')
 }

 function clear(){
   clearTimeout(timer)
   job=null
   if(!layer||layer.hidden)return
   layer.hidden=true
   ink.replaceChildren()
   hint.textContent=status.textContent=''
   doc.body.classList.remove('fp-previewing')
 }
 function schedule(node,keys){
   const next=resolve(node)
   if(!next)return clear()
   if(job&&job.every((v,i)=>v===next[i]))return
   const moving=layer&&!layer.hidden
   clear()
   job=next
   keyboard=keys
   timer=setTimeout(()=>{
     if(!next[0].isConnected||!next[0].getClientRects().length||!available())return clear()
     render(next[1],next[2])
   },keys?0:moving?40:110)
 }
 function mount(){
   addScope('bar',el('.bf-scope',appearance))
   addScope('error',el('.bf-scope',errors.root))
   addScope('point',el('.pt-scope',points.root))
   layer=div('fp-layer')
   layer.hidden=true
   layer.setAttribute('aria-hidden','true')
   layer.innerHTML='<svg width="100%" height="100%" fill="none" stroke="#1264c2" stroke-linecap="round" stroke-linejoin="round"></svg><div class="fp-hint"></div>'
   ink=layer.firstChild
   hint=layer.lastChild
   status=div('fp-announcement')
   status.setAttribute('role','status')
   doc.body.append(layer,status)
   // A panel can slide under a stationary pointer. Wait for a real move
   // before previewing whichever control now occupies that position.
   pane.addEventListener('pointermove',e=>{
     if(e.pointerType==='touch'||e.buttons)return
     if(!keyboard&&job&&job[0]?.contains(e.target)&&!job[0].matches('.sf-axis'))return
     schedule(e.target,false)
   })
   pane.addEventListener('pointerout',e=>{
     if(!keyboard&&job?.[0]&&!job[0].contains(e.relatedTarget))clear()
   })
   pane.addEventListener('focusin',e=>{
     if(keyboard&&e.target.matches(':focus-visible'))schedule(e.target,true)
   })
   pane.addEventListener('focusout',()=>{if(keyboard)clear()})
   doc.addEventListener('keydown',e=>{
     if(e.key==='Tab')keyboard=true
     else if(e.key==='Escape'||e.key==='Enter'||e.key===' '||e.key.startsWith('Arrow'))clear()
   },true)
   doc.addEventListener('pointerdown',()=>{keyboard=false;clear()},true)
   doc.addEventListener('input',clear,true)
   doc.addEventListener('scroll',e=>{if(e.target!==pane&&e.target.id!=='ep-menu')clear()},true)
   window.addEventListener('blur',clear)
   window.addEventListener('resize',clear)
   doc.addEventListener('visibilitychange',clear)
 }
 function dismiss(e){
   if(e.key!=='Escape'||!job||preview||e.target.matches?.('input[type=text],input[type=number],select,textarea'))return false
   clear()
   e.preventDefault()
   e.stopPropagation()
   return true
 }
 function highlight(kind,key='',extra=null){
   clear()
   job=[null,kind,key]
   keyboard=false
   render(kind,key,extra)
 }
 return {mount,sync,clear,dismiss,highlight,outline,available}
})()

// Desktop chart selection. Formatting still belongs to the
// existing editors. All temporary graphics live outside the exported SVG.
const elementPicker=(()=>{
 const svgSelector='svg[data-role=gb2-chart-svg]'
 const barSelector=':is(path,rect)[data-bar-cat][data-bar-group]:not([data-role]):not([data-halo-for])'
 const pointSelector='[data-point-idx]:not([data-role])'
 const errorSelector='[data-role=error-bar]'
 const names={home:'Whole chart',bar:'Bars',error:'Error bars',points:'Individual points',values:'Value labels',x:'X axis',xTicks:'X tick marks',y:'Y axis',yTicks:'Y tick marks',legend:'Legend'}
 const singular={bar:'Bar',error:'Error bar',points:'Point'}
 const art={
   home:'M3 4h18v16H3z M7 16v-4m5 4V8m5 8v-6',
   bar:'M3 20V10h4v10z M10 20V4h4v16z M17 20V8h4v12z',
   error:'M4 8h6m-3 0v12m-3 0h6 M14 4h6m-3 0v12m-3 0h6',
   points:'M6 6a1.6 1.6 0 1 0 .01 0 M16 3a1.6 1.6 0 1 0 .01 0 M11 11a1.6 1.6 0 1 0 .01 0 M5 17a1.6 1.6 0 1 0 .01 0 M18 15a1.6 1.6 0 1 0 .01 0',
   values:'M3 7h8l10 10-5 5L3 10z M7 8.5h.1',
   x:'M3 4v14h18 M9 18v3m5-3v3m5-3v3',
   y:'M6 3v15h14 M3 5h3m-3 5h3m-3 5h3',
   xTicks:'M3 12h18 M5 9v6m7-6v6m7-6v6',
   yTicks:'M12 3v18 M9 5h6m-6 7h6m-6 7h6',
   legend:'M3 5h4v4H3z M11 7h10 M3 15h4v4H3z M11 17h10'
 }
 // Each entry pairs the painted mark with the editor that owns it.
// Hit halos are resolved separately and never counted as visible geometry.
const roles=new Map(), layers={}
Object.assign(art,{
 line:'M3 17L9 9L15 13L21 4',markers:'M3 16L21 7 M3 13a3 3 0 1 0 .1 0 M18 5a3 3 0 1 0 .1 0',
 fit:'M3 18L21 5 M6 8h.2 M15 17h.2 M18 12h.2',
 band:'M3 12L21 2V12L3 22z M3 17L21 7',
 violin:'M12 2C11 9 5 8 5 15S11 20 12 22C13 20 19 22 19 15S13 9 12 2Z',
 box:'M5 6H19V18H5Z M8 2h8m-4 0v4m0 12v4m-4 0h8 M5 12h14',
 median:'M6 6V18M18 6V18 M3 12H21',
 whisker:'M6 3H18M12 3V10 M5 10H19V15H5Z M12 15V21M6 21H18',
 histogram:'M2 20V13H7V6H12V3H17V10H22V20Z M7 13V20M12 6V20M17 10V20',
 density:'M2 19C8 19 7 4 12 4S16 19 22 19',
 ecdf:'M2 20H7V15H11V9H17V4H22',
 cells:'M3 3H21V21H3Z M9 3V21M15 3V21M3 9H21M3 15H21',
 scale:'M4 6H20V15H4Z M8 6V15M12 6V15M16 6V15M4 18v2m8-2v2m8-2v2',
 slices:'M12 12V3A9 9 0 1 0 21 12Z M15 2V9H22A8 8 0 0 0 15 2Z',
 segments:'M3 5H21V10H3Z M3 14H21V19H3Z M10 5V10M15 14V19',
 edit:'M4 16L16 4L20 8L8 20H4Z M13 7L17 11'
})
names.edit='Chart element'
names.review='Chart checks'
names.textGroup='Text selection';art.textGroup=art.edit
art.review='M5 3h14v18H5z M8 12l3 3 5-6'
names.settings='Chart settings'
names.visibility='Show or hide'
names.annotation='Annotation';art.annotation=art.edit
art.visibility='M2 12q10-15 20 0q-10 15-20 0Z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'
art.settings='M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10 M8 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M14 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M7 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
function layer(k,title,iconKey,painted,id='',one=''){
 const tokens=painted.split(' ')
 layers[k]={tokens,id,selector:tokens.map(n=>'[data-role="'+n+'"]').join(',')}
 for(const role of tokens)roles.set(role,k)
 art[k]=art[iconKey]
 names[k]=title
 if(one)singular[k]=one
}
layer('line','Lines','line','line-series','','Line')
layer('markers','Markers','markers','line-marker','','Marker')
layer('grid','Gridlines','cells','grid-hit','grid')
layer('flags','Outlier highlights','points','bar-outlier bar-outlier-hit bar-outlier-label','barOutliers','Outlier')
layer('facets','Chart panels','home','facet-strip','facet:')
layers.facets.selector='text[data-facet-strip]'
layer('accent','Accent line','line','facet-accent-visible facet-accent-hit','facetAccent')
layer('connectors','Subject lines','line','subject-connector','subjectConnectors','Subject line')
layer('xyLabels','Point labels','values','xy-point-label','text:xyPointLabel','Point label')
layer('xy','Scatter points','points','xy-point xy-fast-layer','xyPoint:','Scatter point')
layer('fit','Regression line','fit','xy-fit','xyFit:')
layer('band','Confidence band','band','xy-ci','xyFit:')
layer('tiles','Heatmap tiles','cells','xy-bin','xyBin','Heatmap tile')
layer('ellipse','Ellipse','violin','xy-ellipse','xyEllipse:')
layer('contours','Density contours','density','xy-density2d','xyDensity2D:')
layer('rug','Rug marks','xTicks','xy-rug-x xy-rug-y','xyRug')
layer('marginal','Marginal plots','histogram','xy-marginal-x xy-marginal-y','xyMarginal')
layer('xyOut','Outliers','points','xy-outlier xy-outlier-label','xyOutliers','Outlier')
layer('xyStats','Statistics','values','xy-stats-group','xyStats')
layer('box','Boxes','box','box-fill','','Box')
layer('border','Outline','home','box-border violin-border')
layer('whisker','Whiskers','whisker','box-whisker box-whisker-cap violin-inner-whisker','','Whisker')
layer('median','Median','median','box-median violin-inner-median')
layer('out','Outliers','points','box-outlier','','Outlier')
layer('violin','Violins','violin','violin-fill','','Violin')
layer('inner','Inner box','box','violin-inner-box')
layer('cloud','Cloud','density','violin-fill')
roles.set('violin-fill','violin')
layer('histogram','Histogram bars','histogram','dist-hist-bar','distHist:','Histogram bar')
layer('density','Density curve','density','dist-density-line dist-density-fill','distDensity:')
layer('ecdf','Cumulative curve','ecdf','dist-ecdf-line','distEcdf:')
layer('qq','Q–Q points','points','dist-qq-point','distQQ:','Q–Q point')
layer('reference','Reference line','fit','dist-qq-line','distQQ:')
layer('qqBand','Confidence band','band','dist-qq-band','qqBand')
layer('normal','Normal curve','density','dist-normal','distNormal')
layer('distRug','Rug marks','xTicks','dist-rug','distRug')
layer('slices','Slices','slices','freq-slice','freqSlice:','Slice')
layer('sliceText','Slice labels','values','freq-slice-label','text:pieSliceLabel','Slice label')
layer('pareto','Cumulative line','line','pareto-line pareto-marker','paretoLine')
layer('percent','Percentage axis','y','pareto-axis pareto-axis-label','paretoAxis')
layer('cells','Matrix cells','cells','corr-cell','corrCells','Matrix cell')
layer('numbers','Coefficients','values','corr-value corr-value-p','text:corrValueLabel','Coefficient')
layer('variables','Variable labels','values','corr-var-label','corrVar:','Variable label')
layer('scale','Color scale','scale','corr-legend','corrScale')
layer('segments','Responses','segments','likert-seg','likertLevel:','Response')
layer('surveyValues','Percentages','values','likert-value','text:likertValueLabel','Percentage')
layer('surveyItems','Item labels','values','likert-item-label','likertItem:','Item label')
layer('surveyLegend','Legend','legend','likert-legend','likertLegend')
layer('surveyAxis','Response axis','x','likert-axis','likertXAxis')
layer('zero','Zero line','y','likert-center','likertZeroLine')
layer('surveyGrid','Gridlines','cells','likert-grid','likertGrid')
layer('means','Means and intervals','error','likert-dot likert-ci likert-ci-cap','likertMeanDots','Mean and interval')
layer('topBox','Top box labels','values','likert-topbox','text:likertTopBoxLabel')
const type=()=>read('graphType')
const rain=()=>type()==='raincloud'
const distributionKeys=['box','violin','border','median','whisker','out','inner','cloud']
const dotKeys=['markers','xy','qq','out','xyOut']
const byTab={whiskers:'whisker',median:'median',border:'border',outliers:'out',innerbox:'inner',innermedian:'median',innerwhisker:'whisker'}
const chartMarks=selector=>Array.from(host().querySelectorAll(svgSelector+' :is('+selector+')'))
function marks(k){
 const nodes=chartMarks(layers[k].selector)
 // A filled curve has two paths, a whisker can have two caps.
 if(k==='density'&&nodes.some(n=>n.dataset.role==='dist-density-line'))return nodes.filter(n=>n.dataset.role==='dist-density-line')
 return nodes
}
const keyFor=(k,n)=>k==='facets'?n?.dataset.facetStrip:k==='slices'?n?.dataset.cat:k==='variables'?n?.dataset.var:k==='segments'?n?.dataset.level:k==='surveyItems'?n?.dataset.item:n?.dataset.barGroup
const rainPart=()=>window.__gb2_rcPanelKind==='box'?byTab[window.__gb2_bsActiveTab]||'box':'cloud'
function activeKey(panel,id,editing){
 if(editing&&id==='graphLint')return 'review'
 if(editing&&!id&&doc.querySelector('#ps-engine-dock .st-selection'))return 'textGroup'
 if(editing&&id==='global')return 'settings'
 if(editing&&id==='visibility')return 'visibility'
 if(editing&&annotationPanel.label(id))return 'annotation'
 if(panel==='lines')return lines.part()
 if(panel==='scatter')return scatter.part()==='points'?'xy':scatter.part()
 if(panel==='raincloud')return rainPart()
 if(panel==='box'||panel==='violin'){
   const k=distribution.part()
   return k==='dot'?'median':k==='fill'||k==='scale'?panel:k
 }
 if(panel)return panel
 if(!editing)return ''
 if(id.startsWith('bars:')){
   if(rain())return rainPart()
   if(type()==='dot')return 'markers'
   if(type()==='line')return window.__gb2_lsActiveTab==='markers'?'markers':'line'
   if(['box','violin'].includes(type()))return byTab[window.__gb2_bsActiveTab]||type()
   return 'bar'
 }
 if(id.startsWith('distQQ:'))return window.__gb2_distQQTab==='line'?'reference':'qq'
 if(id.startsWith('xyFit:'))return window.__gb2_flActiveTab==='ci'?'band':'fit'
 if(id==='legend'||id.startsWith('text:group'))return 'legend'
 if(id==='dataPoints')return 'points'
 if(id.startsWith('errorBars'))return 'error'
 if(id==='text:barValueLabel')return 'values'
 if(id==='xAxis'||id==='yAxis')return id[0]+(window.__gb2_lastClickedAxisPart==='ticks'?'Ticks':'')
 return Object.keys(layers).find(k=>{
   const key=layers[k].id
   return key&&(key.endsWith(':')?id.startsWith(key):id===key)
 })||'edit'
}
function entries(note){
 const result=['home','settings','visibility'],t=type(),mod=api.card()?.module
 const has=k=>!!host().querySelector(svgSelector+' :is('+layers[k].selector+')')
 function add(...keys){
   for(const k of keys){
     const nodes=marks(k)
     if(!nodes.length&&!['markers','fit','band','out','inner','reference','line'].includes(k))continue
     if(!nodes.length)note[k]='Off'
     else if(['xy','markers','tiles','box','violin','histogram','slices','qq','cells','out'].includes(k))note[k]=String(nodes.length)
     if(k==='xy'&&nodes[0]?.studioPoints)note[k]=String(nodes[0].studioPoints.xs.length)
     const key=keyFor(k,nodes[0])
     if(key&&layers[k].id.endsWith(':'))note[k]=key
     if(k==='out'&&!nodes.length&&read('boxShowOutliers'))note[k]='None shown'
     result.push(k)
   }
 }
 function optional(...keys){
   for(const k of keys){
     if(result.includes(k))continue
     if(!marks(k).length){
       result.push(k)
       note[k]='Off'
     }else add(k)
   }
 }
 let axesOn=true
 if(mod==='corrplotbuilder'){
   add('cells','numbers','variables','scale')
   axesOn=false
 }else if(mod==='likertplotbuilder'){
   add('segments','means','surveyValues','topBox','surveyItems','surveyAxis','zero','surveyGrid','surveyLegend')
   axesOn=false
 }else if(['pie','donut'].includes(t)){
   add('slices');optional('sliceText')
   axesOn=false
 }else if(mod==='xyplotbuilder'){
   if(read('xyBin')==='square'||has('tiles')){
     if(read('xyBinShowPoints'))add('xy')
     optional('tiles')
     if(has('fit'))add('fit')
     if(has('band'))add('band')
   }else{
     add('xy','fit')
     if(read('xyFitType')!=='loess')add('band')
   }
   if(read('xyHasLabels'))optional('xyLabels')
   optional('ellipse','contours','rug','marginal','xyOut','xyStats')
 }else if(['histogram','histdensity','density','ecdf','qq'].includes(t)){
   if(t==='qq')add('qq','reference','qqBand')
   else add('histogram','density','ecdf','normal','distRug')
 }else{
   if(t==='bar'||t==='pareto')result.push('bar')
   if(t==='pareto')add('pareto','percent')
   if(t==='line')add('line')
   if(t==='line'||t==='dot')add('markers')
   if(t==='box'||rain()){
     if(rain())add('cloud')
     add('box','border','median','whisker','out')
   }
   if(t==='violin')add('violin','border','inner','median','whisker')
   if(errors.supported()||mod==='distplotbuilder'&&t==='dot')result.push('error')
   if(points.supported()||mod==='distplotbuilder'&&t==='dot')result.push('points')
   if(mod==='rmplotbuilder')optional('connectors')
   if(points.supported())optional('flags')
   if(values.supported())result.push('values')
 }
 if(axesOn){
   if(read('facetLevels')?.length||has('facets'))optional('facets','accent')
   optional('grid')
   for(const side of ['x','y']){
     result.push(side)
     if(chartMarks('[data-role='+side+'-tick]').length||note[side+'Ticks']==='Off'||axes.supported()&&mod!=='distplotbuilder')result.push(side+'Ticks')
   }
 }
 if(legend.supported()||chartMarks('[data-role=legend-bg]').length)result.push('legend')
 return result
}
function openLayer(k,group,fromChart){
 const node=fromChart?null:marks(k)[0],name=group||keyFor(k,node)||''
 const native=id=>{widget().openElement(id);studioFormat.updateDetail()}
 const series=name||widget().order()[grouped()?'groups':'categories'][0]||''
 if(k==='line'||k==='markers'){
   if(lines.supported())return lines.select(series,k,!fromChart||!name)
   widget().lineFocus(k,true)
   return native('bars:'+series)
 }
 if(distributionKeys.includes(k)){
   if(distribution.supported()){
     if(rain())window.__gb2_rcPanelKind=k==='cloud'?'cloud':'box'
     const part=k==='cloud'?'scale':k==='box'||k==='violin'?'fill':k==='median'&&type()==='violin'?'dot':k
     return distribution.select(series,!fromChart||!name,part)
   }
   window.__gb2_rcPanelKind=k==='cloud'?'cloud':'box'
   window.__gb2_bsClickedRole=k==='cloud'?'cloud-body':k==='box'?'box-body':'box-'+k
   window.__gb2_bsActiveTab=({whisker:'whiskers',out:'outliers',median:'median',border:'border'})[k]||'bar'
   return native('bars:'+(grouped()?series:''))
 }
 if(scatter.supported()&&['xy','fit','band'].includes(k)){
   const part=k==='xy'?'points':k
   return fromChart?scatter.select(part,name):scatter.open(part)
 }
 if(k==='reference'||k==='qq')window.__gb2_distQQClickedPart=k==='reference'?'line':'points'
 if(k==='segments')window.__gb2_likertLevelClickedItem=null
 if(k==='rug'||k==='marginal')family.hint(group||'')
 if(k==='density')window.__gb2_distDensClickedPart='line'
 const id=layers[k].id
 const pick=!fromChart&&!group&&['ellipse','contours'].includes(k)?'':name
 native(id.endsWith(':')?id+pick:id)
}

// Geometry gets priority over transparent pointer targets. Retain native
// handlers for unambiguous picks, text editing and drag gestures.
const aliases={'subject-connector-hit':'connectors','line-series-hit':'line','xy-fit-hit':'fit','xy-outlier-hit':'xyOut',
 'pareto-line-hit':'pareto','pareto-marker-hit':'pareto','pareto-axis-hit':'percent',
 'likert-dot-hit':'means','likert-ci-hit':'means','xy-bin-legend':'tiles'}
const noAxes=()=>/^(corr|likert|donut|pie)/.test(type())
const nearestRoles='[data-role],[data-bar-cat][data-bar-group]'
function resolveMark(n){
 if(n.studioMark)return n.studioMark
 const role=n.dataset.role
 if(role==='line-series-hit'&&type()==='dot')return null
 if(role&&aliases[role]){
   const expected=role.replace(/-hit$/,'')
   for(const candidate of [n.nextElementSibling,n.previousElementSibling]){
     if(candidate?.dataset.role===expected)return candidate
   }
   return n
 }
 if(!role){
   const prev=n.previousElementSibling
   if(n.localName==='line'&&prev?.dataset.role==='dist-qq-line')return prev
   if(n.localName==='path'&&n.hasAttribute('data-bar-group')){
     const d=n.getAttribute('d')
     const found=Array.from(n.parentNode.querySelectorAll('[data-role=dist-density-line],[data-role=dist-ecdf-line]')).find(c=>c.getAttribute('d')===d)
     if(found)return found
   }
   if(n.parentNode?.matches?.('g[data-bar-cat][data-bar-group]')){
     const dot=n.parentNode.querySelector('[data-role=line-marker]')
     if(dot)return dot
   }
 }
 return n.closest(nearestRoles)
}
function hitLayer(n,x,y){
 const node=resolveMark(n)
 if(!node)return
 const role=node.dataset.role
 let k=roles.get(role)||aliases[role]
 if(!k){
   if(node.closest('[data-role=likert-legend]'))k='surveyLegend'
   else if(node.closest('[data-role=corr-legend]'))k='scale'
   else if(node.closest('[data-role=xy-bin-legend]'))k='tiles'
   else if(node.closest('text[data-facet-strip]'))k='facets'
   else if(node.closest('[data-role=xy-stats-group]'))k='xyStats'
   else return
 }
 if(k==='violin'&&rain())k='cloud'
 const parent=node.closest('g[data-bar-cat][data-bar-group]')
 const group=parent?.dataset.barGroup||parent?.dataset.barCat||keyFor(k,node)||''
 const r=node.getBoundingClientRect()
 let score=6
 if(dotKeys.includes(k)||role==='violin-inner-median'||role==='likert-dot'){
   const d=Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y)
   score=d<=Math.max(r.width,r.height)/2+1?d*.21-.75:d+2
 }else if(['median','whisker','inner','border'].includes(k)){
   score=distance(r,x,y)+(k==='median'?-.45:k==='whisker'?.1:k==='border'?2:3)
 }else if(['fit','line','density','ecdf','reference','pareto','normal'].includes(k))score=1.6
 else if(k==='band'||k==='violin'||k==='cloud'||k==='box')score=8
 return {k,node,group,score,owner:n,parent}
}
function layerPicks(svg,x,y,stack){
 const found=new Map()
 function add(hit){
   if(!hit)return
   const prev=found.get(hit.k)
   if(!prev||prev.score>hit.score)found.set(hit.k,hit)
 }
 const canvas=svg.querySelector('[data-role=xy-fast-layer]')
 const hit=canvas?.studioPick?.(x,y)
 if(hit){
   const d=Math.hypot(hit.cx-x,hit.cy-y)
   add({k:'xy',node:canvas,group:hit.group,canvas:hit,score:d<=hit.radius+1?-.5:d+2})
 }
 for(const node of stack){
   if(node.ownerSVGElement!==svg||node.matches(pointSelector)||node.closest(errorSelector))continue
   const hit=hitLayer(node,x,y)
   add(hit)
   // The renderer puts the hit surface over its text in both families.
   // The two choices must agree with the visible label and its background.
   if(hit?.k==='cells'||hit?.k==='segments'){
     const matrix=hit.k==='cells'
     const text=matrix?node.parentNode.querySelectorAll(layers.numbers.selector):[node.nextElementSibling]
     for(const label of text){
       if(!label||!matrix&&label.dataset.role!=='likert-value'||distance(label.getBoundingClientRect(),x,y)>2)continue
       add({k:matrix?'numbers':'surveyValues',node:label,owner:node,score:0})
       hit.owner=null
     }
   }
 }
 // Thin sub-parts can be hard to hit at Fit window zoom.
 if(['box','violin','raincloud'].includes(type())){
   const parts='[data-role=box-median],[data-role^=box-whisker],[data-role=violin-inner-whisker],[data-role=violin-inner-median]'
   for(const node of svg.querySelectorAll(parts)){
     if(distance(node.getBoundingClientRect(),x,y)<=3.5)add(hitLayer(node,x,y))
   }
 }
 return [...found.values()]
}
function summary(pick){
 const source=pick.node.studioSummary?pick.node:pick.parent
 let content
 if(source?.studioSummary||pick.canvas){
   const parsed=doc.createElement('template')
   parsed.innerHTML=pick.canvas?pick.canvas.summary():source.studioSummary()
   content=parsed.content
 }else if(pick.owner===hover?.target){
   const native=host().querySelector('[data-role=xy-tooltip]')
   if(native?.style.display==='block')content=native
 }
 if(!content)return []
 return Array.from(content.children,n=>n.textContent.trim()).filter(Boolean)
}

 const glyph=k=>'<svg viewBox="0 0 24 24" fill="'+(k==='points'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+art[k]+'"/></svg>'
 const host=()=> $('psroot')
 let trigger,heading,menu,origin,current,card,activeIndex=-1
 const enabled=()=>doc.body.classList.contains('pd-desktop')&&!!widget()&&!!api.card()&&!!type()
 const opened=()=>menu&&!menu.hidden
 const isTicks=k=>k==='xTicks'||k==='yTicks'
 const tickButton=()=>el('[data-act=ax-Ticks]',axes.root)
 let axisRequest=null,waitingForTicks=''
 function sync(panel,id,changed,editing=false){
   if(!menu)return
   if(hover?.last&&!hover.last.isConnected&&!frame&&host().classList.contains('ep-annotation'))frame=requestAnimationFrame(paintHover)
   const side=id.endsWith('Axis')?id[0]:read('chartOrientation')==='horizontal'?(id[5]==='x'?'y':'x'):id[5]
   if(changed||panel!=='axis'||id!==waitingForTicks)waitingForTicks=''
   const key=panel==='axis'?side+(waitingForTicks||tickButton().getAttribute('aria-expanded')==='true'?'Ticks':''):activeKey(panel,id,editing)
   const next=enabled()&&Object.hasOwn(names,key)?key:''
   host().classList.toggle('ep-formatting',!!next)
   if(changed||!next)axisRequest=null
   if(changed||!next||next!==current){
     close(false)
     if(changed||!next)reset()
   }
   current=next
   const detail=!!next&&next!=='home'
   if(trigger.hidden===detail)trigger.hidden=!detail
   if(heading.hidden===(next==='home'))heading.hidden=next!=='home'
   if(!next)return
   const b=next==='home'?heading:trigger
   if(next==='annotation')names.annotation=annotationPanel.label(id)
   if(b.dataset.kind===next&&b.getAttribute('aria-label')===names[next]+', choose a chart element')return
   b.dataset.kind=next
   b.setAttribute('aria-label',names[next]+', choose a chart element')
   const visible=next==='annotation'&&names[next]==='Significance bracket'?'Bracket':names[next]
   b.innerHTML=glyph(next)+'<span>'+visible+'</span>'+icon('down')
 }
 function entry(root){
   const b=doc.createElement('button')
   b.className='ep-trigger'
   b.type='button'
   b.hidden=true
   b.setAttribute('aria-haspopup','menu')
   b.setAttribute('aria-expanded','false')
   b.setAttribute('aria-controls','ep-menu')
   b.addEventListener('click',e=>{
     e.stopPropagation()
     if(opened())close(true)
     else open(b,e.detail===0)
   })
   b.addEventListener('keydown',e=>{
     if(!['ArrowDown','ArrowUp'].includes(e.key))return
     e.preventDefault()
     e.stopPropagation()
     open(b,true)
   })
   root.before(b)
   return b
 }
 function drawMenu(){
   const off='Off',hidden=k=>list('hiddenElements').includes(k)
   const labels={ci95:'95% CI',ci99:'99% CI',ci95c:'Adjusted 95%',se:'SE',sd:'SD',none:off}
   const title=k=>{
     const side=read('chartOrientation')==='horizontal'?(k==='x'?'y':'x'):k
     return hidden(side+'AxisTitle')?'':(read(side+'TitleOverride')&&read(side+'Title'))||read(side+'Label')
   }
   const n=host().querySelectorAll(svgSelector+' [data-role=data-point]').length
   const note={
     bar:String(host().querySelectorAll(svgSelector+' '+barSelector).length),
     error:hidden('errorBars')?off:labels[read('errorBarType')]||'',
     points:points.showing()?(n?String(n):''):off,
     values:values.showing()?'On':off,
     x:title('x'),y:title('y'),
     xTicks:hidden('xAxisTicks')?off:'',yTicks:hidden('yAxisTicks')?off:'',
     legend:hidden('legend')?off:hidden('legendTitle')?'':(read('groupTitleOverride')&&read('groupTitle'))||read('groupLabel')
   }
   menu.replaceChildren()
   for(const k of entries(note)){
     const b=doc.createElement('button')
     b.type='button'
     b.dataset.element=k
     b.tabIndex=-1
     b.setAttribute('role','menuitemradio')
     b.setAttribute('aria-checked',String(k===current))
     b.innerHTML=glyph(k)+'<span>'+names[k]+'</span><small></small>'+icon('check')
     b.querySelector('small').textContent=note[k]||''
     menu.append(b)
   }
   const annotations=annotationPanel.choices(host().querySelector(svgSelector))
   for(const row of annotations){
     const b=doc.createElement('button')
     b.type='button'
     b.dataset.element=row.id
     b.dataset.annotationEntry=''
     b.tabIndex=-1
     b.setAttribute('role','menuitemradio')
     b.setAttribute('aria-checked',String(current==='annotation'&&row.selected))
     b.innerHTML=glyph('annotation')+'<span></span><small></small>'+icon('check')
     b.querySelector('span').textContent=row.name
     b.querySelector('small').textContent=row.text||''
     b.studioMark=row.node
     menu.append(b)
   }
 }
 function open(b,keyboard){
   reset()
   linkedFormat.clear()
   origin=b
   card=api.card()
   origin.setAttribute('aria-expanded','true')
   drawMenu()
   menu.hidden=false
   placeMenu()
   if(!opened())return
   activeIndex=-1
   const selected=menu.querySelector('[aria-checked=true]')
   if(keyboard)focusRow(selected||menu.firstElementChild,true)
   else menu.focus({preventScroll:true})
 }
 function placeMenu(){
   const r=origin.getBoundingClientRect(),bounds=pane.getBoundingClientRect()
   if(!r.width||r.bottom<=tools.getBoundingClientRect().bottom||r.top>=bounds.bottom)return close(false)
   menu.style.width=Math.min(320,bounds.width-22)+'px'
   menu.style.left=Math.min(innerWidth-menu.offsetWidth-9,Math.max(8,bounds.left+11))+'px'
   menu.style.top=Math.round(r.bottom+6)+'px'
   menu.style.maxHeight=Math.max(90,innerHeight-r.bottom-23)+'px'
 }
 function close(focus){
   if(!opened())return
   origin.setAttribute('aria-expanded','false')
   menu.hidden=true
   linkedFormat.clear()
   if(focus)origin.focus({preventScroll:true})
   origin=null
   activeIndex=-1
 }
 const guide={home:'whole',settings:'whole',visibility:'whole',bar:'bar',points:'point',values:'labels',x:'axis',y:'axis',xTicks:'ticks',yTicks:'ticks',error:'error',legend:'legend'}
 function focusRow(b,keyboard){
   if(!b)return
   const rows=Array.from(menu.children),index=rows.indexOf(b)
   if(index===activeIndex&&(!keyboard||b===doc.activeElement))return
   activeIndex=index
   for(const row of rows)row.classList.toggle('ep-over',row===b)
   if(keyboard)b.focus({preventScroll:true})
   if(keyboard)b.scrollIntoView({block:'nearest'})
   highlightRow(b)
 }
 function refresh(){
   if(!opened()||activeIndex<0)return false
   requestAnimationFrame(()=>{
     if(opened()&&activeIndex>=0)highlightRow(menu.children[activeIndex])
   })
   return true
 }
 function highlightRow(b){
   const key=b.dataset.element
   if(b.studioMark)return linkedFormat.highlight('annotation','',{nodes:[b.studioMark],title:b.querySelector('span').textContent})
   if(layers[key])return linkedFormat.highlight(key,'',{nodes:marks(key),title:names[key],dots:dotKeys.includes(key)})
   linkedFormat.highlight(guide[key],isTicks(key)?key[0]:guide[key]==='axis'?key:'')
 }
 // Keep one axis editor. A direct tick pick opens its Tick marks drawer.
 // Selecting a hidden set from the menu reveals the switch without turning it on.
 function focusAxis(k,fromChart){
   const side=k[0],ticks=isTicks(k)
   const request=axisRequest={card:api.card(),side}
   widget().axisPart(side,ticks?'ticks':'line')
   const finish=()=>{
     if(axisRequest!==request||api.card()!==request.card)return
     if(!axisActive||selected!==side+'Axis')return
     axisRequest=null
     const line=el('[data-act=ax-Line]',axes.root),marks=tickButton()
     const button=ticks?marks:line
     waitingForTicks=ticks&&marks.disabled?selected:''
     navigation.fold(ticks?line:marks,false,false)
     navigation.fold(button,(ticks||fromChart)&&!button.disabled,false)
     if(ticks||fromChart)reveal(button.closest('.ax-fold'))
     else pane.scrollTop=0
     sync('axis',selected,false)
   }
   request.finish=finish
   if(axisActive&&selected===side+'Axis'){
     first=false
     finish()
   }else axes.open(side)
 }
 function watchTicks(){
   const marks=tickButton()
   // The in-panel disclosure and switch can also change the active section.
   new MutationObserver(()=>{
     if(!axisActive||!enabled()||axisRequest)return
     if(waitingForTicks===selected&&!marks.disabled){
       waitingForTicks=''
       navigation.fold(marks,true,false)
       reveal(marks.closest('.ax-fold'))
     }
     sync('axis',selected,false)
   }).observe(marks,{attributes:true,attributeFilter:['aria-expanded','disabled']})
 }
 function axisReady(){
   if(axisRequest)requestAnimationFrame(axisRequest.finish)
 }
 function jump(k,group='',fromChart=false){
   family.resume()
   navigation.clear()
   first=true;gapPicked=false
   if(k==='home')$('ps-dock-done').click()
   else if(k==='settings')chartSettings.open()
   else if(k==='visibility')studioTools.showVisibility()
   else if(k==='text:chartNote'||k.startsWith('annotation:'))widget().openElement(k)
   else if(layers[k])openLayer(k,group,fromChart)
   else if(k==='bar'){
     widget().scope(!group)
     widget().openBars(group)
     studioFormat.updateDetail()
   }else if(k==='points'&&!points.supported())widget().openPoints()
   else if(k==='error'&&!errors.supported())widget().openErrors(group)
   else if(k==='points')points.open(group)
   else if(k==='error')errors.open(group)
   else if(k==='values')values.open()
   else if(k==='legend')legend.supported()?legend.open():widget().openLegend()
   else if(axes.supported())focusAxis(k,fromChart)
   else{
     widget().axisPart(k[0],isTicks(k)?'ticks':'line')
     widget().openElement(k[0]+'Axis')
   }
 }
 function choose(b,keyboard){
   const k=b.dataset.element
   if(card!==api.card()||!enabled())return close(false)
   close(k===current)
   if(k===current&&!isTicks(k)&&!layers[k])return
   jump(k)
   if(keyboard)requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(card===api.card())(k==='home'?heading:trigger).focus({preventScroll:true})
   }))
 }
 function keydown(e){
   if(!opened()){
     if(e.key==='Escape')reset()
     return preparePointShortcut(e)
   }
   const rows=Array.from(menu.children),end=rows.length-1
   if(e.key==='Tab'){close(true);return false}
   if(e.key==='Escape')close(true)
   else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
     const i=e.key==='Home'?0:e.key==='End'?end:e.key==='ArrowDown'?(activeIndex+1)%rows.length:activeIndex<1?end:activeIndex-1
     focusRow(rows[i],true)
   }else if(e.key==='Enter'||e.key===' '){
     if(activeIndex>=0)choose(rows[activeIndex],true)
   }else return false
   e.preventDefault()
   e.stopImmediatePropagation()
   return true
 }
 // Resolve only the nearby marks under the pointer. The native transparent
 // halos are wider than the dots. Rank the visible geometry, using the
 // original hit area as a fallback when there is no closer layer.
 let overlay,artwork,caption,cycle,down,hover,lastPick,frame=0
 const distance=(r,x,y)=>Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom))
 const direct=n=>n?.matches?.(pointSelector)?'points':n?.closest?.(errorSelector)?'error':n?.matches?.(barSelector)?'bar':''
 const editor=()=>enabled()&&$('pd-format')?.getAttribute('aria-pressed')==='true'&&!opened()&&!preview
 // The renderer gives the bottom axis its own HTML hit strip above the SVG.
 const axisStrip=n=>n.matches?.('[data-role=x-axis-hit],[data-role=y-axis-hit]')
 const chartFor=n=>axisStrip(n)?host().querySelector(svgSelector):n.closest?.(svgSelector)
 // Keep both targets at the seam. The nearer painted segment wins, with
 // a small bias to a tick where it meets its much longer axis line.
 function axisHits(svg,x,y,target){
   if(noAxes())return []
   const hits=[]
   for(const side of ['x','y']){
     if(axisStrip(target)&&target.dataset.role[0]!==side)continue
     const line=svg.querySelector('[data-role="'+side+'-axis-line"]')
     const gap=line?distance(line.getBoundingClientRect(),x,y):Infinity
     let closest=null
     if(!line||gap<=Math.max(15,Number(read(side+'TickLength')||6)*2+6)||target.dataset.role===side+'-tick'){
       for(const tick of svg.querySelectorAll('[data-role="'+side+'-tick"]')){
         const d=distance(tick.getBoundingClientRect(),x,y)
         if(d<=4.5&&(!closest||closest.d>d))closest={node:tick,k:side+'Ticks',d}
       }
     }
     if(closest)hits.push({...closest,score:closest.d-.85})
     if(line&&(gap<=5||closest||axisStrip(target)))hits.push({k:side,node:line,score:gap})
   }
   return hits.sort((a,b)=>a.score-b.score)
 }
 function nearby(svg,x,y,target){
   if(!svg||!editor()||!target.isConnected)return []
   if(axisStrip(target))return axisHits(svg,x,y,target)
   const kind=direct(target)
   const stack=doc.elementsFromPoint(x,y)
   const directLayer=hitLayer(target,x,y)
   // Text and legend elements keep normal drag and double-click behavior.
   const value=target.closest('[data-role=bar-value-label]')
   if(value)return [{node:value,k:'values',owner:target}]
   const legendGroup=target.closest('g:has(>[data-role=legend-bg])')
   if(legendGroup)return [{node:legendGroup,k:'legend',owner:target}]
   if(!kind&&!directLayer&&target!==svg&&!target.matches('[data-role$="-axis-line"],[data-role=x-tick],[data-role=y-tick],[data-role=data-point],[data-role=grid] line'))return []
   let bar,point,error
   for(const n of stack){
     if(n.ownerSVGElement!==svg)continue
     if(!bar&&n.matches(barSelector))bar={k:'bar',node:n,group:n.dataset.barGroup,d:8}
     if(n.matches(pointSelector)){
       const r=n.getBoundingClientRect()
       const dist=Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)
       if(point&&dist>=point.d)continue
       let dot=n.previousElementSibling
       if(dot?.dataset.role==='data-point-selected')dot=dot.previousElementSibling
       const glyph=dot?.dataset.role==='data-point'?dot.getBoundingClientRect():null
       point={k:'points',node:n,group:n.dataset.pointGroup,d:dist,r:glyph?Math.max(glyph.width,glyph.height)/2:3}
     }
   }
   // A short cap or a reduced zoom can make the built-in target too thin.
   for(const n of svg.querySelectorAll(errorSelector)){
     if(distance(n.getBoundingClientRect(),x,y)>6)continue
     const d=Math.min(...Array.from(n.querySelectorAll('line'),l=>distance(l.getBoundingClientRect(),x,y)))
     if(d<=(kind==='error'?12:5)&&(!error||d<error.d))error={k:'error',node:n,d,group:n.dataset.barGroup}
   }
   const near=layerPicks(svg,x,y,stack)
   if(point)near.push({...point,score:point.d<=point.r+.5?point.d*.55:point.d<=point.r+3?point.d:10})
   if(error)near.push({...error,score:error.d<=5?error.d:9})
   if(bar)near.push({...bar,score:8})
   return near.concat(axisHits(svg,x,y,target)).sort((a,b)=>a.score-b.score)
 }
 function hide(){
   cancelAnimationFrame(frame)
   frame=0
   hover=null
   if(!overlay||overlay.hidden)return
   overlay.hidden=true
   host().classList.remove('ep-pointing','ep-annotation')
   host().style.removeProperty('--ep-ink-width')
   artwork.replaceChildren()
 }
 function reset(){cycle=down=lastPick=null;hide()}
 function sameSpot(x,y){
   return cycle&&cycle.card===api.card()&&Math.hypot(x-cycle.x,y-cycle.y)<=4
 }
 function trace(tag,attrs){
   for(const [color,size] of [['white',4],['#1264bd',1.8]]){
     const n=doc.createElementNS('http://www.w3.org/2000/svg',tag)
     for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value)
     n.setAttribute('stroke',color)
     n.setAttribute('stroke-width',size)
     artwork.append(n)
   }
 }
 function captionAt(x,y,pick,total,next){
   const text=pick.label||singular[pick.k]||names[pick.k]
   const index=!next&&total>1?'<span>1 of '+total+'</span>':''
   caption.classList.remove('ep-summary')
   const symbol=pick.annotation?studioTools.glyph(pick.annotation):glyph(pick.k)
   caption.innerHTML=(next?'<small>Click again for</small>':'')+symbol+'<strong></strong>'+index
   caption.querySelector('strong').textContent=text
   if(!next&&!pick.annotation){
     const rows=summary(pick)
     if(rows.length){
       const title=rows.length>1&&!/^(Mean|Median|Count|n) = /.test(rows[0])?rows.shift():''
       caption.classList.add('ep-summary')
       caption.innerHTML='<div class="ep-card-heading">'+glyph(pick.k)+'<small>'+text+'</small><strong></strong>'+index+'</div>'
       if(title)caption.querySelector('strong').textContent=title
       else caption.querySelector('strong').remove()
       for(const line of rows){
         const entry=div('ep-stat')
         entry.textContent=line
         if(/^n = /.test(line))entry.classList.add('ep-n')
         caption.append(entry)
       }
     }
   }
   positionHint(x,y)
 }
 function positionHint(x,y){
   const board=host().getBoundingClientRect()
   let left=x+16
   if(left+caption.offsetWidth>board.right)left=x-16-caption.offsetWidth
   left=Math.max(6,Math.min(innerWidth-caption.offsetWidth-6,left))
   caption.style.left=Math.round(left)+'px'
   const node=host().classList.contains('ep-annotation')&&hover?.last
   const bounds=node&&node.getBoundingClientRect()
   const height=caption.offsetHeight
   const above=(bounds&&y-bounds.top<84?Math.min(y-12,bounds.top-7):y-12)-height
   const below=bounds&&bounds.bottom-y<84?Math.max(y+14,bounds.bottom+7):y+14
   // Give the legend and the axis title next to a figure note some space.
   const legend=node&&node.ownerSVGElement?.querySelector('[data-role=legend-bg]')?.parentNode.getBoundingClientRect()
   const overlaps=legend&&above<legend.bottom&&above+height>legend.top&&left<legend.right&&left+caption.offsetWidth>legend.left
   const preferBelow=node&&(node.dataset.role==='chart-note'||overlaps)&&below+height<Math.min(board.bottom,innerHeight)-6
   caption.style.top=Math.round(above<6||preferBelow?below:above)+'px'
 }
 // Match the visible hit, including nested tspans and transparent stroke
 // targets. Never search through the stack for an annotation behind a bar.
 function annotationAt(target){
   const node=target.closest('[data-ann-id],[data-role=chart-note]')
   if(!node||target.closest('[data-role=refline-handle],[data-role=ann-rot-handle]'))return
   if(window.PS_SHELL?.chartEditorSession()?.selection==='["drawShapes"]')return
   const note=node.dataset.role==='chart-note'
   const id=note?'text:chartNote':'annotation:'+node.dataset.annId
   const annotation=note?'chartNote':annotationPanel.lookup(id)?.kind
   const label=annotation==='statBox'?'Statistics box':annotationPanel.label(id)
   if(annotation&&label)return {node,annotation,label,k:'annotation'}
 }
 function showAnnotation({node,annotation}){
   // A small frame follows the real text bounds, including multiline labels,
   // an angled text baseline and different zoom factors. Leave the ink alone.
   const m=node.getScreenCTM()
   if(!m)return
   const pixel=1/Math.max(.01,Math.hypot(m.a,m.b))
   if(!['text','chartNote','statBox'].includes(annotation)){
     const ink=node.querySelector('[stroke-width]:not([stroke=transparent]):not([stroke=none])')
     const width=Number(ink?.getAttribute('stroke-width'))||0
     host().style.setProperty('--ep-ink-width',Math.max(2.1*pixel,width+.55*pixel))
     return
   }
   const box=node.getBBox(),pad=3*pixel
   trace('rect',{x:box.x-pad,y:box.y-pad,width:box.width+2*pad,height:box.height+2*pad,rx:pad,
     'vector-effect':'non-scaling-stroke',transform:'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')'})
 }

 function paintHover(){
   frame=0
   if(!hover||!editor())return hide()
   const {x,y}=hover
   // A deferred chart redraw can replace the hit area under a still mouse.
   if(!hover.target.isConnected&&hover.target.closest('[data-ann-id],[data-role=chart-note]')){
     const next=doc.elementFromPoint(x,y)
     if(!next||!chartFor(next)||!annotationAt(next))return hide()
     hover.target=next
   }
   const target=hover.target
   if(!target.isConnected)return hide()
   const mark=annotationAt(target)
   const options=mark?[mark]:nearby(chartFor(target),x,y,target)
   if(!options.length)return hide()
   const pick=options[0]
   if(!overlay.hidden&&hover.last===pick.node&&hover.index===pick.canvas?.index&&hover.total===options.length){
     positionHint(x,y)
     return
   }
   hover.last=pick.node;hover.total=options.length;hover.index=pick.canvas?.index
   const r=pick.node.getBoundingClientRect()
   artwork.replaceChildren()
   host().classList.toggle('ep-annotation',!!mark)
   if(mark)showAnnotation(mark)
   else if(pick.canvas)trace('circle',{cx:pick.canvas.cx,cy:pick.canvas.cy,r:Math.max(5,pick.canvas.radius+2)})
   else if(layers[pick.k]||pick.k==='values'||pick.k==='legend')linkedFormat.outline(pick.node,dotKeys.includes(pick.k),trace)
   else if(pick.k==='points')trace('circle',{cx:r.x+r.width/2,cy:r.y+r.height/2,r:Math.max(5,pick.r+2.5)})
   else if(pick.k==='bar')trace('rect',{x:r.x-1,y:r.y-1,width:r.width+2,height:r.height+2,rx:2})
   else{
     for(const l of pick.k==='error'?pick.node.querySelectorAll('line'):[pick.node]){
       const line=l.getBoundingClientRect()
       trace('line',{x1:line.left,y1:line.top,x2:line.right,y2:line.bottom})
     }
     if(isTicks(pick.k))trace('circle',{cx:r.left+r.width/2,cy:r.top+r.height/2,r:Math.max(6,Math.max(r.width,r.height)/2+2)})
   }
   overlay.hidden=false
   host().classList.add('ep-pointing')
   captionAt(x,y,pick,options.length,false)
 }
 function move(e){
   if(e.buttons){
     if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)reset()
     return
   }
   if(e.pointerType==='touch'||!chartFor(e.target)||!editor())return reset()
   if(sameSpot(e.clientX,e.clientY))return
   cycle=lastPick=null
   hover={target:e.target,x:e.clientX,y:e.clientY,last:hover?.last,total:hover?.total,index:hover?.index}
   if(!frame)frame=requestAnimationFrame(paintHover)
 }
 function press(e){
   if(opened()&&!menu.contains(e.target)&&!e.target.closest?.('.ep-trigger'))close(false)
   if(!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.pointerType==='touch')return reset()
   if(!host().contains(e.target))return reset()
   const svg=chartFor(e.target)
   const x=e.clientX,y=e.clientY
   const options=nearby(svg,x,y,e.target)
   hide()
   if(!options.length)return reset()
   const next=sameSpot(x,y)?options.findIndex(o=>o.k===cycle.next):-1
   const index=next<0?0:next
   const pick=options[index]
   const native=pick.owner===e.target||
     (pick.k==='points'||pick.k==='bar')&&pick.node===e.target||
     pick.k==='error'&&pick.node.contains(e.target)&&e.target.localName==='rect'
   down={x,y,options,pick,index,native,card:api.card()}
   // Keep native presses for ordinary marks, including drag-to-reorder.
   // Only a redirected click should bypass a bar drag or blank-space select.
   if(!native&&(e.target===svg||direct(e.target)==='bar'||axisStrip(e.target)||
      isTicks(pick.k)||pick.k==='x'||pick.k==='y'))e.stopImmediatePropagation()
 }
 function clickMark(e){
   if(!e.isTrusted||!down)return
   const {x,y,options,pick,index,native,card}=down
   down=null
   if(!editor()||card!==api.card()||Math.hypot(e.clientX-x,e.clientY-y)>4||!pick.node.isConnected)return reset()
   if(pick.k==='bar'&&linkedFormat.available())barScope.pick(pick.node)
   lastPick={x,y,kind:pick.k,card}
   if(options.length>1){
     const next=options[(index+1)%options.length]
     cycle={x,y,card,next:next.k}
     host().classList.add('ep-pointing')
     overlay.hidden=false
     captionAt(x,y,next,options.length,true)
   }else cycle=null
   if(native)return
   e.preventDefault()
   e.stopImmediatePropagation()
   if(pick.k==='points'){
     // Use the actual point's listener for selection and Reveal in Data.
     pick.node.dispatchEvent(new MouseEvent('click',{view:window,cancelable:true,bubbles:true,clientX:x,clientY:y,detail:1}))
   }else jump(pick.k,pick.group,true)
 }
 // Reveal and exclusion must use the same observation as the hover ring.
 // The widget normally infers this from the topmost transparent hit circle.
 function context(e){
   if(!e.isTrusted||!host().contains(e.target)||!editor())return
   if(e.ctrlKey&&e.target.closest?.('text')?.studioMovableText){
     e.preventDefault();e.stopImmediatePropagation();return
   }
   const x=e.clientX,y=e.clientY
   const [pick]=nearby(chartFor(e.target),x,y,e.target)
   if(!pick||e.target===pick.node)return
   if(pick.k!=='points'){
     if(direct(e.target)==='points')e.stopImmediatePropagation()
     return
   }
   e.preventDefault()
   e.stopImmediatePropagation()
   pick.node.dispatchEvent(new MouseEvent('contextmenu',{view:window,bubbles:true,cancelable:true,button:2,clientX:x,clientY:y}))
 }
 function preparePointShortcut(e){
   const spot=hover||lastPick
   if(!spot||!e.isTrusted||!(e.metaKey||e.ctrlKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='e'||
      e.target.matches?.('input,textarea,select')||e.target.isContentEditable||!editor())return false
   const {x,y}=spot,target=doc.elementFromPoint(x,y)
   if(!target||!host().contains(target))return false
   const options=nearby(chartFor(target),x,y,target)
   const pick=spot===lastPick?options.find(o=>o.k===lastPick.kind&&lastPick.card===api.card()):options[0]
   if(pick&&layers[pick.k]&&direct(target)!=='points')return false
   if(!e.repeat&&pick?.k==='points'){
     const {pointCat:cat,pointGroup:group,pointIdx}=pick.node.dataset
     const point={cat,group,idx:Number(pointIdx)}
     window.__gb2_dpHoverPoint=point
     setTimeout(()=>{if(window.__gb2_dpHoverPoint===point)window.__gb2_dpHoverPoint=null},0)
     return false
   }
   // The pointer can be over an invisible point halo while a bar is lit.
   if(direct(target)!=='points'&&!e.repeat)return false
   e.preventDefault()
   e.stopImmediatePropagation()
   return true
 }
 function mount(){
   trigger=entry(el('.ps-dock-bar-label',$('ps-engine-dock')))
   heading=entry(el('.sf-head h2',home))
   watchTicks()
   menu=div('ep-menu','ep-menu')
   menu.hidden=true
   menu.setAttribute('role','menu')
   menu.setAttribute('aria-label','Chart elements')
   menu.tabIndex=-1
   overlay=div('ep-layer')
   overlay.setAttribute('aria-hidden','true')
   overlay.hidden=true
   overlay.innerHTML='<svg width="100%" height="100%" fill="none" stroke-linecap="round"></svg><div class="ep-hint"></div>'
   artwork=overlay.firstChild;caption=overlay.lastChild
   doc.body.append(menu,overlay)
   menu.addEventListener('pointermove',e=>focusRow(e.target.closest('button'),false))
   menu.addEventListener('pointerleave',()=>{
     if(menu.contains(doc.activeElement)&&doc.activeElement!==menu&&doc.activeElement.matches(':focus-visible'))return
     activeIndex=-1
     for(const row of menu.children)row.classList.remove('ep-over')
     linkedFormat.clear()
   })
   menu.addEventListener('click',e=>{
     const b=e.target.closest('button')
     if(!b)return
     e.stopPropagation()
     choose(b,e.detail===0)
   })
   // The HTML axis strip also has a browser title. Let the live hint
   // supply the text while the pointer is here, then restore the title.
   host().addEventListener('pointerover',e=>{
     const strip=e.target
     if(!axisStrip(strip)||!strip.title||!editor()||e.pointerType==='touch')return
     const label=strip.title
     strip.removeAttribute('title')
     strip.addEventListener('pointerleave',()=>{if(!strip.hasAttribute('title'))strip.title=label},{once:true})
   },true)
   host().addEventListener('mousemove',e=>{
     if(axisStrip(e.target)&&editor()&&!e.buttons)e.stopPropagation()
   },true)
   host().addEventListener('pointermove',move,true)
   host().addEventListener('pointerleave',reset)
   host().addEventListener('mouseenter',e=>{
     if(editor()&&(['points','error'].includes(direct(e.target))||
        e.target.matches?.('[data-role=refline-hit],[data-role=bracket-line-hit],[data-role=bracket-left-hit],[data-role=bracket-right-hit]')))e.stopPropagation()
   },true)
   window.addEventListener('pointerdown',press,true)
   window.addEventListener('click',clickMark,true)
   window.addEventListener('contextmenu',context,true)
   window.addEventListener('pointercancel',reset,true)
   const dismiss=()=>{close(false);reset()}
   doc.addEventListener('scroll',e=>{
     if(e.target===menu)return
     // Focusing the heading can scroll the settings pane a few pixels.
     // Follow the sticky heading while it is still in view.
     if(e.target===pane||pane.contains(e.target)){
       if(opened())placeMenu()
       return
     }
     dismiss()
   },true)
   doc.addEventListener('visibilitychange',dismiss)
   window.addEventListener('blur',dismiss)
   window.addEventListener('resize',dismiss)
 }
 function specialLinks(active){
   return active&&enabled()?entries({}).filter(k=>Object.hasOwn(layers,k)).map(k=>[k,names[k]]):[]
 }
 return {mount,sync,refresh,keydown,axisReady,specialLinks,jump,activeKey,openLayer,names}
})()

// The widget selection still owns the group. Keep the narrower category
// in the editor only. Saved styles use the original category + group.
const barScope=(()=>{
 const key='studioBarStyles'
 const marks=()=>Array.from(doc.querySelectorAll('#psroot svg[data-role=gb2-chart-svg] :is(path,rect)[data-bar-cat][data-bar-group]:not([data-role]):not([data-halo-for])'))
 const cell=node=>({category:node.dataset.barCat,group:node.dataset.barGroup})
 const equal=(a,b)=>a?.category===b.category&&a.group===b.group
 const matches=(node,b)=>equal(cell(node),b)
 const groupName=group=>row('groupItemRelabels',group).relabel||group
 const label=c=>(row('xCategoryRelabels',c.category).relabel||c.category)+' · '+groupName(c.group)
 const enabled=()=>priorPanel==='bar'&&linkedFormat.available()
 let current=null,pending=null,level='series',signature=''
 const single=()=>level==='one'&&enabled()?current:null
 const target=mode=>mode==='one'?current:mode==='series'?current?.group:''
 function snapshot(){return current&&{current,level}}
 function restore(saved){pending=saved||null}
 function pick(node){pending={current:cell(node),level:'one'};first=true;gapPicked=false}
 function start(panel,fresh,changed){
   if(changed)current=pending=null
   if(panel!=='bar'||!enabled()){
     window.__studioBarTarget=null
     if(panel!=='bar')pending=null
     return
   }
   const cells=marks().map(cell)
   if(fresh){
     const requested=pending
     pending=null
     const valid=requested&&(!selected||requested.current.group===selected)
     level=valid?requested.level:scopeAll?'all':'series'
     const reference=valid?requested.current:current
     current=reference&&cells.find(c=>equal(c,reference)&&(!selected||c.group===selected))
   }
   if(!current||!cells.some(c=>equal(c,current))){
     current=cells.find(c=>c.group===selected)||cells[0]
     if(level==='one')level=selected?'series':'all'
   }
   if(!current)return
   scopeAll=level==='all'
   window.__studioBarTarget=single()
   if(!gapPicked&&window.__gb2_bsActiveTab!=='gap'&&window.__gb2_bsActiveTab!=='order')widget().scope(scopeAll)
 }
 function apply(next,ref,button){
   if(!ref)return
   linkedFormat.clear()
   if(next===level&&equal(current,ref))return
   colors.close()
   visuals.close()
   if(ref.group!==selected&&next!=='all'){
     pending={current:ref,level:next}
     navigation.rescope('pt-scope',()=>{
       first=true
       widget().scope(false)
       widget().openBars(ref.group)
       studioFormat.updateDetail()
     },button)
   }else{
     current=ref
     level=next
     scopeAll=level==='all'
     window.__studioBarTarget=single()
     widget().scope(scopeAll)
     syncValues(true)
   }
 }
 function choose(button,e){
   e.stopPropagation()
   apply(button.dataset.level,current,button)
 }
 function paint(root){
   if(!current)return
   const cells=marks().map(cell)
   let select=root.querySelector('select')
   if(!select){
     const header=root.querySelector('.fp-header')
     header.lastElementChild.remove()
     header.insertAdjacentHTML('beforeend','<label class="sc-target"><span></span>'+icon('down')+'<select aria-label="Choose a bar"></select></label>')
     select=header.querySelector('select')
     select.addEventListener('change',e=>{
       e.stopPropagation()
       apply('one',marks().map(cell)[select.selectedIndex],select)
     })
   }
   const options=cells.map(label),sig=JSON.stringify(options)
   if(signature!==sig){
     signature=sig
     const group=doc.createElement('optgroup')
     group.label='Choose one bar'
     group.append(...options.map((name,i)=>new Option(name,i)))
     select.replaceChildren(group)
   }
   select.selectedIndex=level==='one'?cells.findIndex(c=>equal(c,current)):-1
   const buttons=root.querySelectorAll('button')
   const counts=[1,cells.filter(c=>c.group===current.group).length,cells.length]
   const caption=level==='one'?label(current):level==='series'?counts[1]+' of '+counts[2]+' bars':'All '+counts[2]+' bars'
   same(root.querySelector('.sc-target span'),caption)
   select.title='Choose one bar'
   const labels=['This bar',groupName(current.group),'All bars']
   ;['one','series','all'].forEach((mode,i)=>{
     const b=buttons[i]
     if(!b.dataset.level){
       b.dataset.level=mode
       b.innerHTML='<svg width="17" height="15" viewBox="0 0 17 15" aria-hidden="true">'+
         [7,5,12,10].map((h,j)=>'<rect x="'+(j*4+1)+'" y="'+(14-h)+'" width="3" height="'+h+'" rx=".6" opacity="'+(i===2||i===1&&j%2||j===3?1:.25)+'"/>').join('')+'</svg><span></span>'
     }
     b.dataset.scope=mode==='all'?'':current.group
     same(b.lastChild,labels[i])
     const context=i===0?' in '+label(current):''
     b.setAttribute('aria-label',labels[i]+context+', '+counts[i]+' of '+cells.length+' bars')
     b.setAttribute('aria-pressed',String(level===mode))
   })
 }
 function affected(){
   if(!enabled()||!current)return []
   return single()?[current]:marks().map(cell).filter(c=>scopeAll||c.group===selected)
 }
 const readCell=(c,k)=>list(key).find(x=>equal(x,c))?.[k]??get(k,c.group)??defaults[k]
 function value(cells,k,varied){
   const v=readCell(cells[0],k)
   if(cells.every(c=>readCell(c,k)===v))return v
   varied.add(k)
   if(['color','pattern','borderStyle'].includes(k))return 'mixed'
   return (scopeAll?read(globalKey(k)):get(k,selected))??defaults[k]
 }
 function write(k,v){
   const other=list(key).filter(x=>!equal(x,current))
   const override={...current,...list(key).find(x=>equal(x,current))}
   if(k==='border'){
     k='borderWidth'
     const prev=readCell(current,k)
     if(!v&&prev>0)savedWidths.set(stateKey(),prev)
     v=v?savedWidths.get(stateKey())||1:0
   }
   if((k==='color'&&!v)||v===(get(k,current.group)??defaults[k]))delete override[k]
   else override[k]=v
   if(Object.keys(override).length>2)other.push(override)
   if(JSON.stringify(other)!==JSON.stringify(list(key)))commit({[key]:other})
   else syncValues(true)
 }
 // Widening the scope is read-only. Only a subsequent edit supersedes
 // that property in matching overrides. Keep all unrelated exceptions.
 function merge(patch,keys){
   if(!enabled()||!list(key).length)return patch
   const records=[]
   let changed=false
   for(const entry of list(key)){
     if(!scopeAll&&entry.group!==selected){records.push(entry);continue}
     const next={...entry}
     for(const k of keys)if(Object.hasOwn(next,k)){delete next[k];changed=true}
     if(Object.keys(next).length>2)records.push(next)
   }
   if(changed)patch[key]=records
   return patch
 }
 function preview(k,scope){
   if(single()&&!['categoryGap','barGap','facetGap'].includes(k))return widget().cellPreview(k,current)
   return widget().barPreview(k,scope)
 }
 return {snapshot,restore,pick,start,choose,paint,label,single,target,matches,affected,readCell,value,write,merge,preview}
})()

// Format > Chart settings. The widget still owns each setting, including
// history, palette editing and style storage. Only layout state lives here.
// Studio's toolbar contains chart-wide commands. Visible chart features
// belong to Format. Insertion still goes through the engine's own commands.
// Present the engine's bound inputs in the desktop Format panel. Never create
// a second annotation model. Chart dragging, history and file I/O stay native.
const annotationPanel=(()=>{
 const names={text:'Text',refLine:'Reference line',bracket:'Significance bracket',rect:'Rectangle',
   line:'Line',arrow:'Arrow',ellipse:'Ellipse',curve:'Curve',triangle:'Triangle',polygon:'Polygon',diamond:'Diamond',star:'Star'}
 const lookup=id=>id?.startsWith('annotation:')&&list('annotations').find(a=>a.id===id.slice(11))
 const label=id=>id==='text:chartNote'?'Figure note':id==='drawShapes'?'Draw shapes':names[lookup(id)?.kind]
 const put=(parent,tag,cls,text)=>{
   const n=doc.createElement(tag)
   if(tag==='button')n.type='button'
   if(cls)n.className=cls
   if(text)n.textContent=text
   parent.append(n)
   return n
 }
 const lineNames={solid:'Solid',dashed:'Dashed',longdash:'Long dash',dotted:'Dotted'}
 const dash={solid:'none',dashed:'5 3',longdash:'11 4',dotted:'1 4'}
 const stroke=v=>'<svg viewBox="0 0 36 16" width="36" height="16" aria-hidden="true"><path d="M2 8h32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="'+dash[v]+'"/></svg>'
 const fire=(input,what='change')=>input.dispatchEvent(new Event(what,{bubbles:true}))
 const opened=new Set()
 let lastId='',pickerButton=null,picker=null,current=null
 function placePicker(host,value){
   const button=pickerButton
   pickerButton=null
   if(!button?.isConnected||!host.closest('#ps-engine-dock-slot'))return
   const key=button.dataset.field
   button.closest('.af-row').after(host)
   if(picker?.key!==key)picker={key,original:{value}}
   picker.button?.setAttribute('aria-expanded','false')
   button.setAttribute('aria-expanded','true')
   picker.button=button
   return picker.original
 }
 function dismissPicker(host){
   if(!host.closest('.af-card'))return
   picker?.button.setAttribute('aria-expanded','false')
   picker=null
 }
 function supported(body,kind){
   const field={draw:'sh-kind-name',bracket:'width',text:'text',refLine:'orientation'}[kind]
   return !!body.querySelector(kind==='note'?'[data-field=text-content],[data-field=atx-scale]':
     '[data-field="'+(field||'sh-linecolor')+'"]')
 }
 function prepare(body,id,ann){
   if(!doc.body.classList.contains('pd-desktop')||typeof id!=='string'||!body)return false
   const item=ann?.kind?ann:lookup(id)
   const kind=id==='drawShapes'?'draw':id==='text:chartNote'?'note':id.startsWith('annotation:')?item?.kind:null
   if(!kind||!(kind==='draw'||kind==='note'||Object.hasOwn(names,kind))||!supported(body,kind)){
     current=null;picker=null
     return false
   }
   if(id!==lastId||!current){opened.clear();lastId=id;picker=null}
   current={body,id,item,kind,session:window.PS_SHELL?.chartEditorSession()}
   // The engine can construct its controls before attaching the body. Suppress
   // automatic color in both paths. The dock observer finishes detached builds.
   build(current)
   return true
 }
 function build({body,id,item,kind}){
   const field=k=>fields.get(k)
   const panel=body.closest('.gb2-panel')
   if(!panel||body.querySelector('.af-editor'))return false
   const fields=new Map(Array.from(body.querySelectorAll('[data-field]'),n=>[n.dataset.field,n]))
   const allText=kind==='note'&&!!field('atx-scale')
   if(!supported(body,kind))return false
   const title=panel.querySelector('[data-role=inspector-title]')
   const root=doc.createElement('div')
   root.className='af-editor';root.dataset.annotationKind=kind
   const group=(name,parent=root)=>{
     const section=put(parent,'section','af-section')
     if(name)put(section,'h3','af-title',name)
     return put(section,'div','af-card')
   }
   const row=(card,name,extra='')=>{
     const r=put(card,'div','af-row '+extra)
     if(name)put(r,'span','af-name',name)
     return r
   }
   const hint=(card,text)=>put(card,'div','af-hint',text)
   const use=(parent,node,name,cls)=>{
     if(!node)return
     if(cls)node.classList.add(cls)
     if(name)node.setAttribute('aria-label',name)
     parent.append(node)
     return node
   }
   function fold(card,key,name,summary){
     const btn=put(card,'button','af-fold')
     put(btn,'span','',name)
     if(summary)put(btn,'span','af-summary',summary)
     btn.insertAdjacentHTML('beforeend',icon('down'))
     const inner=put(card,'div','af-inside')
     inner.id='af-more-'+key
     btn.setAttribute('aria-controls',inner.id)
     btn.setAttribute('aria-expanded',String(opened.has(key)))
     inner.hidden=!opened.has(key)
     btn.onclick=()=>{
       if(inner.hidden)opened.add(key)
       else opened.delete(key)
       navigation.fold(btn)
     }
     return inner
   }
   function swatch(r,key,name){
     const button=use(r,field(key),name,'af-chip')
     if(!button)return
     button.setAttribute('aria-expanded','false')
     button.addEventListener('click',e=>{
       const same=r.nextElementSibling?.querySelector('#studio-color')
       if(same){
         e.stopImmediatePropagation();e.preventDefault()
         colors.close()
       }else pickerButton=button
     },true)
   }
   function numeric(card,key,name,unit){
     const n=field(key)
     if(!n)return
     const r=row(card,name)
     const box=put(r,'div','af-number')
     use(box,n,name)
     if(unit)put(box,'span','',unit)
     return r
   }
   function slider(card,key,name,unit='px',scale=1){
     const input=field(key),value=field(key+'-num')
     if(!input)return
     const r=row(card,name,'af-slider')
     use(r,input,name)
     const box=put(r,'div','af-number')
     let number=value
     if(scale!==1||!value){
       number=put(box,'input')
       number.type='number'
       number.min=Number(input.min)*scale
       number.max=Number(input.max)*scale
       number.step=Number(input.step)*scale
       number.setAttribute('aria-label',name+' in '+unit)
       number.addEventListener('change',()=>{
         if(number.value!==''){
           input.value=number.valueAsNumber/scale
           fire(input,'input');fire(input)
         }
         sync()
       })
       number.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();number.blur()}})
     }else{
       use(box,value,name+' value')
       if(key==='size'&&kind==='bracket'&&value.value)input.value=value.value
     }
     if(unit)put(box,'span','',unit)
     function sync(){
       if(number!==value)number.value=+(input.valueAsNumber*scale).toFixed(3)
       input.style.setProperty('--af-fill',(input.value-input.min)*100/(input.max-input.min)+'%')
     }
     input.addEventListener('input',sync)
     input.addEventListener('change',sync)
     value?.addEventListener('change',sync)
     sync()
     return r
   }
   function select(card,key,name){
     if(!field(key))return
     const r=row(card,name,'af-select')
     use(r,field(key),name)
     return r
   }
   function toggle(r,key,name,change){
     const n=use(r,field(key),name,'af-switch')
     n.setAttribute('role','switch')
     n.addEventListener('change',()=>change(n.checked))
     change(n.checked)
   }
   function segments(card,key,name,choices,initial){
     const s=field(key)
     const buttons=body.querySelectorAll('button[data-field="'+key+'"]')
     if(!s)return
     const r=row(card,'','af-options')
     const strip=put(r,'div','af-segment')
     strip.setAttribute('role','group')
     strip.setAttribute('aria-label',name)
     function sync(value){
       for(const b of strip.children)b.setAttribute('aria-pressed',String(b.dataset.choice===value))
     }
     for(const [v,text] of choices){
       const b=put(strip,'button')
       b.dataset.choice=v
       if(key==='orientation')b.innerHTML=stroke('solid')
       put(b,'span','',text)
       b.onclick=()=>{
         if(b.getAttribute('aria-pressed')==='true')return
         sync(v)
         if(s.tagName==='SELECT'){s.value=v;fire(s)}
         else Array.from(buttons).find(n=>n.dataset.val===v)?.click()
       }
     }
     sync(initial||s.value)
   }
   function stylePicker(r,key){
     const native=field(key)
     if(!native)return
     const options=Array.from(body.querySelectorAll('button[data-field="'+key+'"]'))
     const details=put(r,'details','af-style')
     const summary=put(details,'summary')
     const menu=put(details,'div','af-list')
     const update=v=>{
       summary.innerHTML=stroke(v)+'<span>'+lineNames[v]+'</span>'+icon('down')
       summary.setAttribute('aria-label','Line style, '+lineNames[v])
       for(const b of menu.children)b.setAttribute('aria-pressed',String(b.dataset.style===v))
     }
     for(const [v,name] of Object.entries(lineNames)){
       const b=put(menu,'button')
       b.dataset.style=v
       b.innerHTML=stroke(v)+'<span>'+name+'</span>'
       b.onclick=()=>{
         details.open=false
         summary.focus({preventScroll:true})
         update(v)
         if(options.length)options.find(n=>n.dataset.val===v)?.click()
         else{native.value=v;fire(native)}
       }
     }
     details.onkeydown=e=>{
       if(e.key==='Escape'&&details.open){
         e.stopPropagation();e.preventDefault();details.open=false;summary.focus()
       }
     }
     // In WebKit a button press can move focus to the dock before click.
     // Keep focus on the disclosure until the row actually gets the click.
     menu.onmousedown=e=>e.preventDefault()
     details.onfocusout=e=>{if(e.relatedTarget&&!details.contains(e.relatedTarget))details.open=false}
     update(options.length?item.lineStyle||'solid':native.value)
   }
   function line(card,shape=false){
     const r=row(card,'','af-line')
     const key=shape?'sh-linecolor':'line-color-btn'
     if(field(shape?'sh-linestyle':'line-style'))stylePicker(r,shape?'sh-linestyle':'line-style')
     else put(r,'span','af-name','Color')
     swatch(r,key,field(key)?.title||'Line color')
     slider(card,shape?'sh-linewidth':'line-width','Width')
     slider(card,'sh-lineopacity','Opacity','%',100)
   }
   function wording(card,key,name){
     const t=field(key)
     if(!t)return
     const r=row(card,'','af-writing')
     use(r,t,name)
     t.rows=kind==='bracket'?1:2
     if(kind!=='bracket'){
       const strip=put(r,'div','af-writing-tip')
       put(strip,'span','','Shift + Enter for a new line')
       if(field('text-reset'))use(strip,field('text-reset'),'Restore original text','af-link').textContent='Reset'
     }
     return r
   }
   function typography(card){
     const r=row(card,'','af-type')
     for(const key of ['bold','italic']){
       const btn=use(r,field(key),key==='bold'?'Bold':'Italic','af-font')
       const sync=()=>{
         const a=lookup(id)
         const active=a?!!a[key]:btn.style.backgroundColor==='rgb(26, 95, 180)'
         btn.setAttribute('aria-pressed',String(active))
       }
       sync()
       btn.addEventListener('click',sync)
     }
     put(r,'span','af-push','Color')
     swatch(r,'color-btn','Text color')
     slider(card,'size','Size','pt')
     slider(card,'textOffset','Gap')
   }
   function rotate(card,key){
     const r=slider(card,key,'Rotate','°')
     const reset=field(key+'-reset')
     if(r&&reset){
       use(r.querySelector('.af-name'),reset,'Reset rotation','af-reset')
       reset.textContent='↺'
       reset.addEventListener('click',()=>field(key).style.setProperty('--af-fill','50%'))
     }
   }
   function scope(attr){
     const tabs=title?.querySelectorAll('[data-'+attr+'-scope]')
     if(!tabs?.length)return
     const s=row(root,'Apply to','af-scope')
     // The figure note uses a delegated handler on the scope row.
     const wrap=use(s,tabs[0].parentElement,null,'af-segment')
     wrap.removeAttribute('style')
     function pick(which){
       for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab===which))
     }
     pick(tabs[(attr==='tx'?allText:window.__gb2_baScopeAll)?1:0])
     for(const tab of tabs)tab.addEventListener('click',()=>pick(tab))
   }
   function reference(){
     const pos=group('Position')
     segments(pos,'orientation','Orientation',[['horizontal','Horizontal'],['vertical','Vertical']])
     const horizontal=field('orientation').value==='horizontal'
     const number=(card,key,fallback)=>{
       const n=field(key)
       if(!n)return
       const fromWidget=n.previousElementSibling?.textContent.trim().replace(/\s*=\s*$/,'')
       numeric(card,key,fromWidget||fallback,key.endsWith('-pct')?'%':'')
     }
     number(pos,'ref-value',horizontal?'Y value':'X value')
     number(pos,'ref-cross-pct','Position')
     const ends=fold(pos,'span','Line ends')
     for(const suffix of ['','-pct']){
       number(ends,'ref-start'+suffix,horizontal?'Left':'Start')
       number(ends,'ref-end'+suffix,horizontal?'Right':'End')
     }
     hint(pos.parentNode,'You can also drag the line or its ends on the chart.')
     line(group('Line'))
     segments(group('Layer'),'zOrder','Layer',[['back','Behind data'],['front','In front of data']])
   }
   function bracket(){
     scope('ba')
     const card=group('Label')
     const auto=field('autoPValue')
     const switchRow=auto&&row(card,'Calculate from data')
     const manual=wording(card,'text','Bracket label')
     if(auto){
       const calc=put(card,'div','af-inside')
       select(calc,'autoPFormat','Show')
       if(list('annotations').filter(a=>a.kind==='bracket').length>1)
         hint(calc,'The label format applies to all calculated brackets.')
       const message=body.querySelector('[data-role=autoP-result]')
       const preview=row(calc,'On chart','af-preview')
       const value=put(preview,'strong')
       preview.hidden=true
       const test=fold(calc,'tests','Test and details')
       select(test,'autoPTest','Test')
       select(test,'autoPTail','Direction')
       use(test,body.querySelector('[data-role=autoP-tail-note]'),null,'af-note')
       const effect=select(test,'autoPEffect','Effect')
       const showEffect=()=>{if(effect)effect.hidden=!['pAndEffect','apa'].includes(field('autoPFormat')?.value)}
       field('autoPFormat')?.addEventListener('change',showEffect)
       showEffect()
       if(select(test,'autoPCorrection','Adjust'))hint(test,'Adjustment applies to all brackets calculated from data.')
       if(message){
         message.classList.add('af-result')
         message.setAttribute('role','status')
         const sync=()=>{
           // Keep missing anchors, caveats, exclusions and unsupported tests
           // visible. Only condense a routine successful result.
           const summary=message.afLabel&&message.textContent.split('\n\n').length===2
           preview.hidden=!summary
           value.textContent=summary?message.afLabel:''
           if(summary)test.append(message)
           else preview.before(message)
         }
         new MutationObserver(sync).observe(message,{childList:true})
         sync()
       }
       toggle(switchRow,'autoPValue','Calculate from data',on=>{
         calc.hidden=!on
         if(manual)manual.hidden=on
       })
     }
     typography(group('Label style'))
     const strokeCard=group('Bracket')
     line(strokeCard)
     const ends=fold(strokeCard,'ends','Width and ends')
     slider(ends,'width','Span')
     slider(ends,'capLeft','Left end')
     slider(ends,'capRight','Right end')
   }
   function text(){
     if(kind==='note')scope('tx')
     if(allText){
       const card=group('All chart text')
       const ink=row(card,'Color')
       use(ink,field('atx-color-reset'),'Reset text color','af-link')
       swatch(ink,'atx-color-btn','All text color')
       slider(card,'atx-scale','Scale','%')
       const reset=use(card,field('atx-scale-reset'),'Reset scale','af-link')
       reset?.addEventListener('click',()=>field('atx-scale').style.setProperty('--af-fill','33.333%'))
       hint(card.parentNode,'Scale keeps the relative text sizes. Custom text colors stay in place.')
       return
     }
     const card=group(kind==='note'?'Note below chart':'Text on chart')
     wording(card,kind==='note'?'text-content':'text','Content')
     const format=group('Appearance')
     typography(format)
     rotate(format,'rotation')
     if(kind==='text')hint(format.parentNode,'Drag the text on the chart to move it.')
   }
   function draw(){
     const grid=put(group('Choose a shape'),'div','af-grid')
     for(const b of body.querySelectorAll('[data-sh-kind]')){
       use(grid,b)
       b.setAttribute('aria-pressed',String(b.dataset.shKind===field('sh-kind-name').textContent.trim().toLowerCase()||b.textContent.trim().toLowerCase()===field('sh-kind-name').textContent.trim().toLowerCase()))
     }
     hint(grid.parentNode.parentNode,'Drag on the chart to draw, or click to place a shape. Press Esc to cancel.')
   }
   function shape(){
     if(field('sh-hasfill')){
       const fill=group('Fill')
       const r=row(fill,'Color')
       swatch(r,'sh-fillcolor','Fill color')
       const opacity=slider(fill,'sh-fillopacity','Opacity','%',100)
       toggle(r,'sh-hasfill','Show fill',on=>{
         r.querySelector('.af-name').textContent=on?'Color':'Show fill'
         field('sh-fillcolor').hidden=!on
         if(!on&&r.nextElementSibling?.querySelector('#studio-color'))colors.close()
         if(opacity)opacity.hidden=!on
       })
       const outline=group('Outline')
       const top=row(outline,'Show outline')
       const inside=put(outline,'div','af-inside')
       line(inside,true)
       toggle(top,'sh-hasoutline','Show outline',on=>{
         if(!on&&inside.querySelector('#studio-color'))colors.close()
         inside.hidden=!on
       })
     }else line(group('Line'),true)
     if(field('sh-arrowhead')){
       const arrow=group('Arrowhead')
       select(arrow,'sh-arrowhead','Shape')
       segments(arrow,'sh-arrowend','Arrow ends',[['end','One end'],['both','Both ends']],item.arrowEnd)
       slider(arrow,'sh-arrowsize','Size','×')
       const refresh=()=>{
         for(const r of Array.from(arrow.children).slice(1))r.hidden=field('sh-arrowhead').value==='none'
       }
       field('sh-arrowhead').addEventListener('change',refresh);refresh()
     }
     const geometry=group('Shape')
     slider(geometry,'sh-cornerradius','Corners')
     slider(geometry,'sh-nsides','Sides','')
     slider(geometry,'sh-npoints','Points','')
     slider(geometry,'sh-starinner','Inner','%',100)
     slider(geometry,'sh-curvature','Bend','')
     slider(geometry,'sh-curvature-long','Skew','')
     rotate(geometry,'sh-rotation')
     const layer=fold(geometry,'arrange','Arrange',body.dataset.shapeOrder)
     layer.previousElementSibling.querySelector('.af-summary').setAttribute('aria-live','polite')
     segments(layer,'sh-zorder','Layer',[['back','Behind data'],['front','In front of data']],item.zOrder)
     const controls=row(layer,'','af-order')
     for(const k of ['sh-tofront','sh-toback']){
       const b=use(controls,field(k))
       const top=k==='sh-tofront'
       const solid='<rect x="'+(top?3:10)+'" y="'+(top?3:10)+'" width="11" height="11" rx="1.5" fill="currentColor"/>'
       const edge='<path d="'+(top?'M16 10h5v11H10v-5':'M8 14H3V3h11v5')+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
       b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true">'+solid+edge+'</svg>')
     }
   }
   if(kind==='draw')draw()
   else if(kind==='text'||kind==='note')text()
   else if(kind==='refLine')reference()
   else if(kind==='bracket')bracket()
   else shape()
   const hide=title?.querySelector('button[title^="Hide " i],button[title^="Show " i]')
   const remove=title?.querySelector('[data-role=panel-delete]')
   if(hide||remove){
     const footer=put(root,'div','af-footer')
     for(const btn of [hide,remove]){
       if(!btn)continue
       use(footer,btn,null,'af-link')
       if(btn===remove)put(btn,'span','','Delete')
       else{
         // The native visibility handler replaces the icon after each click.
         const sync=()=>{
           const txt=btn.querySelector('.af-caption')||put(btn,'span','af-caption')
           txt.textContent=/^hide/i.test(btn.title)?'Hide':'Show'
         }
         btn.addEventListener('click',sync)
         sync()
       }
     }
   }
   if(kind!=='draw'&&kind!=='statBox'){
     const help=studioMovementKeys(root,!['refLine','bracket','note'].includes(kind))
     root.querySelector('.af-footer')?.before(help)
   }
   body.append(root)
   // A redraw can replace the host, its swatches and all color callbacks.
   // Rebind only the user's open swatch, preserving the original color.
   if(picker){
     const before=picker
     queueMicrotask(()=>{
       if(!root.isConnected||before!==picker||root.querySelector('#studio-color'))return
       const button=field(before.key)
       if(button&&root.contains(button)&&!button.closest('[hidden]'))button.click()
       else picker=null
     })
   }
   return true
 }
 function mount(){
   const slot=$('ps-engine-dock-slot')
   if(!slot)return
   // Some test changes redraw only the bracket form inside the same inspector.
   new MutationObserver(()=>{
     if(current&&slot.contains(current.body)&&!current.body.querySelector('.af-editor'))build(current)
   }).observe(slot,{childList:true,subtree:true})
   doc.addEventListener('pointerdown',e=>{
     const d=slot.querySelector('.af-style[open]')
     if(d&&!d.contains(e.target))d.open=false
   },true)
 }
 // Only list annotations actually drawn on the current chart. Snapshot the
 // elements while the menu is open, so hovering doesn't change selection.
 function choices(svg){
   const items=new Map(list('annotations').map(a=>[a.id,a]))
   const rows=[],seen=new Set()
   const count={}
   for(const node of svg?.querySelectorAll('[data-ann-id],[data-role=chart-note]')||[]){
     const note=node.dataset.role==='chart-note'
     const a=note?null:items.get(node.dataset.annId)
     if(!note&&!Object.hasOwn(names,a?.kind))continue
     const id=note?'text:chartNote':'annotation:'+a.id
     if(seen.has(id))continue
     seen.add(id)
     const name=note?'Figure note':a.kind==='bracket'?'Bracket':names[a.kind]
     const text=note?node.textContent:a.kind==='text'?a.text:a.kind==='refLine'?cap(a.orientation||'horizontal'):''
     count[name]=(count[name]||0)+1
     rows.push({id,name,index:count[name],text,node,selected:id===current?.id&&current.body.isConnected})
   }
   for(const r of rows)if(count[r.name]>1)r.name+=' '+r.index
   return rows
 }
 const editingBracket=id=>current?.kind==='bracket'&&current.id==='annotation:'+id&&
   !!current.body.querySelector('.af-editor')?.offsetWidth
 function drawing(session){
   return current?.kind==='draw'&&current.session===session&&doc.body.classList.contains('pd-desktop')
 }
 function sync(){
   const session=window.PS_SHELL?.chartEditorSession()
   if(current&&current.session!==session)current=null
   if(!current||!session?.selection||session.selection==='[]')picker=null
 }
 return {label,lookup,prepare,mount,placePicker,dismissPicker,choices,editingBracket,drawing,sync}
})()
window.studioAnnotations=annotationPanel

const studioTools=(()=>{
 const enabled=()=>doc.body.classList.contains('pd-desktop')
 const toolbar=()=>$('psroot')?.querySelector('[data-role=chart-toolbar]')
 const paths={
   add:'M5 12h14 M12 5v14',
   text:'M5 7V4h14v3M12 4v16m-4 0h8',
   chartNote:'M4 4h16v11H4z M4 19h12 M7 12l3-3 3 2 3-4',
   refLine:'M4 4v16h17 M3 11h3m3 0h3m3 0h3m3 0h.1',
   bracket:'M3 18v-6h18v6 M12 3v6M9.4 4.5l5.2 3m0-3-5.2 3',
   drawShapes:'M3 4h10v10H3z M10 16a6 6 0 1 0 6-6',
   line:'M4 19L20 5',arrow:'M4 20L20 4M9 4h11v11',curve:'M3 18Q11 -6 21 15',
   rect:'M3 5h18v14H3Z',ellipse:'M2 12a10 7.5 0 1 0 20 0a10 7.5 0 1 0-20 0',
   triangle:'M12 3l10 17H2Z',diamond:'M12 2l10 10-10 10L2 12Z',polygon:'M12 2l10 7-4 12H6L2 9Z',
   star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
   statBox:'M3 4h18v16H3z M16 8H8l4 4-4 4h8',
   eye:'M2 12q10-15 20 0q-10 15-20 0Z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'
 }
 const glyph=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
 const annotations=[
   ['text','Text','On chart'],['chartNote','Figure note','Below chart'],
   ['refLine','Reference line'],['bracket','Significance bracket'],['drawShapes','Draw shapes']
 ]
 const make=(parent,tag,cls,label)=>{
   const n=doc.createElement(tag)
   if(tag==='button')n.type='button'
   if(cls)n.className=cls
   if(label)n.textContent=label
   parent.append(n)
   return n
 }
 let menu=null,shortcut,card,active=false
 const original=new WeakMap()
 const expanded=new Set()
 function placeMenu(){
   if(!menu)return
   const {trigger,popup,close}=menu
   if(!trigger.isConnected||!trigger.offsetWidth||!enabled())return close()
   const b=trigger.getBoundingClientRect(),box=popup.getBoundingClientRect()
   const x=Math.max(8,Math.min(innerWidth-box.width-8,b.right-box.width))
   const y=b.bottom+6+box.height<=innerHeight-6||b.top<box.height+6?b.bottom+6:b.top-box.height-6
   popup.style.setProperty('--an-left',x+'px')
   popup.style.setProperty('--an-top',y+'px')
 }
 function openMenu(trigger,popup,items,close){
   if(menu)menu.close()
   const list=make(popup,'div','an-list')
   const commands=new Map(items.map(b=>[b.dataset.kind,b]))
   const buttons=[]
   for(const [key,title,hint] of annotations){
     const action=commands.get(key)
     if(!action)continue
     const b=make(list,'button','an-action')
     b.dataset.annotation=key
     b.setAttribute('role','menuitem')
     b.tabIndex=-1
     b.innerHTML=glyph(key)
     make(b,'span','',title)
     if(hint)make(b,'small','',hint)
     b.addEventListener('click',e=>{
       e.stopPropagation()
       trigger.focus({preventScroll:true})
       action.click()
     })
     buttons.push(b)
   }
   const layout=new ResizeObserver(placeMenu)
   menu={trigger,popup,buttons,close,list,layout,parent:popup.parentNode}
   layout.observe(trigger.closest('[data-role=chart-toolbar]')||trigger)
   layout.observe(popup)
   popup.classList.add('an-menu')
   popup.setAttribute('role','menu')
   popup.setAttribute('aria-label','Annotate')
   popup.style.display='block'
   window.__gb2_addMenuOpen=true
   trigger.setAttribute('aria-expanded','true')
   // Escape the chart's zoom transform so the menu sits at the actual button.
   if(popup.showPopover){
     popup.setAttribute('popover','manual')
     popup.showPopover()
   }else doc.body.append(popup)
   placeMenu()
   buttons[0]?.focus({preventScroll:true})
   window.addEventListener('resize',placeMenu)
   window.addEventListener('scroll',placeMenu,true)
 }
 function hideMenu(trigger,popup){
   if(menu?.popup!==popup)return
   window.removeEventListener('resize',placeMenu)
   window.removeEventListener('scroll',placeMenu,true)
   const {list,parent,layout}=menu
   layout.disconnect()
   menu=null
   trigger.setAttribute('aria-expanded','false')
   if(popup.hasAttribute('popover')){
     popup.hidePopover()
     popup.removeAttribute('popover')
   }else parent.append(popup)
   list.remove()
   popup.classList.remove('an-menu')
   popup.removeAttribute('role')
   popup.removeAttribute('aria-label')
   popup.style.removeProperty('--an-left')
   popup.style.removeProperty('--an-top')
 }
 function keydown(e){
   if(!menu){
     if(e.key==='Escape'&&window.__gb2_addMenuOpen){
       const add=toolbar()?.querySelector('button[data-studio-add]')
       if(add){e.preventDefault();e.stopImmediatePropagation();add.click();add.focus({preventScroll:true});return}
     }
     if(e.target?.dataset?.role!=='annotate-trigger'||!['ArrowDown','ArrowUp'].includes(e.key))return
     e.preventDefault()
     e.stopImmediatePropagation()
     e.target.click()
     if(e.key==='ArrowUp')menu?.buttons.at(-1)?.focus()
     return
   }
   const {trigger,buttons,close}=menu
   const i=buttons.indexOf(doc.activeElement),n=buttons.length
   if(e.key==='Tab'){
     close()
     trigger.focus({preventScroll:true})
     return
   }
   if(!['Escape','ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key))return
   e.stopImmediatePropagation()
   e.preventDefault()
   if(e.key==='Escape'){close();trigger.focus({preventScroll:true});return}
   if(e.key==='Enter'||e.key===' '){buttons[i]?.click();return}
   const next=e.key==='End'?n-1:e.key==='Home'?0:(i+(e.key==='ArrowUp'?-1:1)+n)%n
   buttons[next]?.focus()
 }
 function showVisibility(){
   widget().openElement('visibility')
   studioFormat.updateDetail()
 }
 function mount(){
   const settings=el('.sf-more',home)
   shortcut=doc.createElement('button')
   shortcut.type='button'
   shortcut.id='an-visibility'
   shortcut.className='sf-more'
   shortcut.innerHTML=glyph('eye')+'<span>Show or hide elements</span><small></small>'+icon('down')
   settings.after(shortcut)
   shortcut.addEventListener('click',()=>requestAnimationFrame(showVisibility))
   window.addEventListener('keydown',keydown,true)
 }
 function sync(next,id,editing){
   const bar=toolbar()
   if(next!==card){
     card=next
     expanded.clear()
     menu?.close()
   }
   if(!bar||!enabled()){
     menu?.close()
     // Compact Studio uses its original More menu and has no Format tab.
     const button=bar?.querySelector('[data-role=annotate-trigger]')
     if(button&&original.has(button)){
       button.replaceChildren(...original.get(button))
       for(const attribute of ['data-role','aria-haspopup','aria-expanded'])button.removeAttribute(attribute)
       button.title='Annotate'
       button.setAttribute('aria-label',button.title)
       original.delete(button)
     }
     return
   }
   const add=el('button[data-studio-add]:not([data-role=annotate-trigger])',bar)
   if(add){
     if(window.__gb2_addMenuOpen&&!menu)add.click()
     original.set(add,Array.from(add.childNodes))
     add.dataset.role='annotate-trigger'
     add.title='Annotate'
     add.setAttribute('aria-label','Annotate')
     add.setAttribute('aria-haspopup','menu')
     add.setAttribute('aria-expanded',String(menu?.trigger===add))
     add.innerHTML=glyph('add')+'<span>Annotate</span>'+icon('down')
   }
   if(menu?.trigger&&!menu.trigger.isConnected)menu.close()
   const count=parseInt(el('button[aria-label$="hide elements"]',bar)?.title,10)||0
   const text=count?count+' hidden':''
   const note=el('small',shortcut)
   if(note.textContent!==text)note.textContent=text
   const opened=editing&&id==='visibility'
   if(opened&&!active)pane.scrollTop=0
   active=opened
 }


 // All per-item hiding still comes from the engine, including manually
 // hidden points, facets and annotations. Only enable new layers here.
 const layers=[
   ['grid','grid','Gridlines'],['ovl_errorbars','errorBars','Error bars'],
   ['showDataPoints','dataPoints','Individual points'],['connectSubjects','subjectConnectors','Connect participants'],
   ['barOutliers','barOutliers','Outliers'],['barValueLabels','barValueLabels','Value labels'],
   ['barNLabels','barValueLabels','Sample sizes'],['fqSliceLabels','pieSliceLabel','Slice labels'],
   ['ovl_fit','xyFit','Fitted line'],['ovl_ci','xyCI','Confidence band'],['ovl_stats','xyStats','Statistics box'],
   ['ovl_outliers','xyOutliers','Outliers'],['ovl_ellipse','xyEllipse','Data ellipses'],
   ['ovl_contour','xyDensity2D','Density contours'],['ovl_rug','xyRug','Rug marks'],
   ['ovl_marginal','xyMarginal','Distributions'],['ovl_distrug','distRug','Rug marks'],
   ['ovl_distnormal','distNormal','Normal curve'],['ovl_qqband','qqBand','Confidence band']
 ]
 function visibility(host,tabs,isHidden,toggle,commands,refresh){
   const root=div('an-visibility')
   const shown=make(root,'div','an-card')
   const common=tabs.filter(t=>['other','overlays','legend'].includes(t.id)).flatMap(t=>t.items)
   const byKind=new Map(commands.map(c=>[c.dataset.kind,c]))
   // Distribution charts can carry SEs in the source rows even though
   // their renderer has no error bars. Follow the same gate as Format.
   const handled=new Set(['errorBars'])
   function change(patch){
     widget().set(patch)
     if(host.isConnected)refresh()
     schedule()
   }
   function control(parent,key,label,on,run){
     const b=make(parent,'button','an-switch',label)
     b.dataset.visibleItem=key
     b.setAttribute('role','switch')
     b.setAttribute('aria-checked',String(on))
     b.addEventListener('click',e=>{
       e.stopPropagation()
       const scroll=pane.scrollTop
       run()
       if(!host.isConnected||!active)return
       pane.scrollTop=scroll
       if(!e.detail){
         const replacement=Array.from(host.querySelectorAll('[data-visible-item]')).find(n=>n.dataset.visibleItem===key)
         ;(replacement||el('button',host))?.focus({preventScroll:true})
       }
     })
   }
   for(const [kind,id,label] of layers){
     const action=byKind.get(kind)
     if(!action)continue
     const item=common.find(it=>it.id===id)
     if(id==='errorBars'&&!errors.supported())continue
     handled.add(id)
     const hidden=list('hiddenElements').includes(id)
     const reveal=patch=>change(hidden?{...patch,hiddenElements:list('hiddenElements').filter(k=>k!==id)}:patch)
     // Values and sample sizes are two contents of a single label.
     if(id==='barValueLabels'){
       const on=!!read(kind)&&!hidden
       control(shown,kind,label,on,()=>{
         const other=kind==='barNLabels'?'barValueLabels':'barNLabels'
         const patch={[kind]:!on}
         if(hidden&&byKind.has(other))patch[other]=false
         reveal(patch)
       })
     }else if(id==='dataPoints'){
       control(shown,kind,label,points.showing(),()=>change(points.show(!points.showing())))
     }else if(id==='grid'&&read('chartGrid')==='none'){
       control(shown,kind,label,false,()=>reveal({chartGrid:'both'}))
     }else if(id==='errorBars'&&read('errorBarType')==='none'){
       const last=window.PS_SHELL.chartEditorSession().lastInterval
       const fallback=Object.hasOwn(errors.types,last)?last:'se'
       const row=make(shown,'div','an-interval')
       const caption=make(row,'label','',label)
       const select=make(row,'select')
       control(row,kind,'',false,()=>reveal({errorBarType:fallback}))
       const toggle=row.lastChild
       toggle.id=caption.htmlFor='an-error-toggle'
       toggle.setAttribute('aria-label',label)
       toggle.title='Show '+errors.types[fallback][0]
       select.setAttribute('aria-label','Choose an error bar interval')
       for(const [value,labels] of Object.entries(errors.types))
         select.add(new Option(labels[1],value))
       select.value='none'
       select.addEventListener('change',()=>{
         if(select.value==='none')return
         reveal({errorBarType:select.value})
         host.querySelector('[data-visible-item=ovl_errorbars]')?.focus({preventScroll:true})
       })
     }else if(item){
       control(shown,kind,label,!isHidden(item),()=>toggle(item))
     }else{
       const defaults={grid:{chartGrid:'both'},barOutliers:{showBarOutliers:true},connectSubjects:{connectSubjects:true}}
       if(defaults[kind])control(shown,kind,label,false,()=>reveal(defaults[kind]))
       else{
         // More complex overlays compute data and open a specific editor.
         const b=make(shown,'button','an-enable',label)
         b.dataset.enable=kind
         make(b,'span','', 'Add')
         b.addEventListener('click',()=>action.click())
       }
     }
   }
   for(const item of common)if(!handled.has(item.id))control(shown,item.id,item.label,!isHidden(item),()=>toggle(item))
   if(!shown.children.length)shown.remove()
   const details=make(root,'div','an-card')
   const groups=tabs.flatMap(group=>{
     if(!group.isHidden)return [group]
     const points=group.items.filter(it=>it.kind==='point')
     const other=group.items.filter(it=>it.kind!=='point')
     return [{id:'excluded',isHidden:true,label:'Excluded values',items:points},
             {...group,items:other}]
   })
   if(window.__gb2_visActiveTab==='hidden'){
     expanded.add('excluded');expanded.add('hidden')
     window.__gb2_visActiveTab=''
   }
   for(const group of groups){
     const {items,id,label}=group
     if(!items.length||['other','overlays','legend'].includes(id))continue
     const b=make(details,'button','an-fold',label)
     const section=make(details,'div','an-rows')
     section.id='an-group-'+id
     b.setAttribute('aria-controls',section.id)
     b.setAttribute('aria-expanded',String(expanded.has(id)))
     section.hidden=!expanded.has(id)
     const count=items.filter(isHidden).length
     make(b,'small','',group.isHidden?String(count):count?count+' hidden':items.length+' shown')
     b.insertAdjacentHTML('beforeend',icon('down'))
     b.addEventListener('click',()=>{
       if(expanded.has(id))expanded.delete(id)
       else expanded.add(id)
       navigation.fold(b,expanded.has(id))
     })
     if(id==='excluded'){
       const note=make(section,'p','an-help','Including a value restores it in Data and updates calculations in every chart that uses it.')
       note.id='an-include-help'
       items.forEach((it,i)=>{
         const include=make(section,'button','an-include',it.label)
         include.type='button'
         include.setAttribute('aria-label','Include '+it.label+' in the dataset')
         include.setAttribute('aria-describedby',note.id)
         make(include,'span','','Include')
         include.onclick=e=>{
           e.stopPropagation()
           if(include.disabled||!isHidden(it))return
           include.disabled=true
           toggle(it)
           // Restore keyboard focus after the live list is rebuilt.
           if(!e.detail)requestAnimationFrame(()=>{
             if(!host.isConnected||!active)return
             const options=host.querySelectorAll('.an-include')
             const target=options[Math.min(i,options.length-1)]||el('.an-fold,.an-switch',host)
             if(!doc.activeElement||doc.activeElement===doc.body||doc.activeElement===include)target?.focus()
           })
         }
       })
     }else items.forEach((it,i)=>control(section,id+'-'+i,it.label,!isHidden(it),()=>toggle(it)))
   }
   if(!details.children.length)details.remove()
   make(root,'p','an-help','Hiding a chart element keeps the underlying data. Check Statistics to see which groups are included.')
   host.replaceChildren(root)
 }
 return {mount,sync,enabled,openMenu,hideMenu,showVisibility,visibility,glyph}
})()
window.studioTools=studioTools

const chartSettings=(()=>{
 function make(parent,tag,cls,text){
   const n=doc.createElement(tag)
   if(cls)n.className=cls
   if(text!=null)n.textContent=text
   parent.append(n)
   return n
 }
 const slot=()=>$('ps-engine-dock-slot')
 const sections={sizing:'Plot size',palette:'Palette',styles:'Saved styles',accessibility:'Vision check'}
 const opened=new Set()
 let card,showing=false,pickerRow=null,frame=0
 const field=(node,k)=>node.querySelector('[data-field="'+k+'"]')
 const section=(node,k)=>node.querySelector('[data-tab-pane="'+k+'"]')
 const btnId=k=>'cs-'+k+'-toggle'
 const setText=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text}
 const press=(button,on)=>{
   if(button.getAttribute('aria-pressed')!==String(on))button.setAttribute('aria-pressed',String(on))
 }
 const unit=()=>{
   try{return window.__trialLocal.getItem('graphbuilder2.sizeUnit')==='cm'?'cm':'in'}catch{return 'in'}
 }
 const pict={
   size:'M4 8V4H8M16 4H20V8M20 16V20H16M8 20H4V16 M8 8H16V16H8Z',
   palette:'M12 3a9 9 0 1 0 0 18c3 0 2-2 2-4s1-2 3-2c6 0 5-12-5-12 M7 11h.7 M10 7.5h.7 M15 8h.7 M7.5 15h.7',
   styles:'M6 4h12v17l-6-4-6 4z M9 9h6',
   accessibility:'M2 12q10-15 20 0q-10 15-20 0Z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
   find:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M15 15l6 6',
   gear:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10 M8 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M14 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M7 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
 }
 const image=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+pict[k]+'"/></svg>'
 function group(root,label){
   make(root,'h3','cs-heading',label)
   return make(root,'div','cs-card')
 }
 function drawer(root,k,node){
   const button=make(root,'button','cs-disclosure')
   button.id=btnId(k)
   button.type='button'
   button.innerHTML=image(k==='sizing'?'size':k)+'<span>'+sections[k]+'</span><small></small>'+icon('down')
   node.id='cs-'+k
   node.style.removeProperty('display')
   node.hidden=!opened.has(k)
   node.setAttribute('aria-labelledby',button.id)
   node.setAttribute('role','region')
   button.setAttribute('aria-controls',node.id)
   button.setAttribute('aria-expanded',String(!node.hidden))
   button.addEventListener('click',()=>{
     const expand=!opened.has(k)
     if(expand)opened.add(k)
     else opened.delete(k)
     if(!expand&&node.querySelector('#studio-color'))colors.close()
     navigation.fold(button,expand)
     if(!expand&&k==='accessibility'&&window.__gb2_cvdMode&&window.__gb2_cvdMode!=='none')
       node.querySelector('[data-cvd-opt=none]')?.click()
   })
   root.append(node)
 }
 function sizeControls(node){
   const w=field(node,'plot-w'),h=field(node,'plot-h')
   const px=field(node,'plot-px-note'),presets=field(node,'aspect-presets'),lock=field(node,'aspect-lock')
   const units=node.querySelectorAll('[data-size-unit]')
   node.replaceChildren()
   const row=make(node,'div','cs-dimensions')
   for(const [control,label] of [[w,'Width'],[h,'Height']]){
     control.setAttribute('aria-label','Plot '+label.toLowerCase())
     make(row,'label','',label).append(control)
   }
   const seg=make(make(row,'div','','Units'),'div','cs-seg')
   for(const b of units){
     b.setAttribute('aria-label',b.dataset.sizeUnit==='cm'?'Centimeters':'Inches')
     seg.append(b)
   }
   node.append(px)
   const ratio=make(node,'div','cs-presets')
   make(ratio,'span','','Aspect ratio')
   ratio.append(presets)
   for(const b of presets.querySelectorAll('button')){
     const value=Number(b.dataset.aspectRatio)
     if(value>0){
       const shape=make(b,'i')
       shape.style.aspectRatio=String(value)
       shape.style.width=(value===1?12:17)+'px'
       b.prepend(shape)
     }
   }
   const rowLock=make(node,'label','cs-row cs-lock','Lock aspect ratio')
   lock.setAttribute('role','switch')
   lock.setAttribute('aria-label','Lock aspect ratio')
   rowLock.append(lock)
 }
 function decorate(root){
   const parts=Object.fromEntries(['appearance',...Object.keys(sections)].map(k=>[k,section(root,k)]))
   const app=parts.appearance
   if(!app||app.dataset.csReady||!parts.styles)return
   const requested=Object.keys(sections).find(k=>parts[k].style.display!=='none')
   // Theme, resize and Find can all request a particular pane. Consume that
   // request once so the next redraw doesn't reopen a drawer closed by hand.
   if(requested)opened.add(requested)
   window.__gb2_globalActiveTab='appearance'
   app.dataset.csReady='true'
   const settings=div('cs-settings')
   const rows=Array.from(app.children)
   const rowFor=k=>rows.find(r=>field(r,k))
   root.replaceChildren(settings)
   const appearance=group(settings,'Appearance')
   for(const k of ['font','text-color-btn','color-btn','border']){
     const row=rowFor(k)
     row.classList.add('cs-row')
     const label=row.querySelector('label')
     field(row,k).setAttribute('aria-label',label.textContent)
     if(k==='font'){
       field(row,k).id='cs-font'
       label.htmlFor='cs-font'
     }
     appearance.append(row)
   }
   const layout=group(settings,'Layout')
   const orientation=rowFor('orientation')
   if(orientation){
     orientation.classList.add('cs-row')
     layout.append(orientation)
     for(const b of orientation.querySelectorAll('[data-orient-opt]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.orientOpt==='vertical'?'upright':'sideways'))
   }
   for(const b of settings.querySelectorAll('[data-border-opt],[data-orient-opt]')){
     b.parentElement.classList.add('cs-seg')
     b.parentElement.setAttribute('role','group')
     b.parentElement.setAttribute('aria-label',b.dataset.borderOpt?'Border':'Orientation')
   }
   const palette=parts.palette
   const tweak=field(palette,'palette-tweak')
   if(tweak)tweak.textContent='Edit colors'
   const browse=field(palette,'palette-browse')
   if(browse?.lastChild?.nodeType===3)browse.lastChild.textContent='Browse'
   const cvd=field(parts.accessibility,'cvd-strip')
   if(cvd?.previousElementSibling)cvd.previousElementSibling.textContent='Choose a view to preview your chart. This won’t change your colors.'
   sizeControls(parts.sizing)
   drawer(layout,'sizing',parts.sizing)
   const styles=group(settings,'Colors and styles')
   for(const k of ['palette','styles','accessibility'])drawer(styles,k,parts[k])
   if(requested)requestAnimationFrame(()=>{
     if(!settings.isConnected)return
     const b=$(btnId(requested))
     const dest=parts[requested]
     const top=b.getBoundingClientRect().top
     const room=pane.getBoundingClientRect(),bottom=dest.getBoundingClientRect().bottom
     const first=room.top+tools.offsetHeight+62
     if(top<first)pane.scrollTop+=top-first
     else if(bottom>room.bottom)pane.scrollTop+=Math.min(top-first,bottom-room.bottom+12)
   })
   refresh(settings)
 }
 function refresh(root){
   const summary=k=>root.querySelector('#'+btnId(k)+' small')
   for(const [key,opt] of [['border','border-opt'],['orientation','orient-opt']]){
     const v=field(root,key)?.value
     for(const b of root.querySelectorAll('[data-'+opt+']'))press(b,b.getAttribute('data-'+opt)===v)
   }
   const u=unit()
   for(const b of root.querySelectorAll('[data-size-unit]'))press(b,b.dataset.sizeUnit===u)
   const w=field(root,'plot-w').value,h=field(root,'plot-h').value
   setText(summary('sizing'),w+' × '+h+' '+u)
   for(const b of root.querySelectorAll('[data-aspect-ratio]'))press(b,Math.abs(w/h-Number(b.dataset.aspectRatio))<.012)
   const cancel=root.querySelector('[data-cs-savecancel]')
   if(cancel)setText(cancel,'Cancel')
   const nameInput=root.querySelector('[data-cs-savename]')
   if(nameInput&&!nameInput.hasAttribute('aria-label')){
     nameInput.setAttribute('aria-label','Style name')
     nameInput.closest('[data-cs-saveform]').scrollIntoView({block:'nearest'})
   }
   const count=root.querySelectorAll('[data-cs-card]').length
   setText(summary('styles'),count?count+' saved':'None yet')
   const textColor=field(root,'text-color-btn')
   textColor.classList.toggle('cs-default-text',!!textColor.style.backgroundImage&&textColor.style.backgroundImage!=='none')
   const name=field(root,'palette-active-name')?.textContent||''
   const strip=field(root,'palette-active-strip')
   const palette=summary('palette')
   const fills=Array.from(strip?.children||[],n=>n.style.backgroundColor||n.style.background).filter(Boolean).slice(0,5)
   const sig=JSON.stringify([name,fills])
   if(palette.dataset.signature!==sig){
     palette.dataset.signature=sig
     palette.replaceChildren()
     if(fills.length){
       const samples=make(palette,'span','cs-colors')
       for(const c of fills)make(samples,'i').style.background=c
     }
     make(palette,'span','cs-name',name)
   }
   const mode=window.__gb2_cvdMode||'none'
   const vision=root.querySelectorAll('[data-cvd-opt]')
   const labels={none:'Standard colors',protanopia:'Protanopia',deuteranopia:'Deuteranopia',tritanopia:'Tritanopia',achromatopsia:'Grayscale'}
   for(const b of vision){
     press(b,b.dataset.cvdOpt===mode)
     const title=labels[b.dataset.cvdOpt]
     if(!title||b.dataset.csLabel)continue
     b.dataset.csLabel=title
     const flag=b.firstElementChild?.textContent.trim()
     const alert=flag==='!'
     if(['✓','!'].includes(flag)){
       b.firstElementChild.setAttribute('aria-hidden','true')
       b.firstElementChild.className=alert?'cs-review':'cs-pass'
     }
     b.setAttribute('aria-label',title+(alert?', colors difficult to distinguish':''))
     setText(b.children[b.childElementCount-2],title)
   }
   const chosen=Array.from(vision).find(b=>b.dataset.cvdOpt===mode)
   const warnings=Array.from(vision).filter(b=>b.textContent.trim().startsWith('!')).length
   setText(summary('accessibility'),mode!=='none'&&chosen?labels[mode]||'Preview':warnings?warnings+' to review':'Standard')
 }
 function update(){
   frame=0
   const current=slot()?.querySelector('.cs-settings')
   if(current?.querySelector('#cs-sizing'))refresh(current)
   else{
     const app=slot()?.querySelector('[data-tab-pane=appearance]')
     if(app&&app.closest('.gb2-panel')?.querySelector('[data-gs-tab]'))decorate(app.parentElement)
   }
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 function open(sample=false){
   widget().openElement('global')
   studioFormat.updateDetail()
   // On first launch WebKit restores focus to Open when the sample
   // loader closes. The workcard is already the destination of the load.
   if(sample)requestAnimationFrame(()=>{
     if(doc.activeElement===$('ps-load'))$('ps-workcard')?.focus({preventScroll:true})
   })
 }
 function sync(next,id,editing){
   const active=editing&&id==='global'
   if(next!==card){card=next;opened.clear()}
   if(active&&!showing){
     pane.scrollTop=0
     update()
   }
   const left=showing&&!active
   showing=active
   if(left)widget()?.endVision()
 }
 function placePicker(host){
   if(!host.closest?.('#ps-engine-dock-slot'))return
   if(pickerRow?.isConnected)pickerRow.after(host)
   else if(window.__gb2_paletteMode==='build'&&opened.has('palette'))$('cs-palette')?.append(host)
   pickerRow=null
 }
 function mount(){
   const shortcut=el('.sf-more',home)
   shortcut.innerHTML=image('gear')+'<span>Chart settings</span>'+icon('down')
   el('.sf-head',home).after(shortcut)
   const find=doc.createElement('button')
   find.type='button'
   find.id='cs-find'
   find.title='Find a setting'
   find.setAttribute('aria-label',find.title)
   find.innerHTML=image('find')
   find.addEventListener('click',()=>el('.sf-find',home).click())
   el('.sf-find',home).addEventListener('click',()=>{
     window.__studioFindAnchor=home.hidden?find:el('.sf-find',home)
     requestAnimationFrame(()=>{window.__studioFindAnchor=null})
   })
   $('ps-dock-done').before(find)
   slot().addEventListener('click',e=>{
     pickerRow=e.target.closest('[data-field=color-btn],[data-field=text-color-btn]')?.closest('.cs-row')
     if(!e.target.closest('.cs-settings'))return
     schedule()
     // Units rebuild both inputs. Keep keyboard focus in the new switch.
     const u=e.target.closest('[data-size-unit]')?.dataset.sizeUnit
     if(u&&e.detail===0)requestAnimationFrame(()=>{
       if(doc.activeElement===doc.body)$('cs-sizing')?.querySelector('[data-size-unit="'+u+'"]')?.focus({preventScroll:true})
     })
   },true)
   slot().addEventListener('change',schedule,true)
   slot().addEventListener('input',e=>{if(e.target.closest('#cs-sizing'))schedule()},true)
   new MutationObserver(schedule).observe(slot(),{childList:true,subtree:true})
 }
 return {sync,open,mount,placePicker}
})()

// Only explicit links create history. Mark picks and chart changes start fresh.
// A frame contains UI state only. Returning never restores chart data or options.
const navigation=(()=>{
 // Measure the final rows together. A chart pick can close one drawer
 // while another opens. Keep the header in view throughout the move.
 const dock=()=>$('ps-engine-dock')
 const bar=()=>el('.ps-dock-bar',dock())
 let motion=null
 function stopMotion(){
   if(!motion)return
   cancelAnimationFrame(motion.frame)
   const finish=motion.finish
   for(const {node,hide} of motion.rows){
     node.hidden=hide
     node.inert=false
     node.style.removeProperty('height')
     node.classList.remove('bv-moving')
   }
   motion=null
   finish?.()
 }
 function measure(nodes){
   const top=pane.scrollTop,rows=nodes.map(node=>({node,from:node.getBoundingClientRect().height}))
   stopMotion()
   return {top,rows}
 }
 function move(before,trigger,content){
   const rows=before.rows.map(({node,from})=>({node,from,to:node.getBoundingClientRect().height,hide:node.hidden}))
     .filter(r=>Math.abs(r.to-r.from)>.5)
   const bounds=pane.getBoundingClientRect()
   const cut=bounds.top+tools.offsetHeight+(active?bar().offsetHeight:0)+14
   let to=before.top
   if(trigger?.offsetHeight){
     const y=trigger.getBoundingClientRect().top, bottom=content.getBoundingClientRect().bottom
     // Respect the current scroll if the entire drawer already fits.
     to=pane.scrollTop+Math.min(y-cut,Math.max(0,bottom-bounds.bottom+12))
   }
   to=Math.min(Math.max(0,to),Math.max(0,pane.scrollHeight-pane.clientHeight))
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||(!rows.length&&Math.abs(before.top-to)<1)){
     pane.scrollTop=to
     return
   }
   for(const {node,hide} of rows){
     node.hidden=false
     node.inert=hide
     node.classList.add('bv-moving')
   }
   const run=motion={rows,frame:0,scroll:true}
   const start=performance.now()
   function tick(time){
     if(run!==motion)return
     const t=Math.min(1,Math.max(0,(time-start)/200)),u=1-(1-t)**3
     for(const {node,from,to} of rows)node.style.height=from+(to-from)*u+'px'
     if(run.scroll)pane.scrollTop=before.top+(to-before.top)*u
     if(t===1)stopMotion()
     else run.frame=requestAnimationFrame(tick)
   }
   tick(start)
 }
 // A disclosure and its switch are separate controls. Only a disclosure
 // asks for a scroll. Handle rapid reversals using the current rendered height.
 function fold(trigger,open=trigger.getAttribute('aria-expanded')!=='true',animate=true){
   const node=$(trigger.getAttribute('aria-controls'))
   const before=animate&&measure([node])
   trigger.setAttribute('aria-expanded',String(open))
   node.hidden=!open
   if(before)move(before,open&&(trigger.closest('.ax-fold-head')||trigger),node)
 }
 // The same reveal works for rows made available by a switch or the
 // selected pattern. Values still flow through the normal commit handler.
 const dependent={
   pattern:'#bf-pattern',border:'#bf-border',caps:'#eb-size',
   'pt-outline':'#pt-width','ln-outline':'[data-row=ln-linePointOutlineWidth]',
   'xy-outline':'[data-row=xy-outlineWidth]','xy-showBand':'[data-row=xy-shading]',
   'ax-MinorTicks':'[data-row=ax-MinorTickCount]',
   'lg-ShowTitle':'.lg-title .bf-card','ln-showLine':'.ln-stroke .bf-card',
   'ln-showLinePoints':'.ln-markers .bf-card'
 }
 function change(input,apply){
   const selector=dependent[input.dataset.bf]
   if(!selector)return apply()
   const row=el(selector)
   const before=measure([row])
   apply()
   const trigger=input.closest('.bf-line,.bf-inline,.pt-outline,h3')||input
   if(before.rows[0].from!==row.getBoundingClientRect().height)move(before,!row.hidden&&trigger,row)
 }
 function details(box){
   const summary=el('summary',box),body=summary.nextElementSibling
   summary.addEventListener('click',e=>{
     e.preventDefault()
     const open=!box.open||body.inert
     const before=measure([body])
     box.open=true
     body.hidden=!open
     move(before,open&&summary,body)
     if(!open){
       const finish=()=>{box.open=false;body.hidden=false}
       if(motion)motion.finish=finish
       else finish()
     }
   })
 }
 const names={bar:'Bars',points:'Individual points',lines:'Lines',legend:'Legend',
   values:'Value labels',axis:'Axis',scatter:'Scatterplot',box:'Box plot',violin:'Violin plot',raincloud:'Raincloud'}
 const destinations={errors:'error','related-points':'points','bv-points':'points','related-values':'values'}
 const drawers='.bf-disclose,.ax-fold-head button'
 const stack=[]
 let returning=null,homeView=null,current='',wasEditing=false
 function clear(){
   stack.length=0
   returning=homeView=null
   stopMotion()
 }
 function remember(trigger,root){
   return {trigger,card:api.card(),type:read('graphType'),top:pane.scrollTop,
     keyboard:trigger.matches(':focus-visible'),
     open:Array.from(all(drawers,root)).filter(b=>b.getAttribute('aria-expanded')==='true'&&b.offsetHeight),
     details:Array.from(all('details[open]',root)).filter(b=>b.offsetHeight)}
 }
 // Switching groups reselects a mark in the widget, but it is still
 // the same inspector. Restore only its layout, never the old group.
 function rescope(key,select,trigger){
   stopMotion()
   const panel=priorPanel
   const picker=el('[data-picker="'+key+'"]')
   const focused=doc.activeElement
   const view=remember(trigger||focused?.closest?.(".fp-scope button")||(picker.closest('.pt-scope')?.contains(focused)?focused:picker),edit)
   select()
   if(active&&priorPanel===panel)restore(view,edit)
 }
 function beforeLink(trigger){
   const action=trigger.dataset.act
   const next=trigger.dataset.fdNext||destinations[action]||(/^(?:ax|bv|lg|ln|pt|vl|xy)-more(?:Points|Fit)?$/.test(action)?'advanced':'')
   if(!next||!active||(!names[priorPanel]&&family.root.hidden))return
   stopMotion()
   const title=lineActive&&(lines.dot()||lines.part()==='markers')?'Markers':names[priorPanel]||elementPicker.names[priorPanel]
   stack.push({...remember(trigger,edit),panel:priorPanel,title,next,
     color:colors.snapshot(),entire:scopeAll,name:selected,
     family:!family.root.hidden&&family.snapshot(),
     bar:priorPanel==='bar'&&barScope.snapshot(),
     plot:distributionActive&&distribution.snapshot(),
     part:lineActive?lines.part():scatterActive?scatter.part():null,
     individual:axisActive&&axes.individual(),angle:legendActive&&legend.angle()})
 }
 function restore(view,root){
   if(view.card!==api.card()||view.type!==read('graphType'))return
   for(const b of all(drawers,root)){
     if(b.offsetHeight)fold(b,!b.disabled&&view.open.includes(b),false)
   }
   for(const d of all('details',root))d.open=view.details.includes(d)
   if(view.family)family.restore(view)
   if(view.color)colors.resume(view.color)
   pane.scrollTop=view.top
   // A new swatch row can replace an old one when the fill has changed.
   let from=view.trigger
   if(!from.isConnected&&from.matches('.sf-swatch'))
     from=Array.from(all('.sf-swatch',home)).find(n=>n.title===from.title)
   if(!from?.offsetHeight)return
   from.focus({preventScroll:true})
   const y=from.getBoundingClientRect(),r=pane.getBoundingClientRect()
   const cut=r.top+tools.offsetHeight+(active?bar().offsetHeight:0)+12
   if(y.top<cut)pane.scrollTop+=y.top-cut
   else if(y.bottom>r.bottom)pane.scrollTop+=y.bottom-r.bottom+8
 }
 function back(){
   const view=stack.pop()
   if(!view||view.card!==api.card()||view.type!==read('graphType'))return clear()
   stopMotion()
   returning=view
   first=true;gapPicked=false
   if(view.family)return family.back(view.family)
   switch(view.panel){
     case 'box':case 'violin':case 'raincloud':return distribution.resume(view.plot)
     case 'bar':barScope.restore(view.bar);widget().scope(view.entire);widget().openBars(view.name);break
     case 'lines':lines.resume(view);break
     case 'points':return view.next==='connectors'?points.open(view.name):points.returnFromDetail()
     case 'axis':axes.resume();break
     case 'values':values.resume();break
     case 'legend':legend.resume();break
     case 'scatter':scatter.resume(view);break
   }
   studioFormat.updateDetail()
 }
 function start(panel){
   if(returning?.panel!==panel)return
   const view=returning
   scopeAll=view.entire
   if(axisActive)axes.individual(view.individual)
   if(legendActive)legend.angle(view.angle)
   if(scatterActive)widget().scatterScope(view.part,scopeAll)
 }
 function resume(panel){
   if(returning?.panel!==panel)return false
   const view=returning
   returning=null
   restore(view,edit)
   return true
 }
 function header(panel,editing){
   const frame=stack.at(-1),nav=bar(),link=$('bv-back')
   // Points with a separate marker variable use the detailed editor directly.
   const nativePoints=frame?.next==='points'&&!panel&&current==='dataPoints'
   const nested=!!frame&&editing&&(nativePoints||(frame.next==='advanced'?!panel:frame.next===panel))
   dock().classList.toggle('bv-docked',!!(editing&&(panel||nested||current==='global'||current==='visibility'||!!annotationPanel.label(current))))
   nav.classList.toggle('bv-nested',nested)
   nav.classList.toggle('bv-advanced',nested&&!panel)
   if(nested&&!panel)same(el('.bv-advanced-title',nav),nativePoints?'Individual points':'Advanced')
   if(nested){
     const compact=frame.title==='Individual points'&&frame.next==='connectors'
     same(el('span',link),compact?'Points':frame.title)
     const name='Back to '+frame.title.toLowerCase()
     if(link.title!==name)link.title=name
     if(link.getAttribute('aria-label')!==name)link.setAttribute('aria-label',name)
     if(frame.keyboard){
       frame.keyboard=false
       requestAnimationFrame(()=>{if(!link.hidden&&stack.at(-1)===frame)link.focus({preventScroll:true})})
     }
   }
   if(link.hidden===nested)link.hidden=!nested
 }
 function sync(id,panel,editing,whole,changed){
   if(changed||stack.some(v=>v.type!==read('graphType'))||homeView&&homeView.type!==read('graphType'))clear()
   if(current!==id||panel!==priorPanel)stopMotion()
   current=id
   if(!editing&&wasEditing){
     const previous=homeView
     clear()
     if(previous&&whole)requestAnimationFrame(()=>{
       if(!home.hidden&&!wasEditing&&!window.__gb2_addMenuOpen&&
         !doc.activeElement?.closest('[data-role=chart-toolbar]'))restore(previous,home)
     })
   }
   wasEditing=editing
   const frame=stack.at(-1)
   if(frame&&!returning){
     if(frame.next==='advanced'&&!panel&&id)frame.destination??=id
     if(frame.destination&&frame.destination!==id||
       panel&&panel!==frame.panel&&panel!==frame.next)stack.length=0
   }
   header(panel,editing)
 }
 function mount(){
   const head=bar(),label=el('.ps-dock-bar-label',head)
   const link=document.createElement('button')
   link.id='bv-back';link.type='button';link.hidden=true
   link.innerHTML=icon('down')+'<span></span>'
   head.insertBefore(link,label)
   const detail=div('bv-advanced-title')
   detail.textContent='Advanced'
   head.insertBefore(detail,label)
   link.addEventListener('click',e=>{e.stopPropagation();back()})
   const resize=()=>{if(tools.offsetHeight)dock().style.setProperty('--bv-tabs',tools.offsetHeight+'px')}
   new ResizeObserver(resize).observe(tools)
   resize()
   for(const type of ['wheel','touchstart','pointerdown'])pane.addEventListener(type,()=>{
     if(motion)motion.scroll=false
   },{passive:true})
   home.addEventListener('click',e=>{
     const trigger=e.target.closest('button')
     if(!trigger||!e.isTrusted||arr.contains(trigger)||trigger.matches('.sf-find'))return
     stopMotion()
     homeView=remember(trigger,home)
   },true)
   // The swatch list also selects a mark, using synthetic pointer events.
   $('psroot').addEventListener('pointerdown',e=>{
     if(!e.isTrusted||!e.target.closest?.('svg[data-role=gb2-chart-svg]'))return
     clear()
     header(priorPanel,wasEditing)
   },true)
   details(el('details',arr))
   details(el('.xy-advanced'))
 }
 return {clear,mount,sync,start,resume,beforeLink,fold,measure,move,change,rescope}
})()

 // The distribution editor uses Pandion's existing box statistics, density
// calculation and option records. Only appearance is scoped to a series.
const distribution=(()=>{
 const root=div('ax','bf-distribution'),find=s=>el(s,root)
 const input=k=>find('[data-bf="bv-'+k+'"]'),action=k=>find('[data-act="bv-'+k+'"]')
 const chip=k=>find('[data-paint="bv-'+k+'"]'),body=k=>find('#bv-'+k)
 const violin=()=>read('graphType')==='violin'
 const title=()=>cloud()?'Raincloud':violin()?'Violin plot':'Box plot'
 const cloud=()=>read('graphType')==='raincloud'
 const supported=()=>!!widget()&&(['box','violin'].includes(read('graphType'))||cloud())&&points.supported()
 const names=()=>widget().order()[grouped()?'groups':'categories'].filter(Boolean)
 const label=n=>row(grouped()?'groupItemRelabels':'xCategoryRelabels',n).relabel||n
 const only=(v,content)=>'<div class="bv-'+v+'">'+content+'</div>'
 const btn=(k,text,hint,cls)=>button('bv-'+k,text,hint,cls)
 const toggle=(k,hint)=>'<input type="checkbox" role="switch" aria-label="'+hint+'" data-bf="bv-'+k+'">'
 const well=(k,hint)=>swatch('bv-'+k,hint).replace('></button>',' aria-controls="cp-bv-'+k+'"><i></i>'+icon('down')+'</button>')
 const host=k=>'<div class="cp-host" id="cp-bv-'+k+'" hidden></div>'
 const meter=(k,text,min,max,step,units,limit)=>field('bv-'+k,text,min,max,step,units,limit)
 const pct=(k,text='Opacity')=>meter(k,text,0,100,1,'%')
 const ink=(k,hint)=>'<div class="bf-inline"><span>Color</span>'+well(k,hint)+'</div>'+host(k)
 const pair=(k,name,shape=false)=>'<div class="pt-pair"><div><strong>'+(shape?'Shape':'Style')+'</strong>'+
   '<select hidden data-bf="bv-'+k+(shape?'Shape':'Style')+'"></select></div><div><strong>Color</strong>'+
   well(k+'Color',name+' color')+'</div></div>'+host(k+'Color')
 const line=(k,label)=>pair(k,label)+meter(k+'Width','Width',.25,6,.25,'px',30)+pct(k+'Opacity')
 const drawing=(d,fill='none')=>'<svg viewBox="0 0 22 22" width="19" height="19" aria-hidden="true" fill="'+fill+'" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">'+d+'</svg>'
 const side=k=>drawing('<path opacity=".45" d="M11 1V21"/><path d="M11 2'+
   (k!=='right'?'C10 7 4 7 5 14Q6 19 11 20':'V20')+(k!=='left'?'Q16 19 17 14C18 7 12 7 11 2':'V2')+'Z"/>','currentColor')
 const shapeIcon=k=>drawing(k==='border'?'<rect x="4" y="4" width="14" height="14" rx="1"/>':
   k==='out'?'<path d="M4 19V11H18V19M7 7H15M11 7V11" opacity=".5"/><circle cx="11" cy="2.6" r="1.9" fill="currentColor"/>':
   k==='scale'?'<path d="M3 6H19M6 3L3 6L6 9M16 3L19 6L16 9M7 14H15M7 18H15"/>':
   '<path opacity="'+(k==='whisker'?1:.42)+'" d="M7 2H15M11 2V6M11 16V20M7 20H15"/>'+
   '<rect x="4" y="6" width="14" height="10" opacity="'+(k==='inner'?1:.4)+'" fill="'+(k==='inner'?'currentColor':'none')+'"/>'+
   (k==='dot'?'<circle cx="11" cy="11" r="2.4" fill="currentColor"/>':k==='median'?'<path d="M4 11H18" stroke-width="2.7"/>':''))
 const detail=(k,text,content)=>'<div class="bv-item"><button type="button" class="bv-open" data-act="bv-'+k+'" aria-expanded="false" aria-controls="bv-'+k+'">'+
   shapeIcon(k)+'<span>'+text+'</span><small></small>'+icon('down')+'</button><div class="bv-body" hidden id="bv-'+k+'">'+content+'</div></div>'
 const globalSwitch=(k,text)=>'<label class="bf-line bv-global">'+text+toggle(k,text+' on the entire chart')+'</label>'
 const rolePart={'box-border':'border','violin-border':'border','box-median':'median','box-outlier':'out','box-whisker':'whisker',
   'violin-innermedian':'dot','violin-innerbox':'inner','violin-innerwhisker':'whisker'}
 const tab=key=>({border:'border',median:'median',whisker:violin()?'innerwhisker':'whiskers',out:'outliers',inner:'innerbox',dot:'innermedian',scale:'density'}[key]||'bar')
 const panels=['border','median','whisker','out','inner','dot','scale']
 let pending=null,advanced='',scopeKey='',part='fill'
 const widths=new Map()
 let entering=null
 const measure=()=>navigation.measure([...panels.map(body),$('bf-space'),$('bf-order')])
 function snapshot(){
   return {card:api.card(),type:read('graphType'),name:selected,entire:scopeAll,part,
     top:pane.scrollTop,open:panels.filter(k=>action(k).getAttribute('aria-expanded')==='true'),
     space:!$('bf-space').hidden,order:!$('bf-order').hidden,extra:el('details',arr).open}
 }
 function resume(saved){
   const name=names().includes(saved.name)?saved.name:names()[0]||''
   select(name,saved.entire||!name,saved.part,saved)
 }
 function mount(){
   root.hidden=true
   edit.append(root)
   root.innerHTML='<div class="pt-scope"><span>Apply to</span><div class="bf-seg" role="group" aria-label="Apply appearance to">'+
     '<div class="pt-one">'+btn('one','','Selected category')+'<select data-bf="bv-scope" hidden></select></div>'+btn('all','All boxes','Apply to all')+'</div></div>'+
     '<section><h3>Fill'+btn('reset','Reset color','Use the inherited fill color','bf-link')+'</h3><div class="bf-card">'+
      '<div class="bf-palette">'+well('color','Custom fill color')+'<div class="bf-colors"></div></div>'+host('color')+pct('opacity')+
      detail('border','Outline','<label class="bf-line bv-global">Show outline'+toggle('edge','Show outline')+'</label>'+'<div class="bv-edge">'+line('border','Outline')+'</div>')+
     '</div></section>'+
     '<section class="bv-violin bv-shape"><h3><span>Violin shape</span><small>Entire chart</small></h3><div class="bf-card">'+
       '<div class="bv-sides"><div class="bf-seg" role="group" aria-label="Violin side">'+['both','left','right'].map(k=>btn(k,side(k)+'<span></span>',cap(k))).join('')+'</div></div>'+
       detail('scale','Density settings','<label class="bf-line">Width<select data-bf="bv-scale"><option value="area">Shared scale</option><option value="width">Equal widths</option><option value="count">By sample size</option></select></label>'+
         '<p class="bv-note bv-width-note"></p>'+globalSwitch('trim','Trim to data range')+'<p class="bv-note bv-trim-note"></p>')+
     '</div></section>'+
     '<section><h3 class="bv-parts"></h3><div class="bf-card">'+
       only('violin',meter('smooth','Smoothing',.1,3,.05,'×',10))+only('violin',
         detail('inner','Inner box',globalSwitch('showInner','Show on all violins')+'<div class="bv-inner-edit">'+ink('innerColor','Inner box color')+meter('innerWidth','Width',1,100,1,'%')+pct('innerOpacity')+'</div>')+
         detail('dot','Median dot',globalSwitch('showDot','Show on all violins')+'<div class="bv-dot-edit">'+ink('dotColor','Median dot color')+meter('dotRadius','Radius',.5,10,.5,'px',40)+'</div>'))+
       only('box',detail('median','Median line',line('median','Median line')))+
       detail('whisker','Whiskers',line('whisker','Whisker')+only('box',pct('cap','Cap width')))+
       only('box',detail('out','Outlier markers',globalSwitch('showOut','Show on all boxes')+'<div class="bv-out-edit">'+pair('out','Outlier',true)+meter('outSize','Size',1,18,.5,'px',60)+'</div><p class="bv-note bv-out-note"></p>'))+
     '</div></section>'+
     '<div class="bv-raw">'+btn('points','Individual points'+icon('down'),'Format individual points on this plot','bf-link')+toggle('points','Show individual points on the entire chart')+'</div>'+
     '<p class="bv-note bv-raw-note" hidden>Each observation is drawn once. Outliers appear with the individual points.</p>'+
     btn('more','Advanced settings'+icon('down'),'Advanced settings','ax-more')
   for(const key of ['borderStyle','medianStyle','whiskerStyle']){
     for(const [v,t] of [['solid','Solid'],['dashed','Dashed'],['longdash','Long dash'],['dotted','Dotted']])input(key).add(new Option(t,v))
   }
   for(const suffix of ['','Open'])for(const k of ['circle','square','triangle','diamond'])input('outShape').add(new Option(suffix?'Open '+k:cap(k),k+suffix))
   for(const [key,[name]] of Object.entries(meters)){
     for(const node of all('input[data-bf="bv-'+key+'"]',root))node.setAttribute('aria-label',name+(node.type==='number'?' value':''))
   }
   for(const n of all('input[data-bf="bv-smooth"]',root)){
     n.title='Larger values smooth out more of the small bumps in the violin.'
     n.setAttribute('aria-description',n.title)
   }
   for(const key of panels){
     action(key).id='bv-title-'+key
     body(key).setAttribute('role','group')
     body(key).setAttribute('aria-labelledby',action(key).id)
   }
   $('psroot').addEventListener('studio-distribution-pick',e=>{
     if(!supported())return
     first=true;gapPicked=false;advanced=''
     pending={part:rolePart[e.detail]||'fill',entire:false}
     requestAnimationFrame(()=>studioFormat.updateDetail())
   })
 }
 function resolve(id,changed){
   if(changed){widths.clear();pending=null}
   if(changed||advanced!==id||!supported())advanced=''
   return !!(id.startsWith('bars:')&&supported()&&!advanced)
 }
 function open(sample){
   const card=api.card()
   requestAnimationFrame(()=>{if(api.card()===card&&supported())select(names()[0]||'',!sample,'fill')})
 }
 function select(name,entire,key,resume=null){
   first=true;advanced='';gapPicked=false
   pending={part:key,entire,resume}
   widget().distributionSelect(name,tab(key),entire)
   studioFormat.updateDetail()
 }
 function disclosePart(key,on){
   body(key).hidden=!on
   action(key).setAttribute('aria-expanded',String(on))
 }
 function start(){
   scopeAll=!!pending?.entire||!selected||names().length<2
   part=pending?.part||'fill'
   const resume=pending?.resume
   entering={resume,before:measure()}
   pending=null
   for(const k of panels)disclosePart(k,resume?resume.open.includes(k):part===k)
   root.dataset.part=part
   widget().distributionScope(tab(part),scopeAll)
 }
 function revealTarget(){
   const {resume,before}=entering
   entering=null
   if(resume){
     disclose('space',resume.space)
     disclose('order',resume.order)
     el('details',arr).open=resume.extra
     pane.scrollTop=resume.top
   }else if(part==='fill')navigation.move(before,root,find('.bf-palette'))
   else navigation.move(before,action(part),body(part))
 }
 function arrangement(container,live){
   const active=supported()
   for(const k of ['horizontal','vertical']){
     const b=el('[data-act='+k+']',container)
     b.title=cap(k)+(active?' orientation':' bars')
     b.setAttribute('aria-label',b.title)
   }
   const more=el('[data-act=bv-more]')
   if(live&&edit.lastElementChild!==more)edit.append(more)
   more.hidden=!live
 }
 // Allow changes to one property without flattening the other overrides.
 const meters={opacity:['Fill opacity',100],borderWidth:['Outline width'],borderOpacity:['Outline opacity',100],
   medianWidth:['Median line width'],medianOpacity:['Median opacity',100],whiskerWidth:['Whisker width'],
   whiskerOpacity:['Whisker opacity',100],cap:['Cap width',100],outSize:['Outlier size'],
   smooth:['Smoothing'],innerWidth:['Inner box width',100],innerOpacity:['Inner box opacity',100],dotRadius:['Median radius']}
 const flags={showOut:'boxShowOutliers',showInner:'violinShowBox',showDot:'violinShowMedian',trim:'violinTrim',scale:'violinScale'}
 const mapping=()=>{
   const map={outShape:['boxOutlierShape','groupBoxOutliers','shape'],outSize:['boxOutlierSize','groupBoxOutliers','size'],
     outColor:['boxOutlierColor','groupBoxOutliers','color'],cap:['boxWhiskerCapFrac','groupBoxWhiskers','capFrac'],
     innerWidth:['violinBoxWidthFrac','groupViolinInnerBox','widthFrac'],innerOpacity:['violinBoxOpacity','groupViolinInnerBox','opacity'],
     innerColor:['violinBoxColor','groupViolinInnerBox','color'],dotRadius:['violinMedianSize','groupViolinMedians','size'],
     dotColor:['violinMedianColor','groupViolinMedians','color'],smooth:['violinBandwidth','groupViolinDensity','bandwidth']}
   for(const k of ['median','whisker']){
     const base=(k==='whisker'&&violin()?'violin':'box')+cap(k)
     for(const p of ['color','width','opacity','style'])map[k+cap(p)]=[base+cap(p),'group'+cap(base)+'s',p]
   }
   return map
 }
 const inherited=(x,def)=>x==null||x===''||x===-1?def:x
 function values(name,map){
   const result=widget().distributionStyle(name)
   const border=result.borderWidth>0
   const color=read('boxWhiskerColor')||(border?result.borderColor:'#222222')
   const width=read('boxWhiskerWidth')>0?read('boxWhiskerWidth'):Math.max(1,result.borderWidth)
   const fallbacks={whiskerColor:violin()?'#222222':color,whiskerWidth:violin()?1.5:width,
     whiskerOpacity:1,whiskerStyle:'solid',cap:.5,medianColor:color,medianStyle:'solid',medianWidth:Math.max(1.5,width*1.4),
     medianOpacity:1,outShape:'circle',outSize:3,outColor:result.color,innerWidth:.12,innerColor:'#222222',innerOpacity:1,
     dotColor:'#ffffff',dotRadius:4,smooth:1}
   for(const [k,[key,store,field]] of Object.entries(map)){
     let v=inherited(read(key),fallbacks[k])
     if(v===0&&['medianWidth','outSize','smooth','dotRadius'].includes(k)||!violin()&&k==='whiskerWidth'&&v===0)v=fallbacks[k]
     result[k]=inherited(row(store,name)[field],v)
   }
   result.outShape=result.outShape.replace(/^open([A-Z])(.*)$/,(_,c,rest)=>c.toLowerCase()+rest+'Open')
   return result
 }
 const changeValue=(k,v)=>meters[k]?.[1]?v/meters[k][1]:v
 function patch(k,v){
   if(k in flags)return {[flags[k]]:v}
   if(k==='points')return points.show(v)
   const def=mapping()[k]
   if(!def)return patchStyle({[k]:v},k==='color'&&!v)
   const [key,store,field]=def
   const updates=list(store).map(r=>({...r}))
   const data={}
   if(scopeAll||!selected){
     data[key]=v
     for(const entry of updates)delete entry[field]
   }else{
     let entry=updates.find(r=>r.original===selected)
     if(!entry){entry={original:selected};updates.push(entry)}
     entry[field]=v
   }
   const kept=updates.filter(r=>Object.keys(r).some(p=>p!=='original'&&inherited(r[p],null)!=null))
   if(JSON.stringify(kept)!==JSON.stringify(list(store)))data[store]=kept
   return data
 }
 function syncScope(ordered){
   find('.pt-scope').hidden=ordered.length<2
   const options=ordered.map(n=>[n,label(n)]),sig=JSON.stringify(options)
   if(scopeKey!==sig){
     scopeKey=sig
     input('scope').replaceChildren(...options.map(([n,t])=>new Option(t,n)))
     visuals.fillOptions('bv-scope')
   }
   const current=ordered.includes(selected)?selected:ordered[0]||''
   input('scope').value=current
   const one=action('one'),all=action('all')
   same(one,label(current));one.title=one.textContent;one.setAttribute('aria-label',one.title)
   same(all,grouped()?'All groups':violin()?'All violins':'All boxes')
   all.title=all.textContent;all.setAttribute('aria-label',all.title)
   one.setAttribute('aria-pressed',String(!scopeAll))
   all.setAttribute('aria-pressed',String(scopeAll))
 }
 function sync(){
   const v=violin(),ordered=names()
   syncScope(ordered)
   const map=mapping(),styles=(scopeAll&&ordered.length?ordered:[selected]).map(n=>values(n,map))
   const single=k=>styles.every(s=>s[k]===styles[0][k])?styles[0][k]:null
   for(const n of all('.bv-violin',root))n.hidden=!v
   for(const n of all('.bv-box',root))n.hidden=v
   find('.bv-shape').hidden=!v&&!cloud()
   same(find('.bv-shape h3 span'),cloud()?'Cloud shape':'Violin shape')
   action('both').hidden=cloud()
   const smoothing=find('[data-row=bv-smooth]').parentElement
   smoothing.hidden=!v&&!cloud()
   const home=cloud()?find('.bv-sides'):find('.bv-parts').nextElementSibling
   if(cloud()&&home.nextElementSibling!==smoothing)home.after(smoothing)
   if(!cloud()&&home.firstElementChild!==smoothing)home.prepend(smoothing)
   same(find('.bv-parts'),v?'Violin details':'Box details')
   for(const k of ['color','borderColor','whiskerColor','medianColor','innerColor','dotColor','outColor'])chip(k).value=single(k)||'mixed'
   colors.shortcuts(find('.bf-colors'),chip('color').value,false)
   for(const k of ['borderStyle','whiskerStyle','medianStyle','outShape'])input(k).value=single(k)||''
   for(const [k,[,factor=1]] of Object.entries(meters)){
     const val=single(k)
     for(const n of all('input[data-bf="bv-'+k+'"]',root)){
       n.classList.toggle('bf-varies',val==null)
       if(n.type==='number')n.placeholder=val==null?'Varies':''
       setField(n,val==null?(n.type==='number'?'':n.min):rounded(val*factor))
     }
   }
   const status=(k,text)=>same(el('small',action(k)),text)
   const size=(k,suffix=' px',mult=1)=>single(k)==null?'Varies':rounded(single(k)*mult)+suffix
   const on=k=>input(k).checked
   const edge=input('edge')
   edge.checked=styles.every(s=>s.borderWidth>0)
   edge.indeterminate=!edge.checked&&styles.some(s=>s.borderWidth>0)
   find('.bv-edge').hidden=!edge.checked&&!edge.indeterminate
   for(const k of ['showOut','showDot','showInner','trim'])input(k).checked=read(flags[k])!==false
   input('points').hidden=cloud()
   const raw=input('points').checked=points.showing()
   find('.bv-raw-note').hidden=v||!raw||!on('showOut')
   find('.bv-out-edit').hidden=!on('showOut')||raw
   input('showOut').closest('label').hidden=raw
   const plot=!v&&!raw&&on('showOut')&&$('psroot').querySelector('svg[data-role="gb2-chart-svg"]')
   const empty=plot&&![...plot.querySelectorAll('[data-role="box-outlier"]')].some(n=>
     scopeAll||n.closest('[data-bar-cat]')?.getAttribute(grouped()?'data-bar-group':'data-bar-cat')===selected)
   same(find('.bv-out-note'),raw?'Hide individual points to style outliers separately.':
     empty?'No observations fall beyond the whiskers in this selection.':
     'These markers show observations beyond the whiskers. Hiding them keeps the values in the data.')
   find('.bv-dot-edit').hidden=!on('showDot')
   find('.bv-inner-edit').hidden=!on('showInner')
   action('whisker').parentElement.hidden=v&&!on('showInner')
   status('border',find('.bv-edge').hidden?'Off':size('borderWidth'))
   status('median',size('medianWidth'))
   status('whisker',size('whiskerWidth'))
   status('out',raw?'With points':empty?'None here':on('showOut')?size('outSize'):'Off')
   status('inner',on('showInner')?size('innerWidth','%',100):'Off')
   status('dot',on('showDot')?size('dotRadius'):'Off')
   const side=cloud()?read('rainSide')||'right':read('violinSide')||'both',horizontal=read('chartOrientation')==='horizontal'
   find('.bv-sides').classList.toggle('bv-horizontal',horizontal)
   for(const key of ['left','both','right']){
     const name=key==='both'?'Both':horizontal?(key==='left'?'Top':'Bottom'):cap(key)
     const b=action(key)
     same(el('span',b),name);b.title=name;b.setAttribute('aria-label',name)
     b.setAttribute('aria-pressed',String(side===key))
   }
   const scale=input('scale').value=read('violinScale')||'area'
   status('scale',input('scale').selectedOptions[0]?.text||'Custom')
   same(find('.bv-width-note'),scale==='width'?'Each violin has the same maximum width.':scale==='count'?'Maximum width follows the number of observations.':'The same estimated density gets the same width across categories.')
   same(find('.bv-trim-note'),on('trim')?'Each violin stops at its lowest and highest values.':'The smoothed tails can extend beyond observed values.')
 }
 function click(b){
   if(b.dataset.fill)return colors.quick('bv-color',b.dataset.fill)
   const k=b.dataset.act?.slice(3)
   if(k==='all'||k==='one'){
     if(k==='one'&&!selected)return select(names()[0],false,part)
     scopeAll=k==='all'
     widget().distributionScope(tab(part),scopeAll)
     syncValues(true)
   }else if(panels.includes(k)){
     const open=action(k).getAttribute('aria-expanded')!=='true',before=measure()
     disclosePart(k,open)
     part=open?k:'fill';root.dataset.part=part
     widget().distributionScope(tab(part),scopeAll)
     colors.sync()
     navigation.move(before,open&&action(k),body(k))
   }else if(k==='reset')change('bv-color','')
   else if(k==='points')points.open(scopeAll?'':selected)
   else if(['left','both','right'].includes(k))commit(cloud()?{rainSide:k}:{violinSide:k})
   else if(k==='more'){
     advanced='bars:'+selected
     studioFormat.updateDetail()
     pane.scrollTop=0
   }
 }
 function change(key,v){
   const k=key.slice(3)
   if(k==='scope')return select(v,false,part,snapshot())
   if(k==='edge'){
     const key=stateKey(),w=widget().distributionStyle(selected).borderWidth
     if(!v&&w>0)widths.set(key,w)
     return commit(patch('borderWidth',v?widths.get(key)||1:0))
   }
   commit(patch(k,changeValue(k,v)))
 }
 function preview(key){
   if(!key.startsWith('bv-'))return widget().seriesPreview(v=>({[key]:v}))
   const k=key.slice(3)
   return widget().seriesPreview(v=>patch(k,changeValue(k,v)))
 }
 return {select,part:()=>part,root,mount,title,open,resolve,sync,start,revealTarget,arrangement,snapshot,resume,click,change,preview,supported}
})()

 let scatterActive=false
 // Scatter points and fits are different layers of the same observations.
// Only the explicit model controls change the fitted curve or its interval.
const scatter=(()=>{
 const root=div('ax','bf-scatter')
 const find=s=>el(s,root),input=k=>find('[data-bf="xy-'+k+'"]')
 const action=k=>find('[data-act="xy-'+k+'"]'),chip=k=>find('[data-paint="xy-'+k+'"]')
 const btn=(k,text,title,cls)=>button('xy-'+k,text,title,cls)
 const toggle=(k,text)=>'<input type="checkbox" role="switch" aria-label="'+text+'" data-bf="xy-'+k+'">'
 const well=(k,text)=>swatch('xy-'+k,text).replace('></button>',' aria-controls="cp-xy-'+k+'"><i aria-hidden="true"></i>'+icon('down')+'</button>')
 const host=k=>'<div class="cp-host" id="cp-xy-'+k+'" hidden></div>'
 const pair=(key,label,color,desc)=>'<div class="pt-pair"><div><strong>'+label+'</strong><select hidden data-bf="xy-'+key+'"></select></div>'+
   '<div><strong>Color</strong><div class="pt-ink">'+well(color,desc)+btn(color+'Auto','Auto','Use the chart palette','bf-link')+'</div></div></div>'+host(color)
 const supported=()=>!!widget()&&api.card()?.module==='xyplotbuilder'&&read('graphType')==='scatter'
 const groups=()=>widget().order().groups
 const targets=()=>!grouped()?['']:scopeAll?groups():[selected]
 const models={linear:'Linear',poly2:'Quadratic',poly3:'Cubic',loess:'LOESS'}
 const paths={linear:'M2 15L36 3',poly2:'M2 3Q19 28 36 3',poly3:'M2 15C12 -15 26 34 36 3',loess:'M2 14Q8 3 15 10T26 10T36 3'}
 const curve=k=>paths[k]?'<svg width="35" height="17" viewBox="0 0 38 18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" d="'+paths[k]+'"/></svg>':''
 const bandIcon='<svg width="23" height="17" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" opacity=".24" d="M1 7Q12 7 23 0V11Q12 11 1 18Z"/><path d="M1 13L23 5" stroke="currentColor" stroke-width="1.7"/></svg>'
 const mixed=values=>values.every(v=>v===values[0])?values[0]:null
 const percent=k=>k==='opacity'||k==='shading'
 const actual=(k,v)=>percent(k)?v/100:v
 const widths=new Map()
 let part='points',pending='',advanced='',scopeKey=''
 const label=n=>row('groupItemRelabels',n).relabel||n
 function count(){
   const points=list('xyPoints'),hidden=new Set(list('xyHiddenGroups'))
   const n=hidden.size?points.filter(p=>!hidden.has(p.group)).length:points.length
   return n.toLocaleString()+' '+(n===1?'point':'points')
 }
 function mount(){
   root.hidden=true
   edit.append(root)
   root.innerHTML='<div class="pt-scope"><span>Apply to</span><div class="bf-seg" role="group" aria-label="Apply appearance to">'+
     '<div class="pt-one">'+btn('one','','Selected group')+'<select data-bf="xy-scope" hidden></select></div>'+btn('all','All groups','All groups')+'</div></div>'+
     '<section class="xy-points"><h3>Points<small></small></h3><div class="bf-card">'+
     pair('shape','Shape','color','Point color')+field('xy-size','Size',1,20,.5,'px',100)+field('xy-opacity','Opacity',0,100,1,'%')+
     '<div class="pt-outline bf-inline"><label for="xy-edge">Outline</label>'+well('outlineColor','Point outline color')+toggle('outline','Show point outlines')+'</div>'+
     host('outlineColor')+field('xy-outlineWidth','Width',0,5,.25,'px',50)+'</div></section>'+
     '<section class="xy-fit"><h3><label><span>Regression line</span><small></small>'+toggle('showFit','Show fitted lines on the chart')+'</label></h3>'+
     '<div class="bf-card"><div class="xy-stroke">'+pair('style','Style','fitColor','Fit and band color')+field('xy-width','Width',.25,8,.25,'px',50)+'</div>'+
     '<label class="bf-line xy-band">'+bandIcon+'<span>Confidence band</span><small></small>'+toggle('showBand','Show confidence bands on the chart')+'</label>'+
     '<div class="xy-ink bf-inline"><span>Band color</span></div>'+
     field('xy-shading','Shading',0,100,1,'%')+'</div><p class="xy-note" role="status" hidden></p></section>'+
     '<section class="xy-options"><div class="bf-card">'+btn('settings','<span>Fit settings</span><small></small>'+icon('down'),'Fit settings for the entire chart','bf-disclose')+
     '<div id="xy-settings" hidden><div class="bf-line"><span>Model</span><select hidden data-bf="xy-model"></select></div>'+
     '<div class="bf-line xy-range"><span>Range</span><div class="bf-seg" role="group" aria-label="Fit display range">'+btn('data','Data range','Stop at the observed data')+btn('axis','Full axis','Extend to the plot edges')+'</div></div>'+
     '<label class="bf-line xy-level">Confidence level<select aria-label="Confidence level" data-bf="xy-level"></select></label>'+
     '<p class="xy-explain"></p></div></div></section>'+
     '<details class="xy-advanced"><summary>Advanced settings'+icon('down')+'</summary><div>'+
     btn('morePoints','Point settings'+icon('down'),'Advanced point settings','ax-more')+btn('moreFit','Regression settings'+icon('down'),'Advanced regression settings','ax-more')+'</div></details>'
   input('outline').id='xy-edge'
   action('settings').setAttribute('aria-controls','xy-settings')
   action('settings').setAttribute('aria-expanded','false')
   for(const [v,l] of Object.entries(models))input('model').add(new Option(l,v))
   for(const [v,l] of Object.entries({solid:'Solid',dashed:'Dashed',longdash:'Long dash',dotted:'Dotted'}))input('style').add(new Option(l,v))
   for(const suffix of ['','Open'])for(const k of ['circle','square','triangle','diamond']){
     input('shape').add(new Option(suffix?'Open '+k:cap(k),k+suffix))
   }
   for(const [k,title] of Object.entries({size:'Point size',opacity:'Point opacity',outlineWidth:'Outline width',width:'Fit line width',shading:'Band shading'})){
     for(const n of all('[data-bf="xy-'+k+'"]',root))n.setAttribute('aria-label',title+(n.type==='number'?' value':''))
   }
   $('psroot').addEventListener('studio-scatter-pick',e=>{
     pending=e.detail;advanced='';first=true
     requestAnimationFrame(()=>studioFormat.updateDetail())
   })
 }
 function resolve(id,changed){
   if(changed){widths.clear();pending=''}
   if(changed||advanced!==id||!supported())advanced=''
   return !advanced&&(id.startsWith('xyPoint:')||id.startsWith('xyFit:'))&&supported()
 }
 function select(kind,n,more=false){
   const name=n||''
   const id=(kind==='points'?'xyPoint:':'xyFit:')+name
   advanced=more?id:''
   pending=more?'':kind
   first=true
   widget().scatterSelect(kind,name,more?scopeAll:!grouped())
   studioFormat.updateDetail()
   if(more)pane.scrollTop=0
 }
 function open(kind){
   const card=api.card()
   requestAnimationFrame(()=>{
     if(api.card()!==card||!supported())return
     const visible=groups().find(n=>!list('xyHiddenGroups').includes(n))
     select(kind,visible||groups()[0])
   })
 }
 function start(id){
   part=pending||(id.startsWith('xyPoint:')?'points':window.__gb2_flActiveTab==='ci'?'band':'fit')
   pending=''
   scopeAll=!selected||!grouped()
   widget().scatterScope(part,scopeAll)
   find('#xy-settings').hidden=true
   action('settings').setAttribute('aria-expanded','false')
   find('.xy-advanced').open=false
   root.dataset.picked=part
 }
 function revealTarget(){
   pane.scrollTop=0
   if(part!=='points')reveal(find('.xy-fit'))
 }
 function syncScope(){
   const names=groups(),box=find('.pt-scope')
   box.hidden=!names.length
   if(box.hidden)return
   const options=names.map(n=>[n,label(n)]),sig=JSON.stringify(options)
   if(sig!==scopeKey){
     scopeKey=sig
     input('scope').replaceChildren(...options.map(([v,t])=>new Option(t,v)))
     visuals.fillOptions('xy-scope')
   }
   const current=names.includes(selected)?selected:names[0],title=label(current)
   input('scope').value=current
   same(action('one'),title);action('one').title=title;action('one').setAttribute('aria-label',title)
   action('one').setAttribute('aria-pressed',String(!scopeAll))
   action('all').setAttribute('aria-pressed',String(scopeAll))
 }

 // The chart stores shapes, palette colors, extra point properties and
 // fit styles separately. Match the renderer's per-property precedence.
 function styles(){
   try{
     const obj=JSON.parse(read('xyPointGroupStyles')||'{}')
     if(obj&&typeof obj==='object'&&!Array.isArray(obj))return obj
   }catch{}
   return {}
 }
 function pointValues(name,extras){
   const local=name&&Object.hasOwn(extras,name)?extras[name]||{}:{}
   const theme=grouped()||read('xyPointColorMatch')!==false
   return {
     shape:row('xyPointShapes',name).shape||read('xyPointShape')||'circle',
     color:local.color||(theme?widget().color(name):read('xyPointColor')||'#1f77b4'),
     colorAuto:theme&&!local.color&&(!grouped()||!row('groupColors',name).color),
     size:local.size??read('xyPointSize')??5,opacity:local.opacity??read('xyPointOpacity')??.7,
     outlineColor:local.outlineColor||read('xyPointOutlineColor')||'#000000',
     outlineWidth:local.outlineWidth??read('xyPointOutlineWidth')??0
   }
 }
 function auto(key){
   return action(key.slice(3)+'Auto')?.getAttribute('aria-pressed')==='true'
 }
 function meter(k,v,hollow=false){
   for(const n of all('input[data-bf="xy-'+k+'"]',root)){
     if(k==='outlineWidth')n.min=hollow?1:0
     if(k==='width')n.min=v===0?0:.25
     n.classList.toggle('bf-varies',v==null)
     if(n.type==='number')n.placeholder=v==null?'Varies':''
     setField(n,v==null?(n.type==='number'?'':n.min):percent(k)?rounded(100*v):v)
   }
 }
 const showing=k=>!!read('xyShow'+k)&&!list('hiddenElements').includes('xy'+k)
 function sync(){
   syncScope()
   const names=targets(),extras=styles()
   const vals=names.map(n=>({...pointValues(n,extras),...widget().scatterFits(n)}))
   const one=k=>mixed(vals.map(v=>v[k]))
   const single=grouped()&&!scopeAll
   const n=single?list('xyPoints').filter(p=>p.group===selected).length:0
   same(find('.xy-points small'),single?n.toLocaleString()+(n===1?' point':' points'):count())
   for(const k of ['shape','style'])input(k).value=one(k)||''
   for(const k of ['color','outlineColor','fitColor'])chip(k).value=one(k)||'mixed'
   action('colorAuto').setAttribute('aria-pressed',String(vals.every(r=>r.colorAuto)))
   action('fitColorAuto').setAttribute('aria-pressed',String(vals.every(r=>r.fitAuto)))
   for(const k of ['size','opacity','width','shading'])meter(k,one(k))
   const hollow=vals.every(v=>v.shape.endsWith('Open'))
   const border=vals.map(v=>v.outlineWidth>0),edge=input('outline')
   edge.checked=border.every(Boolean);edge.indeterminate=!edge.checked&&border.some(Boolean)
   find('.pt-outline').hidden=hollow
   chip('outlineColor').hidden=!border.some(Boolean)
   const width=find('[data-row=xy-outlineWidth]')
   width.hidden=!hollow&&!border.some(Boolean)
   same(el('span',width),hollow?'Stroke':'Width')
   meter('outlineWidth',hollow?mixed(vals.map(v=>Math.max(1,v.outlineWidth))):one('outlineWidth'),hollow)
   find('[data-row=xy-opacity]').hidden=hollow
   find('[data-row=xy-size]').hidden=!!read('xyHasSize')

   const model=read('xyFitType')||'linear',smooth=model==='loess'
   const fit=showing('Fit'),band=!smooth&&showing('CI'),full=read('xyFitFullRange')!==false
   const level=read('xyCILevel')||.95
   const pct=v=>rounded(v*100)+'%'
   input('showFit').checked=fit
   input('showBand').checked=band
   same(find('.xy-fit h3 span'),smooth?'LOESS curve':model==='linear'?'Regression line':'Regression curve')
   same(find('.xy-fit h3 small'),grouped()?'All groups':'')
   same(find('.xy-band span'),pct(level)+' confidence band')
   same(find('.xy-band small'),grouped()?'All groups':'')
   find('.xy-fit .bf-card').hidden=smooth&&!fit
   find('.xy-band').hidden=smooth
   find('.xy-stroke').hidden=!fit
   find('.xy-ink').hidden=fit||!band
   // A band can be drawn by itself. Move the same color picker so that
   // it remains usable in either state and retains its Original swatch.
   const place=fit?find('.xy-stroke .pt-pair>div:last-child'):find('.xy-ink')
   const ink=chip('fitColor').parentElement,holder=find('#cp-xy-fitColor')
   if(ink.parentElement!==place){
     place.append(ink)
     ;(fit?find('.xy-stroke .pt-pair'):find('.xy-ink')).after(holder)
   }
   find('[data-row=xy-shading]').hidden=!band
   const canFit=list('xyFits').filter(f=>!single||f.group===selected)
   const hidden=single&&list('xyHiddenFitGroups').includes(selected)
   const message=single&&list('xyHiddenGroups').includes(selected)?'This group is hidden. Use Show/hide to restore it.':
     hidden&&(fit||band)?'The fit for this group is hidden in Show/hide.':
     (fit||band)&&!canFit.some(f=>f.points?.length>=2)?'No fit is available for these data and this model.':
     band&&!canFit.some(f=>Number.isFinite(f.points?.[0]?.lwr))?'The current fit has no confidence band.':
     smooth?'Pandion draws LOESS without a confidence band.':''
   const note=find('.xy-note')
   same(note,message);note.hidden=!message
   input('model').value=model
   same(el('small',action('settings')),models[model]+(smooth?'':full?' · Full axis':' · Data range'))
   find('.xy-range').hidden=find('.xy-level').hidden=smooth
   for(const k of ['data','axis'])action(k).setAttribute('aria-pressed',String(full===(k==='axis')))
   const sel=input('level')
   if(sel.value!==String(level)){
     sel.replaceChildren(...Array.from(new Set([.90,.95,.99,level])).sort((a,b)=>a-b).map(n=>new Option(pct(n),String(n))))
     sel.value=String(level)
   }
   same(find('.xy-explain'),(grouped()?'These settings apply to all groups. ':'')+
     (smooth?'LOESS follows local patterns in the data.':full?'The line can extend beyond the observed data.':'The line stops at the lowest and highest observed x values.')+
     (band?' The band shows uncertainty in the estimated mean.':''))
 }

 function patch(k,v){
   const data={},perGroup=grouped()&&!scopeAll
   const setRecord=(key,id,name,prop,value)=>{
     const records=data[key]??=list(key).map(r=>({...r}))
     let entry=records.find(r=>r[id]===name)
     if(value===''){if(entry)delete entry[prop];return}
     if(!entry){entry={[id]:name};records.push(entry)}
     entry[prop]=value
   }
   const allNames=()=>Array.from(new Set([...groups(),...list('groupCategories')]))
   if(['style','width','fitColor','shading'].includes(k)){
     const prop={style:'style',width:'width',fitColor:'color',shading:'ciOpacity'}[k]
     const key={style:'xyFitStyle',width:'xyFitWidth',fitColor:'xyFitColor',shading:'xyCIOpacity'}[k]
     if(perGroup){
       if(k==='fitColor'&&!v&&read('xyFitColorMatch')===false){
         // Removing only one custom color must not recolor its siblings.
         for(const n of allNames())if(n!==selected)setRecord('fitGroupOverrides','group',n,prop,widget().scatterFits(n).fitColor)
         data.xyFitColorMatch=true
       }
       setRecord('fitGroupOverrides','group',selected,prop,v)
     }else{
       if(k==='fitColor')data.xyFitColorMatch=!v
       if(v!=='')data[key]=v
       if(grouped())for(const entry of list('fitGroupOverrides'))setRecord('fitGroupOverrides','group',entry.group,prop,'')
     }
   }else if(k==='shape'){
     if(perGroup)setRecord('xyPointShapes','original',selected,'shape',v)
     else{
       data.xyPointShape=v
       if(grouped()&&list('xyPointShapes').length)data.xyPointShapes=[]
     }
   }else{
     const extra=styles()
     if(grouped()){
       const setExtra=(n,val)=>{
         const o=Object.hasOwn(extra,n)?extra[n]:null
         const fresh={...o}
         if(val==='')delete fresh[k]
         else fresh[k]=val
         if(!Object.keys(fresh).length)delete extra[n]
         else Object.defineProperty(extra,n,{value:fresh,writable:true,enumerable:true,configurable:true})
       }
       if(perGroup)setExtra(selected,k==='color'?'':v)
       else for(const n of Object.keys(extra))setExtra(n,'')
       if(k==='color'){
         for(const n of perGroup?[selected]:allNames())setRecord('groupColors','original',n,'color',v)
       }
       if(JSON.stringify(extra)!==JSON.stringify(styles()))data.xyPointGroupStyles=JSON.stringify(extra)
     }
     if(!grouped()||(!perGroup&&k!=='color')){
       if(k==='color')data.xyPointColorMatch=!v
       if(v!=='')data['xyPoint'+cap(k)]=v
     }
   }
   for(const [key,records] of Object.entries(data))if(Array.isArray(records)){
     const id=key==='fitGroupOverrides'?'group':'original'
     data[key]=records.filter(r=>Object.keys(r).some(k=>k!==id&&r[k]!==-1&&r[k]!==''))
     if(JSON.stringify(data[key])===JSON.stringify(list(key)))delete data[key]
   }
   return data
 }
 function preview(key){
   const k=key.slice(3)
   return widget().seriesPreview(v=>patch(k,actual(k,v)))
 }
 function change(key,v){
   const k=key.slice(3)
   if(k==='scope'){if(v)navigation.rescope('xy-scope',()=>select(part,v));return}
   if(k==='showFit'||k==='showBand'){
     const kind=k==='showFit'?'Fit':'CI'
     const data={['xyShow'+kind]:v}
     if(v&&list('hiddenElements').includes('xy'+kind))data.hiddenElements=list('hiddenElements').filter(n=>n!=='xy'+kind)
     return commit(data)
   }
   if(k==='model')return commit({xyFitType:v})
   if(k==='level')return commit({xyCILevel:Number(v)})
   if(k==='outline'){
     const extras=styles()
     const saved=targets().map(n=>{
       const width=pointValues(n,extras).outlineWidth
       if(width>0)widths.set(n,width)
       return [n,widths.get(n)||1]
     })
     if(v&&grouped()&&mixed(saved.map(([,width])=>width))==null){
       for(const [n,width] of saved)Object.defineProperty(extras,n,{value:{...extras[n],outlineWidth:width},enumerable:true,configurable:true})
       return commit({xyPointGroupStyles:JSON.stringify(extras)})
     }
     return commit(patch('outlineWidth',v?saved[0]?.[1]||1:0))
   }
   commit(patch(k,actual(k,v)))
 }
 function click(btn){
   const k=btn.dataset.act?.slice(3)
   if(k==='one'||k==='all'){
     if(k==='one'&&!selected)return navigation.rescope('xy-scope',()=>select(part,groups()[0]))
     scopeAll=k==='all'
     widget().scatterScope(part,scopeAll)
     syncValues(true)
   }else if(k==='data'||k==='axis')commit({xyFitFullRange:k==='axis'})
   else if(k==='colorAuto'||k==='fitColorAuto')change('xy-'+k.slice(0,-4),'')
   else if(k==='settings'){
     navigation.fold(btn)
   }else if(k==='moreFit'||k==='morePoints')select(k==='morePoints'?'points':part==='band'?'band':'fit',selected,true)
 }
 return {select,part:()=>part,resume:view=>select(view.part,view.name),root,mount,supported,open,resolve,start,revealTarget,sync,click,auto,preview,change,count,curve}
})()

 let lineActive=false
 // The summary stroke and markers are one series. Raw observations use
// their own Individual points panel and their own option store.
const lines=(()=>{
 const root=div('ax','bf-lines')
 const find=s=>el(s,root),input=k=>find('[data-bf="ln-'+k+'"]')
 const action=k=>find('[data-act="ln-'+k+'"]')
 const chip=k=>find('[data-paint="ln-'+k+'"]')
 const btn=(key,html,label,cls)=>button('ln-'+key,html,label,cls)
 const supported=()=>!!widget()&&['plotbuilder','rmplotbuilder','distplotbuilder'].includes(api.card()?.module)&&['line','dot'].includes(read('graphType'))
 const dot=()=>read('graphType')==='dot'
 const names=()=>!grouped()&&api.card()?.module==='distplotbuilder'?['']:widget().order()[grouped()?'groups':'categories'].filter(Boolean)
 const label=n=>row(grouped()?'groupItemRelabels':'xCategoryRelabels',n).relabel||n
 const targets=()=>scopeAll?names():[selected]
 const markerFields={linePointSize:'pointSize',linePointShape:'pointShape',linePointOutlineWidth:'pointOutlineWidth',linePointOutlineColor:'pointOutlineColor'}
 const chartFields={lineMarkerSpread:.35,lineCategorySpacing:1,lineMarkerLength:.5}
 const percent=k=>k==='lineOpacity'||Object.hasOwn(chartFields,k)
 const styles={solid:'Solid',dashed:'Dashed',longdash:'Long dash',dotted:'Dotted'}
 const shapes={circle:'Circle',square:'Square',triangle:'Triangle',diamond:'Diamond',
   circleOpen:'Open circle',squareOpen:'Open square',triangleOpen:'Open triangle',diamondOpen:'Open diamond'}
 const sample=k=>k==='line'?'<svg width="18" height="18" aria-hidden="true"><path d="M1 9h16" stroke="currentColor" stroke-width="3"/></svg>':points.sample(k)
 const summary=()=>{
   const rows=grouped()?names().slice(0,3):['']
   return rows.map(n=>{
     const v=widget().lineValues(n)
     const safe=c=>/^#[a-f\d]{3,8}$/i.test(c)?c:'#49698e'
     const dash={dashed:'5 3',longdash:'9 3',dotted:'1 3'}[v.lineStyle]||'none'
     const path=v.lineWidth?'<path d="M1 9h29" stroke="'+safe(v.color)+'" stroke-width="2" stroke-opacity="'+v.lineOpacity+'" stroke-dasharray="'+dash+'"/>':''
     return '<svg width="32" height="18" aria-hidden="true">'+path+(v.showLinePoints?'<g transform="translate(10 3) scale(.65)" color="'+safe(v.linePointColor)+'">'+sample(v.linePointShape)+'</g>':'')+'</svg>'
   }).join('')
 }
 let advanced='',part='line',optionsKey='',pending=null,shapeList=''
 const widths=new Map()
 const toggle=(k,label)=>'<input type="checkbox" role="switch" aria-label="'+label+'" data-bf="ln-'+k+'">'
 const well=(k,name)=>swatch('ln-'+k,name).replace('></button>',' aria-controls="cp-ln-'+k+'"><i aria-hidden="true"></i>'+icon('down')+'</button>')
 const host=k=>'<div class="cp-host" id="cp-ln-'+k+'" hidden></div>'
 const pair=(k,title,color,desc,auto)=>'<div class="pt-pair"><div><strong>'+title+'</strong><select hidden data-bf="ln-'+k+'"></select></div>'+
    '<div><strong>Color</strong><div class="pt-ink">'+well(color,desc)+btn(color+'Auto','Auto',auto,'bf-link')+'</div></div></div>'+host(color)
 const pathIcon=curve=>'<svg width="21" height="14" viewBox="0 0 21 14" aria-hidden="true"><path d="'+
   (curve?'M1 11C6 11 7 3 11 3S16 8 20 8':'M1 11L11 3L20 8')+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 function mount(){
   root.hidden=true
   edit.append(root)
   root.innerHTML='<div class="pt-scope"><span>Apply to</span><div class="bf-seg" role="group" aria-label="Apply formatting to">'+
     '<div class="pt-one">'+btn('one','','Selected series')+'<select data-bf="ln-scope" hidden></select></div>'+btn('all','All series','All series')+'</div></div>'+
     '<section class="ln-stroke"><h3><label>Line<small></small>'+toggle('showLine','Show line')+'</label></h3>'+
     '<div class="bf-card">'+pair('lineStyle','Style','color','Line color','Use the theme color')+
     field('ln-lineWidth','Width',.25,8,.25,'px',999)+field('ln-lineOpacity','Opacity',0,100,1,'%')+
     '<div class="ln-path bf-line"><div class="bf-seg" role="group" aria-label="Line path">'+btn('straight',pathIcon(false)+'Straight','Straight segments')+btn('smooth',pathIcon(true)+'Smooth','Smooth curve through the markers')+'</div></div></div></section>'+
     '<section class="ln-markers"><h3><label>Markers<small></small>'+toggle('showLinePoints','Show markers')+'</label></h3>'+
     '<div class="bf-card">'+pair('linePointShape','Shape','linePointColor','Marker color','Follow the series color')+
     field('ln-linePointSize','Size',1,20,.5,'px',100)+field('ln-lineMarkerLength','Length',5,100,1,'%')+
     '<div class="pt-outline bf-inline"><label for="ln-edge">Outline</label>'+well('linePointOutlineColor','Marker outline color')+
     toggle('outline','Show marker outline')+'</div>'+host('linePointOutlineColor')+
     field('ln-linePointOutlineWidth','Width',0,4,.25,'px',50)+'</div></section>'+
     '<p class="ln-note" role="status" hidden></p>'+
     '<section class="ln-layout"><h3>Chart arrangement<small>Entire chart</small></h3><div class="bf-card">'+
     btn('spacing',icon('space')+'<span>Spacing</span><small></small>'+icon('down'),'Marker and category spacing','bf-disclose')+
     '<div class="ln-space" id="ln-spacing" hidden>'+field('ln-lineMarkerSpread','Markers',0,100,1,'%')+
     field('ln-lineCategorySpacing','Categories',40,100,1,'%')+'</div></div></section>'+
     btn('more','<span>Advanced line settings</span>'+icon('down'),'Advanced formatting and order','ax-more')
   input('outline').id='ln-edge'
   for(const [key,text] of Object.entries(styles))input('lineStyle').add(new Option(text,key))
   action('spacing').setAttribute('aria-controls','ln-spacing')
   action('spacing').setAttribute('aria-expanded','false')
   for(const [k,title] of Object.entries({lineWidth:'Line width',lineOpacity:'Line opacity',linePointSize:'Marker size',linePointOutlineWidth:'Marker outline width',lineMarkerLength:'Marker length',lineMarkerSpread:'Marker spread',lineCategorySpacing:'Category spacing'})){
     for(const n of all('[data-bf="ln-'+k+'"]',root))n.setAttribute('aria-label',title+(n.type==='number'?' value':''))
   }
   // Changing cards moves the chart highlight without changing the series
   // or re-opening the panel while a slider or picker is in use.
   function focusPart(event){
     const next=event.target.closest('.ln-markers')?'markers':event.target.closest('.ln-stroke')?'line':''
     if(next&&next!==part&&lineActive){
       part=next
       widget().lineFocus(part,scopeAll||part==='line'&&!grouped())
     }
   }
   root.addEventListener('pointerdown',focusPart)
   root.addEventListener('focusin',focusPart)
   $('psroot').addEventListener('studio-line-pick',()=>{
     advanced='';pending=null;first=true;gapPicked=false
     requestAnimationFrame(()=>studioFormat.updateDetail())
   })
 }
 function resolve(id,changed){
   if(changed){widths.clear();pending=null}
   if(changed||advanced!==id||!supported())advanced=''
   return id.startsWith('bars:')&&supported()&&!advanced&&!gapPicked&&
     !['gap','order','errorbars','lab'].includes(window.__gb2_lsActiveTab)
 }
 function open(){
   const card=api.card()
   requestAnimationFrame(()=>{
     if(card!==api.card()||!supported())return
     const n=names()[0]
     if(n!=null)select(n,dot()?'markers':'line',!grouped())
   })
 }
 function select(n,kind,entire){
   advanced='';pending={kind,entire};first=true;gapPicked=false
   widget().openLine(n,kind,entire)
   studioFormat.updateDetail()
 }
 function start(){
   part=dot()?'markers':pending?.kind||(window.__gb2_lineSelKind==='markers'?'markers':'line')
   scopeAll=pending?.entire??(!grouped()&&part==='line'||!selected)
   pending=null
   widget().lineFocus(part,scopeAll)
   find('.ln-space').hidden=true
   action('spacing').setAttribute('aria-expanded','false')
 }
 function revealTarget(){
   pane.scrollTop=0
   if(part==='markers')reveal(find('.ln-markers .pt-pair'))
 }
 function syncScope(ordered){
   const scope=input('scope'),box=find('.pt-scope'),multi=grouped()
   const anchor=multi?find('.ln-stroke'):find('.ln-markers .bf-card')
   if(box.nextElementSibling!==anchor)anchor.before(box)
   box.hidden=ordered.length<2
   const options=ordered.map(n=>[n,label(n)]),sig=JSON.stringify(options)
   if(optionsKey!==sig){
     optionsKey=sig
     scope.replaceChildren(...options.map(([n,l])=>new Option(l,n)))
     visuals.fillOptions('ln-scope')
   }
   const current=ordered.includes(selected)?selected:ordered[0]
   scope.value=current||''
   const title=current?label(current):''
   const one=action('one'),allBtn=action('all')
   same(one,title);one.title=title;one.setAttribute('aria-label',title)
   const allName=multi?'All series':'All markers'
   same(allBtn,allName);allBtn.setAttribute('aria-label',allName);allBtn.title=allName
   one.setAttribute('aria-pressed',String(!scopeAll))
   allBtn.setAttribute('aria-pressed',String(scopeAll))
   const arrow=find('[data-picker=ln-scope]')
   arrow.title=multi?'Choose a series':'Choose a marker'
   arrow.setAttribute('aria-label',arrow.title)
   same(find('.ln-stroke small'),multi?'':'Entire chart')
   input('showLinePoints').title=multi?'Show markers for the selected series':'Show markers on the entire line'
 }
 const mixed=values=>values.every(v=>v===values[0])?values[0]:null
 const on=(k,values)=>{
   const n=input(k)
   n.checked=values.every(Boolean)
   n.indeterminate=!n.checked&&values.some(Boolean)
   return n.checked||n.indeterminate
 }
 function meter(k,v,hollow=false){
   const varies=v==null
   for(const n of all('input[data-bf="ln-'+k+'"]',root)){
     if(k==='linePointOutlineWidth')n.min=hollow?1:0
     n.classList.toggle('bf-varies',varies)
     if(n.type==='number')n.placeholder=varies?'Varies':''
     const amount=percent(k)?rounded(100*v):v
     setField(n,varies?(n.type==='number'?'':n.min):amount)
   }
 }
 function auto(key){
   const k=key.slice(3)
   return (k==='color'||k==='linePointColor')&&action(k+'Auto').getAttribute('aria-pressed')==='true'
 }
 function sync(){
   const multi=grouped(),isDot=dot(),ordered=names()
   if(!ordered.length)return
   syncScope(ordered)
   const scope=new Set(targets())
   const rows=Array.from(scope,n=>widget().lineValues(n))
   const values=k=>rows.map(r=>r[k]),one=k=>mixed(values(k))
   const line=on('showLine',values('lineWidth').map(v=>v>0))
   const markers=on('showLinePoints',values('showLinePoints'))
   same(find('.ln-markers small'),input('showLinePoints').indeterminate?'Varies':'')
   find('.ln-stroke').hidden=isDot
   find('.ln-stroke .bf-card').hidden=!line
   find('.ln-markers .bf-card').hidden=!markers
   input('showLinePoints').hidden=isDot
   find('.pt-scope').classList.toggle('ln-off',!multi&&!markers)
   const types=values('linePointShape')
   const length=types.includes('line')
   const listKey=isDot||length?'dot':'line'
   if(shapeList!==listKey){
     shapeList=listKey
     const entries=listKey==='dot'?{...shapes,line:'Line'}:shapes
     input('linePointShape').replaceChildren(...Object.entries(entries).map(([v,t])=>new Option(t,v)))
     visuals.fillOptions('ln-linePointShape')
   }
   for(const k of ['lineStyle','linePointShape'])input(k).value=one(k)||''
   for(const k of ['color','linePointColor','linePointOutlineColor'])chip(k).value=one(k)||'mixed'
   const custom=multi?targets().some(n=>row('groupColors',n).color):read('barColor')
   const ownFill=multi?list('lineGroupOverrides').some(o=>scope.has(o.group)&&o.linePointColor):
     targets().some(n=>row('categoryStyles',n).color)
   action('colorAuto').setAttribute('aria-pressed',String(!custom&&!(read('lineColorMatchMarker')&&(multi&&ownFill||read('linePointColor')))))
   action('linePointColorAuto').setAttribute('aria-pressed',String(!ownFill&&!read('linePointColor')))
   for(const k of ['lineWidth','lineOpacity','linePointSize'])meter(k,one(k))
   for(const k of ['straight','smooth'])action(k).setAttribute('aria-pressed',String(one('lineSmooth')===(k==='smooth')))
   const hollow=types.every(v=>v.endsWith('Open'))
   const outline=on('outline',values('linePointOutlineWidth').map(v=>v>0))
   find('.pt-outline').hidden=hollow
   chip('linePointOutlineColor').hidden=!outline
   const width=find('[data-row=ln-linePointOutlineWidth]')
   width.hidden=!outline&&!hollow
   same(el('span',width),hollow?'Stroke':'Width')
   meter('linePointOutlineWidth',hollow?mixed(values('linePointOutlineWidth').map(v=>Math.max(1,v))):one('linePointOutlineWidth'),hollow)
   for(const [k,v] of Object.entries(chartFields))meter(k,read(k)??v)
   find('[data-row=ln-lineMarkerLength]').hidden=!length
   find('[data-row=ln-lineMarkerSpread]').hidden=!multi
   same(el('small',action('spacing')),multi?'Markers '+rounded(100*(read('lineMarkerSpread')??.35))+'%':'Categories '+rounded(100*(read('lineCategorySpacing')??1))+'%')
   same(el('span',action('more')),isDot?'Advanced marker settings':'Advanced line settings')
   const note=find('.ln-note')
   const message=!markers&&!line?'Show the line or its markers to see the series.':
      length?'Length applies to all line-shaped markers.':''
   note.hidden=!message;same(note,message)
 }

 // Copy only affected records. A line width of zero means hidden globally,
 // but inherited in lineGroupOverrides, where -1 means hidden instead.
 function patch(key,value){
   const multi=grouped(),whole=scopeAll||!selected
   const data={}
   const store=k=>data[k]??=list(k).map(r=>({...r}))
   const put=(table,name,k,v)=>{
     const id=table==='lineGroupOverrides'?'group':'original'
     const rows=store(table)
     let record=rows.find(r=>r[id]===name)
     if(v==null||v===''){if(record)delete record[k];return}
     if(!record){record={[id]:name};rows.push(record)}
     record[k]=v
   }
   function setSeries(n,v){
     if(multi)put('groupColors',n,'color',v)
     else data.barColor=v
   }
   if(key==='color'||key==='linePointColor'){
     // Older charts can make the stroke follow custom marker fills.
     // Preserve the visible stroke on *every* series when unlinking it.
     const allNames=multi?list('groupCategories'):list('xCategories')
     const domain=Array.from(new Set([...names(),...allNames]))
     if(!dot()&&read('lineColorMatchMarker')){
       for(const n of multi?domain:['']){
         const old=widget().lineValues(n).color
         if(old!==widget().color(n))setSeries(n,old)
       }
       data.lineColorMatchMarker=false
     }
     if(key==='color'){
       if(!multi)setSeries('',value)
       else for(const n of whole?domain:[selected])setSeries(n,value)
     }else{
       const table=multi?'lineGroupOverrides':'categoryStyles',prop=multi?key:'color'
       // A global custom fill beats the per-category palette. Distribute it
       // only when a single marker needs its own color or inheritance.
       if(read(key)){
         data[key]=''
         if(!whole)for(const n of domain)if(n!==selected)put(table,n,prop,widget().lineValues(n).linePointColor)
       }
       for(const n of whole?domain:[selected])put(table,n,prop,value)
     }
   }else if(Object.hasOwn(chartFields,key))data[key]=value
   else if(!multi&&markerFields[key]){
     const prop=markerFields[key]
     if(whole){
       data[key]=value
       for(const r of store('categoryStyles'))delete r[prop]
     }else put('categoryStyles',selected,prop,value)
   }else if(!multi||whole){
     data[key]=value
     if(multi)for(const r of store('lineGroupOverrides'))delete r[key]
   }else put('lineGroupOverrides',selected,key,key==='lineWidth'&&value===0?-1:typeof value==='boolean'?String(value):value)
   for(const [k,rows] of Object.entries(data))if(Array.isArray(rows)){
     const id=k==='lineGroupOverrides'?'group':'original'
     data[k]=rows.filter(r=>Object.keys(r).some(field=>field!==id))
     if(JSON.stringify(data[k])===JSON.stringify(list(k)))delete data[k]
   }
   return data
 }
 const actual=(k,v)=>percent(k)?v/100:v
 function preview(key){
   const k=key.slice(3)
   return widget().seriesPreview(v=>patch(k,actual(k,v)))
 }
 function change(key,v){
   let k=key.slice(3)
   if(k==='scope'){
     if(v)navigation.rescope('ln-scope',()=>select(v,grouped()?part:'markers',false))
     return
   }
   if(k==='showLine'||k==='outline'){
     const stroke=k==='showLine'
     k=stroke?'lineWidth':'linePointOutlineWidth'
     // A visibility change should not homogenize differently sized strokes.
     // Remember each width independently, including across changes of scope.
     const items=stroke&&!grouped()?['']:targets()
     const prior=items.map(n=>{
       const id=JSON.stringify([k,grouped(),n])
       const width=widget().lineValues(n)[k]
       if(width>0)widths.set(id,width)
       return width>0?width:widths.get(id)||(stroke?2:1)
     })
     if(v&&mixed(prior)==null){
       const table=grouped()?'lineGroupOverrides':'categoryStyles'
       const id=grouped()?'group':'original'
       const rows=list(table).map(r=>({...r}))
       items.forEach((n,i)=>{
         let record=rows.find(r=>r[id]===n)
         if(!record){record={[id]:n};rows.push(record)}
         record[grouped()?k:markerFields[k]]=prior[i]
       })
       return commit({[table]:rows})
     }
     v=v?prior[0]:0
   }
   commit(patch(k,actual(k,v)))
 }
 function click(b){
   const k=b.dataset.act?.slice(3)
   if(k==='one'||k==='all'){
     const entire=k==='all'
     if(scopeAll===entire)return
     scopeAll=entire
     if(!grouped())part='markers'
     widget().lineFocus(part,scopeAll)
     syncValues(true)
   }else if(k==='straight'||k==='smooth')commit(patch('lineSmooth',k==='smooth'))
   else if(k==='colorAuto'||k==='linePointColorAuto')change('ln-'+k.slice(0,-4),'')
   else if(k==='spacing'){
     navigation.fold(b)
   }else if(k==='more'){
     advanced='bars:'+selected
     studioFormat.updateDetail()
     pane.scrollTop=0
   }
 }
 return {select,part:()=>part,resume:view=>select(view.name,view.part,view.entire),root,mount,supported,dot,sample,summary,open,resolve,start,sync,revealTarget,auto,click,change,preview}
})()

// Inline specialized chart controls.
// An element pick and its navigator entry use the same inspector. Rebuild
// only on a change of element type, never for the renderer's option echoes.
const family=(()=>{
 const root=div('fd','bf-family')
 root.hidden=true
 const find=s=>el(s,root), many=s=>all(s,root)
 const definitions={
   freqplotbuilder:['slices','sliceText','pareto','percent'],
   rmplotbuilder:['connectors'],
   xyplotbuilder:['tiles','xyLabels','ellipse','contours','rug','marginal','xyOut','xyStats'],
   distplotbuilder:['histogram','density','normal','distRug','ecdf','qq','reference','qqBand'],
   corrplotbuilder:['cells','numbers','variables','scale'],
   likertplotbuilder:['segments','surveyValues','surveyItems','surveyLegend','surveyAxis','surveyGrid','zero','means','topBox']
 }
 const type=()=>read('graphType')
 let groupHint=null,part='',partType='',target='',advanced='',layout='',key='',members=[],scope='',textID='',styleStore=''
 const bindings=new Map(),widths=new Map()
 const orderKeys={slices:'groupOrder',cells:'corrVarOrder',segments:'likertItemOrder',means:'likertItemOrder',histogram:'groupOrder',density:'groupOrder',ecdf:'groupOrder',qq:'groupOrder'}
 const styles={solid:'Solid',dashed:'Dashed',longdash:'Long dash',dotted:'Dotted'}
 const shapes={circle:'Circle',square:'Square',triangle:'Triangle',diamond:'Diamond',circleOpen:'Open circle',squareOpen:'Open square',triangleOpen:'Open triangle',diamondOpen:'Open diamond'}
 const significance={'0.9':'90%','0.95':'95%','0.99':'99%'}
 const presets=[['#b2182b','#2166ac','Red and blue'],['#e66101','#7b3294','Orange and purple'],['#8c510a','#01665e','Brown and teal'],['#d73027','#1a9850','Red and green']]
 const visible=k=>!list('hiddenElements').includes(k)
 const hidden=(k,show)=>({hiddenElements:list('hiddenElements').filter(x=>x!==k).concat(show?[]:[k])})
 const head=(title,body,side='')=>'<section><h3>'+title+side+'</h3><div class="bf-card">'+body+'</div></section>'
 const card=body=>'<section class="bf-card">'+body+'</section>'
 const line=body=>'<div class="bf-line">'+body+'</div>'
 const note=s=>'<p class="fd-note">'+s+'</p>'
 const when=(k,body)=>'<div data-fd-if="'+k+'">'+body+'</div>'
 const reset=(k,name='Auto',label=name)=>button('fd-reset-'+k,name,label,'bf-link')
 const drawer=(k,title,body,glyph='space')=>'<button class="bf-disclose" type="button" data-act="fd-fold" aria-expanded="false" aria-controls="fd-'+k+'">'+icon(glyph)+'<span>'+title+'</span><small></small>'+icon('down')+'</button>'+
   '<div class="bf-details" id="fd-'+k+'" hidden>'+body+'</div>'
 const related=(k,name,switchKey)=>line('<button type="button" class="bf-link fd-related" data-fd-next="'+k+'">'+name+icon('down')+'</button>'+(switchKey?check(switchKey,'Show '+name.toLowerCase()):''))
 function bind(k,spec={}){
   bindings.set(k,{...bindings.get(k),...spec})
   return 'fd-'+k
 }
 function range(k,label,lo,hi,step,unit='',max=hi){
   return field(bind(k,{number:true,unit}),label,lo,hi,step,unit,max)
 }
 const opacity=k=>range(k,'Opacity',0,100,1,'%')
 const check=(k,label)=>'<input type="checkbox" role="switch" data-bf="'+bind(k)+'" aria-label="'+label+'"'+(k==='reverse'?' data-field="tx-lk-reverse"':'')+'>'
 const toggle=(k,label)=>'<label class="bf-line"><span>'+label+'</span>'+check(k,label)+'</label>'
 const ink=(k,label,fallback='',canReset=true)=>'<div class="bf-inline"><span>'+label+'</span>'+
   (canReset?reset(k,'Auto','Restore automatic '+label.toLowerCase()):'')+swatch(bind(k,{color:true,fallback}),label+' color')+'</div>'
 const select=(k,label,options,number=false,art='')=>line('<span>'+label+'</span><select aria-label="'+label+'" data-bf="'+bind(k,{number,art})+'"'+(art?' hidden':'')+'>'+
   Object.entries(options).map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select>')
 const valueInput=(k,label,min,max,step,placeholder='Auto')=>line('<span>'+label+'</span><input aria-label="'+label+'" type="number" data-bf="'+bind(k,{number:true})+'" min="'+min+'" max="'+max+'" step="'+step+'" placeholder="'+placeholder+'">')
 const style=k=>select(k,'Style',styles,false,'style')
 const shape=k=>select(k,'Shape',shapes,false,'shape')
 const colorBar=()=>'<div class="bf-palette"><button data-act="custom" data-paint="'+bind('fill',{color:true})+'" type="button" aria-label="Custom fill color" aria-expanded="false" aria-controls="fd-custom"><i></i>'+icon('down')+'</button><div class="bf-colors"></div></div><div id="fd-custom" hidden></div>'
 const border=(prefix,max=6,label='Border',plain=false)=>{
   const k=prefix+'Width'
   return card('<label class="bf-line">'+icon('border')+'<strong>'+label+'</strong>'+check('border','Show '+label.toLowerCase())+'</label>'+
     when('border',(plain?'':style(prefix+'Style'))+range(k,'Width',0,max,.25,'px')+
       ink(prefix+'Color','Color',['qqPointOutline','barBorder'].includes(prefix)?'#000000':'#ffffff')+(plain?'':opacity(prefix+'Opacity'))))
 }
 const arrangement=body=>head('Chart arrangement',body,'<small>Entire chart</small>')
 const order=()=>drawer('order','Order',(orderKeys[part]==='likertItemOrder'?select('likertSort','Sort by',{original:'Original order',desc:'Highest net agreement',asc:'Lowest net agreement',meandesc:'Highest mean first',meanasc:'Lowest mean first',custom:'Custom order'}):'')+
    '<div class="fd-order"></div>'+line(reset('order','Reset order')),'order')
 const fillHeading=()=>reset('fill','Reset color','Restore the inherited fill color')
 function patternedFill(opacityKey){
   return head('Fill',colorBar()+
     select('barPattern','Pattern',Object.fromEntries(patternNames.map((p,i)=>[p,patternLabels[i]])),false,'pattern')+
     when('pattern',range('barPatternDensity','Density',.25,4,.05,'×',20)+range('barPatternAngle','Angle',0,180,1,'°')+
       range('barPatternThickness','Weight',.25,4,.05,'×',20)+ink('barPatternColor','Ink'))+opacity(opacityKey),fillHeading())
 }
 // Controls shared by the remaining analysis families. The renderer stores
// group overrides for scatter overlays separately from point overrides.
const overlays={ellipse:'xyEllipse',contours:'xyDensity2D',rug:'xyRug',marginal:'xyMarginal'}
const switches={
 connectSubjects:'subjectConnectors',showBarOutliers:'barOutliers',
 xyShowEllipse:'xyEllipse',xyShowDensity2D:'xyDensity2D',xyShowStats:'xyStats',xyShowOutliers:'xyOutliers'
}
const modes={pieLabels:'pieSliceLabel',xyRug:'xyRug',xyMarginal:'xyMarginal',chartGrid:'grid'}
const conditions={
 gridOn:()=>value('chartGrid')!=='none',rugOn:()=>value('xyRug')!=='none',
 hist:()=>value('xyMarginal')==='histogram',marginalOn:()=>value('xyMarginal')!=='none',single:()=>read('xyBinPalette')==='single',
 custom:()=>read('xyBinPalette')==='custom',iqr:()=>read('barOutlierMethod')!=='sd',
 sd:()=>read('barOutlierMethod')==='sd',background:()=>read('facetStripBackground')==='fill',
 shaded:()=>read('facetShading')==='alternate'
}
const paretoDefaults={
 paretoAxisThickness:['yAxisThickness',1.5],paretoAxisStyle:['yAxisStyle','solid'],
 paretoAxisColor:['yAxisColor','#222222'],paretoTickThickness:['yTickThickness',1],
 paretoTickColor:['yTickColor',null],paretoTickLength:['yTickLength',6],paretoTickDirection:['yTickDirection','out']
}
const offsets=()=>({xyStatsOffsetX:0,xyStatsOffsetY:0})
const matchedColor=k=>k==='connectSubjectsColor'||overlays[part]&&k===overlays[part]+'Color'
function overlayField(k){
 const prefix=overlays[part]
 if(!prefix||!k.startsWith(prefix))return ''
 const suffix=k.slice(prefix.length)
 return ['Color','Width','Style','Fill','Length','Opacity'].includes(suffix)?suffix[0].toLowerCase()+suffix.slice(1):''
}
function overlayStyles(){
 try{
   const record=JSON.parse(read(overlays[part]+'GroupStyles')||'{}')
   if(record&&typeof record==='object'&&!Array.isArray(record))return record
 }catch{}
 return {}
}
function override(k,name){
 if(!scope||!overlayField(k))return
 const rows=overlayStyles()
 if(Object.hasOwn(rows,name))return rows[name]?.[overlayField(k)]
}
function elementValue(k,name){
 if(k==='xyMarginalBins'&&!(read(k)>1))return 30
 if(k==='pieHole'&&!(read(k)>=0))return type()==='donut' ? .55 : 0
 if(k==='pointLabels')return visible('xyPointLabels')
 if(k==='connectSubjects'&&!points.showing())return false
 if(switches[k])return !!read(k)&&visible(switches[k])
 if(modes[k]&&!visible(modes[k]))return 'none'
 if(k==='paretoTickLabelSize'&&!(read(k)>0))return widget().textStyle('yTickLabel').fontSize||11
 if(k==='paretoTickLabelColor'&&!read(k))return widget().textStyle('yTickLabel').color||'#222222'
 if(paretoDefaults[k]&&!has(read(k))){
   const [field,fallback]=paretoDefaults[k]
   return has(read(field))?read(field):fallback||read('yAxisColor')||'#222222'
 }
 if(k==='paretoMarkerColor'&&!read(k))return value('paretoLineColor')
 const v=override(k,name)
 if(has(v))return v
 if(matchedColor(k)&&read(k+'Match')!==false)return widget().color(name)||read(k)
}
function elementPatch(k,v){
 if(k==='pointLabels')return hidden('xyPointLabels',v)
 if(k==='connectSubjects'&&v){
   const ids=['dataPoints','subjectConnectors']
   return {connectSubjects:true,showDataPoints:true,hiddenElements:list('hiddenElements').filter(x=>!ids.includes(x)),
     ...(read('pointScatter')==='none'?{pointScatter:'jitter'}:{})}
 }
 if(switches[k]){
   const data={...hidden(switches[k],true),[k]:v}
   const exclusions=k==='xyShowEllipse'?'xyHiddenEllipseGroups':k==='xyShowDensity2D'?'xyHiddenDensity2DGroups':''
   if(v&&exclusions&&members.length&&members.every(n=>list(exclusions).includes(n)))data[exclusions]=[]
   return data
 }
 if(modes[k])return {...hidden(modes[k],true),[k]:v}
 if(k==='xyStatsPosition')return {[k]:v,...offsets()}
 const field=overlayField(k)
 if(!field&&!matchedColor(k))return
 const data=matchedColor(k)?{[k+'Match']:!v,...(v?{[k]:v}:{})}:{[k]:v}
 if(!scope||!field)return data
 const rows=overlayStyles(),store=overlays[part]+'GroupStyles'
 if(!scopeAll&&v!==''){
   const row=Object.hasOwn(rows,key)?rows[key]:{}
   return {[store]:JSON.stringify({...rows,[key]:{...row,[field]:v}})}
 }
 // Revert only the selected property. In particular keep style and
 // opacity intact when a user switches back to the chart colors.
 for(const name of Object.keys(rows)){
   if(!scopeAll&&name!==key)continue
   if(!rows[name]||typeof rows[name]!=='object')continue
   delete rows[name][field]
   if(!Object.keys(rows[name]).length)delete rows[name]
 }
 return {...(scopeAll?data:{}),[store]:JSON.stringify(rows)}
}

const entire='<small>Entire chart</small>'
const axesChoice={both:'Both axes',x:'X only',y:'Y only'}
function lineLook(prefix,fallback='',thickness='Width'){
 return ink(prefix+'Color','Color',fallback)+style(prefix+'Style')+range(prefix+thickness,'Width',.25,8,.25,'px')
}
function statsPosition(){
 return head('Appearance',select('xyStatsPosition','Position',{topleft:'Top left',topright:'Top right',bottomleft:'Bottom left',bottomright:'Bottom right'})+
   range('xyStatsFontSize','Text size',7,28,1,'px')+toggle('xyStatsPlate','Background')+line(reset('platePos','Reset position')))
}
function frequencies(){
 switch(part){
   case 'slices':return patternedFill('barOpacity')+border('sliceBorder',10)+card(related('sliceText','Slice labels'))+
     arrangement(range('pieHole','Hole',0,90,1,'%')+range('pieStartAngle','Rotation',0,360,1,'°')+order())
   case 'sliceText':return head('Slice labels',select('pieLabels','Show',{none:'None',percent:'Percentage',value:'Count',both:'Both'}))+textPanel()
   case 'pareto':return head('Line',lineLook('paretoLine','#555555')+opacity('paretoLineOpacity'))+
     head('Markers',toggle('paretoShowMarkers','Show markers')+when('paretoShowMarkers',
       shape('paretoMarkerShape')+ink('paretoMarkerColor','Color')+range('paretoMarkerSize','Size',1,24,.5,'px')+
       opacity('paretoMarkerOpacity')+drawer('marker','Outline',ink('paretoMarkerOutlineColor','Color','#ffffff')+
         range('paretoMarkerOutlineWidth','Width',0,6,.25,'px'),'border')))+card(related('percent','Percentage axis'))
   case 'percent':return head('Axis line',lineLook('paretoAxis','#222222','Thickness'),reset('paretoAxis','Reset axis'))+
     head('Tick marks',range('paretoTickStep','Interval',1,100,1)+
       select('paretoTickDirection','Direction',{out:'Outside',in:'Inside',both:'Both'})+
       range('paretoTickLength','Length',0,20,1,'px')+range('paretoTickThickness','Width',0,6,.25,'px')+
       ink('paretoTickColor','Color'))+head('Labels',ink('paretoTickLabelColor','Color')+range('paretoTickLabelSize','Size',6,32,.5,'px'))
 }
}
function heatmap(){
 return head('Tiles',select('xyBinPalette','Palette',{single:'One color',viridis:'Viridis',magma:'Magma',inferno:'Inferno',plasma:'Plasma',
     cividis:'Cividis',heat:'Heat',blues:'Blues',greens:'Greens',reds:'Reds',greys:'Grays',custom:'Custom'})+
   when('single',ink('xyBinColor','Color','#1f77b4',false))+
   when('custom',ink('xyBinCustomLow','Low','#ffffff',false)+ink('xyBinCustomMid','Middle','#76b7e8',false)+ink('xyBinCustomHigh','High','#1f77b4',false))+
   opacity('xyBinMaxOpacity')+range('xyBinCount','Bins',2,100,1,'',200)+toggle('xyBinShowPoints','Show points'))+
   head('Color scale',toggle('xyBinLegendShow','Show scale')+when('xyBinLegendShow',
     line('<span>Title</span><input type="text" aria-label="Scale title" data-bf="'+bind('xyBinLegendTitle')+'">')+
     select('xyBinLegendOrient','Orientation',{vertical:'Vertical',horizontal:'Horizontal'})+
     range('xyBinLegendScale','Size',.4,3,.1,'×')+range('xyBinLegendTicks','Ticks',2,8,1)+
     ink('xyBinLegendColor','Text','#666666')+line(reset('tilePos','Reset position'))))
}
function overlayPanel(){
 const base=overlays[part]
 const color=ink(base+'Color','Color')
 const width=part==='marginal'?'':range(base+'Width','Width',.25,8,.25,'px')
 const alpha=part==='ellipse'?'':opacity(base+'Opacity')
 switch(part){
   case 'ellipse':return head('Data ellipses',toggle('xyShowEllipse','Show ellipses')+
     when('xyShowEllipse',select('xyEllipseLevel','Level',significance,true)),entire)+
     when('xyShowEllipse',head('Appearance',color+style('xyEllipseStyle')+width+toggle('xyEllipseFill','Fill')+
       when('xyEllipseFill',range('xyEllipseOpacity','Fill opacity',0,100,1,'%'))))
   case 'contours':return head('Density contours',toggle('xyShowDensity2D','Show contours')+
     when('xyShowDensity2D',range('xyDensity2DLevels','Levels',1,20,1)),entire)+
     when('xyShowDensity2D',head('Appearance',color+width+alpha+toggle('xyDensity2DFill','Shade contours')))
   case 'rug':return head('Rug marks',select('xyRug','Show',{none:'None',...axesChoice}),entire)+
     when('rugOn',head('Appearance',color+range('xyRugLength','Length',1,24,1,'px')+width+alpha))+card(related('marginal','Marginal plots'))
   case 'marginal':return head('Marginal plots',select('xyMarginal','Show',{none:'None',histogram:'Histogram',density:'Density'})+
     when('marginalOn',select('xyMarginalAxes','Position',axesChoice)+when('hist',range('xyMarginalBins','Target bins',2,100,1,'',200))+range('xyMarginalSize','Size',10,120,1,'px')),entire)+
     when('marginalOn',head('Appearance',color+alpha))+card(related('rug','Rug marks'))
 }
}
function outliers(xy){
 const prefix=xy?'xyOutlier':'barOutlier',show=xy?'xyShowOutliers':'showBarOutliers'
 return card(toggle(show,'Show outliers'))+when(show,head('Detection',xy?
   range('xyOutlierThreshold','Threshold',.5,6,.1,'',12)+note('Flag points whose standardized residual is at least this far from zero.'):
   select('barOutlierMethod','Rule',{iqr:'Interquartile range',sd:'Standard deviation'})+
   when('iqr',range('barOutlierIqrK','IQR multiple',.1,5,.1,'',20))+when('sd',range('barOutlierSdK','SD multiple',.1,6,.1,'',20)))+
   head('Highlight',ink(prefix+'Color','Color','#d62728',false)+(xy?'':style('barOutlierStyle'))+
     range(prefix+'Width','Width',.25,6,.25,'px')+range(prefix+'Size','Size',.5,3,.1,'×')+toggle(prefix+'Label','Show labels'))+
     note('Highlighting outliers keeps every observation in the analysis.'))
}
function extraPanel(){
 if(overlays[part])return overlayPanel()
 if(definitions.freqplotbuilder.includes(part))return frequencies()
 switch(part){
   case 'connectors':return card(toggle('connectSubjects','Show subject lines'))+
     note('Each line connects one participant’s points across measurements. Turning lines on also shows the points.')+
     when('connectSubjects',head('Line',lineLook('connectSubjects')+opacity('connectSubjectsOpacity')))
   case 'tiles':return heatmap()
   case 'xyLabels':return card(toggle('pointLabels','Show point labels'))+textPanel()
   case 'xyOut':case 'flags':return outliers(part==='xyOut')
   case 'xyStats':return card(toggle('xyShowStats','Show statistics'))+when('xyShowStats',
     head('Statistics',select('xyStatsCorrType','Method',{pearson:'Pearson',spearman:'Spearman'})+
     toggle('xyStatsShowR','Correlation')+toggle('xyStatsShowR2','R²')+toggle('xyStatsShowP','p-value')+
     toggle('xyStatsShowN','Sample size')+toggle('xyStatsShowEqn','Equation')+range('xyStatsDecimals','Decimals',1,6,1))+
     statsPosition())
   case 'grid':return card(select('chartGrid','Gridlines',{none:'None',horizontal:'Horizontal',vertical:'Vertical',both:'Both'}))+
     when('gridOn',head('Major lines',lineLook('chartGridMajor','#d0d0d0','Thickness'))+
       head('Minor lines',toggle('chartGridMinorEnabled','Show minor lines')+when('chartGridMinorEnabled',lineLook('chartGridMinor','#ececec','Thickness')))+
       arrangement(select('chartGridLayer','Position',{behind:'Behind data',front:'In front of data'})))
   case 'accent':return accentLine()
   case 'facets':return head('Panel titles',toggle('facetStripShow','Show titles')+when('facetStripShow',
     select('facetStripPosition','Position',{top:'Top',bottom:'Bottom'})+range('facetStripRotation','Rotation',-90,90,1,'°')+
     select('facetStripBackground','Background',{none:'None',fill:'Color'})+
     when('background',ink('facetStripBackgroundColor','Color','#eeeeee',false)+opacity('facetStripBackgroundOpacity'))+
     related('accent','Accent line','facetStripUnderline')))+head('Panels',range('facetGap','Spacing',0,100,1,'px',200)+toggle('facetBorder','Border')+
     when('facetBorder',ink('facetBorderColor','Color','#dddddd',false)+range('facetBorderWidth','Width',.25,6,.25,'px'))+
     select('facetShading','Shading',{none:'None',alternate:'Alternate'})+
     when('shaded',ink('facetShadingColor','Shade','#f0f0f0',false)+opacity('facetShadingOpacity')),entire)
 }
}
function accentLine(){
 return card(toggle('facetStripUnderline','Show accent line'))+
   when('facetStripUnderline',head('Line',lineLook('facetStripUnderline','#888888')+range('facetStripUnderlineLength','Length',0,100,1)))
}

 function histogram(){
   return patternedFill('histOpacity')+
     border('histOutline',10)+card(range('barCornerRadius','Corners',0,50,1,'%'))+
     head('Bins and display',line('<span>Bins</span><small data-fd-auto></small>'+reset('histBins','Auto','Choose bins from the data'))+
       range('histBins','Number',1,100,1,'',500)+select('histStat','Height',{count:'Count',density:'Density',proportion:'Proportion'})+
       (grouped()?select('histPosition','Position',{overlay:'Overlay',stack:'Stack',dodge:'Side by side'})+order():''),
       '<small>Entire chart</small>')+
     note('Changing the bins regroups the observations. It leaves the original values intact.')+
     card((type()==='histdensity'?related('density','Density curve'):'')+related('normal','Normal curve','distNormalCurve')+related('distRug','Rug marks','distRug'))
 }
 function curves(){
   const drawLine=(k,min=0,max=10)=>ink(k+'Color','Color')+style(k+'Style')+range(k+'Width','Width',min,max,.25,'px')+opacity(k+'Opacity')
   switch(part){
     case 'density':return head('Line',drawLine('densLine'))+
       head('Fill',toggle('densFill','Shade under curve')+when('densFill',colorBar()+opacity('densOpacity')),fillHeading())+
       arrangement(drawer('smoothing','Smoothing',range('densBandwidthAdjust','Bandwidth',.1,5,.05,'×')+select('densKernel','Kernel',{gaussian:'Gaussian',epanechnikov:'Epanechnikov',rectangular:'Rectangular'})+line(reset('smoothing','Reset smoothing'))+note('Higher bandwidth smooths out small peaks.'))+(grouped()?order():''))+
       card(related('normal','Normal curve','distNormalCurve')+related('distRug','Rug marks','distRug'))
     case 'ecdf':return head('Line',ink('fill','Color')+style('ecdfLineStyle')+range('ecdfLineWidth','Width',.25,10,.25,'px')+opacity('ecdfLineOpacity'))+
       arrangement(select('ecdfStep','Step',{hv:'Flat, then rise',vh:'Rise, then flat'})+toggle('ecdfComplement','Show fraction above')+toggle('ecdfPad','Extend to plot edges')+(grouped()?order():''))+
       card(related('distRug','Rug marks','distRug'))
     case 'normal':return head('Line',toggle('distNormalCurve','Show normal curve')+when('distNormalCurve',drawLine('distNormal',0,8)))
     case 'distRug':return head('Marks',toggle('distRug','Show rug marks')+when('distRug',ink('distRugColor','Color')+range('distRugLength','Length',1,30,.5,'px',40)+range('distRugWidth','Width',0,5,.25,'px')+opacity('distRugOpacity')))
     case 'qq':return head('Appearance',shape('qqPointShape')+ink('fill','Color')+range('qqPointSize','Size',1,20,.5,'px')+opacity('qqPointOpacity'))+
       border('qqPointOutline',10,'Outline',true)+card(related('reference','Reference line','qqShowLine')+related('qqBand','Confidence band','qqBand'))+(grouped()?arrangement(order()):'')
     case 'reference':return head('Line',toggle('qqShowLine','Show reference line')+when('qqShowLine',drawLine('qqLine')))+card(related('qqBand','Confidence band','qqBand'))
     case 'qqBand':return head('Band',toggle('qqBand','Show confidence band')+when('qqBand',select('qqBandLevel','Confidence',significance,true)+ink('qqBandColor','Color')+opacity('qqBandOpacity')))+note('Each interval shows where that point could fall under a normal distribution.')
   }
 }
 function scaleColors(){
   return ink('corrNegColor','Negative (−1)','#b2182b')+
     '<div class="fd-gradient" aria-hidden="true"></div>'+ink('corrPosColor','Positive (+1)','#2166ac')+
     drawer('presets','Color pairs','<div class="fd-presets">'+presets.map(([lo,hi,name],i)=>
       '<button type="button" aria-label="'+name+'" title="'+name+'" data-act="fd-preset" data-index="'+i+'" style="background:linear-gradient(90deg,'+lo+',white,'+hi+')"></button>').join('')+'</div>','drop')
 }
 function coefficients(){
   return (type()==='corrnumbers'?'':toggle('corrShowValues',type()==='corrmixed'?'Values on circles':'Show values'))+
     select('corrValueContent','Show',{r:'Coefficient',rp:'Coefficient and p',p:'p only'})+
     select('corrDecimals','Decimals',{1:'1',2:'2',3:'3'},true)+toggle('corrSigStars','Significance stars')
 }
 function matrix(){
   if(part==='scale')return head('Colors',scaleColors(),reset('scale','Reset colors'))+
     head('Color scale',toggle('corrLegendShow','Show scale')+when('corrLegendShow',
       line('<span>Title</span><input type="text" aria-label="Scale title" data-bf="'+bind('corrLegendTitle')+'" placeholder="Automatic">')+
       select('corrLegendOrient','Orientation',{vertical:'Vertical',horizontal:'Horizontal'})+
       range('corrLegendScale','Size',.4,3,.1,'×')+range('corrLegendBarWidth','Width',6,48,1,'px')+
       range('corrLegendTicks','Ticks',2,8,1)+ink('corrLegendColor','Text','#666666')+line(reset('scalePos','Reset position'))))
   const heat=type()==='corrheatmap',numbers=type()==='corrnumbers'
   return when('hasScale',head('Colors',scaleColors(),reset('scale','Reset colors')))+
     head('Cells',(heat?range('corrCellGap','Gap',0,10,.5,'px')+range('corrCellCorner','Corners',0,12,.5,'px'):
        (numbers?'':range('corrCircleScale','Size',40,100,1,'%'))+toggle('corrNumberGrid','Gridlines')+toggle('corrColorNumbers','Color numbers by value'))+
        (numbers?'':opacity('corrCellOpacity')))+(numbers?'':border('corrCellBorder',6,'Border',true))+
     head('Values',coefficients()+
       related('numbers','Coefficient text')+when('hasScale',related('scale','Color scale','corrLegendShow')))+
     arrangement((type()==='corrmixed'?note('Mixed matrices use both halves, with circles above and numbers below.'):select('corrTriangle','Matrix',{full:'Full',lower:'Lower half',upper:'Upper half'}))+
       select('corrDiagonal','Diagonal',{one:'Show 1s',blank:'Blank'})+order())+
     head('Analysis',drawer('tests','Method and significance',
       note('These choices affect the reported results across the matrix.')+
       select('corrMethod','Method',{pearson:'Pearson',spearman:'Spearman',kendall:'Kendall τ-b'})+
       valueInput('corrSigLevel','Alpha',.0001,.5,.0001)+select('corrPAdjust','Adjust p',{none:'None',bonferroni:'Bonferroni',holm:'Holm',fdrBH:'FDR'})+
       select('corrSigTreat','If p ≥ α',{none:'Show',fade:'Fade',blank:'Blank',cross:'Cross out'})))
 }
 function surveyLabels(){
   return toggle('likertShowValues','Show labels')+when('likertShowValues',
     select('likertValueContent','Content',{percent:'Percent',count:'Count'})+
     when('percent',select('likertValueDecimals','Decimals',{0:'0',1:'1',2:'2'},true)))
 }
 const topBox=()=>select('top','Top box',{off:'Off',agree:'% agree',disagree:'% disagree',both:'Both'})
 function survey(){
   if(part==='segments'){
     const n=list('likertLevels').length,boundaries={'-1':'Automatic'}
     for(let i=1;i<n;i++)boundaries[i]=i+' left, '+(n-i)+' right'
     return head('Fill',colorBar()+opacity('barOpacity'),fillHeading())+border('barBorder')+
       head('Value labels',surveyLabels()+when('likertShowValues',related('surveyValues','Label text'))+topBox()+when('likertShowTopBox',related('topBox','Top box text')))+
       arrangement(range('barCornerRadius','Corners',0,50,1,'%')+range('likertRowGap','Row gap',0,70,1,'%')+
         (type()==='likertdiverging'?select('likertCenterBoundary','Center',boundaries,true):'')+order())+
       card(related('surveyLegend','Legend','likertLegendShow')+related('surveyItems','Item labels'))
   }
   if(part==='surveyLegend')return head('Legend',toggle('likertLegendShow','Show legend')+
     when('likertLegendShow',select('likertLegendOrient','Orientation',{horizontal:'Horizontal',vertical:'Vertical'})+
     range('likertLegendSwatchSize','Swatches',6,28,1,'px')+range('likertLegendFontSize','Text size',7,22,1,'px')+
     ink('likertLegendTextColor','Text','#444444')+line(reset('legendPos','Reset position'))))
   if(part==='means')return head('Markers',shape('likertDotShape')+ink('likertDotColor','Color')+range('likertDotSize','Size',1,20,.5,'px'))+
     border('likertDotOutline',4,'Outline',true)+
     head('Error bars',select('likertMeanErrorType','Show',{ci:'Confidence interval',se:'Standard error',sd:'Standard deviation',none:'None'})+
       when('ci',select('likertCiLevel','Confidence',significance,true))+
       when('interval',ink('likertCiColor','Color')+style('likertCiStyle')+range('likertCiWidth','Width',.5,8,.25,'px')))+
     arrangement(range('likertRowGap','Row gap',0,70,1,'%')+order())
   const k={zero:'likertZeroLine',surveyGrid:'likertGrid',surveyAxis:'likertXAxis'}[part]
   return head('Line',ink(k+'Color','Color',{zero:'#8a8a8a',surveyGrid:'#ededed',surveyAxis:'#999999'}[part])+style(k+'Style')+range(k+'Width','Width',0,6,.25,'px'))+
     (part==='surveyAxis'?head('Scale',(type()==='likertdiverging'?
       valueInput('likertXMin','Minimum',-100,100,1)+valueInput('likertXMax','Maximum',-100,100,1):'')+
       valueInput('likertXInterval','Interval',.01,200,.01)+line(reset('range','Reset range'))):'')
 }
 function textPanel(){
   const editable=!!styleStore
   const label=part==='variables'?'Variable':'Item'
   return (editable?when('individual',head(label+' label','<textarea rows="2" aria-label="'+label+' label" data-bf="'+bind('label')+'"></textarea>',reset('label','Reset label'))):'')+
     (part==='numbers'?head('Values',coefficients()):part==='surveyValues'?head('Value labels',surveyLabels()):part==='topBox'?head('Summary',topBox()):'')+
     head('Text','<div class="bf-inline">'+button('fd-bold','<b>B</b>','Bold','ax-type')+(!editable?button('fd-italic','<i>I</i>','Italic','ax-type'):'')+
       '<span class="fd-space"></span>'+reset('fontColor','Auto','Automatic text color')+swatch(bind('fontColor',{color:true}),'Text color')+'</div>'+
       range('fontSize','Size',4,48,.25,'pt',200),reset('text','Reset style'))+
     (part==='surveyItems'?when('individual',head('Scoring',toggle('reverse','Reverse-score this item')+note('Reversing this item changes survey scores. The original responses stay in Data.'))):'')
 }

 // Style tables are keyed by the renderer's original series names. A bulk
 // change clears just the matching override. It leaves other fields alone.
 const tables={
   histOpacity:['groupOpacities','opacity'],barOpacity:['groupOpacities','opacity'],
   ecdfLineOpacity:['groupOpacities','opacity'],ecdfLineStyle:['groupBorders','style'],ecdfLineWidth:['groupBorders','width'],
   barCornerRadius:['groupCornerRadii','cornerRadius'],densOpacity:['densGroupStyles','fillOpacity'],
   qqBandOpacity:['groupQQStyles','bandOpacity'],qqBandColor:['groupQQStyles','bandColor']
 }
 for(const [prefix,table,stem,props] of [
   ['sliceBorder','groupBorders','','Color Width Opacity Style'],
   ['histOutline','groupBorders','','Color Width Opacity Style'],['barBorder','groupBorders','','Color Width Opacity Style'],
   ['distNormal','distNormalGroupStyles','','Color Width Opacity Style'],['densLine','densGroupStyles','line','Color Width Opacity Style'],
   ['qqPoint','groupQQStyles','','Shape Size Opacity OutlineWidth OutlineColor'],['qqLine','groupQQStyles','line','Color Width Opacity Style']
 ])for(const prop of props.split(' '))tables[prefix+prop]=[table,stem?stem+prop:prop[0].toLowerCase()+prop.slice(1)]
 const pattern={barPattern:'pattern',barPatternDensity:'density',barPatternColor:'patternColor',barPatternThickness:'thickness',barPatternAngle:'angle'}
 const table=k=>part==='segments'&&k==='barCornerRadius'?null:pattern[k]?['groupPatterns',pattern[k]]:tables[k]
 const has=v=>v!==undefined&&v!==null&&v!==''&&v!==-1
 const selectedRows=()=>scopeAll&&members.length?members:[key]
 function rowPatch(store,name,changes){
   const rows=list(store).filter(r=>r.original!==name)
   const item={original:name,...row(store,name),...changes}
   for(const k of Object.keys(changes))if(changes[k]==null)delete item[k]
   if(Object.keys(item).length>1)rows.push(item)
   return {[store]:rows}
 }
 function removeField(store,prop){
   return list(store).map(item=>{const copy={...item};delete copy[prop];return copy}).filter(item=>Object.keys(item).length>1)
 }
 function fillOf(name){
   if(part==='segments'){
     const mark=manyMarks('likert-seg').find(n=>n.dataset.level===name)
     return row('groupColors',name).color||mark?.getAttribute('fill')||'#9d9d9d'
   }
   return row('groupColors',name).color||widget().color(name)||'#31639b'
 }
 function scoped(k,name){
   const spec=scope&&table(k)
   if(spec){
     const v=row(spec[0],name)[spec[1]]
     if(has(v))return v
   }
   if(k==='barPattern')return read(k)||'none'
   return read(k)
 }
 function raw(k,name){
   const extra=elementValue(k,name)
   if(extra!==undefined)return extra
   if(k==='fill')return part==='ecdf'&&read('ecdfLineColor')||fillOf(name)
   if(k==='border')return scoped(borderWidth(),name)>0
   if(k==='top')return read('likertShowTopBox')?read('likertTopBoxMode'):'off'
   if(k==='histBins')return read(k)>0?read(k):window.__gb2_distBinsDrawn||manyMarks('dist-hist-bar').length||1
   if(k==='corrLegendBarWidth'&&!(read(k)>0))return Math.round(13*read('corrLegendScale'))
   if(k==='corrLegendShow')return visible('corrLegend')
   if(k==='distNormalCurve'||k==='distRug'||k==='qqBand')return read(k)&&visible(k==='distNormalCurve'?'distNormal':k)
   if(['likertXMin','likertXMax','likertXInterval'].includes(k)&&!read(k+'Override'))return ''
   if(k==='label')return row(styleStore+'Relabels',key).label||key
   if(k==='reverse')return list('likertReverseItems').includes(key)
   if(textID&&['fontSize','fontColor','bold','italic'].includes(k)){
     const item=styleStore&&!scopeAll?row(styleStore+'Styles',name):{}
     const base=widget().textStyle(textID)
     if(k==='fontSize')return rounded((item.size>0?item.size:base.baseFontSize??base.fontSize)*.75)
     if(k==='fontColor')return item.color||base.color||'#444444'
     return !!(item[k]||base[k])
   }
   const value=scoped(k,name)
   if(!bindings.get(k)?.color||value&&value!=='match')return value
   if(k==='barPatternColor')return widget().colorTools.inkForFill(fillOf(name))
   if(k==='qqBandColor'&&scoped('qqLineColor',name))return scoped('qqLineColor',name)
   if(k==='likertDotColor'||k==='likertCiColor')return manyMarks(k==='likertDotColor'?'likert-dot':'likert-ci')[0]?.getAttribute(k==='likertDotColor'?'fill':'stroke')||'#31639b'
   return bindings.get(k).fallback||fillOf(name)
 }
 function value(k){
   const first=raw(k,key)
   if(scope&&scopeAll&&(table(k)||overlayField(k)||['fill','border','fontSize','fontColor','bold'].includes(k))&&members.some(name=>raw(k,name)!==first))return 'mixed'
   return first
 }
 const borderWidth=()=>({slices:'sliceBorderWidth',histogram:'histOutlineWidth',segments:'barBorderWidth',cells:'corrCellBorderWidth',qq:'qqPointOutlineWidth',means:'likertDotOutlineWidth'})[part]
 const widthKey=()=>JSON.stringify([api.card()?.id,part,scopeAll?'':key])
 function textPatch(k,v){
   const prop=k==='fontColor'?'color':k
   const val=k==='fontSize'?v*4/3:v
   if(styleStore&&!scopeAll){
     const fields=k==='text'?{color:null,size:null,bold:null}:{[k==='fontSize'?'size':prop]:val||null}
     return rowPatch(styleStore+'Styles',key,fields)
   }
   const styles=list('textStyles'),current=styles.find(r=>r.id===textID)
   const patch={textStyles:styles.filter(r=>r.id!==textID)}
   if(k!=='text')patch.textStyles.push({...current,id:textID,[prop]:val})
   if(styleStore){
     const t=styleStore+'Styles'
     patch[t]=k==='text'?[]:removeField(t,k==='fontSize'?'size':prop)
   }
   return patch
 }
 function patch(k,v){
   const extra=elementPatch(k,v)
   if(extra)return extra
   if(k==='fill'){
     if(part==='density'&&v==='transparent')return {densFill:false}
     if(part!=='segments'&&!grouped())return {barColor:v,...(part==='ecdf'?{ecdfLineColor:''}:{})}
     const result=scopeAll?{groupColors:v?members.map(original=>({original,color:v})):[]}:rowPatch('groupColors',key,{color:v||null})
     if(part==='ecdf')result.ecdfLineColor=''
     return result
   }
   if(k==='border'){
     const current=value(borderWidth())
     if(!v&&current>0)widths.set(widthKey(),current)
     return patch(borderWidth(),v?widths.get(widthKey())||1:0)
   }
   if(k==='histBins')return {histBins:Math.round(v),histBinWidth:-1}
   if(k==='top')return v==='off'?{likertShowTopBox:false}:{likertShowTopBox:true,likertTopBoxMode:v}
   if(k==='reverse')return {likertReverseItems:list('likertReverseItems').filter(name=>name!==key).concat(v?[key]:[])}
   if(k==='label')return rowPatch(styleStore+'Relabels',key,{label:v.trim()&&v.trim()!==key?v.trim():null})
   if(['fontSize','fontColor','bold','italic','text'].includes(k))return textPatch(k,v)
   if(['likertXMin','likertXMax','likertXInterval'].includes(k))return v===''?{[k+'Override']:false}:{[k+'Override']:true,[k]:v}
   if(k==='corrValueContent'&&['corrcircles','corrheatmap'].includes(type()))return {[k]:v,corrShowValues:true}
   if(k==='corrLegendShow')return {...hidden('corrLegend',v),[k]:v}
   if(['qqBand','distRug','distNormalCurve'].includes(k))return {...hidden(k==='distNormalCurve'?'distNormal':k,true),[k]:v}
   const pair=scope&&table(k)
   if(!pair)return {[k]:v}
   const [store,field]=pair
   if(!scopeAll){
     // Pattern records resolve as a unit. Preserve inherited ink, angle
     // and density when defining a group's first override.
     const seed={}
     if(pattern[k])for(const [p,f] of Object.entries(pattern))seed[f]=scoped(p,key)
     return rowPatch(store,key,{...seed,[field]:k==='densLineColor'&&!v?'match':v})
   }
   const next={[k]:v}
   if(list(store).length)next[store]=k==='barPattern'?[]:removeField(store,field)
   return next
 }
 function auto(id){
   const k=id.slice(3)
   if(matchedColor(k))return read(k+'Match')!==false&&selectedRows().every(n=>!override(k,n))
   if(k==='fill')return part!=='segments'&&!grouped()?!read('barColor')&&!(part==='ecdf'&&read('ecdfLineColor')):
     selectedRows().every(n=>!row('groupColors',n).color)
   if(k==='fontColor')return !list('textStyles').find(r=>r.id===textID)?.color&&
     (!styleStore||selectedRows().every(n=>!row(styleStore+'Styles',n).color))
   return selectedRows().every(n=>!scoped(k,n)||scoped(k,n)==='match')
 }
 const manyMarks=role=>Array.from(doc.querySelectorAll('#psroot svg[data-role=gb2-chart-svg] [data-role="'+role+'"]'))
 function resolve(id,changed){
   if(changed||advanced!==id)advanced=''
   if(changed)widths.clear()
   const parts=definitions[api.card()?.module]||[]
   if(!id||advanced)return ''
   const k=elementPicker.activeKey('',id,true)
   return parts.includes(k)||['grid','facets','accent','flags'].includes(k)?k:''
 }
 function start(k,id){
   part=k;partType=type();target=id;root.dataset.section=k
   key=id.includes(':')?id.slice(id.indexOf(':')+1):''
   textID=({sliceText:'pieSliceLabel',xyLabels:'xyPointLabel',surveyItems:'likertItemLabel',variables:'corrVarLabel',surveyValues:'likertValueLabel',topBox:'likertTopBoxLabel',numbers:'corrValueLabel'})[part]||''
   styleStore=part==='surveyItems'?'likertItem':part==='variables'?'corrVar':''
   scope='';members=[]
   if(part==='segments'){scope='responses';members=list('likertLevels').map(String)}
   else if(styleStore){scope=part==='surveyItems'?'items':'variables';members=list(part==='surveyItems'?'likertItems':'corrVars').map(String)}
   else if(part==='slices'||grouped()&&overlays[part]){
     scope=part==='slices'?'slices':'groups'
     members=widget().order().groups.map(String)
     if(!target.includes(':')){
       const hint=part==='rug'?'__gb2_xyRugClickedGroup':'__gb2_xyMarginalClickedGroup'
       key=groupHint??window[hint]??''
       window[hint]=''
     }
     groupHint=null
   }
   else if(grouped()&&['histogram','density','normal','ecdf','qq','reference','qqBand'].includes(part)){
     scope='groups';members=widget().order().groups.map(String)
     if(part==='normal')key=window.__gb2_distNormalClickedGroup||''
     if(part==='qqBand')key=window.__gb2_qqBandClickedGroup||''
   }
   scopeAll=!scope||!key||!members.includes(key)
   if(scopeAll&&scope)key=members[0]||''
   if(!members.length)scope=''
   const sig=JSON.stringify([part,type(),scope,members,read('xyBin'),read('xyHasLabels')])
   if(layout===sig){
     for(const b of many('.bf-disclose'))navigation.fold(b,false,false)
     return
   }
   layout=sig
   bindings.clear()
   visuals.clearFamily()
   const body=extraPanel()||(textID?textPanel():part==='histogram'?histogram():definitions.distplotbuilder.includes(k)?curves():
     definitions.corrplotbuilder.includes(k)?matrix():survey())
   const scopeRow=scope&&members.length>1?'<div class="bf-scope"><span>Apply to</span><div class="bf-seg"><select aria-label="Choose '+scope+'" data-fd-scope></select>'+button('fd-all','All '+scope,'All '+scope)+'</div></div>':''
   root.innerHTML=scopeRow+body+button('fd-advanced','Advanced settings'+icon('down'),'Advanced settings','fd-more')
   find('.fd-more').dataset.fdNext='advanced'
   // The switch and calculation above affect the whole chart. Only the
   // appearance beneath them can be scoped to one group.
   if(overlays[part]&&scopeRow)find('section + [data-fd-if]').prepend(find('.bf-scope'))
   const chooser=find('[data-fd-scope]')
   if(chooser){
     const hint=new Option('One '+scope.slice(0,-1),'');hint.disabled=true;chooser.add(hint)
   }
   if(chooser)for(const name of members)chooser.add(new Option(part==='segments'?'Response '+name:styleStore?row(styleStore+'Relabels',name).label||name:name,name))
   for(const [k,spec] of bindings){
     if(!spec.art)continue
     const draw=spec.art==='style'?v=>v&&v!=='mixed'?visuals.stroke(v,1.8):'':spec.art==='shape'?points.sample:null
     visuals.picker('fd-'+k,find('select[data-bf="fd-'+k+'"]').getAttribute('aria-label'),draw)
   }
 }
 function visibleWhen(k){
   if(Object.hasOwn(conditions,k))return conditions[k]()
   if(k==='hasScale')return type()!=='corrnumbers'||read('corrColorNumbers')!==false
   if(k==='individual')return !scopeAll||members.length<=1
   if(k==='border')return value(k)===true
   if(k==='pattern')return !['none','mixed',''].includes(value('barPattern'))
   if(k==='percent')return read('likertValueContent')!=='count'
   if(k==='interval')return read('likertMeanErrorType')!=='none'
   if(k==='ci')return read('likertMeanErrorType')==='ci'
   return !!value(k)
 }
 function orderList(){
   const field=orderKeys[part]
   const source=field==='corrVarOrder'?list('corrVars'):field==='likertItemOrder'?list('likertItems'):members
   const full=list(field).filter(n=>source.includes(n))
   return full.concat(source.filter(n=>!full.includes(n)))
 }
 function syncOrder(){
   const box=find('.fd-order')
   if(!box)return
   const field=orderKeys[part],sort=read('likertSort')
   const custom=field!=='likertItemOrder'||!sort||['original','custom'].includes(sort)
   box.hidden=!custom
   const names=orderList()
   same(box.parentElement.previousElementSibling.querySelector('small'),names.length+' '+(field==='corrVarOrder'?'variables':field==='groupOrder'?scope:'items'))
   const labels=names.map(n=>row(field==='corrVarOrder'?'corrVarRelabels':field==='likertItemOrder'?'likertItemRelabels':'groupItemRelabels',n).label||n)
   const sig=JSON.stringify([names,labels])
   if(sig===box.dataset.order)return
   box.dataset.order=sig
   box.replaceChildren()
   labels.forEach((label,i)=>{
     const row=div('bf-move')
     const caption=doc.createElement('span')
     caption.textContent=caption.title=label
     row.append(caption)
     for(const d of [-1,1]){
       const b=doc.createElement('button')
       row.append(b)
       b.type='button';b.dataset.act='fd-move';b.dataset.index=i;b.dataset.step=d
       b.setAttribute('aria-label','Move '+label+(d>0?' down':' up'))
       b.innerHTML=icon(d>0?'down':'up')
       b.disabled=i+d<0||i+d>=names.length
     }
     box.append(row)
   })
 }

 function sync(force){
   widget().familyScope(scope?target:'',scopeAll)
   const chooser=find('[data-fd-scope]')
   if(chooser){
     if(styleStore)for(const opt of chooser.options)if(opt.value)same(opt,row(styleStore+'Relabels',opt.value).label||opt.value)
     chooser.value=scopeAll?'':key
     chooser.parentElement.classList.toggle('fd-entire',scopeAll)
     chooser.nextElementSibling.setAttribute('aria-pressed',String(scopeAll))
     chooser.title=scopeAll?'Choose one '+scope.slice(0,-1):key
   }
   for(const [k,spec] of bindings){
     let v=value(k)
     const varies=v==='mixed'
     if(spec.color){
       const chip=find('[data-paint="fd-'+k+'"]')
       chip.value=v||''
       if(k==='fill'&&chip.closest('.bf-palette'))colors.shortcuts(find('.bf-colors'),v,false,[v])
       const b=find('[data-act="fd-reset-'+k+'"]')
       if(b&&k!=='fill')b.setAttribute('aria-pressed',String(auto('fd-'+k)))
       continue
     }
     if(!varies&&spec.unit==='%')v=rounded(v*100)
     for(const input of many('[data-bf="fd-'+k+'"]')){
       if(input.type==='checkbox'){
         input.checked=v===true;input.indeterminate=varies
         continue
       }
       if(doc.activeElement===input&&!force&&input.type!=='range')continue
       if(input.tagName==='SELECT'){
         const hint=el('option[value=mixed]',input)
         if(varies&&!hint){const opt=new Option('Varies','mixed');opt.disabled=true;input.add(opt,0)}
         if(!varies&&hint)hint.remove()
       }
       input.classList.toggle('bf-varies',varies)
       if(input.type==='number'&&input.previousElementSibling==null&&input.closest('.bf-value'))input.placeholder=varies?'Varies':''
       const display=varies&&input.tagName!=='SELECT'?'':String(v??'')
       if(input.value!==display)input.value=display
       if(input.type==='range')setMeter(input)
     }
   }
   for(const b of many('[data-fd-if]'))b.hidden=!visibleWhen(b.dataset.fdIf)
   for(const prop of ['bold','italic']){
     const b=find('[data-act=fd-'+prop+']')
     if(b)b.setAttribute('aria-pressed',String(value(prop)))
   }
   if(part==='histogram'){
     const auto=!(read('histBins')>0)
     same(find('[data-fd-auto]'),auto?'Automatic': 'Custom')
     find('[data-act=fd-reset-histBins]').hidden=auto
   }
   if(bindings.has('barPattern')){
     const fill=value('fill'),pat=value('barPattern')
     visuals.patternOptions(fill,'fd-barPattern')
     const tile=find('.vs-pattern .vs-trigger i')
     tile.className=pat==='mixed'||fill==='mixed'?'bf-mixed':fill==='transparent'?'bf-clear':''
     tile.style.backgroundColor=fill==='mixed'?'':fill
     const svg=el('svg',tile)
     svg.style.display=visibleWhen('pattern')?'block':'none'
     if(visibleWhen('pattern')){
       const sample=widget().patternSample('fd-current',pat,fill==='mixed'?'#536e8b':fill)
       el('defs',svg).replaceChildren(sample)
       el('rect',svg).setAttribute('fill','url(#fd-current)')
     }
   }
   const gradient=find('.fd-gradient')
   if(gradient){
     gradient.style.background='linear-gradient(90deg,'+value('corrNegColor')+',white,'+value('corrPosColor')+')'
     for(const b of many('[data-act=fd-preset]')){
       const [lo,hi]=presets[b.dataset.index]
       b.setAttribute('aria-pressed',String(lo===value('corrNegColor')&&hi===value('corrPosColor')))
     }
   }
   syncOrder()
 }
 function change(input){
   const k=input.dataset.bf.slice(3),spec=bindings.get(k)
   if(!spec)return
   let v=input.type==='checkbox'?input.checked:input.value
   if(spec.number){
     if(v===''){
       if(!['likertXMin','likertXMax','likertXInterval'].includes(k))return sync(true)
     }else{
       v=Number(v)
       if(!Number.isFinite(v))return sync(true)
       if(input.type==='number'){
         v=Math.min(+input.max,Math.max(+input.min,v))
         if(input.step==='1')v=Math.round(v)
         input.value=String(v)
       }
       if(spec.unit==='%')v/=100
     }
   }
   const rows=many('[data-fd-if]'),before=navigation.measure(rows)
   commit(patch(k,v))
   if(before.rows.some(r=>r.from!==r.node.getBoundingClientRect().height)){
     const shown=before.rows.find(r=>!r.from&&!r.node.hidden)
     navigation.move(before,shown&&input,shown?.node)
   }
 }
 function resetField(k){
   const orderField=orderKeys[part]
   switch(k){
     case 'order':return commit({[orderField]:[],...(orderField==='likertItemOrder'?{likertSort:'original'}:{})})
     case 'scale':return commit({corrPosColor:'',corrNegColor:''})
     case 'scalePos':return commit({corrLegendDX:0,corrLegendDY:0})
     case 'tilePos':return commit({xyBinLegendDX:0,xyBinLegendDY:0})
     case 'platePos':return commit(offsets())
     case 'paretoAxis':return commit({paretoAxisColor:'',paretoAxisStyle:'',paretoAxisThickness:-1,paretoTickColor:'',paretoTickLabelColor:'',paretoTickLabelSize:-1,paretoTickLength:-1,paretoTickThickness:-1,paretoTickDirection:'',paretoTickStep:20})
     case 'legendPos':return commit({likertLegendDX:0,likertLegendDY:0})
     case 'range':return commit({likertXMinOverride:false,likertXMaxOverride:false,likertXIntervalOverride:false})
     case 'smoothing':return commit({densBandwidthAdjust:1,densKernel:'gaussian'})
     case 'histBins':return commit(patch(k,-1))
     default:return commit(patch(k,''))
   }
 }
 function moveRow(b){
   const field=orderKeys[part],rows=orderList(),from=+b.dataset.index,to=from+Number(b.dataset.step)
   if(to<0||to>=rows.length)return
   rows.splice(to,0,...rows.splice(from,1))
   commit({[field]:rows,...(field==='likertItemOrder'?{likertSort:'custom'}:{})})
   find('.fd-order [data-index="'+to+'"]:enabled')?.focus({preventScroll:true})
 }
 function click(b){
   const action=b.dataset.act||''
   if(b.dataset.fill)return colors.quick('fd-fill',b.dataset.fill)
   if(action==='fd-fold')return navigation.fold(b)
   if(action==='fd-all'){
     colors.close();visuals.close()
     scopeAll=true
     syncValues(true)
     return
   }
   if(action==='fd-move')return moveRow(b)
   if(action==='fd-preset'){
     const [corrNegColor,corrPosColor]=presets[b.dataset.index]
     return commit({corrNegColor,corrPosColor})
   }
   if(action==='fd-advanced'){
     advanced=target
     studioFormat.updateDetail()
     pane.scrollTop=0
     return
   }
   if(action.startsWith('fd-reset-'))return resetField(action.slice(9))
   if(action==='fd-bold'||action==='fd-italic'){
     const k=action.slice(3)
     return commit(patch(k,value(k)!==true))
   }
   if(b.dataset.fdNext){
     first=true;gapPicked=false
     elementPicker.openLayer(b.dataset.fdNext,scope==='groups'&&!scopeAll?key:'',false)
   }
 }
 function choose(name){
   colors.close();visuals.close()
   if(overlays[part]&&!target.includes(':')){
     scopeAll=false;key=name;syncValues(true);return
   }
   if(part==='normal')window.__gb2_distNormalClickedGroup=name
   if(part==='qqBand')window.__gb2_qqBandClickedGroup=name
   if(part==='reference'||part==='qq')window.__gb2_distQQClickedPart=part==='reference'?'line':'points'
   first=true;gapPicked=false
   const next=target.includes(':')?target.slice(0,target.indexOf(':')+1)+name:target
   widget().openElement(next)
   studioFormat.updateDetail()
 }
 root.addEventListener('change',e=>{
   if(e.target.hasAttribute('data-fd-scope'))choose(e.target.value)
 })
 function snapshot(){
   return {part,target,key,open:many('.bf-disclose[aria-expanded=true]').map(b=>b.getAttribute('aria-controls'))}
 }
 function back(view){
   advanced=''
   if(view.part==='reference'||view.part==='qq')window.__gb2_distQQClickedPart=view.part==='reference'?'line':'points'
   widget().openElement(view.target)
   studioFormat.updateDetail()
 }
 function restore(view){
   key=view.family.key
   if(overlays[part])sync(true)
   for(const b of many('.bf-disclose'))navigation.fold(b,view.family.open.includes(b.getAttribute('aria-controls')),false)
   view.trigger=find('[data-fd-next="'+view.next+'"]')||view.trigger
 }
 return {root,hint:name=>{groupHint=name},changed:()=>partType!==type(),owns:node=>root.contains(node),start,sync,click,resolve,change,snapshot,back,restore,resume:()=>{advanced=''},
   paint:(id,v)=>commit(patch(id.slice(3),v)),auto,
   preview(id){
     const k=id.slice(3),percent=bindings.get(k)?.unit==='%'
     return widget().seriesPreview(v=>patch(k,percent?v/100:v),true)
   }}
})()

 let savedWidths=new Map(),orderSig=''
 const stateKey=()=>JSON.stringify([grouped(),scopeAll,selected,barScope.single()])
 function patchStyle(changes,reset=false,property){
   const result={}
   const whole=scopeAll||!selected
   const store=key=>result[key]||(result[key]=list(key).map(x=>({...x})))
   const set=(name,k,v)=>{
     const data=store(storeKey(k))
     let target=data.find(x=>x.original===name)
     if(!target){target={original:name};data.push(target)}
     target[grouped()?prop(k):k]=v
   }
   for(const [k,v] of Object.entries(changes)){
     // A per-category pattern is a complete record, including inherited ink.
     if(!whole){
       if(texture.includes(k))for(const key of texture)set(selected,key,changes[key]??get(key,selected))
       else set(selected,k,v)
       continue
     }
     if(grouped()&&k==='color'){
       const names=widget().order().groups
       result.groupColors=reset?[]:names.map(original=>({original,color:v}))
       continue
     }
     result[globalKey(k)]=v
     const records=store(storeKey(k))
     if(grouped()&&storeKey(k)!=='groupBorders')records.length=0
     else for(const r of records){
       if(texture.includes(k))for(const key of texture)delete r[key]
       else delete r[grouped()?prop(k):k]
     }
   }
   for(const key of Object.keys(result)){
     if(!Array.isArray(result[key]))continue
     result[key]=result[key].filter(r=>Object.keys(r).some(k=>k!=='original'))
     if(JSON.stringify(result[key])===JSON.stringify(list(key)))delete result[key]
   }
   return barScope.merge(result,property?[property]:Object.keys(changes))
 }
 function commit(data){
   if(lastChart!==api.card()||!widget())return
   widget().set(data)
   syncValues()
 }
 function style(k,v){
   if(window.__gb2_bsActiveTab==='gap'||window.__gb2_bsActiveTab==='order')widget().scope(scopeAll)
   if(barScope.single())return barScope.write(k,v)
   if(k==='border') {
     const key=stateKey(),prev=get('borderWidth',selected)
     if(!v&&prev>0)savedWidths.set(key,prev)
     return commit(patchStyle({borderWidth:v?savedWidths.get(key)||1:0}))
   }
   if(texture.includes(k)){
     if(scopeAll&&k!=='pattern'){
       // Keep each bar's other pattern properties when editing only the ink,
       // angle, density or line weight of an existing shared texture.
       const key=storeKey(k)
       const updates=list(key).map(r=>r.pattern?{...r,[k]:v}:r)
       const data={[globalKey(k)]:v}
       if(JSON.stringify(updates)!==JSON.stringify(list(key)))data[key]=updates
       return commit(barScope.merge(data,[k]))
     }
     const keys=Object.fromEntries(texture.map(p=>[p,scopeAll?read(globalKey(p))??defaults[p]:get(p,selected)]))
     return commit(patchStyle({...keys,[k]:v},false,k))
   }
   commit(patchStyle({[k]:v},k==='color'&&v===''))
 }
 const button=(key,content,label,cls='')=>'<button type="button" class="'+cls+'" data-act="'+key+'" aria-label="'+label+'" title="'+label+'">'+content+'</button>'
 const swatch=(k,label)=>'<button type="button" class="bf-chip" data-paint="'+k+'" aria-label="'+label+'" aria-expanded="false" title="'+label+'"></button>'
 const field=(k,label,lo,hi,step,unit='',max=hi)=>'<div class="bf-field" data-row="'+k+'"><span>'+label+'</span>'+
    '<input type="range" aria-label="'+label+'" data-bf="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'">'+
    '<label class="bf-value"><input aria-label="'+label+' value" data-bf="'+k+'" type="number" min="'+lo+'" max="'+max+'" step="'+step+'"><span>'+unit+'</span></label></div>'
 const colorBox=(k,label)=>'<div class="bf-ink">'+swatch(k,label)+'<input type="text" aria-label="'+label+' hex" data-bf="'+k+'" maxlength="7" spellcheck="false"></div>'
 const textControls=(prefix,key,label)=>'<div class="ax-font">'+
   '<label class="bf-value"><input type="number" data-bf="'+prefix+key+'Size" min="1" max="200" step=".5" aria-label="'+label+' font size"><span>pt</span></label>'+
   button(prefix+key+'Bold','<b>B</b>','Bold '+label,'ax-type')+button(prefix+key+'Italic','<i>I</i>','Italic '+label,'ax-type')+
   swatch(prefix+key+'Color',label+' color')+button(prefix+key+'Default','Reset','Reset '+label+' style','bf-link')+'</div>'
 const btnHeader=(key,title)=>'<button type="button" class="bf-disclose" aria-expanded="false" aria-controls="bf-'+key+'" data-act="'+key+'">'+icon(key)+
    '<span>'+title+'</span><small></small>'+icon('down')+'</button>'
 // Keep related layers within reach from the summary mark. The link
 // edits a layer, while the adjacent switch only changes its visibility.
 const related=div('bf-card','bf-related')
 function mountRelated(){
   related.append(el('[data-act=errors]'))
   for(const [k,title] of [['points','Individual points'],['values','Value labels']]){
     const key='related-'+k
     related.insertAdjacentHTML('beforeend','<div class="bv-raw">'+
       button(key,title+icon('down'),'Format '+title.toLowerCase()+' on this chart','bf-link')+
       '<input type="checkbox" role="switch" aria-label="Show '+title.toLowerCase()+' on the entire chart" data-bf="'+key+'"></div>')
   }
   edit.append(related)
 }
 function syncRelated(){
   const visible=active&&(lineActive||priorPanel==='bar')
   related.hidden=!visible
   if(!visible)return
   const parent=lineActive?lines.root:appearance
   if(related.parentElement!==parent){
     if(lineActive)el('.ln-layout',parent).before(related)
     else parent.append(related)
   }
   errors.shortcut()
   for(const [k,module] of [['points',points],['values',values]]){
     const control=el('[data-bf=related-'+k+']',related)
     control.parentElement.hidden=!module.supported()
     control.checked=module.showing()
   }
   related.hidden=!el(':scope > :not([hidden])',related)
 }
 function mount(container){
   home=container
   edit.hidden=arr.hidden=true
   $('ps-engine-dock').append(edit)
   edit.innerHTML='<div class="bf-scope"><span>Apply to</span><div class="bf-seg">'+button('one','Selected','Selected bar')+
     button('all','All bars','All bars')+'</div></div>'+
     '<section><h3>Fill'+button('palette','Reset color','Restore the inherited fill color','bf-link')+'</h3>'+
     '<div class="bf-card"><div class="bf-palette">'+button('custom','<i></i>'+icon('down'),'Custom fill color')+'<div class="bf-colors"></div></div>'+
     '<div id="bf-custom" hidden></div>'+
     '<div class="bf-line"><span>Pattern</span><select aria-label="Pattern" data-bf="pattern" hidden>'+
     patternNames.map((k,i)=>'<option value="'+k+'">'+patternLabels[i]+'</option>').join('')+'</select></div>'+
     '<div id="bf-pattern" class="bf-details" hidden>'+field('density','Density',.25,4,.05,'×',20)+field('angle','Angle',0,180,1,'°')+
     field('thickness','Weight',.25,4,.05,'×',20)+'<div class="bf-inline"><span>Ink</span>'+button('auto','Auto','Restore automatic contrast','bf-link')+colorBox('patternColor','Pattern ink')+'</div></div>'+
     field('opacity','Opacity',0,100,1,'%')+'</div></section>'+
     '<section class="bf-card bf-border"><label class="bf-line">'+icon('border')+'<strong>Border</strong><small hidden>Some bars</small><input role="switch" aria-label="Show border" type="checkbox" data-bf="border" aria-controls="bf-border"></label>'+
     '<div id="bf-border" class="bf-details" hidden><div class="bf-line"><span>Style</span><select aria-label="Border style" data-bf="borderStyle" hidden>'+
     '<option value="solid">Solid</option><option value="dashed">Dashed</option><option value="longdash">Long dash</option><option value="dotted">Dotted</option></select></div>'+
     field('borderWidth','Width',0,5,.25,'px',20)+'<div class="bf-inline"><span>Color</span>'+colorBox('borderColor','Border color')+'</div>'+
     field('borderOpacity','Opacity',0,100,1,'%')+'</div></section>'+
     '<section class="bf-card bf-shape">'+field('cornerRadius','Corners',0,50,1,'%')+'</section>'
   el('.bf-shape .bf-field').insertAdjacentHTML('afterbegin',icon('corner'))
   el('.bf-shape').title='Corner radius as a percentage of bar thickness'
   el('[data-act=custom]').setAttribute('aria-controls','bf-custom')
   appearance.append(...edit.childNodes)
   edit.append(appearance)
   errors.mount()
   axes.mount()
   legend.mount()
   values.mount()
   points.mount()
   lines.mount()
   scatter.mount()
   distribution.mount()
   arr.innerHTML='<h3>Chart arrangement<small>Entire chart</small></h3><div class="bf-card">'+
    '<label class="bf-line" hidden>Show<select data-bf="freqStat" aria-label="Frequency measure"><option value="count">Count</option><option value="percent">Percent</option><option value="proportion">Proportion</option></select></label>'+
    '<label class="bf-line" hidden>Grouping<select data-bf="freqPosition" aria-label="Group layout"><option value="dodge">Side by side</option><option value="stack">Stacked</option><option value="fill">100% stacked</option></select></label>'+
    btnHeader('space','Spacing and gaps')+'<div id="bf-space" class="bf-details" hidden>'+
    field('categoryGap','Categories',0,50,1,'%',94)+field('barGap','Within group',0,15,.5,'%')+field('facetGap','Panels',0,100,2,'px',200)+
    '<details><summary>Extra spacing'+icon('down')+'</summary><div class="bf-extras"></div></details></div>'+
    btnHeader('order','Order')+'<div id="bf-order" class="bf-details" hidden></div>'+
    '<div class="bf-line bf-orient">'+icon('upright')+'<span>Orientation</span><div class="bf-seg">'+button('vertical',icon('upright')+'Vertical','Vertical bars')+
    button('horizontal',icon('sideways')+'Horizontal','Horizontal bars')+'</div></div></div>'
   navigation.mount()
   linkedFormat.mount()
   elementPicker.mount()
   chartSettings.mount()
   studioTools.mount()
   annotationPanel.mount()
   mountRelated()
   edit.append(family.root)
   visuals.mount()
   colors.mount()
   for(const root of [edit,arr]){
     root.addEventListener('pointerdown',()=>{blocked=null})
     root.addEventListener('click',click)
     root.addEventListener('change',e=>navigation.change(e.target,()=>change(e)))
     root.addEventListener('input',track)
     root.addEventListener('keydown',e=>{
       if(e.target.matches('input[type=number],input[type=text]')&&e.key==='Enter'){
         e.preventDefault();e.target.blur()
       }
     })
   }
   // A range can finish without "change" if the thumb returns to its
   // starting position. Restore any individual overrides in that case.
   window.addEventListener('pointerup',()=>{
     const session=preview
     if(session)setTimeout(()=>{if(preview===session)endPreview(true)},0)
   },true)
   window.addEventListener('pointercancel',cancelPreview,true)
   window.addEventListener('blur',cancelPreview)
   // The host captures Escape before it reaches focused inspector inputs.
   window.addEventListener('keydown',e=>{
     // Escape dismisses an open dropdown before the inline color editor.
     if(elementPicker.keydown(e)||visuals.keydown(e)||colors.keydown(e)||linkedFormat.dismiss(e))return
     if(e.key==='Escape'&&(family.owns(e.target)||(distributionActive&&distribution.root.contains(e.target))||(scatterActive&&scatter.root.contains(e.target))||(pointsActive&&points.root.contains(e.target))||(axisActive&&axes.root.contains(e.target))||(legendActive&&legend.root.contains(e.target)))&&e.target.matches('input[type=text],input[type=number],textarea')){
       e.preventDefault();e.stopPropagation();syncValues(true);e.target.blur()
       return
     }
     if(e.key==='Escape'&&!preview&&legendActive&&legend.finish(true)){
       e.preventDefault();e.stopImmediatePropagation()
       return
     }
     if(e.key==='Escape'&&preview){
       e.preventDefault();e.stopPropagation()
       cancelPreview()
       return
     }
     if(!preview&&e.target===blocked&&e.key!=='Escape')blocked=null
     if(e.key!=='Escape'||!active||!(edit.contains(e.target)||e.target===pane))return
     e.preventDefault();e.stopPropagation()
     syncValues(true)
     $('ps-dock-done').click()
   },true)
   $('psroot').addEventListener('pointerdown',e=>{
     if(e.target.closest?.('svg[data-role=gb2-chart-svg]'))family.resume()
     if(e.target.closest?.('[data-role=error-bar]')){first=true;gapPicked=false}
   },true)
   $('psroot').addEventListener('studio-bar-pick',()=>{first=true;gapPicked=false})
   $('psroot').addEventListener('studio-gap-move',()=>{if(active)syncSpacing()})
   $('psroot').addEventListener('studio-gap-pick',()=>{gapPicked=true;first=false})
 }
 function disclose(key,open){
   const root=arr
   el('[data-act="'+key+'"]',root).setAttribute('aria-expanded',String(open))
   el('#bf-'+key,root).hidden=!open
 }
 function reveal(node){
   requestAnimationFrame(()=>{
     if(!node.isConnected||node.hidden)return
     const r=node.getBoundingClientRect(),p=pane.getBoundingClientRect()
     const amount=Math.min(r.bottom-p.bottom+10,r.top-tools.getBoundingClientRect().bottom-46)
     if(amount>1)pane.scrollTop+=amount
   })
 }
 function click(e){
   const btn=e.target.closest('button')
   if(!btn||!e.currentTarget.contains(btn))return
   e.stopPropagation()
   if(colors.click(btn)||visuals.click(btn))return
   navigation.beforeLink(btn)
   if(btn.dataset.fdNext==='connectors')return elementPicker.openLayer('connectors','',false)
   if(btn.dataset.act==='errors')return errors.open(scopeAll?'':selected)
   if(btn.dataset.act==='related-points')return points.open(scopeAll?'':selected)
   if(btn.dataset.act==='related-values')return values.open()
   if(family.owns(btn))return family.click(btn)
   if(distributionActive&&!arr.contains(btn))return distribution.click(btn)
   if(scatterActive)return scatter.click(btn)
   if(lineActive)return lines.click(btn)
   if(pointsActive)return points.click(btn)
   if(valuesActive)return values.click(btn)
   if(legendActive)return legend.click(btn)
   if(axisActive)return axes.click(btn)
   if(errorActive)return errors.click(btn)
   if(btn.dataset.fill)return colors.quick('color',btn.dataset.fill)
   const k=btn.dataset.act
   if(k==='all'||k==='one'){
     scopeAll=k==='all'
     widget().scope(scopeAll)
     syncValues();return
   }
   if(k==='palette')return style('color','')
   if(k==='auto')return style('patternColor','')
   if(['space','order'].includes(k)){
     navigation.fold(btn)
   }else if(['horizontal','vertical'].includes(k)){
     if(k!==(read('chartOrientation')||'vertical')){
       commit({chartOrientation:k,textOffsets:[],legendItemOffsets:[],legendLayoutCustom:false,legendOrder:[]})
     }
   }else if(k==='move'||k==='reset')reorder(btn)
 }
 function change(e){
   if(e.currentTarget===arr)e.stopPropagation()
   const input=e.target,k=input.dataset.bf
   if(!k)return
   if(input.type==='range'){
     if(blocked===input){syncValues(true);return}
     endPreview(false)
   }
   let v=input.value
   if(k==='freqStat'||k==='freqPosition')return commit({[k]:v})
   if(family.owns(input))return family.change(input)
   if(legendActive&&input.type==='text')return legend.change(k,v,input)
   if(axisActive&&input.type==='text'&&!k.endsWith('Color'))return axes.change(k,v)
   if(input.type==='text'){
     v=v.trim().replace(/^#/,'')
     if(/^[0-9a-f]{3}$/i.test(v))v=v.replace(/./g,'$&$&')
     if(!/^[0-9a-f]{6}$/i.test(v)){syncValues(true);return}
     v='#'+v.toLowerCase()
   }
   if(input.type==='checkbox')v=input.checked
   if(input.type==='range'||input.type==='number'){
     if(v===''||!Number.isFinite(+v)){syncValues(true);return}
     v=Math.min(+input.max,Math.max(+input.min,+v))
     if(input.type==='number')input.value=String(v)
     v=units(k,v)
   }
   if(k==='related-points')return commit(points.show(v))
   if(k==='related-values')return commit(values.show(v))
   if(k.endsWith('Color')&&input.type==='text')return colors.quick(k,v)
   if(distributionActive&&!arr.contains(input))return distribution.change(k,v)
   if(scatterActive)return scatter.change(k,v)
   if(lineActive)return lines.change(k,v)
   if(pointsActive)return points.change(k,v)
   if(valuesActive)return values.change(k,v)
   if(legendActive)return legend.change(k,v,input)
   if(axisActive)return axes.change(k,v,input)
   if(errorActive)return errors.change(k,v)
   if(k==='extra')return extra(input,v)
   if(['categoryGap','barGap','facetGap'].includes(k))return commit({[k]:v})
   style(k,v)
 }
 const units=(k,n)=>['opacity','borderOpacity','categoryGap','barGap'].includes(k)?n/100:n
 // One paint per animation frame, and one normal option change on release.
 // The native input stays mounted while dragging, including during a pause.
 let preview=null,blocked=null
 function endPreview(restore){
   const session=preview
   if(!session)return
   preview=null
   cancelAnimationFrame(session.frame)
   if(session.engine!==widget())return
   if(restore){
     session.renderer?.restore()
     syncValues(true)
   }else if(session.frame&&session.renderer){
     // The thumb can move and release between two paint frames.
     session.renderer.paint(units(session.input.dataset.bf,+session.value))
   }
 }
 function cancelPreview(){
   if(!preview)return
   blocked=preview.input
   endPreview(true)
 }
 function queuePreview(){
   const session=preview
   if(session.frame)return
   session.frame=requestAnimationFrame(()=>{
     session.frame=0
     if(session!==preview||session.card!==api.card()||session.engine!==widget())return
     const k=session.input.dataset.bf
     session.renderer??=family.owns(session.input)?family.preview(k):distributionActive?distribution.preview(k):scatterActive?scatter.preview(k):lineActive?lines.preview(k):pointsActive?points.preview(k):valuesActive?values.preview(k):legendActive?legend.preview(k):axisActive?axes.preview(k):barScope.preview(k,session.scope)
     session.renderer?.paint(units(k,+session.value))
     visuals.live(k,session.value)
     if(k==='categoryGap')same(el('[data-act=space] small',arr),session.value+'%')
   })
 }
 function track(e){
   if(e.currentTarget===arr)e.stopPropagation()
   const input=e.target
   if(input.type!=='range'||!input.dataset.bf)return
   if(blocked===input){syncValues(true);return}
   if(preview&&preview.input!==input)endPreview(true)
   if(!preview)preview={input,scope:scopeAll?'':selected,engine:widget(),card:api.card(),frame:0}
   preview.value=input.value
   setMeter(input)
   input.classList.remove('bf-varies')
   input.parentElement.querySelector('input[type=number]').value=input.value
   colors.visibility(input)
   queuePreview()
 }
 function setMeter(node){
   const n=100*(node.value-node.min)/(node.max-node.min)
   node.style.setProperty('--bf-pct',n+'%')
 }

 const namesFor=(kind,order)=>kind==='category'?order.categories:order.groups
 const same=(node,value)=>{if(node.textContent!==value)node.textContent=value}
 function extra(input,v){
   const {name,kind}=input.dataset,key=kind+'GapOverrides'
   const data=list(key).filter(r=>r[kind]!==name)
   if(v>0)data.push({[kind]:name,extraGap:v})
   commit({[key]:data})
 }
 function reorder(btn){
   const kind=btn.dataset.kind,key=kind+'Order'
   const names=namesFor(kind,widget().order()),from=+btn.dataset.index,to=from+Number(btn.dataset.step)
   if(btn.dataset.act==='reset')return commit({[key]:[]})
   if(to<0||to>=names.length||!names[from])return
   const name=names[from]
   names.splice(from,1);names.splice(to,0,name)
   commit({[key]:names})
   requestAnimationFrame(()=>{
     const root=$('bf-order'),sel='button[data-kind="'+kind+'"][data-index="'+to+'"]'
     const next=el(sel+'[data-step="'+btn.dataset.step+'"]:enabled',root)||el(sel+':enabled',root)
     next?.focus({preventScroll:true})
   })
 }
 function drawOrder(order){
   const root=el('#bf-order',arr),more=el('.bf-extras',arr)
   const sig=JSON.stringify(order)
   if(orderSig!==sig){
     orderSig=sig
     root.replaceChildren();more.replaceChildren()
     for(const kind of ['category','group']){
       const names=namesFor(kind,order)
       if(names.length<2)continue
       const head=div('bf-sort-head')
       head.textContent=kind==='category'?'Categories':'Groups'
       head.insertAdjacentHTML('beforeend',button('reset','Reset','Restore original order','bf-link'))
       head.lastChild.dataset.kind=kind
       root.append(head)
       for(const [i,name] of names.entries()){
         const line=div('bf-move')
         const label=doc.createElement('span');label.textContent=label.title=name
         line.append(label)
         for(const step of [-1,1]){
           const dir=step>0?'down':'up'
           line.insertAdjacentHTML('beforeend',button('move',icon(dir),'Move '+dir))
           const btn=line.lastChild
           btn.title='Move '+name+' '+dir
           btn.setAttribute('aria-label',btn.title)
           Object.assign(btn.dataset,{kind,index:i,step})
           btn.disabled=i+step<0||i+step>=names.length
         }
         root.append(line)
         if(i===0)continue
         const gap=doc.createElement('label');gap.className='bf-inline'
         const title=label.cloneNode(true);title.textContent='Before '+name
         gap.append(title)
         gap.insertAdjacentHTML('beforeend','<span class="bf-value"><input type="number" min="0" max="200" data-bf="extra"><span>px</span></span>')
         Object.assign(el('input',gap).dataset,{name,kind})
         more.append(gap)
       }
     }
     more.parentElement.hidden=!more.childElementCount
     el('[data-act=order]',arr).hidden=!root.childElementCount||read('graphType')==='pareto'
   }
   for(const input of all('input',more)){
     const {kind,name}=input.dataset
     const val=list(kind+'GapOverrides').find(r=>r[kind]===name)?.extraGap||0
     if(input.value!==String(val))input.value=val
   }
 }
 const defaults={pattern:'none',density:1,thickness:1,angle:45,patternColor:'',opacity:1,
   borderWidth:0,borderColor:'#000000',borderOpacity:1,borderStyle:'solid',cornerRadius:0,
   categoryGap:.34,barGap:0,facetGap:20}
 function setField(node,v,force=false){
   if(!force&&doc.activeElement===node&&node.type==='text')return
   if(node.type==='text'){
     node.placeholder=v==='transparent'?'None':'Auto'
     v=/^#[a-f0-9]{6}$/i.test(v)?v.toUpperCase():''
   }
   if(node.value!==String(v))node.value=v
   if(node.type==='range')setMeter(node)
 }
 function syncValues(force=false){
   if(!widget())return
   syncRelated()
   syncFields(force)
   linkedFormat.sync()
   if(active){if(!legendActive&&!valuesActive)visuals.sync();colors.sync()}
 }
 function syncFields(force){
   if(!family.root.hidden)return family.sync(force)
   if(scatterActive)return scatter.sync()
   if(lineActive)return lines.sync(force)
   if(pointsActive)return points.sync(force)
   if(valuesActive)return values.sync(force)
   if(legendActive)return legend.sync(force)
   if(axisActive)return axes.sync(force)
   if(errorActive)return errors.sync(force)
   if(distributionActive)distribution.sync()
   if(!['bar','pareto'].includes(read('graphType'))&&!distribution.supported())return
   const freq=api.card()?.module==='freqplotbuilder',pareto=read('graphType')==='pareto'
   const stat=el('[data-bf=freqStat]',arr),position=el('[data-bf=freqPosition]',arr)
   position.parentElement.hidden=!freq||!grouped()||pareto
   position.value=read('freqPosition')||'dodge'
   stat.parentElement.hidden=!freq
   stat.disabled=!position.parentElement.hidden&&position.value==='fill'
   stat.value=stat.disabled?'percent':read('freqStat')||'count'
   const order=widget().order()
   if(active&&!distributionActive){
     const names=grouped()?order.groups:order.categories
     const varied=new Set()
     const cells=barScope.affected()
     const value=k=>{
       if(cells.length)return barScope.value(cells,k,varied)
       if(!scopeAll)return get(k,selected)??defaults[k]
       const first=get(k,names[0])??defaults[k]
       if(names.every(n=>(get(k,n)??defaults[k])===first))return first
       varied.add(k)
       if(k==='color'||k==='pattern'||k==='borderStyle')return 'mixed'
       return read(globalKey(k))??defaults[k]
     }
     const btn=el('[data-act=one]'),allBtn=el('[data-act=all]')
     btn.disabled=!selected
     same(btn,selected||'Selected')
     const description=(grouped()?'All bars in group ':'Bar for ')+selected
     btn.title=description
     btn.setAttribute('aria-label',description)
     btn.setAttribute('aria-pressed',String(!scopeAll))
     allBtn.setAttribute('aria-pressed',String(scopeAll))
     const fill=String(value('color')||'#31639b').toLowerCase()
     el('[data-act=custom]').value=fill
     visuals.patternOptions(fill)
     const chip=el('[data-act=custom] i')
     chip.className=fill==='mixed'?'bf-mixed':fill==='transparent'?'bf-clear':''
     chip.style.backgroundColor=fill==='mixed'?'':fill
     colors.shortcuts(el('.bf-colors'),fill,false)
     const vals={}
     const borders=cells.length?cells.map(c=>barScope.readCell(c,'borderWidth')>0):names.map(n=>get('borderWidth',n)>0)
     for(const input of all('input[data-bf],select[data-bf]',edit)){
       if(family.owns(input)||related.contains(input)||distribution.root.contains(input)||scatter.root.contains(input)||lines.root.contains(input)||points.root.contains(input)||values.root.contains(input)||arr.contains(input)||errors.root.contains(input)||axes.root.contains(input)||legend.root.contains(input)||input.closest('.cp'))continue
       const k=input.dataset.bf
       if(k==='border'){
         input.checked=scopeAll||cells.length?borders.length>0&&borders.every(Boolean):value('borderWidth')>0
         input.indeterminate=(scopeAll||cells.length>1)&&!input.checked&&borders.some(Boolean)
         el('.bf-border small').hidden=!input.indeterminate
         el('#bf-border').hidden=!input.checked
         continue
       }
       const v=vals[k]??(vals[k]=value(k))
       const varies=varied.has(k)
       if(input.tagName==='SELECT'){
         const hint=el('option[value=mixed]',input)
         if(varies&&!hint)input.add(new Option('Varies','mixed'),0)
         if(!varies&&hint)hint.remove()
         if(varies)input.options[0].disabled=true
       }
       input.classList.toggle('bf-varies',varies)
       if(input.type==='number'||input.type==='text'){
         input.title=varies?'Values differ across bars':''
         if(varies){
           input.value='';input.placeholder='Varies'
           continue
         }
         input.placeholder=''
       }
       setField(input,['opacity','borderOpacity'].includes(k)?rounded(100*v):v,force)
     }
     el('#bf-pattern').hidden=['none','mixed'].includes(vals.pattern)||!vals.pattern
     el('[data-act=auto]').hidden=!vals.patternColor&&!varied.has('patternColor')
     const tile=el('.vs-pattern .vs-trigger i')
     tile.className=fill==='mixed'||vals.pattern==='mixed'?'bf-mixed':fill==='transparent'?'bf-clear':''
     tile.style.backgroundColor=fill==='mixed'?'':fill
     // Reuse the renderer's actual pattern, including its angle and density.
     const tileSvg=el('svg',tile)
     const mark=!el('#bf-pattern').hidden&&all('#psroot svg[data-role=gb2-chart-svg] :is(rect,path)[data-bar-cat]:not([data-role])').find(n=>
       (barScope.single()?barScope.matches(n,barScope.single()):scopeAll||(n.dataset.barGroup||n.dataset.barCat)===selected)&&n.getAttribute('fill')?.startsWith('url('))
     tileSvg.style.display=mark?'block':'none'
     if(mark){
       const neutral=fill==='mixed'&&patternNames.includes(vals.pattern)
       // WebKit cannot paint from the hidden menu's SVG definitions.
       if(neutral&&tileSvg.dataset.sample!==vals.pattern){
         el('defs',tileSvg).replaceChildren(widget().patternSample('vs-multi',vals.pattern,'#536e8b'))
         tileSvg.dataset.sample=vals.pattern
       }
       el('svg>rect',tile).setAttribute('fill',neutral?'url(#vs-multi)':mark.getAttribute('fill'))
     }
   }
   if(arr.hidden)return
   syncSpacing(force)
   same(el('[data-act=order] small',arr),order.categories.length+' '+(order.categories.length===1?'category':'categories'))
   for(const k of ['vertical','horizontal'])el('[data-act="'+k+'"]',arr).setAttribute('aria-pressed',String(k===(read('chartOrientation')||'vertical')))
   drawOrder(order)
 }
 function syncSpacing(force=false){
   for(const k of ['categoryGap','barGap','facetGap']){
     const v=read(k)??defaults[k],display=k==='facetGap'?v:Math.round(1000*v)/10
     for(const node of all('[data-bf="'+k+'"]',arr))setField(node,node.type==='range'&&k!=='facetGap'?100*v:display,force)
     if(k==='categoryGap')same(el('[data-act=space] small',arr),Math.round(display*10)/10+'%')
   }
   el('[data-row=barGap]',arr).hidden=!grouped()
   el('[data-row=facetGap]',arr).hidden=!read('facetSeparator')
 }
 function sync(card,editing,whole){
   if(!home)return
   const bar=widget()&&['bar','pareto'].includes(read('graphType'))
   if(whole&&window.startDistributionFormatting&&card?.firstChart&&distribution.supported()){
     delete window.startDistributionFormatting
     distribution.open(true)
   }
   if(whole&&window.startScatterFormatting&&card?.firstChart&&scatter.supported()){
     delete window.startScatterFormatting
     scatter.open('points')
   }
   if(whole&&window.startLineFormatting&&card?.firstChart&&lines.supported()){
     delete window.startLineFormatting
     lines.open()
   }
   if(whole&&window.startPointFormatting&&card?.firstChart&&points.supported()){
     delete window.startPointFormatting
     points.open()
   }
   if(whole&&window.startValueFormatting&&card?.firstChart&&values.supported()){
     delete window.startValueFormatting
     values.open()
   }
   if(whole&&window.startLegendFormatting&&card?.firstChart&&legend.supported()){
     delete window.startLegendFormatting
     legend.open()
   }
   const changed=lastChart!==card
   if(changed){savedWidths.clear();errors.clear();orderSig=''}
   const selection=JSON.parse(window.PS_SHELL?.chartEditorSession()?.selection||'[]')
   const id=selection.length===1?selection[0]:''
   const tab=window.__gb2_bsActiveTab
   const errorLive=!!(editing&&(id==='errorBars'||id.startsWith('errorBars:'))&&errors.supported())
   const axisLive=axes.resolve(editing?id:'',changed)
   const legendLive=legend.resolve(editing?id:'',changed)
   if(changed||!legendLive)legend.finish()
   const valuesLive=values.resolve(editing?id:'',changed)
   const pointsLive=points.resolve(editing?id:'',changed)
   const lineLive=lines.resolve(editing?id:'',changed)
   const xyLive=scatter.resolve(editing?id:'',changed)
   const distributionLive=distribution.resolve(editing?id:'',changed)
   const familyPanel=family.resolve(editing?id:'',changed)
   const live=!!familyPanel||distributionLive||xyLive||lineLive||pointsLive||valuesLive||legendLive||axisLive||errorLive||!!(bar&&editing&&id.startsWith('bars:')&&tab!=='errorbars'&&tab!=='labels')
   const name=familyPanel?id:xyLive?id.slice(id.indexOf(':')+1):pointsLive?points.target():valuesLive?id:legendLive?legend.selection(id):axisLive?id:errorLive?id.slice(10):live?id.slice(5):''
   const panel=familyPanel?familyPanel:distributionLive?read('graphType'):xyLive?'scatter':lineLive?'lines':pointsLive?'points':valuesLive?'values':legendLive?'legend':axisLive?'axis':errorLive?'error':live?'bar':whole&&(bar||distribution.supported())?'home':''
   navigation.sync(editing?id:'',panel,editing,whole,changed)
   elementPicker.sync(whole?"home":panel,id,changed,editing)
   chartSettings.sync(card,id,editing)
   studioTools.sync(card,id,editing)
   annotationPanel.sync()
   const newPick=live&&(first||gapPicked||changed||!active||selected!==name||panel!==priorPanel||familyPanel&&family.changed())
   const dirty=changed||newPick||panel!==priorPanel||lastWidget!==widget()
   if(!dirty)return
   if(!elementPicker.refresh())linkedFormat.clear()
   if(newPick||changed||panel!==priorPanel){visuals.close();colors.close()}
   if(preview){
     if(changed||newPick||panel!==priorPanel)cancelPreview()
     else if(lastWidget!==widget()){
       // A previous edit's delayed redraw can replace the chart mid-drag.
       preview.renderer=null
       preview.engine=widget()
       lastWidget=widget()
       queuePreview()
       return
     }
   }
   const priorLegend=legendActive&&!changed
   lastChart=card;lastWidget=widget();priorPanel=panel
   active=live;selected=name;errorActive=errorLive;axisActive=axisLive
   distributionActive=distributionLive
   distribution.root.hidden=!distributionLive
   scatterActive=xyLive
   scatter.root.hidden=!xyLive
   lineActive=lineLive
   lines.root.hidden=!lineLive
   axes.root.hidden=!axisLive
   pointsActive=pointsLive
   points.root.hidden=!pointsLive
   valuesActive=valuesLive
   values.root.hidden=!valuesLive
   legendActive=legendLive
   legend.root.hidden=!legendLive
   if(!familyPanel)widget()?.familyScope('',false)
   family.root.hidden=!familyPanel
   appearance.hidden=!!familyPanel||distributionLive||xyLive||lineLive||pointsLive||valuesLive||errorLive||axisLive||legendLive
   errors.root.hidden=!errorLive
   $('ps-engine-dock').classList.toggle('bf-live',live)
   const title=q('.ps-dock-bar-label',$('ps-engine-dock'))
   if(live||activeTitle) {
     if(title) {
       const text=Array.from(title.childNodes).find(n=>n.nodeType===3&&n.nodeValue.trim())
       if(text&&/^(Chart editing|Bar appearance|Box plot|Violin plot|Scatterplot|Lines and markers|Markers|Error bars|Axis formatting|Legend|Value labels|Individual points)$/.test(text.nodeValue.trim()))text.nodeValue=distributionLive?distribution.title():xyLive?'Scatterplot':lineLive?(lines.dot()?'Markers':'Lines and markers'):pointsLive?'Individual points':valuesLive?'Value labels':legendLive?'Legend':axisLive?'Axis formatting':errorLive?'Error bars':live?'Bar appearance':'Chart editing'
     }
     activeTitle=live
   }
   edit.hidden=!live
   arr.hidden=!!familyPanel||!panel||xyLive||lineLive||pointsLive||valuesLive||errorLive||axisLive||legendLive
   if(live&&arr.parentElement!==edit)edit.append(arr)
   distribution.arrangement(arr,distributionLive)
   if(panel==='home'&&arr.parentElement!==home)home.append(arr)
   if(newPick||changed){
     scopeAll=!name
     if(familyPanel)family.start(panel,id)
     if(distributionLive)distribution.start()
     if(xyLive)scatter.start(id)
     if(lineLive)lines.start()
     if(pointsLive)points.start()
     if(errorLive)errors.start()
     if(axisLive){axes.start(id);elementPicker.axisReady()}
     if(legendLive)legend.start(id,priorLegend)
     navigation.start(panel)
     if(live)elementPicker.sync(panel,id,false,true)
     disclose('space',!!gapPicked)
     disclose('order',false)
     el('details',arr).open=false
   }
   barScope.start(panel,newPick,changed)
   if(panel)syncValues(true)
   if(pointsLive&&window.startColorPicker){
     delete window.startColorPicker
     const color=el('[data-paint=pt-color]',points.root)
     if(!color.closest('[hidden]'))colors.click(color)
   }
   if(newPick){
     if(navigation.resume(panel)){first=gapPicked=false;return}
     if(gapPicked)reveal(el('#bf-space',arr))
     else if(distributionLive)distribution.revealTarget()
     else if(xyLive)scatter.revealTarget()
     else if(lineLive)lines.revealTarget()
     else if(legendLive)legend.revealTarget(priorLegend)
     else pane.scrollTop=0
     first=gapPicked=false
   }
 }
 return {mount,sync,values,points,lines,scatter,distribution,openLegend:legend.open,supportsLegend:legend.supported,openAxis:axes.open,supportsAxes:axes.supported,specialLinks:elementPicker.specialLinks,jump:elementPicker.jump,openErrors:()=>errors.open(''),supportsErrors:errors.supported}
})()

function setupStudioTabs(){
 icons.downChevron='m6 9 6 6 6-6'
 icons.sigma='M19 8V5H6l7 7-7 7h13v-3'
 statsTab=button('stats','sigma','Statistics',goStatistics,'Statistics')
 statsTab.title='Show chart statistics'
 statsTab.setAttribute('aria-controls','ps-engine-dock-slot')
 baseTab.setAttribute('aria-controls','ps-slots')
 tools.append(statsTab)
 studioFormat.mount()
 // Keep the same button alive as the native panel opens and closes.
 tools.addEventListener('click',e=>e.stopPropagation())
 tools.addEventListener('keydown',ev=>{
   const targets=[baseTab,studioFormat.tab,action,statsTab].filter(btn=>!btn.disabled&&!btn.hidden)
   const idx=targets.indexOf(ev.target)
   if(idx<0||ev.metaKey||ev.altKey||ev.ctrlKey)return
   const dest={ArrowLeft:(idx+targets.length-1)%targets.length,ArrowRight:(idx+1)%targets.length,Home:0,End:targets.length-1}[ev.key]
   if(dest==null)return
   ev.preventDefault();ev.stopPropagation()
   targets[dest].focus({preventScroll:true});targets[dest].click()
 })
}
function updateStudioTabs(valid,live,graph,chart,desktop){
 const selected=chart&&dockShowingStats()
 const under=chart&&!live&&!!belowStats()
 const open=selected||under
 const was=chartPane.classList.contains('sl-stats')
 chartPane.classList.toggle('sl-stats',selected)
 if(was!==selected)pane.scrollTop=0
 const trigger=chartBtn('Statistics')
 action.disabled=!(valid||selected)
 statsTab.disabled=!(open||valid&&trigger&&!trigger.disabled)
 statsTab.setAttribute('aria-pressed',String(open&&!mode))
 baseTab.setAttribute('aria-pressed',String(!mode&&!open))
 // The toolbar remains the way in when Setup is hidden or in a drawer.
 body.classList.toggle('sl-tab-ready',!!(desktop&&chart&&graph&&!collapsed&&(!live||selected)&&!statsTab.disabled&&!focus))
 if(selected)labelIf($('ps-inspector-title'),'Statistics')
 if(under)labelIf($('ps-inspector-title'),'Statistics below the chart')
}
function figureFacts(){
 const card=api.card(),s=app.exportSize(),selection=$('ps-status-selection').textContent
 if(!card||!s)return null
 const rows=app.chartProvenance().filter(([k,v])=>k!=='Missing data'||!selection.includes(v))
 return {project:app.project.name,chart:card.name,dimensions:s.w+' × '+s.h+' px',rows,selection}
}
function downloadDetails(){
 const facts=figureFacts()
 if(!facts)return
 const textFile=[facts.project,facts.chart,'Chart area before export padding: '+facts.dimensions,'',...facts.rows.map(r=>r.join(': ')),facts.selection].join('\n')
 const a=doc.createElement('a')
 a.href=URL.createObjectURL(new Blob([textFile+'\n'],{type:'text/plain;charset=utf-8'}))
 a.download='Pandion-figure-details.txt';body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function makeFigureDetails(){
 detailsBox=doc.createElement('section');detailsBox.id='sl-details';detailsBox.hidden=true
 detailsBox.setAttribute('aria-labelledby','sl-title')
 const heading=div('sl-heading')
 const info=div('sl-document')
 detailsTitle=text(info,'h3','');detailsTitle.id='sl-title'
 detailsCases=text(info,'p','','sl-cases')
 new ResizeObserver(freeRoom).observe(detailsBox)
 const save=button('report','down','Download figure details as a text file',downloadDetails,'Download details')
 heading.append(info,save);detailsBox.append(heading)
 detailFields=doc.createElement('dl');detailsBox.append(detailFields)
 btnRecord=button('filedetails','page','Figure details',()=>toggleDetails(detailsBox.hidden),'Figure details')
 btnRecord.setAttribute('aria-expanded','false');btnRecord.setAttribute('aria-controls',detailsBox.id)
 btnRecord.insertAdjacentHTML('beforeend',icon('downChevron'))
 for(const part of [btnRecord,detailsBox])part.addEventListener('click',event=>event.stopPropagation())
 // Allow Escape from within the disclosure without also clearing the chart selection.
 doc.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!detailsBox.hidden&&(btnRecord===event.target||detailsBox.contains(event.target))){
     event.stopImmediatePropagation();event.preventDefault();toggleDetails(false);btnRecord.focus({preventScroll:true})
   }
 },true)
}
function updateDetails(){
 if(!detailsBox||detailsBox.hidden)return
 const details=figureFacts()
 if(!details)return
 const key=JSON.stringify(details)
 if(key===detailKey)return
 detailKey=key
 labelIf(detailsTitle,details.chart+'  ·  '+details.project)
 labelIf(detailsCases,details.selection)
 const fields=doc.createDocumentFragment()
 for(const [label,value] of details.rows){
   const part=div('sl-fact')
   text(part,'dt',label==='Group By'?'Group by':label)
   text(part,'dd',String(value))
   fields.append(part)
 }
 detailFields.replaceChildren(fields)
}
function freeRoom(){
 const host=$('psroot')
 if(!host||!detailsBox)return
 if(detailsBox.hidden){host.style.removeProperty('--sl-need');return}
 const z=parseFloat(host.style.zoom)||1
 host.style.setProperty('--sl-need',Math.ceil(detailsBox.offsetHeight/z)+'px')
}
function toggleDetails(expand){
 if(!detailsBox||detailsBox.hidden===!expand)return
 const panel=workspace
 if(expand)returnScroll=panel.scrollTop
 detailOwner=expand?api.card()?.id:null
 detailsBox.hidden=!expand
 btnRecord.setAttribute('aria-expanded',String(expand))
 if(!expand){freeRoom();panel.scrollTop=returnScroll;return}
 updateDetails()
 freeRoom()
 requestAnimationFrame(()=>{
   if(detailsBox.hidden)return
   const room=panel.getBoundingClientRect(),left=foot.getBoundingClientRect().top-room.top-6
   const extra=detailsBox.getBoundingClientRect().bottom-room.bottom+14
   if(extra>0&&panel.scrollHeight>panel.clientHeight)panel.scrollTop+=Math.max(0,Math.min(extra,left))
 })
}
function detailsSync(w,card,active,desktop){
 const show=active||(!desktop&&w==='chart'&&!!card&&!focus&&!!q('#psroot svg[data-role=gb2-chart-svg]')&&!body.classList.contains('ps-phone'))
 if(!show||card?.id!==detailOwner)toggleDetails(false)
 else updateDetails()
 foot.hidden=!show
 if(show){
   const sz=app.exportSize()
   if(sz)labelIf(q('span',btnSize),'Chart area  ·  '+sz.w+' × '+sz.h+' px')
 }
}

const side=q('.ps-project-panel'),tabs=$('ps-tabrow'),chartPane=$('ps-inspector-chart')
const railInfo=div('cv-source','cv-source'),tools=div('cv-tools','cv-tools'),panel=div('cv-panel','cv-panel'),meta=div('cv-meta','cv-meta')
let paired=window.parent!==window && location.search.includes('compare')
let pairOverride=null
body.classList.toggle('cs-pair',paired)
if(paired)window.addEventListener('message',e=>{
 if(e.source!==parent||e.data?.type!=='cs-view'||typeof e.data.paired!=='boolean')return
 paired=e.data.paired
 pairOverride=paired
 body.classList.toggle('cs-pair',paired)
 if(!paired)collapsed=false
 schedule();resync()
})
let collapsed=false,mode=false,prevDoc=null,lastKey='',prevCols='',toggle,scopeLink,sourceLabel,action,baseTab,caseLine,sourceCols
const labels={xyplotbuilder:'Scatter',plotbuilder:'Compare groups',rmplotbuilder:'Repeated measures',freqplotbuilder:'Frequencies',distplotbuilder:'Distribution',corrplotbuilder:'Correlation',likertplotbuilder:'Rating scales'}
function labelIf(node,val){if(node.textContent!==val)node.textContent=val}
function initVariation(){
 // Primary commands are kept in the original toolbar and continue to use Pandion shortcuts.
 q('.ps-brand').title='Open the start screen'
 search.title='Find a command (⌘⇧P or Ctrl+Shift+P)'
 text(search,'kbd',navigator.platform.includes('Mac')?'⇧⌘P':'Ctrl ⇧ P','cv-key')
 if(isM){
  commands.insertBefore(dest,$('ps-datainfo'))
  extras.prepend($('ps-reset'))
 }
 toggle=button('setup','panel','Show or hide chart setup',()=>{collapsed=!collapsed;sync();resync()},'')
 toggle.setAttribute('aria-controls','ps-settings-panel')
 tabs.append(toggle)
 // The data-view shortcut uses the real chart-column focus switch. It never edits data.
 const openData=button('source','data','Open the data sheet',()=>app.setWorkspace('data'),'')
 const srcText=div('cv-source-text')
 sourceLabel=text(srcText,'strong','','')
 caseLine=text(srcText,'span','','')
 openData.append(srcText);openData.insertAdjacentHTML('beforeend',icon('corner'))
 scopeLink=button('columns','columns','Show the columns assigned to this chart in Data',()=>{
    app.setWorkspace('data');app.setColumnFocus(true)
 },isP?'Isolate chart columns':'View chart data')
 sourceCols=div('cv-cols','cv-cols')
 if(isP){text(railInfo,'div','Chart columns','cv-caption');railInfo.append(sourceCols,scopeLink)}
 else railInfo.append(openData,scopeLink)
 side.append(railInfo)
 if(!isR){
   const modeLabel=isM?'Explain':'Figure record'
   baseTab=button('base','sliders','Chart setup',()=>usePanel(false),'Setup')
   action=button('info',isM?'lesson':'page',modeLabel,()=>usePanel(true),modeLabel)
   action.setAttribute('aria-controls','cv-panel')
   tools.append(baseTab,action)
   if(canvas)setupStudioTabs()
   const quick=button('quick',isM?'lesson':'page',modeLabel,()=>{
     api.narrowSet('inspector');usePanel(true);action.focus()
   },modeLabel)
   extras.prepend(quick)
   const readChart=button('read-chart','lesson','Explain this chart',e=>{
     e.stopPropagation()
     if(!quick.hidden)quick.click()
   })
   readChart.hidden=true
   readChart.setAttribute('aria-controls','cv-panel')
   $('psroot').after(readChart)
   tools.setAttribute('role','group');tools.setAttribute('aria-label','Chart panel')
   chartPane.prepend(tools);chartPane.append(panel)
   panel.hidden=true
   if(isP)chartPane.append(meta)
 }
 blueStart()
 new MutationObserver(schedule).observe($('ps-datainfo'),{childList:true})
 new MutationObserver(schedule).observe($('ps-project-nav'),{childList:true})
 new MutationObserver(schedule).observe($('psroot'),{childList:true})
 doc.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&mode&&pane.contains(e.target)&&!e.defaultPrevented){
     switchMode(false);action.focus()
   }
 })
}
function switchMode(value){
 value=false // Studio core: Explain is off
 mode=value;lastKey='';sync();pane.scrollTop=0
}
function columnsUI(cols){
 const list=app.columnView(),hidden=new Set(list.hidden)
 const serial=JSON.stringify([cols,list.hidden])
 if(prevCols===serial)return
 prevCols=serial;sourceCols.replaceChildren()
 for(const col of cols.slice(0,12)){
   const el=button('column-'+sourceCols.children.length,'columns','Go to '+col+' in Data',()=>{
      app.setWorkspace('data')
      if(!app.visibleColumns().includes(col))app.setColumnFocus(false)
      api.goColumn(col)
   },col)
   el.insertAdjacentHTML('beforeend',icon('corner'))
   if(hidden.has(col)){el.disabled=true;el.title='Hidden column. Show it in Data to inspect it.'}
   sourceCols.append(el)
 }
 if(cols.length>12)text(sourceCols,'small','+ '+(cols.length-12)+' more in Data')
}
function describeDocuments(){
 for(const btn of all('#ps-project-nav [data-project-chart-id]')){
   if(btn.dataset.cvKind)continue
   const d=app.charts().find(c=>c.id===btn.dataset.projectChartId), kind=d&&labels[d.module]?d.module:'layout'
   btn.dataset.cvKind=kind
   if(isM&&kind!=='layout'){
      const label=btn.lastElementChild
      if(label)text(label,'small',labels[kind],'cv-type')
      const full=btn.dataset.tip||d.name
      btn.dataset.tip=full+' · '+labels[kind]
      btn.setAttribute('aria-label',full+', '+labels[kind])
   }
 }
}
function updateVariation(w,card,graph,live,desktop){
 const chart=w==='chart'&&!!card,enabled=desktop&&chart
 if(!enabled||live)collapsed=false
 else if(pairOverride!==null){collapsed=pairOverride;pairOverride=null}
 if(!chart||live)mode=false
 if(requestedPanel!==null&&(!chart||!live||requestedPanel!==card?.id)){
    if(chart&&!live&&card.id===requestedPanel){mode=true;lastKey='';pane.scrollTop=0}
    requestedPanel=null
 }
 if(prevDoc!==card){lastKey='';prevDoc=card;if(mode)pane.scrollTop=0}
 setClass('cv-collapsed',enabled&&collapsed)
 toggle.hidden=!enabled||live
 toggle.setAttribute('aria-expanded',String(!collapsed))
 const t=app.project.table,cols=chart&&t?api.columns():[]
 railInfo.hidden=!t||(isP&&!cols.length)
 if(!railInfo.hidden){
   const data=$('ps-datainfo').textContent
   labelIf(sourceLabel,t.name||'Data')
   labelIf(caseLine,data.startsWith(t.name)?data.slice(t.name.length).replace(/^ - /,'').replace(' x ',' × '):data)
   if(isP)columnsUI(cols)
   scopeLink.hidden=!cols.length
 }
 if(isM)describeDocuments()
 if(!isR){
   const valid=chart&&!!graph&&!live
   $('pd-quick').hidden=desktop||!valid
   $('pd-read-chart').hidden=!valid||!document.body.classList.contains('ps-phone')
   if(!valid)mode=false
   action.disabled=!valid
   action.setAttribute('aria-pressed',String(mode===true))
   updateStudioTabs(valid,live,graph,chart,desktop)
   if(chart&&!live)labelIf($('ps-inspector-title'),mode?'Read the chart':'Chart setup')
   chartPane.classList.toggle('cv-show',!!mode)
   panel.hidden=!mode
   const size=valid&&isP?app.exportSize():null
   if(isP){
     meta.hidden=!valid||mode
     if(valid){
       if(!meta.hasChildNodes()){
         const row=div('cv-measure')
         row.innerHTML=icon('size');text(row,'span','Chart area');text(row,'b','')
         meta.append(row)
         text(meta,'p','Export adds space for elements outside this area.','cv-area-hint')
         const links=div('cv-links')
         links.append(button('check','check','Run chart checks',()=>app.runCommand('help-lint'),'Check chart'),
             button('output','out','Open export settings',()=>$('ps-export').click(),'Export…'))
         meta.append(links)
       }
       labelIf(q('b',meta),size.w+' × '+size.h+' px')
     }
   }
   if(mode&&valid){
      const key=JSON.stringify([mode,app.project.name,card.id,card.module,card.name,card.roles[card.module],size,$('ps-status-selection').textContent,$('ps-status-context').textContent])
      if(window.studioExplain){
          window.studioExplain.update(card,key,panel,topics[card.module],()=>writeDetails(card,size))
       }else if(key!==lastKey){lastKey=key;writeDetails(card,size)}
   }else {lastKey='';window.studioExplain?.leave()}
 }
 blueUpdate(w,card,desktop,live)
 studioFormat.sync(chart,card,desktop||body.classList.contains("ps-phone"),graph,live)
}
function writeDetails(card,size){
 panel.replaceChildren()
 const facts=app.chartProvenance(), selection=$('ps-status-selection').textContent
 const title=topics[card.module]
 if(title){
   text(panel,'h2',title[0])
   const xy=card.module==='xyplotbuilder'&&card.roles[card.module]
   const group=xy&&xy.groupVar
   text(panel,'p',xy&&xy.xvar&&xy.yvar?('Find '+xy.xvar+' on the x axis and '+xy.yvar+' on the y axis. '+(group?'The points are grouped by '+group+'. Compare the pattern within each group.':'Follow the point cloud from left to right.')):title[1])
   const note=div('cv-note')
   text(note,'strong','In this chart')
   text(note,'p',selection)
   panel.append(note)
 }else{
   text(panel,'h2',card.name)
   text(panel,'p',app.project.name)
 }
 const defs=doc.createElement('dl');defs.className='cv-facts'
 for(const [key,val] of facts){
    if(title&&['Drawn with','Rows'].includes(key))continue
    if(key==='Missing data'&&selection.includes(val))continue
    text(defs,'dt',key);text(defs,'dd',val)
 }
 panel.append(defs)
 if(title){
   const prompt=div('cv-question')
   text(prompt,'div','Try a prediction','cv-caption')
   text(prompt,'p',title[2])
   const reveal=doc.createElement('details')
   text(reveal,'summary','Show explanation');text(reveal,'p',title[3])
   prompt.append(reveal);panel.append(prompt)
   const links=div('cv-links')
   links.append(button('glossary','lesson','Open the glossary',()=>app.runCommand('help-glossary'),'Glossary'))
   panel.append(links);if(guide)showLocations(card)
 }else if(selection)text(panel,'p',selection,'cv-note')
}
// The same document model, commands, panel and chart remain in each copy.
const blueStyle=body.dataset.study,canvas=blueStyle==='canvas',guide=blueStyle==='guide'
let btnSize,btnRecord,question,foot,questionText
Object.assign(icons,{
 prev:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',
 inspector:'M4 5h16v14H4zM14 5v14M17 9h.3M17 12h.3',
 clear:'m3 13 9-10a1.8 1.8 0 0 1 2.5 0l6 5.5a1.8 1.8 0 0 1 .2 2.4L14 19H9L3 13Zm5-5 9 8M5 22h16',
 locate:'M2 12h4m12 0h4M12 2v4m0 12v4M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
})
// The individual controls, including all font and scope buttons, are Pandion's own.
const editorName=body.dataset.editor,editorDock=$('ps-engine-dock-slot')
const editorPaths={
  type:'M4 7V4h16v3M12 4v16m-4 0h8',pencil:'m4 16 12-12a2 2 0 0 1 3 3L7 19l-4 1 1-4Zm10-10 3 3',
  dots:'M4 3v17h17M8 14h.01m1-5h.01m4 3h.01m3-5h.01m3 3h.01',
  axis:'M4 3v17h17M4 8h3m-3 6h3m3 6v-3m6 3v-3',
  xTitle:'M4 4v13h16M8 20h8M9 6l6 7M15 6l-6 7',
  yTitle:'M7 4v15h14M4 7v9m7-10 4 5 4-5m-4 5v4',
  groupTitle:'M4 5h3v3H4zm0 6h3v3H4zm0 6h3v3H4zM11 6.5h9m-9 6h7m-7 6h9',
  global:'M4 6h3m4 0h9M4 12h9m4 0h3M4 18h3m4 0h9M7 4h4v4H7zm6 6h4v4h-4zm-6 6h4v4H7z',
  list:'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16',size:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 9h6v6H9z',
  check:'m5 12 4 4 10-10',split:'M4 4h6v16H4zM14 4h6v16h-6z',
  stroke:'M3 18 9 9l6 5 6-9M3 21h18', colors:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4 2 2 0 0 1 1-4h3c5 0 3-10-6-10Zm-5 9h.1m2-4h.1m5-1h.1m3 3h.1'
}
function edIcon(key){
 const el=doc.createElementNS('http://www.w3.org/2000/svg','svg')
 el.setAttribute('viewBox','0 0 24 24');el.setAttribute('width','16');el.setAttribute('height','16')
 el.setAttribute('class','ed-icon');el.setAttribute('aria-hidden','true')
 const part=doc.createElementNS(el.namespaceURI,'path')
 part.setAttribute('d',editorPaths[key]||editorPaths.pencil);el.append(part);return el
}
function edAttach(el,key){
 if(!el)return
 const old=q(':scope > svg.ed-icon',el)
 if(old?.dataset.sign===key)return
 let node=edIcon(key);node.dataset.sign=key
 old?old.replaceWith(node):el.prepend(node)
}
const edStrips=[]
function editorStrip(){
 const strip=div('ed-jump')
 strip.setAttribute('role','group');strip.setAttribute('aria-label','Edit a chart element')
 for(const [k,title,cap] of [['xTitle','X title','Edit horizontal axis title'],['yTitle','Y title','Edit vertical axis title'],['groupTitle','Legend','Edit legend title'],['global','Settings','Open chart settings']]){
    const b=doc.createElement('button');b.type='button';b.dataset.jump=k;b.append(edIcon(k),doc.createTextNode(title))
    b.title=cap;b.setAttribute('aria-label',cap)
    b.addEventListener('click',event=>{
      event.stopPropagation()
      requestAnimationFrame(()=>{
      const svg=q('#psroot svg[data-role=gb2-chart-svg]')
      if(!svg?.__editorTarget?.(k,true))return
      requestAnimationFrame(()=>{
        pane.scrollTop=0
        if(chartPane.classList.contains('ps-dock-live'))q('.ed-jump button[data-jump='+k+']',$('ps-engine-dock'))?.focus({preventScroll:true})
      })
      })
    })
    strip.append(b)
 }
 edStrips.push(strip)
 return strip
}
function edSelect(){
 const t=q('[data-role=gb2-crumb]>span:last-child',editorDock)?.textContent.trim()||''
 return /^(x|horizontal)[ -]axis title/i.test(t)?'xTitle':/^(y|vertical)[ -]axis title/i.test(t)?'yTitle':/^legend title/i.test(t)?'groupTitle':/^chart settings/i.test(t)?'global':''
}
function updateEditorDock(){
 if(!body.classList.contains('pd-desktop')||!chartPane.classList.contains('ps-dock-live'))return
 const crumb=q('[data-role=gb2-crumb]',editorDock)
 const isText=!!q('[data-field=text-content]',editorDock),isSettings=!!q('[data-gs-tab=appearance]',editorDock)
 const isMarker=!!q('[data-ps-tab=point]',editorDock)
 const bar=q('.ps-dock-bar',chartPane),title=edSelect()
 const sym=isText?'type':isSettings?'global':isMarker?'dots':q('[data-role=st-close-btn]',editorDock)?'list':/axis/i.test(crumb?.textContent)?'axis':'pencil'
 edAttach(q('.ps-dock-bar-label',bar),sym)
 const panel=q('.gb2-panel',editorDock)
 if(!panel)return
 if(editorName==='navigator')for(let strip of edStrips)for(let b of strip.children){
    const active=b.dataset.jump===title
    if(active!==b.hasAttribute('aria-current'))active?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current')
 }
 // Title, size, palette and rotation are laid out as rows, without replacing the fields.
 for(const [k,child] of [['title','[data-field=text-content]'],['size','[data-field=size-num]'],['rotate','[data-field=rotation-num]'],['ink','[data-tx-palette-target="color-btn"]']]){
   const el=isText&&!panel.querySelector('.af-editor')?q(child,panel):null
   const row=el?.parentElement?.parentElement
   if(row&&row.dataset.edRow!==k)row.dataset.edRow=k
 }
 const sizeLabel=q('[data-ed-row=size]>label',panel)
 if(sizeLabel?.textContent.trim()==='Size')sizeLabel.textContent='Font size'
 for(const span of all('span',panel))if(!span.children.length&&/^or use the HSV picker on the right\.?$/i.test(span.textContent.trim())){
   span.textContent='Select the large swatch for a custom color.'
   span.dataset.edHelp='1'
 }
 for(const btn of all('[data-role=inspector-bodyrow] button',panel)){
   if(btn.style.height==='44px'&&Array.from(btn.attributes).some(a=>/^data-[a-z]{2,4}-btn$/.test(a.name))&&!btn.hasAttribute('data-ed-tile'))btn.dataset.edTile='1'
   if(btn.style.width.includes('gb2-chip')&&!btn.hasAttribute('data-tx-palette')&&!btn.hasAttribute('data-ed-swatch'))btn.dataset.edSwatch='1'
 }
 for(const r of all('[data-ed-row] input[type=range]',panel))editorRange(r)
 // Read the engine's inline state. Some controls have no aria-pressed state.
 for(const b of all('[data-gb2-promoted-tabbar]>button,[data-role=scope-title-host] button,[data-role=bs-title-scope] button,[data-ed-tile],[data-pshape],[data-size-unit],[data-aspect-ratio],[data-border-opt],[data-ss-val],[data-tab].gb2-pkr-tab,[data-field=bold],[data-field=italic],[data-orient-opt]',panel)){
   let selected=b.style.fontWeight==='600'||b.style.fontWeight==='700'
   if(b.closest('[data-role=scope-title-host],[data-role=bs-title-scope]')||b.matches('[data-field=bold],[data-field=italic]'))selected=b.style.color==='white'||b.style.color==='rgb(255, 255, 255)'
   else if(!b.parentElement.hasAttribute('data-gb2-promoted-tabbar'))selected=/^rgb\(2[23]\d, 24\d, 25\d\)$/.test(b.style.backgroundColor)||b.style.color==='rgb(26, 95, 180)'
   if(selected!==b.hasAttribute('data-ed-on'))b.toggleAttribute('data-ed-on',selected)
 }
}
function editorRange(r){
 const val=Math.min(100,Math.max(0,(+r.value- +r.min)/((+r.max- +r.min)||1)*100)).toFixed(2)+'%'
 if(r.style.getPropertyValue('--value')!==val)r.style.setProperty('--value',val)
}
function editorsStart(){
 editorDock.addEventListener('input',event=>{
   if(event.target.matches('[data-ed-row] input[type=range]'))editorRange(event.target)
   if(event.target.matches('[data-ed-row] input[type=number]'))requestAnimationFrame(updateEditorDock)
 })
 edAttach($('ps-dock-done'),'check')
 for(const [key,k] of [['ps-varbox-toggle','list'],['ps-sizeview-toggle','size']])edAttach($(key),k)
 if(editorName==='navigator'){
   const entry=div('ed-entry');text(entry,'div','Edit chart','ed-cap')
   entry.append(editorStrip());chartPane.insertBefore(entry,q('.ps-controls-row',chartPane))
   $('ps-engine-dock').insertBefore(editorStrip(),editorDock)
 }
 let ticket=0
 const observer=new MutationObserver(()=>{
   if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;updateEditorDock();studioFormat.updateDetail()})
 })
 observer.observe(editorDock,{subtree:true,childList:true,attributes:true,attributeFilter:['style','aria-pressed']})
}
function editorsSync(active,live){
 if(!body.classList.contains('pd-desktop'))return
 if(editorName==='studio'){
  for(let head of all('.ps-role-section-heading',chartPane))edAttach(head,/split/i.test(head.textContent)?'split':'axis')
 }
 if(editorName==='navigator'){
   const svg=active&&q('#psroot svg[data-role=gb2-chart-svg]')
   for(let strip of edStrips)for(let b of strip.children){
     const enabled=!!svg?.__editorTarget?.(b.dataset.jump)
     if(b.disabled===enabled)b.disabled=!enabled
     if(!live)b.removeAttribute('aria-current')
   }
 }
 if(live)updateEditorDock()
}

function blueStart(){
 for(const [target,name] of [[$('ps-reset'),'Reset chart styling'],[$('ps-load'),'Open data or project'],[$('ps-save'),'Save project']]){
   target.setAttribute('aria-label',name)
   if(!target.dataset.tip)target.dataset.tip=name
   for(const t of [...target.childNodes])if(t.nodeType===3&&t.textContent.trim()){
      const label=doc.createElement('span');label.textContent=t.textContent.trim();t.replaceWith(label)
   }
 }
 $('ps-reset').insertAdjacentHTML('afterbegin',icon('clear'))
 for(const btn of [home,search,nav,keep,present,toggle]){
   btn.dataset.tip=btn.title;btn.removeAttribute('title')
 }
 q('.ps-brand').dataset.tip='Open start screen'
 nav.setAttribute('aria-controls','ps-project-panel')
 toggle.innerHTML=icon('inspector')
 for(const b of all('#pd-dest button'))b.dataset.tip=b.textContent
 if(!canvas)q('span',baseTab).textContent='Chart setup'
 if(canvas){
   foot=div('mb-foot','mb-foot');foot.hidden=true
   btnSize=button('dimensions','size','Adjust chart dimensions in Size & view',()=>{
     if(chartPane.classList.contains('ps-dock-live'))$('ps-dock-done').click()
     if(collapsed)toggle.click()
     if(api.narrow())api.narrowSet('inspector')
     studioFormat.setup()
     switchMode(false)
     requestAnimationFrame(()=>{
       const a=$('ps-sizeview-toggle')
       if(a.getAttribute('aria-expanded')==='false')a.click()
       a.focus({preventScroll:true})
       $('ps-sizeview').scrollIntoView({block:'nearest'})
     })
   },'Chart area')
   makeFigureDetails()
   foot.append(btnSize,btnRecord);work.append(foot,detailsBox);editorsStart()
 }
 if(guide){
   question=button('read-guide','lesson','Open the reading guide',()=>{switchMode(true);action.focus()},'')
   const copy=div('mb-ask')
   text(copy,'small','Read this chart')
   questionText=text(copy,'strong','')
   question.append(copy);question.insertAdjacentHTML('beforeend',icon('next'))
   q('.ps-assign',chartPane).append(question)
   doc.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&markKey){e.preventDefault();e.stopPropagation();unmark()}
   },true)
   doc.addEventListener('pointerdown',e=>{if(!e.target.closest('.mb-locate'))unmark()},true)
   window.addEventListener('resize',unmark)
   $('ps-main-workspace').addEventListener('scroll',unmark)
 }
}
function blueUpdate(w,card,desktop,live){
 const active=desktop&&w==='chart'&&card&&!focus&&!!q('#psroot svg[data-role=gb2-chart-svg]')
 updateHints(desktop,live)
 if(canvas){
   const index=new Map(app.charts().map(x=>[x.id,x]))
   for(const item of all('#ps-project-nav [data-cv-kind]:not([data-cv-kind=layout])')){
     const box=q('.ps-nav-icon',item)
     const itemCard=index.get(item.dataset.projectChartId),kind=item.dataset.cvKind
     const type=itemCard?.options?.[kind]?.graphType
     const iconKey=kind+'-'+(type||'')
     if(!box||box.dataset.mbType===iconKey)continue
     const art=(type&&app.blueTypeIcon(type,'mb-graph-shape'))||app.blueFamilyIcon(kind,'mb-graph-shape')
     if(art){box.innerHTML=art;box.dataset.mbType=iconKey}
   }
   editorsSync(active,live)
   detailsSync(w,card,active,desktop)
 }
 if(guide){
   const topic=active&&topics[card.module]
   question.hidden=!topic||live||!!mode
   if(topic)labelIf(questionText,topic[0])
   if(markKey&&(!active||live||!mode||collapsed||!markKey.isConnected||!markTarget?.isConnected))unmark()
 }
}
let markKey=null,markTarget=null,markBox=null
function unmark(){
 if(markKey)markKey.setAttribute('aria-pressed','false')
 if(markBox)markBox.remove()
 markTarget=markKey=markBox=null
}
function showLocations(card){
 unmark()
 const roles=card.roles[card.module]||{}
 const row=div('mb-locate')
 text(row,'div','Find on the chart','cv-caption')
 const choices=div('mb-localizer')
 row.append(choices)
 function match(label){
   return all('#psroot svg[data-role="gb2-chart-svg"] text').filter(n=>n.textContent.trim()===String(label).trim()&&n.getBoundingClientRect().width>0)
 }
 const names=[['x','X axis',roles.xvar],['y','Y axis',roles.yvar],['group','Group',roles.groupVar||roles.betweenVar]]
 for(const [id,title,key] of names){
   if(!key||match(key).length!==1)continue
   const item=button('locate-'+id,'locate','Highlight '+key+' in the figure',()=>{
     if(markKey===item){unmark();return}
     unmark()
     const t=match(key)
     if(t.length!==1)return
     const r=t[0].getBoundingClientRect(),bounds=$('ps-main-workspace').getBoundingClientRect()
     if(r.top<bounds.top||r.bottom>bounds.bottom||r.left<bounds.left||r.right>bounds.right){
       t[0].scrollIntoView({block:'nearest',inline:'nearest'})
     }
     const pos=t[0].getBoundingClientRect()
     markBox=div('mb-mark');markBox.setAttribute('aria-hidden','true')
     Object.assign(markBox.style,{left:(pos.x-6)+'px',top:(pos.y-4)+'px',width:(pos.width+12)+'px',height:(pos.height+8)+'px'})
     body.append(markBox);markKey=item;markTarget=t[0]
     item.setAttribute('aria-pressed','true')
   },title)
   item.setAttribute('aria-pressed','false')
   choices.append(item)
 }
 if(choices.children.length)q('.cv-note',panel).after(row)
}
// The table is still Pandion's own. Offer visible horizontal navigation where the OS hides the scroll bar.
let paneNumber=0
const hintGroups=new Map()
function updateHints(desktop,live){
 const visible=new Set(desktop&&live?all('#ps-engine-dock-slot [data-st-scroll]'):[])
 for(const [node,group] of hintGroups)if(!visible.has(node)){
   group.observer.disconnect();node.removeEventListener('scroll',group.draw)
   group.tools.remove();hintGroups.delete(node)
 }
 for(const node of visible){
   if(hintGroups.has(node)){hintGroups.get(node).draw();continue}
   const table=node.querySelector('table')
   if(!table)continue
   const tools=div('pf-hint')
   const counter=text(tools,'span','','pf-count'),n=++paneNumber
   function move(dir){
     node.scrollBy({left:dir*Math.max(48,Math.floor(node.clientWidth*0.64)),behavior:'instant'})
     draw()
   }
   const back=button('left-'+n,'prev','Scroll table left',()=>move(-1),'')
   const next=button('right-'+n,'next','Scroll table right',()=>move(1),'')
   tools.append(back,next);tools.hidden=true
   function draw(){
     const rest=node.scrollWidth-node.clientWidth
     tools.hidden=rest<=2||!node.clientWidth
     if(tools.hidden)return
     const left=node.scrollLeft>1,right=node.scrollLeft<rest-1
     back.setAttribute('aria-disabled',String(!left))
     next.setAttribute('aria-disabled',String(!right))
     labelIf(counter,left?(right?'More columns on both sides':'More columns to the left'):'More columns to the right')
   }
   let frame=0
   const observer=new ResizeObserver(()=>{
     if(!frame)frame=requestAnimationFrame(()=>{
       frame=0
       if(hintGroups.get(node)?.observer===observer)draw()
     })
   })
   hintGroups.set(node,{tools,observer,draw})
   node.after(tools);node.addEventListener('scroll',draw,{passive:true})
   observer.observe(node);observer.observe(table);draw()
 }
}

if(doc.readyState==='complete')start();else window.addEventListener('load',start,{once:true})
})()
