(()=>{
'use strict'
const $=(s,p=document)=>p.querySelector(s),all=(s,p=document)=>Array.from(p.querySelectorAll(s))
window.firstChartRender=(payload,settings)=>engine({payload,settings},true)
function engine(input,previewOnly){
 const frame=document.createElement('iframe')
 frame.setAttribute('aria-hidden','true');frame.tabIndex=-1
 frame.style.cssText='position:fixed;left:-4000px;top:0;width:1480px;height:1040px;visibility:hidden;pointer-events:none;border:0'
 document.body.append(frame)
 try{
  const w=frame.contentWindow,d=w.document
  for(const name of ['__trialLocal','__trialSession']){
   const map=new Map()
   w[name]={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear(),key:i=>[...map.keys()][i],get length(){return map.size}}
  }
  for(const key of ['templates','ps-stat','ps-data','graphbuilder2.min']){
   const script=d.createElement('script')
   script.textContent=document.getElementById('nr-src-'+key).textContent
   d.head.append(script)
  }
  const host=d.createElement('div')
  host.id='psroot';host.className='graphbuilder2-host'
  host.style.cssText='width:1050px;height:880px;position:relative;font-family:Arial'
  d.body.append(host)
  Object.assign(w,input.settings)
  w.__gb2_authoritativeRender=true
  w.GraphBuilder2.render('psroot',w.structuredClone(input.payload))
  const btn=$('[data-role="chart-toolbar"] button[title="Statistics"]',host)
  if(btn&&!previewOnly)btn.click()
  return {frame,w,d,host,btn}
 }catch(e){frame.remove();throw e}
}

const app=()=>window.PS_SHELL,bridge=()=>window.notebookBridge
const unique=a=>[...new Set(a.filter(Boolean))]
const clean=s=>String(s??'').trim().replace(/\s+/g,' ')
const pretty=s=>clean(s).replaceAll('_',' ').replace(/^./,a=>a.toUpperCase())
const word=s=>clean(s).replaceAll('_',' ')
const node=(tag,cls='',s)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(s!=null)el.textContent=s;return el}
const div=(cls,...kids)=>{const el=node('div',cls);el.append(...kids);return el}
const span=(s,cls)=>node('span',cls,s)
const paths={
 lock:'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
 page:'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6m-6 4h6',
 zoom:'M15.5 15.5L21 21M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M7 10.5h7m-3.5-3.5v7',
 sigma:'M19 7V4H5l8 8-8 8h14v-3',
 copy:'M9 9h11v12H9zM15 6V3H4v12h2',
 up:'M6 15l6-6 6 6',arrow:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
 bar:'M4 20h16M6 16v-5m6 5V4m6 12V8',
 line:'M3 19h18M4 14l5-6 5 3 6-7',
 external:'M13 4h7v7m0-7L10 14m0-9H4v15h15v-6',
 print:'M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1',
 fold:'M6 3l6 5 6-5M6 21l6-5 6 5M4 12h16',
 unfold:'M6 8l6-5 6 5M6 16l6 5 6-5M4 12h16',
 check:'M4 12l5 5L20 6',x:'M6 6l12 12M6 18L18 6',
 keep:'M6 3h12v18l-6-4-6 4zM9 9h6m-3-3v6',
 export:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
 book:'M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1zM12 5v15',
 refresh:'M20 9a8 8 0 1 0 0 6M20 4v5h-5',
}
function icon(name){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','nr-icon');s.setAttribute('aria-hidden','true')
 const p=document.createElementNS(s.namespaceURI,'path')
 p.setAttribute('d',paths[name]);s.append(p);return s
}
function btn(text,key,fn,cl='nr-btn',aria){
 const b=node('button',cl);b.type='button'
 if(key)b.append(icon(key));if(text)b.append(span(text))
 if(aria){b.title=aria;b.setAttribute('aria-label',aria)}
 b.addEventListener('click',e=>{e.stopPropagation();fn(b,e)})
 return b
}
function titleFor(c){
 const r=c.roles?.[c.module]||{}

 if(c.module==='plotbuilder'&&r.yvar&&r.xvar)return pretty(r.yvar)+' by '+word(r.xvar)
 if(c.module==='rmplotbuilder'&&r.measures?.length){
  const weeks=r.measures.map(m=>m.match(/^(.+)_wk\d+$/i))
  if(weeks.every(x=>x&&x[1]===weeks[0][1]))return pretty(weeks[0][1])+' across weeks'
  return 'Repeated measures'+(r.betweenVar?' by '+word(r.betweenVar):'')
 }
 if(r.xvar&&r.yvar)return pretty(r.yvar)+' and '+word(r.xvar)
 return ({freqplotbuilder:'Frequencies',distplotbuilder:'Distribution',corrplotbuilder:'Correlation matrix',likertplotbuilder:'Item responses'})[c.module]||'Chart setup'
}
function dataText(el){
 const copy=el.cloneNode(true)
 all('button,select,svg,input,[data-cmp-chev],[data-cmp-sectally],[data-cmp-tally]',copy).forEach(x=>x.remove())
 return clean(copy.textContent)
}
const number=v=>String(v).replace(/^-(?=[\d.])/,'−')
const val=s=>Number.isFinite(s)?s:null
function ciPlot(lo,mid,hi,color){
 return {lo:val(lo),mid:val(mid),hi:val(hi),color}
}
function plotScale(rows){
 let left=Infinity,right=-Infinity
 for(const {plot} of rows)if(plot?.lo!=null&&plot?.hi!=null&&plot?.mid!=null){left=Math.min(left,plot.lo);right=Math.max(right,plot.hi)}
 return left<right?{left,right}:null
}
function descSection(t,pane){
 let api=pane
 while(api&&!api.studioStats)api=api.parentElement
 api=api?.studioStats
 const rows=all('tr[data-link]',t)
 if(!api||api.faceted||api.rows.length!==rows.length||!rows.length||!rows.every(r=>r.cells.length===9))return
 const grouped=!!api.data.hasGroups,rm=api.kind==='rm'
 const roles=pane.ownerDocument.nrRoles
 const x=rm?'Measure':pretty(roles.xvar)||'Category',g=pretty(rm?roles.betweenVar:roles.groupVar)||'Group'
 const names=Array.from(t.rows[0].cells,dataText)
 const within=names[6].includes('within')
 const ci=names[7].replace(/ lower.*/i,'')
 const headers=[x,...(grouped?[g]:[]),'n','Mean','SD','SE','Median','Mode',ci]
 const set=rows.map((row,i)=>{
  const [a,b]=JSON.parse(row.dataset.link)[0],v=api.rows[i]
  if(v.hidden||!Number.isFinite(v.mean)||String(v.bar.x)!==String(a)||String(v.bar.group??'')!==b)return
  const [name,n,mean,median,mode,sd,se,lo,hi]=Array.from(row.cells,cell=>number(dataText(cell)))
  const mark=api.targets(a,b)?.[0]
  const color=($('[data-role="line-marker"]',mark||row)||mark)?.getAttribute('fill')
  const ink=color&&/^#[\da-f]{3,8}$/i.test(color)?color:'#2c609e'
  const good=[mean,lo,hi].every(v=>v!==''&&Number.isFinite(+v.replace('−','-')))
  const cells=[a,...(grouped?[b]:[]),n,mean,sd,se,median,mode,good?'['+lo+', '+hi+']':'—']
  return {cells,ink,targets:[[String(a),b]],plot:good?ciPlot(+lo.replace('−','-'),+mean.replace('−','-'),+hi.replace('−','-'),ink):null}
 })
 if(set.some(x=>!x))return
 const ties=set.some(r=>r.cells.at(-2).includes('*'))
 const ns=unique(api.rows.map(r=>r.ciN))
 const help=within?'SE and intervals use the within-subject method'+(ns.length===1?' with '+ns[0]+' complete cases':'')+'.':''
 return {headers,rows:set,left:grouped?2:1,scale:plotScale(set),axis:'Mean & '+ci,help:[help,ties?'* Multiple modes. The smallest is shown.':''].filter(Boolean).join('  ')}
}
function pairsSection(pane){
 const result=window.notebookPairs(pane)
 if(!result)return
 const {choices,method,adjusted,alpha}=result
 const tests=unique(choices.map(r=>r.test)),syms=unique(choices.map(r=>r.sym))
 const both=tests.length>1,anyCI=choices.some(r=>r.ci!=='—'),paired=choices.every(r=>r.n.includes('pair'))
 const headers=['Comparison',...(both?['Test']:[]),paired?'Pairs':'n', 'Statistic',syms.length===1?syms[0]:'Effect',...(anyCI?['95% CI']:[]),...(adjusted?['Raw p','Adj. p']:['p'])]
 const rows=choices.map(({targets,...ch})=>({choice:ch,targets,group:ch.head,sig:ch.sig,
  cells:[ch.name,...(both?[ch.test]:[]),paired?ch.n.split(' ')[0]:ch.n,ch.stat,syms.length===1?ch.effect:ch.sym+' = '+ch.effect,...(anyCI?[ch.ci]:[]),...(adjusted?[ch.raw,ch.p]:[ch.p])]}))
 const info=[both?'':tests[0],adjusted?method:'Unadjusted','α = '+alpha].filter(Boolean).join('  ·  ')
 return {rows,headers,left:both?2:1,info,interactive:true,help:[!paired?'Sample sizes follow the comparison order.':'',anyCI?'Intervals describe effect sizes.':'',adjusted?'The adjustment applies to p values.':'','Bold p values meet the selected threshold.'].filter(Boolean).join(' ')}
}
function scoreNote(text){
 return text.includes('(R)')?text.replace('per-level columns are the percent choosing each response',
  'percentages show scores after any reversal'):text
}
function scoredRow(row,headers){
 if(!Array.isArray(row.levels)||row.responses)return row
 const recorded=row.levels.filter(v=>v!=null)
 if(recorded.length<2)return row
 const scores=[...recorded].reverse()
 let j=0
 if(!row.levels.every((v,i)=>v==null||clean(scores[j++]+' %')===headers[i]))return row
 j=0
 return {...row,responses:row.levels,levels:row.levels.map(v=>v==null?null:scores[j++])}
}
function simpleTable(table,part,live=false){
 const trs=Array.from(table.rows)
 if(trs.length<2)return
 const headers=Array.from(trs[0].cells,c=>dataText(c).replace(/[▲▼▾▴]/g,'').trim())
 let group=''
 const rows=[]
 for(const tr of trs.slice(1)){
  if(tr.cells.length===1&&tr.cells[0].colSpan>1){group=dataText(tr.cells[0]);continue}
  const cells=Array.from(tr.cells,c=>number(dataText(c)))
  if(part==='omnibus'&&headers[0]==='Effect'){
   cells[0]=pretty(cells[0].replace(/^Main effect of /,'').replace(/^Interaction /,''))
  }
  const bold=Array.from(tr.cells).findIndex(c=>$('[data-cmp-sig]',c))
  if(cells.length===headers.length){
   const term=part==='omnibus'&&headers[0]==='Effect'?$('[data-stterm]',tr.cells[0])?.dataset.stterm:null
   const row={cells,bold,group,...(term?{term}:{})}
   if(live)row.tr=tr
   if(tr.dataset.link){
    try{
     const v=JSON.parse(tr.dataset.link)
     if(Array.isArray(v)&&v.length&&v.every(k=>Array.isArray(k)&&k.length===2&&k.every(x=>typeof x==='string')))row.targets=v
    }catch{}
   }
   if(part==='means'&&row.targets){
    row.levels=Array.from(tr.cells,cell=>{
     const el=cell.querySelector('[data-lk-pct]')
     if(!el)return null
     if(live)el.dataset.recorded??=el.dataset.level
     return el.dataset.recorded??el.dataset.level??null
    })
   }
   rows.push(part==='means'?scoredRow(row,headers):row)
  }
 }
 if(!rows.length)return
 if(headers.at(-1)===''&&rows.some(r=>r.cells.at(-1)))headers[headers.length-1]='Notes'
 if(part==='pairs'&&headers[0]===''){headers.shift();rows.forEach(r=>{r.cells.shift();r.bold--})}
 return {headers,rows,left:1}
}
function gather(c){
 const input=notebookInput(c)
 if(input.error)return {problem:clean(input.error.replace(/<[^>]*>/g,''))}
 const {frame,d,host,btn:stats}=engine(input)
 try{
  const facts=Object.fromEntries(input.facts),main=['rmplotbuilder','plotbuilder'].includes(c.module)
  d.nrRoles=c.roles[c.module]||{}
  // The pin already owns the exact image that was kept.
  const notes=[],parts=[]
  if(c.module==='rmplotbuilder'&&d.nrRoles.measures?.length)notes.push(['Measures',d.nrRoles.measures.join(' · ')])
  for(const [k,v] of input.facts)if(['Filter','Filter not applied','Excluded by hand','Missing data','Error bars','Error-bar method'].includes(k))notes.push([k,v])
  const tabs=Object.fromEntries(all('[data-st-tab]',d).map(t=>[t.dataset.stTab,clean(t.textContent)]))
  let panes=all('[data-st-pane]',d)
  if(!panes.length)panes=[d.body]
  const order=['desc','omnibus','pairs']
  if(main)panes.sort((a,b)=>order.indexOf(a.dataset.stPane)-order.indexOf(b.dataset.stPane))
  for(const pane of panes){
   const part=pane.dataset.stPane||'other'
   const name=tabs[part]||facts.Analysis
   const notesHere=unique(all('[data-st-note],[data-role=spher-check],[data-role=spher-note]',pane).map(n=>clean(n.textContent)))
   if(part==='other'){
    const selected=all('select',pane).filter(s=>!s.closest('[data-role=chart-toolbar]')&&s.closest('[data-gb2-inspector]')).map(s=>[s.getAttribute('aria-label'),s.selectedOptions[0]?.textContent].filter(Boolean).join(' · '))
    if(selected.length)notes.push(['Settings',unique(selected).join(' · ')])
   }
   for(let text of notesHere){
    text=text.replace(/^In effect:\s*/,'').replace(/^Same math as the bracket omnibus, over the visible chart\./,'Repeated-measures ANOVA.').replace('with a missing occasion','without an included measurement at every occasion')
    notes.push([name,part==='means'?scoreNote(text):text])
   }
   const tables=all('table',pane)
   for(const [i,table] of tables.entries()){
    let result
    if(main&&part==='pairs')result=pairsSection(pane)
    if(main&&part==='desc')result=descSection(table,pane)
    if(!result)result=simpleTable(table,part)
    if(!result)continue
    let title=name
    if(part==='means'&&result.rows?.some(r=>r.responses))
     result.help='For items marked (R), the percentages and mean use reversed scores. Recorded answers are unchanged.'
    if(part==='alpha'){
     const warning=$('[data-role=st-alpha-neg]',pane)
     if(warning){
      const items=clean(warning.textContent).replace(/^Heads up:\s*/,'').split(/ runs? against the other items/)[0]
      result.help='Check scoring direction. '+(items.length<=260?items:'One or more items')+' — negative correlation with the other items combined. Check the item wording before interpreting α.'
     }
    }
    if(c.module==='corrplotbuilder')title=i?'Correlations':'Matrix summary'
    if(c.module==='xyplotbuilder')title='Relationships'
    if(part==='omnibus'){
     result.info=notesHere[0]?.startsWith('Two-way')?'Two-way ANOVA · Type III':c.module==='rmplotbuilder'?'Repeated-measures ANOVA':''
     const rule=$('[data-st-act=omnispher]',pane)
     if(rule)result.info+='  ·  '+(rule.value==='none'?'No':rule.selectedOptions[0].textContent)+' sphericity correction'
    }
    if(c.module==='rmplotbuilder'&&titleFor(c).endsWith(' across weeks')){
     const week=x=>String(x).replace(/^(.+)_wk(\d+)$/i,'Week $2')
     const prettyWeeks=x=>String(x).split(' vs ').map(week).join(' vs ')
     if(part==='desc'&&result.headers[0]==='Measure')for(const r of result.rows)r.cells[0]=week(r.cells[0])
     if(part==='pairs'&&result.interactive)for(const r of result.rows){
      const shown=prettyWeeks(r.cells[0])
      if(shown!==r.cells[0]){
       r.choice.title=r.choice.title.replace(r.cells[0],()=>shown)
       r.cells[0]=shown
      }
     }
    }
    parts.push({...result,key:part+i,title})
   }
   if(!tables.length&&part!=='other'){
    const notice=dataText(pane)
    if(notice)parts.push({title:name,key:part,notice})
   }
  }
  // Only a complete set of identifiable cells can support an overall highlight.
  const desc=parts.find(t=>t.key==='desc0'),omni=parts.find(t=>t.key==='omnibus0')
  if(main&&desc?.rows?.length&&omni?.rows?.length&&desc.rows.every(r=>r.targets)){
   const targets=desc.rows.map(r=>r.targets[0])
   for(const r of omni.rows){
    if(!['mainEffect','interactionEffect','omnibusEffect','welchF'].includes(r.term))continue
    r.scope='overall'
    if(r.term==='interactionEffect')r.scope='interaction'
    if(r.term==='mainEffect'){
     const label=clean(r.cells[0]).toLowerCase()
     const match=desc.headers.slice(0,desc.left).map(s=>clean(s).toLowerCase())
     if(label===match[0]&&label!==match[1])r.scope='categories'
     if(label===match[1]&&label!==match[0])r.scope='groups'
    }
    r.targets=targets
   }
  }
  saveTargets(c.module,input.payload,parts)
  const noteText=host.__gb2_statsNote?.()
  if(noteText)notes.push(['Figure',clean(noteText)])
  const noteGroups=new Map()
  for(const [key,value] of notes){
   if(!noteGroups.has(key))noteGroups.set(key,[])
   noteGroups.get(key).push(value)
  }
  return {facts,scope:input.payload.studioScope,notes:[...noteGroups].map(([key,values])=>[key,unique(values).join(' ')]),parts,problem:!parts.length?(stats?'This analysis has no reportable tables yet.':'Statistics are unavailable for this chart.') : null}
 }finally{frame.remove()}
}
// Keep identifiers on the saved rows. A chart, display order or dataset
// outside this snapshot can never become a source of targets on reopen.
function saveTargets(module,payload,parts){
 const table=key=>parts.find(t=>t.key===key)?.rows||[]
 const str=v=>v==null?'':String(v)
 const main=module==='plotbuilder'||module==='rmplotbuilder'
 if(main)return
 if(payload.hasFacets||payload.facetCategories?.length||payload.xyStats?.some(x=>x.facet)||payload.bars?.some(x=>x.facet)){
  for(const t of parts)for(const r of t.rows||[])delete r.targets
  return
 }
 // Some renderer tables omit data-link. Index exact raw labels from the
 // same input, reject collisions and check sample sizes where available.
 const uniqueIndex=(values,label)=>{
  const lookup=new Map()
  for(const value of values){
   const key=str(label(value))
   lookup.set(key,lookup.has(key)?null:value)
  }
  return key=>lookup.get(key)
 }
 const group=str
 const matchN=(r,n)=>n!=null&&String(n)===r.cells[1]
 const bars=payload.bars||[]
 if(module==='corrplotbuilder'){
  const pairs=(payload.corrCells||[]).filter(c=>c.a!==c.b)
  const lookup=uniqueIndex(pairs,c=>c.a+' × '+c.b)
  for(const t of parts)for(const r of t.rows||[]){
   const v=lookup(r.cells[0])
   if(v&&(v.n==null||String(v.n)===r.cells.at(-1)))r.targets=[[v.a,v.b].sort()]
  }
 }
 if(module==='xyplotbuilder'){
  const lookup=uniqueIndex(payload.xyStats||[],v=>group(v.group)||'All points')
  for(const r of table('other0')){
   const hit=lookup(r.cells[0])
   if(hit&&matchN(r,hit.n))r.targets=[['',group(hit.group)]]
  }
 }
 if(module==='distplotbuilder'){
  const lookup=uniqueIndex(bars,v=>group(v.group)||'All data')
  for(const r of [...table('normality0'),...table('desc0')]){
   const hit=lookup(r.cells[0])
   if(hit&&matchN(r,hit.n))r.targets=[['',group(hit.group)]]
  }
 }
 if(module==='freqplotbuilder'){
  const counts=table('counts0')
  if(['pie','donut','pareto'].includes(payload.graphType)){
   const cat=b=>str(b.x)||str(b.group)
   const lookup=uniqueIndex(bars,cat)
   for(const r of counts){
    const hit=lookup(r.cells[0])
    if(hit&&matchN(r,hit.n))r.targets=[[cat(hit),'']]
   }
   // Match the entire ordered contrast. Never split on "vs", which can
   // itself be part of a category name. The plot may be in Pareto order.
   if(counts.every(r=>r.targets)&&counts.length<=120){
    const keys=counts.map(r=>r.targets[0])
    const find=uniqueIndex(keys.flatMap(a=>keys.filter(b=>b!==a).map(b=>[a,b])),([a,b])=>a[0]+' vs '+b[0])
    for(const r of table('pairwise0')){
     const hit=find(r.cells[0])
     if(hit)r.targets=hit
    }
   }
  }
  const test=table('chisq0')
  if(test.length===1&&counts.length&&counts.every(r=>r.targets))test[0].targets=counts.map(r=>r.targets[0])
 }
 if(module==='likertplotbuilder'){
  const mean=table('means0'),alpha=table('alpha0')
  if(alpha.length===1&&mean.length&&mean.every(r=>r.targets)&&String(mean.length)===alpha[0].cells[1])
   alpha[0].targets=mean.map(r=>r.targets[0])
 }
}

// Only capture() reads the calculation engine. All subsequent reads use the
// stored, detached table model plus the Notebook's original kept image.
function capture(chart){
 const {facts,notes,parts,problem,scope}=gather(chart)
 if(problem||!parts?.some(p=>p.rows?.length))return null
 const title=titleFor(chart),data=app().project.table
 const keepFacts=['Rows','Analysis','Excluded by hand','Filter']
 const info=Object.fromEntries(keepFacts.filter(key=>facts[key]).map(key=>[key,facts[key]]))
 const details=[['Source chart',chart.name+' · '+(info.Analysis||title)]]
 if(data?.name)details.push(['Data',data.name])
 const roles=chart.roles?.[chart.module]||{}
 const vars=scope?.columns||unique(Object.values(roles).flat().filter(x=>typeof x==='string'&&data?.columns?.[x]))
 if(vars.length)details.push(['Variables',vars.join(' · ')])
 // Record the excluded positions in the original row order, without values.
 if(data&&info['Excluded by hand']){
  const loc=[]
  const rows=Object.keys(data.excludedRows||{}).length?data.caseIds?.flatMap((id,i)=>data.excludedRows[id]&&!data.filterMask?.[i]?[i+1]:[]):[]
  if(rows?.length)loc.push('Whole rows '+rows.join(', '))
  for(const [column,cells] of Object.entries(data.excluded||{})){
   if(!vars.includes(column))continue
   const pos=Object.keys(cells).filter(i=>cells[i]&&!data.filterMask?.[i]&&!data.excludedRows?.[data.caseIds?.[i]]).map(i=>Number(i)+1).filter(Number.isFinite)
   if(pos.length)loc.push(column+' · '+(pos.length===1?'row ':'rows ')+pos.join(', '))
  }
  if(loc.length)details.push(['Positions at capture',loc.join('  /  ')])
 }
 const saved={version:1,title,name:chart.name,module:chart.module,facts:info,parts,notes:[...details,...notes]}
 return JSON.parse(JSON.stringify(saved))
}
function snapshot(pin){
 const s=pin.nrSaved
 if(!s||s.version!==1||typeof s.title!=='string'||!s.facts||!Array.isArray(s.notes)||!Array.isArray(s.parts))return null
 if(!s.notes.every(x=>Array.isArray(x)&&x.length===2))return null
 if(!s.parts.every(t=>t&&typeof t.title==='string'&&(typeof t.notice==='string'||(Array.isArray(t.headers)&&Array.isArray(t.rows)&&t.rows.every(r=>r&&Array.isArray(r.cells)&&(!r.choice||Array.isArray(r.choice.lines)&&Array.isArray(r.choice.why)&&typeof r.choice.n==='string'))))))return null
 if(s.module==='likertplotbuilder')return {...s,parts:s.parts.map(t=>t.key==='means0'&&t.rows&&t.headers?
  {...t,rows:t.rows.map(r=>scoredRow(r,t.headers))}:t)}
 return s
}
function finding(pin){return typeof pin.momText==='string'&&!!pin.momText.trim()}
function storedFigure(pin){return typeof pin.src==='string'&&/^data:image\/(?:svg\+xml|png|jpeg)[;,]/i.test(pin.src)?pin.src:''}
function labelFor(pin,record){return clean(pin.pageTitle)||clean(pin.momTitle)||record?.title||clean(pin.srcName)||'Figure'}
function kept(){
 const list=[]
 for(const board of bridge().boards())for(const [i,pin] of board.pins.entries()){
  const saved=snapshot(pin)
  list.push({board,pin,index:i+1,saved,isFinding:finding(pin),title:labelFor(pin,saved)})
 }
 return list
}
const plural=(n,word)=>n+' '+word+(n===1?'':'s')
function readableDate(at){
 const d=new Date(at)
 return at&&Number.isFinite(d.getTime())?d.toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''
}

const side=node('aside','nr-panel'),outline=div('nr-outline'),panel=div('nr-context')
const asideHead=node('h2','','In this section')
side.id='nr-side';side.setAttribute('aria-label','Notebook navigation and comparison')
side.append(asideHead,outline,panel)
let exampleReport=null
let report,stream,native,tools,zoom,mounted=false,mode='both',every=false,current=false,refresh=0
let blocks=[],anchors=[],chosen,activeDoc,previousBoard,rendered=false,revealId=null
const allPages=div('nr-scroll nr-pages nr-sheet')
allPages.id='nr-all';allPages.tabIndex=0;allPages.setAttribute('aria-label','Statistics from all sections')
const announce=t=>bridge().notice(t)
const titles={fig:'Figures',both:'Figures + Statistics',stats:'Statistics'}
const controls=div('pn-options nr-sheet'),segment=div('pn-segments'),right=div('pn-right')
segment.setAttribute('role','group');segment.setAttribute('aria-label','Notebook view')
const scope=node('select','pn-scope')
scope.setAttribute('aria-label','Sections to include')
scope.append(new Option('This section','one'),new Option('All sections','all'))
scope.onchange=()=>view(mode,scope.value==='all')
const exportButton=btn('Print preview','print',saveReport,'ps-command ps-command-primary','Print preview')
function exportFigures(){
 const page=visible()||blocks[0]
 bridge().files(page?.pin)
}
const artButton=btn('Export figures','export',exportFigures,'ps-command','Export figures as SVG, PDF, PNG, JPG or TIFF')
artButton.id='nr-figures'
exportButton.id='nr-export'

const folds=()=>all('.nr-fold',stream)
function foldTitle(){
 if(!stream)return
 const items=folds(),folded=items.length&&!items.some(d=>d.open)
 toggle.hidden=!items.length
 const label=folded?'Expand all':'Collapse all'
 if(toggle.textContent!==label)toggle.replaceChildren(icon(folded?'unfold':'fold'),span(label))
 toggle.title=label+' statistical tables'
}
const toggle=btn('Collapse all','fold',()=>{
 const m=visible(),open=!folds().some(d=>d.open)
 folds().forEach(d=>d.open=open);foldTitle()
 if(m)jump(m)
})
for(const [key,label] of Object.entries(titles)){
 const b=btn(label,({fig:'bar',both:'page',stats:'sigma'})[key],()=>view(key,key==='stats'&&every),'pn-segment')
 b.dataset.view=key;segment.append(b)
}
controls.append(segment,right);right.append(scope,toggle)
const foldsByPage=new WeakMap(),largeFigures=new WeakSet()
paths.zoomOut='M15.5 15.5L21 21M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M7 10.5h7'
paths.pen='M4 16L16 4l4 4L8 20H4zM13 7l4 4'
function remember(){
 for(const m of blocks){
  const state=foldsByPage.get(m.pin)||{}
  state[m.mode]=Object.fromEntries(all('.nr-fold',m.slot).map(t=>[t.dataset.part,t.open]))
  foldsByPage.set(m.pin,state)
 }
}
function visible(){
 if(!stream||!blocks.length)return null
 if(pinnedAnchor&&Math.abs(pinnedY-stream.scrollTop)<2){
  const m=blocks.find(x=>x.art.contains(pinnedAnchor))
  if(m)return m
 }
 const clip=stream.getBoundingClientRect()
 if(stream.scrollTop>1&&stream.scrollHeight-stream.clientHeight-stream.scrollTop<2)return blocks.at(-1)
 return blocks.find(m=>m.art.getBoundingClientRect().bottom>clip.top+48)||blocks.at(-1)
}
function view(next,wantAll,target){
 if(!target&&next===mode&&wantAll===every)return
 const m=target||visible()
 const switchingOut=every&&!wantAll
 mode=next;every=next==='stats'&&wantAll
 revealId=m?.pin.id
 if(switchingOut&&m&&m.board!==bridge().board()){
  bridge().open(m.pin)
 }else render(true)
}
function preview(chart){
 const input=window.notebookInput(chart)
 // Match the app's renderer on first use, before it has a heatmap cache.
 if(input.payload?.xyBin==='square'&&!input.payload.xyBins?.length)
  input.settings.__gb2_pendingOpts={xyBinCount:input.payload.xyBinCount||30}
 const ctx=engine(input)
 try{return ctx.host.__gb2_serializeSvg?.()}finally{ctx.frame.remove()}
}
const manageExport=()=>current
window.NR={get active(){return manageExport()},capture,sampleLine,preview,save:saveReport,figures:exportFigures,
 visit(id){
  if(!mounted||!current||every||!rendered||stream!==native)return false
  const page=blocks.find(m=>m.pin.id===id&&m.art.isConnected&&m.host)
  if(!page)return false
  revealId=null
  page.host.focus({preventScroll:true})
  jump(page)
  return true
 },
 reveal(id){
  every=false
  revealId=id
  if(!mounted||!current)return false
  if(!this.visit(id)){
   render(true)
   this.visit(id)
  }
  return true
 },
 investigation(pin){
  every=false;mode='both';revealId=pin.id;renderPin()
  function renderPin(){
   render(true)
   const pages=blocks.slice(0,blocks.findIndex(m=>m.pin===pin)+1)
   Promise.allSettled(pages.map(m=>m.img?.decode())).then(()=>requestAnimationFrame(()=>{
    const page=blocks.find(m=>m.pin===pin)
    if(!current||!page||!page.art.isConnected||every||mode!=='both')return
    jump(page);page.art.tabIndex=-1;page.art.focus({preventScroll:true})
   }))
  }
 },
 render(){if(current&&mounted)render(true)},
 onSync(ws,forced){
  const last=current
  current=ws==='pinboard'
  if(!current){every=false;links.clear()}
  document.body.classList.toggle('nr-on',current)
  document.body.classList.toggle('pn-export',manageExport())
  if(!current||!mounted)return
  if(forced||!last)rendered=false
  clearTimeout(refresh)
  refresh=setTimeout(()=>{if(current)render(false)},0)
 }
}
function pageCount(){
 const count=every?kept().length:bridge().board().pins.length
 const message=every?'All sections  ·  '+plural(count,'saved page'):count?plural(count,'page'):'Nothing kept yet'
 const target=$('#ps-status-context')
 if(target&&target.textContent!==message)target.textContent=message
}
function render(force){
 pageCount()
 const board=bridge().board(),changed=board!==previousBoard
 if(!force&&rendered&&!changed&&!revealId&&(!blocks.length||blocks[0].art.isConnected))return
 rendered=true
 const oldY=stream?.scrollTop||0
 const prior=!changed&&pinnedAnchor&&Math.abs(oldY-pinnedY)<2&&
  blocks.find(m=>m.art.contains(pinnedAnchor))?.pin
 remember();unpick();links.clear()
 for(const m of blocks){
  if(m.host){if(m.img)m.host.prepend(m.img);m.art.remove()}
 }
 allPages.replaceChildren()
 outline.replaceChildren();panel.replaceChildren();anchors=[];activeDoc=null;pinnedAnchor=null
 const stats=mode==='stats'
 report.dataset.view=mode
 document.body.classList.toggle('pn-export',manageExport())
 for(const b of segment.children)b.setAttribute('aria-pressed',b.dataset.view===mode)
 scope.hidden=!stats;scope.value=every?'all':'one'
 if(zoom)zoom.hidden=mode!=='fig'

 asideHead.textContent=every?'All sections':'In this section'
 native.hidden=every;allPages.hidden=!every
 stream=every?allPages:native
 const entries=kept().filter(x=>every||x.board===board)
 const cards=all('.ps-pinpage',native)
 blocks=entries.map((entry,i)=>makeBlock(entry,every?null:cards[i])).filter(Boolean)
 if(!entries.length&&every)allPages.append(node('p','nr-placeholder','No pages yet. Use Keep in Charts to save a figure and its statistics.'))
 exportButton.disabled=artButton.disabled=!kept().length
 foldTitle();contextHint()
 const dest=blocks.find(m=>m.pin.id===revealId)
 previousBoard=board
 revealId=null
 if(dest)jump(dest)
 else {
  stream.scrollTop=changed?0:oldY
  track(blocks.find(m=>m.pin===prior)?.art)
 }
}

function jump(block,part){
 if(chosen&&(chosen.m!==block||part&&!part.contains(chosen.tr))){unpick();contextHint()}
 if(part)part.open=true
 const target=part||block.art
 stream.scrollTop+=target.getBoundingClientRect().top-stream.getBoundingClientRect().top-14
 track(target)
}
let pinnedAnchor=null,pinnedY=-1
function track(target){
 if(target){pinnedAnchor=target;pinnedY=stream.scrollTop}
 else if(pinnedAnchor&&Math.abs(stream.scrollTop-pinnedY)<2)target=pinnedAnchor
 else pinnedAnchor=null
 if(!current||!anchors.length)return
 const top=stream.getBoundingClientRect().top
 const owner=visible()
 const found=anchors.find(a=>a.target===target)||
  anchors.filter(a=>owner.art.contains(a.target)&&a.target.getBoundingClientRect().top<top+48).at(-1)||
  anchors.find(a=>a.target===owner.art)
 if(!found)return
 links.schedule()
 if(activeDoc===found)return
 const other=activeDoc?.target.closest(".nr-chart")!==found.target.closest(".nr-chart")
 activeDoc=found
 if(other){
  bridge().markPage(owner.pin)
  if(chosen&&chosen.m!==owner)unpick()
  if(!chosen)contextHint(owner)
 }
 for(const a of anchors){
  if(a===found)a.button.setAttribute('aria-current','location')
  else a.button.removeAttribute('aria-current')
 }
 if(outline.clientHeight>0){
  const area=outline.getBoundingClientRect(),r=found.button.getBoundingClientRect()
  if(r.top<area.top)outline.scrollTop+=r.top-area.top
  else if(r.bottom>area.bottom)outline.scrollTop+=r.bottom-area.bottom
 }
}
function addAnchor(block,part,label){
 const b=btn(label,part?'':block.c.module==='rmplotbuilder'?'line':'bar',()=>jump(block,part),part?'nr-anchor':'nr-anchor nr-major')
 if(!part)b.prepend(span(block.location,'nr-chart-index'))
 block.links.append(b)
 anchors.push({target:part||block.art,button:b})
}

function makeBlock(entry,host){
 if(!every&&!host)return null
 const {board,pin,index,saved,isFinding,title}=entry
 const location=board.name+' · Page '+index
 const c={name:saved?.name||pin.srcName||'Saved figure',module:saved?.module}
 const art=node('article','nr-chart nr-sheet'),links=div('nr-clinks'),image=storedFigure(pin)
 const slot=div('nr-body'),img=host&&$('img',host)
 const m={...entry,mode,host,img,c,location,art,links,image,slot,parts:saved?.parts||[]}
 art.dataset.kept=pin.id
 const line=div('nr-kicker',span(location,'nr-label'))
 const f=saved?.facts||{}
 if(f.Analysis)line.append(span(f.Analysis))
 const missing=saved?.notes.find(([name])=>name==='Missing data')?.[1]
 const counts=/^(\d+) of (\d+) cases not shown \(missing values\)$/.exec(missing||'')
 if(counts&&counts[2]===f.Rows&&+counts[1]<=+counts[2]&&!f['Excluded by hand']){
  line.append(span((counts[2]-counts[1])+' of '+f.Rows+' used · '+counts[1]+' missing'))
 }else{
  if(f.Rows)line.append(span(f.Rows+(f.Rows==='1'?' row':' rows')))
  if(missing)line.append(span(missing))
 }
 if(f['Excluded by hand'])line.append(span(f['Excluded by hand']+' excluded','nr-flag'))
 if(f.Filter)line.append(span('Filtered','nr-flag'))
 const h=node('h2','',title),headline=div('pn-heading',h)
 const rename=btn('','pen',()=>{
  const input=node('input','pn-title')
  input.setAttribute('aria-label','Page title');input.maxLength=140;input.value=h.textContent
  let discard=false
  input.onkeydown=e=>{
   if(e.key==='Escape'||e.key==='Enter'){discard=e.key==='Escape';e.preventDefault();input.blur();rename.focus()}
  }
  input.onblur=()=>{
   if(!discard){
    bridge().edit(pin,'pageTitle',input.value.trim(),true)
    h.textContent=m.title=labelFor(pin,saved)
    $('.nr-major span:last-child',links).textContent=m.title
   }
   input.replaceWith(h);rename.hidden=false
  }
  h.replaceWith(input);rename.hidden=true;input.focus();input.select()
 },'nr-btn pn-rename','Edit page title')
 if(!every)headline.append(rename)
 const date=readableDate(pin.at)
 const stamp=div('pn-stamp',div('pn-locked',icon('lock'),span(isFinding?'Saved finding':saved?'Saved snapshot':'Figure only')))
 if(date)stamp.append(span(date,'nr-when'))
 if(!every&&bridge().copy.valid(pin))stamp.append(btn('Open as new chart','external',b=>newChartFromPage(pin,b),'nr-btn pv-copy'))
 const mast=div('nr-mast',div('nr-caption',line,headline),stamp)
 if(every)mast.append(btn('Open page','book',()=>view('both',false,m),'nr-btn pn-open'))
 art.append(mast)
 if(mode!=='stats'&&img){
  img.alt=pin.srcAlt||title
  const figure=div('nr-figure',img)
  if(mode==='both'&&image){
   const zoomBtn=btn('','zoom',()=>{
    if(largeFigures.has(pin))largeFigures.delete(pin)
    else largeFigures.add(pin)
    updateZoom()
    const y=figure.getBoundingClientRect().top-stream.getBoundingClientRect().top
    if(y<0)stream.scrollTop+=y-12
   },'nr-btn pn-zoom')
   function updateZoom(){
    const big=largeFigures.has(pin)
    figure.classList.toggle('pn-large',big)
    zoomBtn.replaceChildren(icon(big?'zoomOut':'zoom'))
    zoomBtn.title=big?'Reduce figure':'Enlarge figure on this page'
    zoomBtn.setAttribute('aria-label',zoomBtn.title)
   }
   updateZoom();figure.append(zoomBtn)
  }
  art.append(figure)
  if(pin.pageCaptions?.figure)figure.after(node('p','pn-caption',pin.pageCaptions.figure))
 }
 art.append(slot);outline.append(links)
 if(mode!=='fig')linkPage(m)
 addAnchor(m,null,title)
 if(isFinding&&mode==='stats'){
  const text=div('nr-finding',node('p','',pin.momText))
  if(pin.findingFrom?.at)text.append(span('From the figure kept '+readableDate(pin.findingFrom.at),'nr-when'))
  text.append(btn('Copy result','copy',b=>copyText([pin.momTitle,pin.momText].join('\n'),b)))
  slot.append(text)
 }else if(saved&&mode!=='fig'){
  pageView.renderParts(m)
  const state=foldsByPage.get(pin)?.[mode]
  all('.nr-fold',slot).forEach((d,i)=>{d.open=state?.[d.dataset.part]??(mode==='stats'?d.dataset.part!=='notes':i===0||!!m.link&&d.dataset.part!=='notes')})
 }else if(!isFinding&&!saved&&mode!=='fig'){
  const message=pin.nrSaved?'These saved statistics cannot be read.':'No statistics were saved with this figure.'
  slot.append(node('p','nr-placeholder',message))
 }
 if(mode!=='stats'){
  const note=node('textarea','pn-note')
  note.value=pin.note||'';note.rows=2;note.maxLength=4000
  note.placeholder='Add an observation or a question about this page…'
  note.setAttribute('aria-label','Notes for '+title)
  note.oninput=()=>bridge().edit(pin,'note',note.value,false)
  note.onchange=()=>bridge().edit(pin,'note',note.value,true)
  const notes=node('details','pn-notes')
  notes.open=!!pin.note
  notes.append(node('summary','nr-section'),note)
  notes.firstChild.append(div('nr-sec-title',icon('arrow'),node('h3','','My notes')))
  art.append(notes);addAnchor(m,notes,'My notes')
 }
 for(const k of ['pointerdown','click','keydown']){
  art.addEventListener(k,e=>{if(!e.target.closest('.nr-figure')||e.target.closest('button,.lk-hit'))e.stopPropagation()})
 }
 if(host){
  host.prepend(art)
  const exp=$('[data-pin-export]',host)
  if(exp)exp.textContent='Export image…'
 }else allPages.append(art)
 return m
}
function newChartFromPage(pin,trigger,accepted){
 const result=bridge().copy.open(pin,accepted)
 if(result.ok)return
 const dialog=node('dialog','pv-dialog pv-confirm')
 dialog.setAttribute('aria-labelledby','pv-question')
 const title=node('h2','',result.error?'Chart unavailable':'The data have changed')
 title.id='pv-question'
 const desc=result.error||'Pandion saved the chart settings with this page. The original data were not stored separately. A new chart will use the current data and recalculate the statistics.'
 const header=div('pv-header',title,node('p','',desc))
 if(!result.error)header.append(node('p','','Check any labels, annotations or exclusions on the new chart. The saved page will stay unchanged.'))
 const controls=div('pv-footer')
 const close=btn(result.error?'Close':'Cancel',null,()=>dialog.close(),'pv-cancel')
 controls.append(close)
 if(!result.error)controls.append(btn('Use current data',null,()=>{
  dialog.close()
  newChartFromPage(pin,trigger,result.current)
 },'pv-done'))
 dialog.append(header,controls)
 dialog.onclose=()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})}
 document.body.append(dialog);dialog.showModal();close.focus()
}

function contextHint(target){
 panel.replaceChildren()
 if(!blocks.length)return
 const hint=div('nr-hint',icon('lock'),div('nr-about',node('h3','','About this page'),
  node('p','','Changes to a chart or its data leave this page intact. Use Keep again to save a new version.')))
 panel.append(hint)
 const owner=target||activeDoc&&blocks.find(b=>b.art.contains(activeDoc.target))||blocks[0]
 if(owner?.pin?.srcChart){
  const pin=owner.pin,st=bridge().status(pin)
  if(st.state==='changed'||st.state==='gone')panel.append(node('p','pn-changed',st.text))
  const actions=div('nr-actions')
  if(st.state!=='gone'&&app().project.charts.some(c=>c.id===pin.srcChart))actions.append(btn('Open source chart','external',()=>bridge().source(pin)))
  if(st.state==='changed'&&!owner.isFinding)actions.append(btn('Keep updated copy','refresh',()=>bridge().update(pin)))
  if(actions.children.length)panel.append(actions)
 }
 if(owner.link){
  panel.prepend(div('lk-learn',icon('link'),div('nr-about',node('h3','','Explore the figure'),node('p','','Hover to preview. Click a row to pin it. Click it again to unpin. '+owner.link.guide+' Press Esc to clear.'))))
 }else if(mode!=='fig'&&owner.parts.some(t=>t.interactive))panel.append(div('nr-hint nr-teach',icon('book'),node('p','','Select a row in Compare pairs to see the result and why Pandion used that test.')))
}

// A visible table reuses its original row objects so saved links never shift.
// Store only section keys and original row positions, local to this snapshot.
const pageView=(()=>{
 paths.tune='M3 6h7m5 0h6M3 18h3m5 0h10M10 3v6m5 0V3M10 3h5M10 9h5M6 15h5v6H6z'
 paths.rise='m6 12 6-6 6 6M12 6v13'
 paths.lower='m6 12 6 6 6-6M12 18V5'
 function records(m){
  const prefs=m.pin.resultsView
  const raw=Array.isArray(prefs?.sections)?prefs.sections:[]
  const list=m.parts.slice()
  if(m.saved.notes?.length)list.push({title:'Analysis notes',key:'notes',notes:m.saved.notes})
  return list.map((part,pos)=>{
   const rank=raw.findIndex(n=>n?.key===part.key)
   const rec=raw[rank],n=part.rows?.length||0
   const off=new Set((Array.isArray(rec?.off)?rec.off:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<n))
   return {part,pos,rank:rank<0?raw.length+pos:rank,n,off,hide:rec?.hide===true}
  }).sort((a,b)=>a.rank-b.rank)
 }
 const hidden=r=>r.hide||!!r.n&&r.off.size===r.n
 function summary(list){
  const sections=list.filter(hidden).length
  const rows=list.reduce((s,r)=>s+(hidden(r)?0:r.off.size),0)
  return [sections?plural(sections,'section'):'',rows?plural(rows,'row'):''].filter(Boolean).join(' and ')
 }
 function restore(list){for(const r of list){r.hide=false;r.off.clear()}}
 const moved=list=>list.some((r,i)=>r.pos!==i)
 function commit(m,list){
  if(!current||!m.art.isConnected)return
  const pref=summary(list)||moved(list)?{sections:list.map(r=>({key:r.part.key,hide:r.hide,off:[...r.off]}))}:null
  const screenY=m.slot.getBoundingClientRect().top
  bridge().edit(m.pin,'resultsView',pref,true)
  render(true)
  const block=blocks.find(b=>b.pin===m.pin)
  if(block){
   stream.scrollTop+=block.slot.getBoundingClientRect().top-screenY
   $('.pv-edit',block.slot)?.focus({preventScroll:true})
   track()
  }
 }
 function open(m,trigger){
  const list=records(m),dialog=node('dialog','pv-dialog')
  dialog.setAttribute('aria-labelledby','pv-heading')
  const title=node('h2','','Customize view')
  title.id='pv-heading'
  const header=div('pv-header',title,node('strong','',m.title),
    node('p','','Choose what this page shows. Print preview starts with these results. You can include hidden results there. The complete statistics stay saved.'))
  const body=div('pv-list'),status=span('','pv-status')
  status.setAttribute('aria-live','polite')
  const refresh=()=>{
   const s=summary(list)
   status.textContent=s?s+' hidden':'All results visible'
   reset.disabled=!s
   order.disabled=!moved(list)
   for(const [i,r] of list.entries()){
    r.up.disabled=i===0;r.down.disabled=i===list.length-1
    r.check.checked=!hidden(r)
    r.check.indeterminate=!hidden(r)&&r.off.size>0
    r.count.textContent=r.n?(r.hide?0:r.n-r.off.size)+' of '+r.n:''
    r.el.classList.toggle('pv-off',hidden(r))
    r.inputs.forEach((c,j)=>c.checked=!r.hide&&!r.off.has(j))
   }
  }
  function reorder(r,by){
   const i=list.indexOf(r)
   if(i+by<0||i+by>=list.length)return
   list.splice(i,1);list.splice(i+by,0,r)
   body.append(...list.map(v=>v.el));refresh()
   const next=by===-1?r.up:r.down
   ;(next.disabled?r.toggle:next).focus({preventScroll:true})
   r.head.scrollIntoView({block:'nearest'})
  }
  const reset=btn('Show all',null,()=>{restore(list);refresh()},'pv-link')
  const order=btn('Original order',null,()=>{
   list.sort((a,b)=>a.pos-b.pos)
   body.append(...list.map(v=>v.el));refresh()
  },'pv-link')
  for(const r of list){
   const t=r.part
   r.inputs=[];r.count=span('','pv-count')
   const rows=div('pv-rows');rows.hidden=true
   r.check=node('input');r.check.type='checkbox';r.check.setAttribute('aria-label','Show '+t.title)
   r.check.onchange=()=>{r.hide=!r.check.checked;if(!r.hide&&r.off.size===r.n)r.off.clear();refresh()}
   r.up=btn('','rise',()=>reorder(r,-1),'pv-arrow','Move '+t.title+' up')
   r.down=btn('','lower',()=>reorder(r,1),'pv-arrow','Move '+t.title+' down')
   const label=t.title
   r.toggle=btn(label,r.n?'arrow':null,b=>{
    if(!r.n){r.check.click();return}
    rows.hidden=!rows.hidden
    b.setAttribute('aria-expanded',String(!rows.hidden))
    if(!rows.hidden&&!r.inputs.length){
     for(const [i,row] of t.rows.entries()){
      const name=[row.group,...row.cells.slice(0,Math.max(t.left||1,1))].filter(Boolean).join(' · ')
      const input=node('input');input.type='checkbox'
      input.onchange=()=>{
       if(r.hide){r.hide=false;r.off=new Set(t.rows.map((_,j)=>j))}
       if(input.checked)r.off.delete(i);else r.off.add(i)
       refresh()
      }
      r.inputs.push(input)
      const line=node('label','pv-line')
      line.append(input,span(name||'Row '+(i+1)))
      rows.append(line)
     }
     refresh()
    }
   },'pv-toggle')
   if(r.n)r.toggle.setAttribute('aria-expanded','false')
   r.head=div('pv-line pv-section',r.check,r.toggle,r.count,r.up,r.down)
   r.el=div('pv-group',r.head,rows);body.append(r.el)
  }
  const close=()=>dialog.close()
  const actions=div('pv-actions',reset,order)
  const footer=div('pv-footer',status,btn('Cancel',null,close,'pv-cancel'),btn('Done',null,()=>{close();commit(m,list)},'pv-done'))
  dialog.append(header,actions,body,footer)
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})},{once:true})
  document.body.append(dialog)
  refresh();dialog.showModal()
  list[0]?.toggle.focus({preventScroll:true})
 }
 function renderParts(m){
  const parts=records(m)
  if(!parts.length)return
  const count=summary(parts)
  const tools=div('pv-bar',span(count?count+' hidden':'Statistics','pv-caption'))
  if(count)tools.append(btn('Show all',null,()=>{restore(parts);commit(m,parts)},'nr-btn pv-reset'))
  tools.append(btn('Customize view','tune',b=>open(m,b),'nr-btn pv-edit','Customize view for '+m.title))
  m.slot.append(tools)
  for(const r of parts){
   if(hidden(r))continue
   const t=r.part
   blockSection(m,r.off.size?{...t,filtered:true,totalRows:t.rows.length,rows:t.rows.filter((row,i)=>!r.off.has(i))}:t)
  }
 }
 function hiddenRows(m){
  const omitted=new Set()
  for(const r of records(m))for(const [i,row] of (r.part.rows||[]).entries()){
   if(r.hide||r.off.has(i))omitted.add(row)
  }
  return omitted
 }
 return {renderParts,hiddenRows,records,hidden}
})()

function blockSection(m,t){
 const item=node('details','nr-fold'),summary=node('summary','nr-section')
 item.dataset.part=t.key;item.open=!t.notes
 const line=div('nr-sec-title',icon('arrow'),node('h3','',t.title))
 if(t.info)line.append(span(t.info,'nr-info'))
 summary.append(line)
 item.append(summary)
 const group=t.rows?div('nr-copy-group',item):item
 if(t.rows){
  const copy=btn(t.filtered?'Copy visible':'Copy table','copy',b=>copyRows(m,t,b),'nr-btn nr-copy','Copy '+t.title+' from '+m.location)
  const placeCopy=()=>{if(item.open)summary.after(copy);else group.append(copy)}
  item.addEventListener('toggle',placeCopy)
  placeCopy()
 }
 if(t.rows&&m.pin.pageCaptions?.[t.key])item.append(node('p','pn-caption',m.pin.pageCaptions[t.key]))
 if(t.notice)item.append(node('p','nr-help',t.notice))
 if(t.notes){
  const dl=node('dl','nr-notes')
  for(const [name,text] of t.notes)dl.append(node('dt','',name),node('dd','',text))
  item.append(dl)
 }
 if(t.rows){
  item.append(tableFor(m,t))
  if(t.help)item.append(node('p','nr-help',t.help))
 }
 item.addEventListener('toggle',()=>{
  if(!current)return
  links.schedule()
  if(!item.open&&chosen&&item.contains(chosen.tr)){unpick();contextHint()}
  foldTitle()
 })
 m.slot.append(group)
 addAnchor(m,item,t.title)
}
function drawRange(plot,scale){
 const track=div('nr-track')
 if(plot?.lo!=null&&plot.hi!=null&&plot.mid!=null){
  const x=v=>4+92*(v-scale.left)/(scale.right-scale.left)
  const band=span('','nr-range'),marker=span('','nr-point')
  band.style.left=x(plot.lo)+'%';band.style.width=(x(plot.hi)-x(plot.lo))+'%'
  marker.style.left=x(plot.mid)+'%';track.style.setProperty('--nr-ink',plot.color)
  track.append(band,marker);track.title='Mean '+plot.mid+' · ['+plot.lo+', '+plot.hi+']'
 }
 return track
}
function tableFor(m,t){
 const table=node('table','nr-table')
 table.setAttribute('aria-label',m.title+' · '+t.title)
 const header=table.createTHead().insertRow()
 const classFor=i=>i<t.left?'nr-left':'nr-numeric'
 t.headers.forEach((h,i)=>{
  const cell=node('th',classFor(i),h)
  cell.scope='col';header.append(cell)
 })
 if(t.scale){
  const cell=node('th','nr-axis')
  cell.append(span(t.axis));cell.scope='col';header.append(cell)
 }
 const body=table.createTBody()
 let last=''
 for(const r of t.rows){
  if(r.group&&r.group!==last){
   last=r.group
   const group=body.insertRow();group.className='nr-group'
   const label=node('th','',r.group);label.colSpan=header.cells.length;group.append(label)
  }
  const tr=body.insertRow()
  const rowLink=m.link?.rows.get(r)
  for(const [i,s] of r.cells.entries()){
   const cell=tr.insertCell()
   cell.className=classFor(i)
   if(r.ink&&i===t.left-1){
    const dot=span('','nr-dot');dot.style.backgroundColor=r.ink;cell.append(dot)
   }
   if(i===0&&(r.choice||rowLink)){
    const b=btn(s,null,()=>chosen?.tr===tr&&!chosen.mark?links.closeRow():pick(m,r,tr),r.choice?'nr-pick':'lk-pick',undefined)
    b.setAttribute('aria-label',r.choice?.title||rowLink.title)
    if(rowLink)links.row(rowLink,tr,b)
    b.setAttribute('aria-pressed','false')
    b.onkeydown=e=>{
     if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
     e.preventDefault()
     const list=all('.nr-pick,.lk-pick',table),index=list.indexOf(b)
     const next=list[e.key==='Home'?0:e.key==='End'?list.length-1:index+(e.key==='ArrowUp'?-1:1)]
     if(next){next.focus({preventScroll:true});next.click();next.scrollIntoView({block:'nearest'})}
    }
    cell.append(b);tr.classList.add('nr-selectable')
    tr.addEventListener('click',e=>{if(!e.target.closest('button'))b.click()})
   }else cell.append(document.createTextNode(s))
   if(rowLink&&r.levels?.[i]!=null)links.response(rowLink,cell,i)
   if(r.bold===i||r.sig&&i===r.cells.length-1)cell.classList.add('nr-decisive')
  }
  if(t.scale){const cell=tr.insertCell();cell.className='nr-axis';cell.setAttribute('aria-hidden','true');cell.append(drawRange(r.plot,t.scale))}
 }
 const wrap=div('nr-tablebox',table)
 const hint=div('nr-more-columns','Scroll sideways for more columns')
 hint.hidden=true
 const sync=()=>{
  const overflow=wrap.clientWidth>0&&wrap.scrollWidth>wrap.clientWidth+2
  hint.hidden=!overflow
  if(overflow){
   wrap.setAttribute('role','region')
   wrap.setAttribute('aria-label',t.title+' table, scroll sideways for more columns')
   wrap.tabIndex=0
  }else{
   for(const name of ['role','aria-label','tabindex'])wrap.removeAttribute(name)
  }
  wrap.classList.toggle('nr-overflow',overflow)
 }
 const observeWidth=new ResizeObserver(sync)
 observeWidth.observe(wrap)
 observeWidth.observe(table)
 return div('nr-table-region',hint,wrap)
}
function unpick(){
 if(!chosen)return
 chosen.tr.classList.remove('nr-picked','row-active')
 $('.nr-pick,.lk-pick',chosen.tr)?.setAttribute('aria-pressed','false')
 chosen.box.remove();chosen=null;links.deselect()
}
function inlineAnswer(){
 const rect=side.getBoundingClientRect()
 return !rect.width||rect.left>innerWidth-60||rect.right<60
}
let resizeFrame=0
window.addEventListener('resize',()=>{
 cancelAnimationFrame(resizeFrame)
 resizeFrame=requestAnimationFrame(()=>{
  links.schedule()
  if(!chosen||!current)return
  if(chosen.box.classList.contains('nr-inline')!==inlineAnswer())pick(chosen.m,chosen.r,chosen.tr,chosen.mark)
 })
})
function pick(m,r,tr,mark){
 if(!r.choice)return links.choose(m,r,tr,mark)
 const guide=$('.nr-why',report)?.open||$('.nr-why',panel)?.open
 unpick()
 tr.classList.add('nr-picked');$('.nr-pick',tr).setAttribute('aria-pressed','true')
 const ch=r.choice
 const close=btn('','x',links.closeRow,'nr-btn','Unpin comparison')
 const title=div('nr-rowtitle',span(m.location+'  ·  Compare pairs'),close)
 const box=div('nr-answer',title,node('h3','',ch.title))
 box.setAttribute('role','region');box.setAttribute('aria-label',ch.title)
 chosen={m,r,tr,box};links.pin(m,r)
 const summary=div('nr-summary')
 for(const line of ch.lines)summary.append(node('p','',line))
 const why=node('details','nr-why')
 why.append(node('summary','','Why this test?'))
 for(const msg of ch.why)why.append(node('p','',msg))
 const linked=m.link?.rows.get(r)
 if(linked&&ch.n.includes('pair')){
  const counts=linked.marks.map(v=>v.ref.r.cells[v.ref.t.left])
  if(counts.length===2&&counts.some(x=>x!==ch.n.split(' ')[0]))why.append(node('p','','The two plotted occasions have '+counts.join(' and ')+' observations. This comparison uses '+ch.n+' measured at both.'))
 }
 why.open=!!guide
 const n=ch.n.includes('pair')?ch.n:'n = '+ch.n
 const detail=[n,...ch.lines]
 if(ch.p!==ch.raw)detail.push('Raw p '+(/^[<>]/.test(ch.raw)?ch.raw:'= '+ch.raw))
 const text=[m.title+' · '+readableDate(m.pin.at),ch.title,...detail].join('\n')
 const copy=btn('Copy result','copy',b=>copyText(text,b))
 const keep=btn('Keep finding','keep',async b=>{
   const board=m.board.name
   b.disabled=true
   try{
    const title={eyebrow:m.c.name+' · '+m.title,title:ch.title,paragraphs:[detail.join('   ·   '),...ch.why]}
    const ok=await bridge().keep(m.pin,title)
    if(ok==='kept'){b.replaceChildren(icon('check'),span('Kept'));b.title='Saved in '+board;return}
   }catch(e){announce('Could not keep this comparison. Use Copy result to save the numbers.')}
   b.disabled=false
 },'nr-btn nr-primary','Save this comparison as a separate finding in '+m.board.name)
 if(!m.image)keep.disabled=true
 box.append(span(n,'nr-sample'),summary,why,div('nr-actions',copy,keep))
 panel.replaceChildren(box)
 if(inlineAnswer()){
   links.inline(m,box)
   const row=tr.parentElement.insertRow(tr.sectionRowIndex+1)
   row.className='nr-inline';const c=row.insertCell();c.colSpan=tr.cells.length;c.append(box);chosen.box=row
   function reveal(){
    if(!box.isConnected)return
    const bottom=box.getBoundingClientRect().bottom,edge=stream.getBoundingClientRect().bottom
    if(bottom>edge)stream.scrollTop+=Math.min(bottom-edge+14,Math.max(0,tr.getBoundingClientRect().top-stream.getBoundingClientRect().top-6))
   }
   why.addEventListener('toggle',reveal);reveal()
 }else{
  function showAnswer(){
   if(!box.isConnected)return
   if(why.open&&panel.scrollHeight>panel.clientHeight)panel.scrollTop=panel.scrollHeight-panel.clientHeight
   else panel.scrollTop=0
  }
  why.addEventListener('toggle',showAnswer)
  panel.scrollTop=0;showAnswer();activeDoc=null;track(tr.closest('.nr-fold'))
 }
}


function subsetNote(key,n,total){
 return n+' of '+total+(/^pairs/.test(key)
   ?' comparisons shown. Original p values and adjustment settings retained.'
   :' rows shown. Values come from the complete saved analysis.')
}
function sampleLine(saved){
 if(!saved)return ''
 const f=saved.facts||{}
 const notes=Array.isArray(saved.notes)?saved.notes:[]
 const note=name=>clean(notes.find(pair=>pair?.[0]===name)?.[1])
 const rows=clean(f.Rows),filtered=/^(\d+ of \d+)\b/.exec(rows)
 const missing=note('Missing data')
 const excluded=clean(f['Excluded by hand'])||note('Excluded by hand')
 const complete=/^(\d+) of (\d+) cases not shown \(missing values\)$/.exec(missing)
 const parts=[]
 if(filtered)parts.push(filtered[1]+' rows after filtering')
 else if(/^\d+$/.test(rows))parts.push(plural(+rows,'row')+(f.Filter?' after filtering':''))
 else if(f.Filter)parts.push('Filter applied')
 if(note('Filter not applied'))parts.push('Some filters did not run')
 if(complete&&complete[2]===rows&&+complete[1]<=+rows&&!excluded){
  parts[0]=(+rows-complete[1])+' of '+rows+' used'+(f.Filter?' after filtering':'')
  parts.push(complete[1]+' missing')
 }else if(missing)parts.push(missing)
 if(excluded&&!missing.includes(excluded+' excluded by hand'))parts.push(excluded+' excluded by hand')
 const bars=note('Error bars'),method=note('Error-bar method')
 if(bars)parts.push('Error bars · '+bars+(method?' ('+method+')':''))
 return parts.join(' · ')
}
function reportLine(m){
 const date=readableDate(m.pin.findingFrom?.at||m.pin.at)
 return [date&&'Kept '+date,sampleLine(m.saved)||clean(m.pin.sampleLine)].filter(Boolean).join(' · ')
}

function copyRows(m,t,b){
 const grouped=t.rows.some(r=>r.group)
 const rows=[grouped?['Section',...t.headers]:t.headers,...t.rows.map(r=>grouped?[r.group||'',...r.cells]:r.cells)]
 const safe=v=>{const s=clean(v);return /^[=+@-]/.test(s)&&!Number.isFinite(+s)?"'"+s:s}
 const count=t.filtered?subsetNote(t.key,t.rows.length,t.totalRows):plural(t.rows.length,'row')
 const context=unique([m.title,m.saved?.title,t.title,count]).join(' · ')
 rows.push([context])
 if(t.info)rows.push([t.info])
 if(t.help)rows.push([t.help])
 copyText(rows.map(r=>r.map(safe).join('\t')).join('\n'),b)
}
async function copyText(text,b){
 try{
  try{await navigator.clipboard.writeText(text)}
  catch(e){
   const area=node('textarea');area.value=text;area.style.cssText='position:fixed;left:-9999px'
   document.body.append(area)
   try{area.select();if(!document.execCommand('copy'))throw e}finally{area.remove();b.focus({preventScroll:true})}
  }
  const label=$('span',b),old=label.textContent
  if(!b.dataset.copyLabel)b.dataset.copyLabel=old
  label.textContent='Copied'
  let confirmation=b.parentElement.querySelector(':scope > .nr-copy-confirm')
  if(!confirmation){
   confirmation=span('','nr-copy-confirm')
   confirmation.setAttribute('role','status')
   b.after(confirmation)
  }
  confirmation.textContent='Copied to clipboard'
  clearTimeout(b.copyTimer)
  b.copyTimer=setTimeout(()=>{
   label.textContent=b.dataset.copyLabel
   confirmation.textContent=''
  },1350)
 }catch(e){announce('Clipboard unavailable. Select the table text and copy it directly.')}
}
// The preview and Notebook share the saved pages and no live calculation state.
function saveReport(){if(current&&kept().length){studioPrint.open(exampleReport===app().project);exampleReport=null}}
function mount(){
 if(!$('#ps-workcard')||!window.PS_SHELL)return
 report=$('#ps-pinpane');native=stream=$('#ps-pinscroll')
 tools=$('#ps-pintools');zoom=$('#ps-pzoom')?.closest('label')
 tools.prepend(controls);native.after(allPages);allPages.hidden=true
 $('#ps-settings-panel').append(side)
 const actions=div('fx-actions',artButton,exportButton)
 const toolbar=$('.ps-commandbar')
 function positionActions(){
  if(!toolbar.getClientRects().length||innerWidth<385){
   if(actions.parentNode!==controls)controls.append(actions)
  }else if(actions.parentNode!==toolbar)$('#ps-export').after(actions)
 }
 positionActions()
 new ResizeObserver(positionActions).observe(toolbar)
 for(const box of [native,allPages]){
  box.addEventListener('scroll',()=>{if(stream===box)track()},{passive:true})
  // Include keyboard-activated cards, rows and notes without jumping
  // the reader to the top. Hosts can be reused when switching views.
  box.addEventListener('click',e=>{
   if(!current||box!==stream)return
   const page=blocks.find(m=>(m.host||m.art).contains(e.target))
   if(page)track(e.target.closest('.nr-fold')||page.art)
  },true)
 }
 document.addEventListener('click',e=>{
  if(current&&every&&e.target.closest('[data-board-id] .ps-tab-select,#ps-tabs .ps-tab-add,[data-project-board-id],[data-project-pin-id]')){
   every=false;rendered=false
   setTimeout(()=>{if(current&&!rendered)render(true)},0)
  }
 },true)
 mounted=true
 const start=()=>{
  if(!app().bigAutosave().booting&&!$('#ps-welcome')?.offsetWidth&&app().project.table&&$('.pd-dest')){
   const fresh=!!window.__keptExample&&!kept().length
   bridge().example()
   bridge().flush()
   if(fresh&&!window.__twoPageFixture&&!window.__notebookDemo){
    exampleReport=app().project
    app().setWorkspace('chart')
    if(!window.__originalExample){
     const chart=app().project.charts.find(c=>c.name==='Exam scores')
     if(chart){
      app().switchChart(chart.id)
      PDsync()
      if(window.llTicket)window.learningLibrary.ready()
      return
     }
    }
    const demo=app().project.charts.find(c=>c.module==='corrplotbuilder')
    if(demo)app().switchChart(demo.id)
    PDsync()
    links.startLive(demo)
    return
   }
   if(!fresh){window.learningLibrary?.resumeTab();return}
   app().setWorkspace('pinboard')
   PDsync();window.NR.onSync(app().workspace(),true)
   if(fresh)exampleReport=app().project
   return
  }
  if(Date.now()<until)setTimeout(start,130)
 }
 const until=Date.now()+6200
 setTimeout(start,200)
}

// Link only saved identifiers to the drawing embedded in this page. No chart
// instance, renderer or dataset is needed to inspect a saved result.
function linkPage(m){
 if(!m.saved||m.isFinding||!m.image.startsWith('data:image/svg+xml'))return
 const descr=m.parts.find(t=>t.key===primaryTable[m.saved.module])
 if(!descr?.rows?.length||!descr.rows.every(r=>r.targets?.length===1))return
 m.omitted=pageView.hiddenRows(m)
 try{links.attach(m,descr)}catch(e){m.link=null;console.warn('Static Notebook figure.',String(e.message))}
}
const primaryTable={plotbuilder:"desc0",rmplotbuilder:"desc0",xyplotbuilder:"other0",distplotbuilder:"desc0",corrplotbuilder:"other1",freqplotbuilder:"counts0",likertplotbuilder:"means0"}
const links=(()=>{
 paths.link='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07L11.75 5M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07L12.25 19'
 const sv=(tag,attrs={})=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v))
  return el
 }
 const id=v=>Array.isArray(v)&&v.length===2&&v.every(s=>typeof s==='string')?JSON.stringify(v):null
 // Parse the inert image off-document. Only new numeric geometry enters the
 // measuring SVG. No document markup, style, links or paint are imported.
 const cache=new WeakMap()
 function readGeometry(m){
  const prior=cache.get(m.pin)
  if(prior?.src===m.image)return prior
  if(m.image.length>14000000)return
  const src=decodeURIComponent(m.image.slice(m.image.indexOf(',')+1))
  const root=new DOMParser().parseFromString(src,'image/svg+xml').documentElement
  if(root.localName!=='svg'||root.querySelector('parsererror,animate,animateTransform,set'))return
  const view=(root.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number)
  if(view.length!==4||!view.every(Number.isFinite)||view[2]<=0||view[3]<=0)return
  if(root.hasAttribute('preserveAspectRatio')&&!/^xMidYMid( meet)?$/.test(root.getAttribute('preserveAspectRatio')))return
  const scratch=sv('svg',{width:1,height:1,'aria-hidden':true})
  scratch.style.cssText='position:fixed;left:-100px;top:0;visibility:hidden;pointer-events:none'
  const allMarks=new Map(),staged=[]
  let budget=6500000
  const valid=collect(root,m.saved.module,(el,rawKey,kind,meta={})=>{
   const name=el.localName,key=id(rawKey)
   const attr={path:['d'],rect:['x','y','width','height'],circle:['cx','cy','r'],ellipse:['cx','cy','rx','ry'],polygon:['points'],line:['x1','y1','x2','y2']}[name]
   if(!key||!Array.isArray(attr)||staged.length>=10000)throw Error('Unsupported geometry')
   let parent=scratch
   const ancestry=[]
   for(let a=el;a&&a!==root;a=a.parentElement)ancestry.unshift(a)
   for(const a of ancestry){
    if(/^(defs|symbol|pattern|clipPath|svg|mask)$/.test(a.localName)||a.getAttribute('visibility')==='hidden'||a.getAttribute('display')==='none'||/transform\s*:|display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.getAttribute('style')||''))throw Error('Unsupported shape')
    const tr=a.getAttribute('transform')
    if(tr){
     if(tr.length>512||!/^\s*(?:(?:translate|scale|matrix|rotate|skew[XY])\s*\([\d.eE,+\s-]+\)[\s,]*)+$/.test(tr))throw Error('Unsupported shape')
     const g=sv('g',{transform:tr});parent.append(g);parent=g
    }
   }
   const shape=sv(name)
   for(const k of attr){
    const v=el.getAttribute(k)||'0'
    if((budget-=v.length)<0||v.length>450000||!/^[aAcCqQsStTvVhHmMzZlLeE\d.,+\s-]+$/.test(v))throw Error('Unsupported shape')
    shape.setAttribute(k,v)
   }
   parent.append(shape)
   const color=el.getAttribute('fill')||''
   staged.push({key,shape,kind,meta,ink:/^#[\da-f]{6}$/i.test(color)?color:null})
  })
  if(!valid||!staged.length)return
  // Leave room around the whiskers of ordinary vertical bars.
  const whiskers=new Map()
  for(const eb of root.querySelectorAll('g[data-role="error-bar"][data-bar-cat]')){
   if(eb.closest('[transform]'))continue
   const key=id([eb.getAttribute('data-bar-cat'),eb.getAttribute('data-bar-group')||''])
   const line=eb.querySelector('line[x1][x2][y1][y2]')
   if(!line||line.hasAttribute('transform'))continue
   const v=['x1','x2','y1','y2'].map(attr=>Number(line.getAttribute(attr)))
   if(v.every(Number.isFinite)&&v[0]===v[1])whiskers.set(key,v)
  }
  document.body.append(scratch)
  try{
   for(const {key,shape,kind,meta,ink} of staged){
    const b=shape.getBBox(),mat=shape.getCTM()
    if(!mat||(kind==='bar'&&!(Math.abs(mat.b)+Math.abs(mat.c)<.0001||Math.abs(mat.a)+Math.abs(mat.d)<.0001)))return
    const pts=[0,1,2,3].map(i=>new DOMPoint(b.x+(i%2)*b.width,b.y+(i>>1)*b.height).matrixTransform(mat))
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
    if(![x,y,w,h].every(Number.isFinite)||w>view[2]*40||h>view[3]*40)return
    if(x+w<view[0]||x>view[0]+view[2]||y+h<view[1]||y>view[1]+view[3])continue
    const mark={x,y,w,h,cx:x+w/2,cy:y+h/2,kind,ink,...meta}
    if(kind==='curve'||kind==='slice'){
     if(shape.localName!=='path')return
     mark.path={d:shape.getAttribute('d'),transform:'matrix('+[mat.a,mat.b,mat.c,mat.d,mat.e,mat.f].join(' ')+')'}
    }
    const stem=whiskers.get(key)
    if(kind==="bar"&&stem&&stem[0]>=x&&stem[0]<=x+w){
     const top=Math.min(y,stem[2],stem[3]),bottom=Math.max(y+h,stem[2],stem[3])
     mark.frame={x,y:top,w,h:bottom-top}
    }
    if(!allMarks.has(key))allMarks.set(key,[])
    allMarks.get(key).push(mark)
   }
  }finally{scratch.remove()}
  const result={src:m.image,view:view.join(' '),allMarks}
  cache.set(m.pin,result)
  return result
 }
  // A single row may point to many shapes (e.g. a scatter series) and
 // different rows may refer to the same shapes (e.g. a strongest pair).
 function collect(root,mod,put){
  const get=(e,k)=>e.getAttribute('data-'+k)??''
  const role=r=>root.querySelectorAll('[data-role="'+r+'"]')
  const grp=e=>get(e,'bar-group'),cat=e=>[get(e,'bar-cat'),grp(e)]
  if(mod==='corrplotbuilder'){
   const seen=new Set()
   for(const e of role('corr-cell')){
    const a=get(e,'a'),b=get(e,'b')
    if(!a||!b||a===b)continue
    const dir=id([a,b])
    if(seen.has(dir))return false
    seen.add(dir)
    put(e,[a,b].sort(),'matrix')
   }
   return true
  }
  if(mod==='xyplotbuilder'){
   const points=role('xy-point')
   if(points.length)for(const e of points)put(e,['',grp(e)],'cloud')
   else for(const e of role('xy-bin'))put(e,['',''],'heat',{count:get(e,'count')})
   return true
  }
  if(mod==='likertplotbuilder'){
   const segs=role('likert-seg')
   if(segs.length){
    for(const e of segs)if(Number(e.getAttribute('width'))>0)put(e,['lk:'+get(e,'item'),''],'segment',{level:get(e,'level')})
   }else{
    for(const e of role('likert-dot'))put(e,['lk:'+get(e,'item'),''],'estimate')
    for(const e of role('likert-ci'))put(e,['lk:'+get(e,'item'),''],'range')
   }
   return true
  }
  if(mod==='freqplotbuilder'&&role('freq-slice').length){
   for(const e of role('freq-slice'))put(e,[get(e,'cat'),''],'slice',{count:get(e,'count')})
   return true
  }
  if(mod==='distplotbuilder'){
   for(const e of role('dist-hist-bar')){
    if(get(e,'bar-facet'))return false
    put(e,['bin:'+get(e,'bin')+'\u001f',grp(e)],'bin',{lo:get(e,'bin-lo'),hi:get(e,'bin-hi')})
   }
   for(const r of ['dist-density-line','dist-ecdf-line'])
    for(const e of role(r))put(e,['',grp(e)],'curve')
   for(const e of role('dist-qq-point'))put(e,['',grp(e)],'cloud')
  }
  // Treat each box, violin or raincloud as one distribution. The renderer
  // paints the raw points in a second layer outside the summary group.
  const wrappers=new Set()
  for(const e of root.querySelectorAll('[data-bar-cat]:not([data-role])')){
   const k=cat(e)
   if(wrappers.has(id(k)))return false
   wrappers.add(id(k))
   const marker=e.querySelector('[data-role="line-marker"]')
   if(marker)put(marker,k,'point')
   else if(e.localName==='g'&&e.querySelector('[data-role="box-fill"],[data-role="violin-fill"]')){
    for(const part of e.querySelectorAll('[data-role]')){
     if(/^(box-(fill|median|whisker|whisker-cap|outlier)|violin-(fill|inner-box|inner-whisker|inner-median))$/.test(get(part,'role')))
      put(part,k,'summary')
    }
   }else if(['path','rect'].includes(e.localName))put(e,k,'bar')
   else return false
  }
  if(role('violin-fill').length||role('box-fill').length){
   for(const v of role('data-point')){
    const k=[get(v,'point-cat'),get(v,'point-group')]
    if(wrappers.has(id(k)))put(v,k,'summary')
   }
  }
  return true
 }
 function bounds(values){
  const x=Math.min(...values.map(v=>v.x)),y=Math.min(...values.map(v=>v.y))
  const w=Math.max(...values.map(v=>v.x+v.w))-x,h=Math.max(...values.map(v=>v.y+v.h))-y
  return {x,y,w,h,cx:x+w/2,cy:y+h/2}
 }
 function resolveShapes(list){
  const head=list[0]
  if(head.kind==='summary'){
   if(!list.every(v=>v.kind==='summary'))return []
   return [{...bounds(list),kind:'summary',ink:head.ink}]
  }
  if(head.kind==='estimate'){
   if(list.filter(v=>v.kind==='estimate').length!==1)return []
   const ext=bounds(list)
   return [{...ext,kind:'estimate',ink:head.ink,y:ext.cy-Math.max(ext.h,14)/2,h:Math.max(ext.h,14)}]
  }
  if(head.kind==='range')return []
  return list.filter(v=>v.w>0&&v.h>0)
 }
 function guide(mod,kinds){
  if(mod==='corrplotbuilder')return 'Select either cell in a pair to find its correlation. The two cells show the same result.'
  if(mod==='likertplotbuilder')return kinds.has('segment')?'Select an item for its mean, or a response segment to see its share of responses.':'Select a point to find its item mean and interval.'
  if(kinds.has('heat'))return 'Select a tile to see its count alongside the relationship for all points.'
  if(mod==='xyplotbuilder')return 'Select a mark to see the relationship for the observations it belongs to.'
  if(mod==='freqplotbuilder')return 'Select a category for its count, or a pairwise comparison to highlight both categories.'
  if(kinds.has('bin'))return 'Select a bar to see its interval and count. Descriptive rows highlight the distribution they summarize.'
  if(mod==='distplotbuilder')return 'Select a distribution for its descriptive statistics. A normality row refers to the same sample.'
  if(kinds.has('summary'))return 'Select a distribution to find its descriptive row or a comparison to see both distributions.'
  return 'Select a bar or point to find its row.'
 }
 function attach(m,descr){
  const data=m.live?m.geometry:readGeometry(m)
  if(!data)return
  const mod=m.saved.module,dist=mod==='distplotbuilder',standard=mod==='plotbuilder'||mod==='rmplotbuilder'
  const bucket=new Map(),rows=new Map(),marks=new Map(),kinds=new Set()
  // A zero count may have no geometry. Never invent a bar or a slice.
  for(const [key,list] of data.allMarks){
   const shapes=resolveShapes(list)
   if(!shapes.length)continue
   const [cat,group]=JSON.parse(key)
   bucket.set(key,shapes.map(v=>{
    kinds.add(v.kind)
    return {...v,key,cat,group,point:v.kind==='point'||v.kind==='cloud'}
   }))
  }
  if(!bucket.size)return
  if(dist&&kinds.has('bin')){
   for(const [key,list] of [...bucket]){
    if(list[0].kind!=='bin')continue
    const idg=id(['',list[0].group])
    if(!bucket.has(idg))bucket.set(idg,[])
    bucket.get(idg).push(...list)
   }
  }
  const mapped=new Set()
  function bind(t,r,type,primary){
   if(!Array.isArray(r.targets)||!r.targets.length||r.targets.length>10000)return false
   const keys=r.targets.map(id)
   if(keys.includes(null)||new Set(keys).size!==keys.length)return false
   const all=keys.flatMap(k=>bucket.get(k)||[])
   if(!all.length||keys.some(k=>!bucket.has(k)))return false
   if(primary){
    if(keys.length!==1||mapped.has(keys[0]))return false
    mapped.add(keys[0])
    if(standard&&all.length!==1)return false
    if(type==='scatter'&&all[0].kind==='cloud'&&all.length!==Number(r.cells[1]))return false
    if(type==='counts'&&all[0].kind==='slice'&&Number(all[0].count)!==Number(r.cells[1]))return false
    if(type==='matrix'&&all.length>2)return false
   }
   const title=type==='desc'?r.cells.slice(0,descr.left).join(' · '):
    type==='overall'?t.title:type==='bin'?r.cells.slice(0,t.headers.indexOf('Count')).join(' · '):
    type==='pair'?(r.choice?.title||[r.group,r.cells[0]].filter(Boolean).join(' · ')):r.cells[0]
   const ref={m,r,t,title,marks:all,type}
   rows.set(r,ref)
   if(primary)for(const v of all){
    v.ref=ref;v.title=title;v.ink=v.ink||r.ink
    marks.set(marks.size,v)
   }
   return true
  }
  const primaryType=({distplotbuilder:'distribution',freqplotbuilder:'counts',xyplotbuilder:'scatter',corrplotbuilder:'matrix',likertplotbuilder:'item'})[mod]||'desc'
  if(kinds.has('heat')&&(descr.rows.length!==1||descr.rows[0].targets?.[0]?.[1]!==''))return
  for(const r of descr.rows){
   if(primaryType==='counts'&&r.cells[1]==='0'&&!bucket.has(id(r.targets?.[0])))continue
   if(!bind(descr,r,primaryType,true))return
  }
  if(!marks.size||(!dist&&mapped.size!==bucket.size))return
  if(kinds.has('heat')&&Array.from(marks.values()).reduce((n,v)=>n+Number(v.count),0)!==Number(descr.rows[0].cells[1]))return
  // Distribution groups and nonempty bins are independently addressable.
  if(dist){
   for(const [key,set] of bucket){
    if(set[0]?.kind!=='bin'&&!mapped.has(key))return
    if(set.some(v=>!v.ref))return
   }
   const bins=m.parts.find(t=>t.key==='bins0')
   if(bins)for(const r of bins.rows||[]){
    if(!bind(bins,r,'bin',false))continue
    const ref=rows.get(r)
    if(ref.marks.length!==1||ref.marks[0].kind!=='bin'){rows.delete(r);continue}
    const v=ref.marks[0]
    // If the bin index exists but the saved interval disagrees, never
    // point to a different interval. The renderer prints up to 6 decimals.
    const label=String(r.cells[bins.headers.indexOf('Interval')]).replaceAll('−','-')
    const limits=label.split(/ to <?/)
    const matches=(label,x)=>{
     if(!label||!x||!Number.isFinite(+x))return false
     if(+label===+x)return true
     const places=label.split('.')[1]?.length||0
     if(places<=6&&Number(x).toFixed(places)===label)return true
     for(let i=3;i<=15;i++)if(String(Number(Number(x).toPrecision(i)))===label)return true
     return false
    }
    if(limits.length!==2||!matches(limits[0],v.lo)||!matches(limits[1],v.hi)||!Number(r.cells[bins.headers.indexOf('Count')])){rows.delete(r);continue}
    v.ref=ref;v.title=ref.title
   }
  }
  for(const t of m.parts){
   if(t===descr||!t.rows||t.key==='bins0')continue
   for(const r of t.rows){
    const count=r.targets?.length
    if(!count)continue
    if(t.key==='pairs0'&&count===2)bind(t,r,'pair')
    if(t.key==='omnibus0'&&r.scope&&count===mapped.size)bind(t,r,'omnibus')
    if(t.key==='normality0'&&count===1)bind(t,r,'normality')
    if(t.key==='pairwise0'&&count===2)bind(t,r,'proportion')
    if(t.key==='other0'&&mod==='corrplotbuilder'&&count===1)bind(t,r,'matrix')
    if((t.key==='alpha0'||t.key==='chisq0')&&count===mapped.size)bind(t,r,'overall')
   }
  }
  m.link={view:data.view,marks,rows,descr,kinds,guide:guide(mod,kinds)}
  const fig=m.live?null:$('.nr-figure',m.art)
  if(fig){
   m.link.fig=fig
   m.link.full=overlay(m,fig,false)
   observe.observe(fig)
  }
 }

  function targetFor(v,small){
  const {kind,x,y,w,h,cx,cy}=v
  if(v.path)return sv('path',{...v.path,...(kind==='curve'?{stroke:'transparent','stroke-width':small?13:9,'pointer-events':'stroke','class':'lk-curve'}:{})})
  if(v.point){
   const extra=kind==='cloud'?1.6:small?21:14
   return sv('circle',{cx,cy,r:kind==='cloud'?Math.max(w,h)/2+extra:Math.max(w/2+6,extra)})
  }
  return sv('rect',{x,y,width:w,height:h})
 }
 function segmentRef(mark){
  if(mark.kind==='heat'){
   const ref=mark.ref
   return mark.part??={...ref,marks:[mark],get tr(){return ref.tr}}
  }
  if(mark.kind!=='segment')return
  if(mark.part)return mark.part
  const ref=mark.ref,i=ref.r.levels?.indexOf(mark.level)
  if(!(i>0))return
  const pieces=ref.marks.filter(v=>v.level===mark.level)
  const part={...ref,marks:pieces,level:mark.level,index:i,get tr(){return ref.tr}}
  for(const seg of pieces)seg.part=part
  return part
 }
 function response(ref,cell,i){
  if(!Array.isArray(ref.r.levels))return
  const v=ref.marks.find(v=>v.kind==='segment'&&v.level===ref.r.levels[i])
  if(!v)return
  const part=segmentRef(v)
  const b=btn(cell.textContent,null,()=>chosen?.tr===ref.tr&&chosen.mark===v?closeRow():choose(ref.m,ref.r,ref.tr,v),'lk-share')
  b.setAttribute('aria-label',ref.title+(ref.r.responses?', score ':', response ')+v.level+', '+cell.textContent+'%')
  cell.replaceChildren(b)
  listen(b,part)
  b.addEventListener('pointermove',e=>e.stopPropagation())
 }
 function paintExtra(view,active,focus){
  const {m,ink,small}=view,all=[...m.link.marks.values()],list=active.marks
  const accent='#1164c2'
  const outline=(v,offset=0,round=2)=>{
   offset=Math.max(offset,-Math.min(v.w,v.h)*.22)
   const w=v.w+2*offset,h=v.h+2*offset
   for(const [stroke,width] of [['#fff',small?3:4],[accent,small?1.55:2.1]]){
    const attrs=v.path?v.path:{x:v.x-offset,y:v.y-offset,width:w,height:h,rx:round}
    ink.append(sv(v.path?'path':'rect',{...attrs,fill:'none',stroke,'stroke-linejoin':'round','stroke-width':width,'vector-effect':'non-scaling-stroke'}))
   }
  }
  // Reuse only the validated geometry. A selected curve follows its own
  // trace, a sector follows the arc, and a matrix pair lights both cells.
  if(m.link.kinds.has('cloud')){
   const circles=(s,offset)=>s.map(v=>{
    const r=Math.max(v.w,v.h)/2+offset
    return 'M'+(v.cx-r)+' '+v.cy+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0'
   }).join(' ')
   const rest=all.filter(v=>!focus.has(v))
   if(rest.length)ink.append(sv('path',{d:circles(rest,.6),fill:'white','fill-opacity':.79}))
   for(const [fill,off,opacity] of [['#fff',small?2.7:1.7,.88],[list[0].ink||accent,small?1.75:.8,1]])
    ink.append(sv('path',{d:circles(list,off),fill,'fill-opacity':opacity}))
   return
  }
  if(m.link.kinds.has('heat')){outline(bounds(list),1);return}
  if(m.link.kinds.has('segment')){
   const items=new Map()
   for(const v of list){
    if(!items.has(v.key))items.set(v.key,[])
    items.get(v.key).push(v)
   }
   for(const item of items.values())outline(bounds(item),1.5,3)
   return
  }
  const dist=m.saved.module==='distplotbuilder'
  for(const v of all){
   if(focus.has(v)||v.point||v.kind==='curve'||v.kind==='bin'||v.kind==='matrix')continue
   if(v.path)ink.append(sv('path',{...v.path,fill:'white','fill-opacity':.62}))
   else if(!dist)ink.append(sv('rect',{x:v.x,y:v.y,width:v.w,height:v.h,fill:'white','fill-opacity':.56}))
  }
  if(dist&&m.link.kinds.has('bin')&&active.type!=='bin'){
   const bins=list.filter(v=>v.kind==='bin')
   const d=bins.map(v=>'M'+v.x+' '+(v.y+v.h)+'v-'+v.h+'h'+v.w+'v'+v.h).join('')
   if(d)for(const [stroke,width] of [['white',3.2],[accent,1.65]])
    ink.append(sv('path',{d,stroke,fill:'none','stroke-width':width,'vector-effect':'non-scaling-stroke'}))
  }
  for(const v of list){
   if(v.kind==='bin'&&active.type!=='bin')continue
   if(v.kind==='curve'||v.kind==='slice')outline(v)
   else if(v.kind==='matrix')outline(v,-1,2)
   else if(v.kind==='bin'||v.kind==='bar')outline(v,0,1)
   else frameMark(ink,v,small,accent)
  }
 }
 function details(box,ref,mark){
  const {m,r,t,type}=ref
  const labels=t.headers,c=r.cells
  const value=k=>c[typeof k==='number'?k:labels.indexOf(k)]
  const metrics=(...keys)=>{
   const cells=keys.map(k=>Array.isArray(k)?k:[typeof k==='string'?k:labels[k],value(k)])
   const view=cells.filter(([l,v])=>l&&v!==undefined&&v!=='')
   if(!view.length)return
   const row=div('lk-metrics lk-extra',...view.map(([label,v])=>metric(label,v)))
   row.style.setProperty('--count',view.length)
   box.append(row)
  }
  const line=(label,v)=>{if(v&&v!=='—')box.append(div('lk-interval',span(label),node('strong','',v)))}
  const note=txt=>{if(txt)box.append(node('p','lk-fact',txt))}
  const other=(from,excl=[])=>{
   const fields=labels.flatMap((k,i)=>i>=from&&c[i]&&c[i]!=='—'&&!excl.includes(i)?[k+' '+c[i]]:[])
   if(fields.length)note(fields.join('  ·  '))
  }
  if(type==='matrix'){
   metrics(1,labels.length-2,labels.length-1)
   if(labels.length>4)line('Raw p',c[2])
   note(ref.marks.length===2?'The two highlighted cells show the same variable pair.':'The highlighted cell shows this variable pair.')
  }else if(type==='scatter'){
   if(mark?.kind==='heat')box.append(div('lk-share-detail',span('In this tile'),node('strong','',plural(Number(mark.count),'point'))))
   metrics(2,'p','N')
   line('95% CI',value('95% CI'))
   other(labels.indexOf('p')+1)
   note(m.link.kinds.has('heat')?'The relationship describes all observations in the heatmap. The tile count describes one region.':'These statistics describe the full set of highlighted observations.')
  }else if(type==='distribution'){
   metrics('Mean','SD','N')
   line('Median',value('Median'));line('Minimum to maximum',value('Min')+' to '+value('Max'))
  }else if(type==='normality'){
   metrics('W','p','N')
   note(value('Notes'))
  }else if(type==='bin'){
   metrics('Count',['Share',value('%')+'%'])
   if(value('Cumulative %')&&value('Cumulative %')!=='—')line('Cumulative share',value('Cumulative %')+'%')
  }else if(type==='item'){
   const part=mark&&segmentRef(mark)
   if(part){
    box.append(div('lk-share-detail',span((ref.r.responses?'Score ':'Response ')+part.level),node('strong','',c[part.index]+'%')))
   }
   metrics('Mean','N')
   line('95% CI for the mean',value('95% CI'))
   if(part)note((ref.r.responses?'Original response '+ref.r.responses[part.index]+' corresponds to score '+part.level+'.':'The percentage describes this response.')+' The mean uses all responses to the item.')
  }else if(type==='counts'){
   metrics('Count',['Share of panel',value('% of panel')+'%'])
   if(value('Cumulative %')&&value('Cumulative %')!=='—')line('Cumulative share',value('Cumulative %')+'%')
   line('Std. residual',value('Std. residual'))
  }else if(type==='proportion'){
   metrics(1,3,4)
   line(labels[2],c[2])
   note('The highlighted categories are the two sides of the comparison.')
  }else if(type==='overall'){
   const survey=t.key==='alpha0'
   if(survey)metrics(['α',c[0]],1,2)
   else{metrics('χ²','df','p');other(2,[3])}
   note(survey?'Reliability describes the items together. Complete N counts responses with all required items.':'The test uses the full frequency table. See Pairwise for individual comparisons.')
  }else other(1)
 }

 let lastPoint=null,pinned=null,preview=null,painted=null,mini=null,inlineMini=null,frame=0
 const observe=new ResizeObserver(()=>schedule())
 const shelf=div('lk-shelf')
 // The outline has its own scroll area and may shrink as the mini or a
 // test explanation opens. Keep the current heading in that area.
 new ResizeObserver(()=>{
  if(!current||!outline.clientHeight||!activeDoc?.button?.isConnected)return
  const clip=outline.getBoundingClientRect(),target=activeDoc.button.getBoundingClientRect()
  if(target.bottom>clip.bottom)outline.scrollTop+=target.bottom-clip.bottom
  else if(target.top<clip.top)outline.scrollTop+=target.top-clip.top
 }).observe(outline)
 shelf.hidden=true
 panel.before(shelf)
 function overlay(m,parent,small){
  const svg=sv('svg',{class:'lk-map',viewBox:m.link.view,preserveAspectRatio:'xMidYMid meet',role:'group','aria-label':'Explore '+m.title})
  const ink=sv('g',{'pointer-events':'none','aria-hidden':'true',class:'lk-ink'})
  const hit=sv('g',{class:'lk-targets'})
  svg.append(ink,hit)
  const points=[],seen=new Set()
  const list=[...m.link.marks.values()].filter(v=>!m.omitted?.has(v.ref.r))
  // Match the violin or column, not an arbitrary series ordering.
  // Small overlapping bins get the inner hit region. Exposed tails select
  // the taller bin. Thin density curves are selectable above the columns.
  if(m.link.kinds.has('bin'))list.sort((a,b)=>(a.kind==='curve')-(b.kind==='curve')||b.w*b.h-a.w*a.h)
  for(const mark of list){
   const {x,y,w,h,cx,cy,point,ref}=mark
   const target=targetFor(mark,small)
   target.setAttribute('fill','transparent')
   target.setAttribute('class','lk-hit')
   if(mark.kind==='curve')target.style.pointerEvents='stroke'
   target.dataset.mark=mark.kind
   target.setAttribute('role','button')
   target.setAttribute('tabindex',points.length?'-1':'0')
   target.setAttribute('aria-label',mark.title+(mark.level==null?'':(ref.r.responses?', score ':', response ')+mark.level)+'. Show '+ref.t.title)
   hit.append(target)
   const focusRef=mark.kind==='segment'?segmentRef(mark)||ref:ref
   if(!seen.has(focusRef)){points.push(target);seen.add(focusRef)}
   const activate=e=>{
    e.stopPropagation();e.preventDefault()
    if(!ref.tr?.isConnected)return
    const item=ref.tr.closest('details')
    if(item)item.open=true
    choose(m,ref.r,ref.tr,mark)
    ref.button.focus({preventScroll:true});preview=null;sync()
    const box=ref.tr.getBoundingClientRect(),area=stream.getBoundingClientRect()
    if(box.top<area.top+8||box.bottom>area.bottom-10){
     stream.scrollTop+=box.top-area.top-Math.min(area.height*.35,145)
    }
    track(item)
   }
   target.addEventListener('pointerdown',e=>e.stopPropagation())
   target.addEventListener('click',activate)
   target.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(['Enter',' '].includes(e.key)){activate(e);return}
    const step={ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1}[e.key]
    if(!step)return
    e.preventDefault()
    const next=points[(points.indexOf(target)+step+points.length)%points.length]
    target.setAttribute('tabindex','-1');next.setAttribute('tabindex','0')
    next.focus({preventScroll:true})
   })
   listen(target,segmentRef(mark)||ref)
  }
  parent.append(svg)
  return {m,svg,ink,small}
 }
 function listen(element,ref){
  // Scrolling a pinned result under a stationary pointer must not replace it.
  element.addEventListener('pointermove',e=>{
   if(e.pointerType!=='touch'&&preview?.element!==element&&
      (lastPoint?.x!==e.clientX||lastPoint?.y!==e.clientY)){
    lastPoint={x:e.clientX,y:e.clientY};show(ref,element)
   }
  })
  element.addEventListener('pointerleave',()=>leave(element))
  element.addEventListener('focus',()=>show(ref,element))
  element.addEventListener('blur',()=>leave(element))
 }
 function row(ref,tr,button){
  ref.tr=tr;ref.button=button
  tr.classList.add('lk-row')
  listen(tr,ref)
  button.addEventListener('focus',()=>show(ref,button))
  button.addEventListener('blur',()=>leave(button))
 }
 function show(ref,element){
  preview={ref,element}
  sync()
 }
 function leave(element){
  if(preview?.element===element){preview=null;lastPoint=null;sync()}
 }
 function frameMark(host,mark,small,color){
  const {x,y,w,h,point,cx,cy}=mark
  const d=small?4.3:3
  const geom=point?{cx,cy,r:Math.max(w,h)/2+(small?11:8)}:{x:x-d,y:y-d,width:w+2*d,height:h+2*d,rx:small?5:4}
  for(const [stroke,weight] of [['white',small?3.3:4.4],[color,small?1.6:2.2]]){
   const line=sv(point?'circle':'rect',{...geom,fill:'none',stroke,'stroke-width':weight,'vector-effect':'non-scaling-stroke'})
   host.append(line)
  }
 }
 function draw(view,ref){
  if(!view)return
  const {m,ink,small}=view
  const active=ref?.m===m?ref:null
  if(view.active===active)return
  view.active=active;ink.replaceChildren()
  if(!active)return
  const focus=new Set(active.marks),whole=active.type==='omnibus'
  const accent='#1262c3'
  if(!['plotbuilder','rmplotbuilder'].includes(m.saved.module))return paintExtra(view,active,focus)
  for(const v of m.link.marks.values()){
   if(!focus.has(v)&&!v.point)ink.append(sv('rect',{x:v.x,y:v.y,width:v.w,height:v.h,fill:'white','fill-opacity':.63}))
  }
  // For a main effect of the horizontal variable, frame the groups in
  // each category together. No new means or contrasts are constructed.
  const byCat=whole&&active.r.scope==='categories'&&active.marks.every(v=>!v.point)
  if(byCat){
   const clusters=new Map()
   for(const mark of focus){
    if(!clusters.has(mark.cat))clusters.set(mark.cat,[])
    clusters.get(mark.cat).push(mark.frame||mark)
   }
   for(const cluster of clusters.values()){
    const x=Math.min(...cluster.map(v=>v.x)),y=Math.min(...cluster.map(v=>v.y))
    frameMark(ink,{x,y,w:Math.max(...cluster.map(v=>v.x+v.w))-x,h:Math.max(...cluster.map(v=>v.y+v.h))-y},small,accent)
   }
  }else for(const mark of focus){
   const shade=whole&&active.r.scope==='groups'&&/^#[\da-f]{6}$/i.test(mark.ink)?mark.ink:accent
   frameMark(ink,mark.frame||mark,small,shade)
  }
 }


 function makeMini(m,container,compact=false){
  const img=node('img');img.src=m.image;img.alt=m.title;img.draggable=false
  const page=div('lk-art',img)
  const title=span('Linked figure','lk-caption')
  const head=div('lk-heading',icon('link'),title)
  if(!compact){
   const back=btn('View in page','up',()=>{
    preview=null
    if(m.mode==='stats'){
     const held=pinned?.m===m?pinned.r:null,mark=chosen?.mark
     view('both',false,m)
     const owner=blocks.find(b=>b.pin===m.pin),res=owner?.link?.rows.get(held)
     if(res?.tr){
      const v=mark&&res.marks.find(x=>x.kind===mark.kind&&x.x===mark.x&&x.y===mark.y&&x.level===mark.level)
      res.tr.closest('details').open=true;pick(owner,held,res.tr,v)
     }
     if(owner)jump(owner)
    }else jump(m)
    schedule()
   },'lk-back','Show the full saved figure')
   head.append(back)
  }
  const box=div('lk-mini',head,page)
  container.append(box)
  const layer=m.link?overlay(m,page,true):null
  return {m,box,layer,title}
 }
 function inline(m,box){
  inlineMini=null
  if(!m.link||!inlineAnswer())return
  if(m.mode==='stats'||outOfView(m)){
   inlineMini=makeMini(m,box,true)
   box.querySelector('.nr-rowtitle').after(inlineMini.box)
   draw(inlineMini.layer,pinned)
  }
 }
 function outOfView(m){
  if(!m.link?.fig)return m.mode==='stats'
  const rect=m.link.fig.getBoundingClientRect(),clip=stream.getBoundingClientRect()
  if(!rect.height||!clip.height)return false
  const visible=Math.min(clip.bottom,rect.bottom)-Math.max(rect.top,clip.top)
  return visible<rect.height*.54
 }
 function activeBlock(){
  if(!stream||!blocks.length)return null
  const clip=stream.getBoundingClientRect()
  const shown=m=>{
   const box=m.art.getBoundingClientRect()
   return box.bottom>clip.top+28&&box.top<clip.bottom-28
  }
  if(preview&&shown(preview.ref.m))return preview.ref.m
  if(chosen&&shown(chosen.m))return chosen.m
  const anchor=blocks.find(b=>b.art.contains(activeDoc?.target||null))
  return anchor&&shown(anchor)?anchor:visible()
 }
 function schedule(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;sync()})
 }
 function sync(){
  if(!current||!stream||mode==='fig')return
  if(preview&&!preview.element.getClientRects().length)preview=null
  if(preview&&!preview.ref.tr?.isConnected)preview=null
  const m=activeBlock()
  if(chosen&&m&&m!==chosen.m&&(!preview||preview.ref.m!==m)){
   unpick();contextHint(m)
  }
  const ref=preview?.ref||pinned
  if(painted&&painted!==ref){
   painted.tr.classList.remove('lk-preview','row-active')
   painted.tr.cells[painted.index]?.classList.remove('lk-hot')
   if(painted.m!==ref?.m)draw(painted.m.link.full,null)
  }
  painted=ref
  // A static comparison can still open a saved answer without a linked mark.
  if(chosen&&!pinned)chosen.tr.classList.toggle('row-active',!preview)
  if(ref){
   ref.tr.classList.add('row-active')
   ref.tr.classList.toggle('lk-preview',ref!==pinned)
   if(ref.level!=null)ref.tr.cells[ref.index]?.classList.add('lk-hot')
   draw(ref.m.link.full,ref)
  }
  const wanted=m?.image&&m.link&&!inlineAnswer()&&outOfView(m)?m:null
  if((mini?.m||null)!==wanted){
   shelf.replaceChildren()
   mini=wanted?makeMini(wanted,shelf):null
   shelf.hidden=!mini
   side.classList.toggle('lk-show',!!mini)
  }
  if(mini){
   const here=ref?.m===mini.m?ref:null
   const peek=here&&here!==pinned
   const name=peek?'Row preview':here?'Pinned row':'Linked figure'
   if(mini.title.textContent!==name)mini.title.textContent=name
   mini.title.title=here?.title||mini.m.title
   mini.box.classList.toggle('lk-peek',!!peek)
   mini.box.setAttribute('aria-label',name+' · '+mini.title.title)
   draw(mini.layer,here)
  }
  draw(inlineMini?.layer,ref)
 }
 function clear(){
  cancelAnimationFrame(frame);frame=0
  observe.disconnect()
  if(painted){painted.tr?.classList.remove('lk-preview','row-active');draw(painted.m.link?.full,null)}
  pinned=preview=painted=mini=inlineMini=lastPoint=null
  shelf.hidden=true;shelf.replaceChildren();side.classList.remove('lk-show')
 }
 function deselect(){
  preview=pinned=inlineMini=null
  schedule()
 }
 function pin(m,r){
  pinned=m.link?.rows.get(r)||null
  preview=null
  sync()
 }
 function closeRow(){
  if(!chosen)return
  const {m,tr}=chosen
  unpick();contextHint(m)
  const b=$('.lk-pick,.nr-pick',tr)
  if(b?.isConnected&&tr.getBoundingClientRect().bottom>stream.getBoundingClientRect().top&&tr.getBoundingClientRect().top<stream.getBoundingClientRect().bottom)b.focus({preventScroll:true})
  preview=null;lastPoint=null;sync()
 }
 function metric(label,value){return div('lk-metric',span(label),node('strong','',value))}
 function choose(m,r,tr,mark){
  const ref=m.link?.rows.get(r)
  if(!ref)return
  unpick()
  tr.classList.add('nr-picked')
  ref.button.setAttribute('aria-pressed','true')
  const close=btn('','x',closeRow,'nr-btn','Unpin row')
  const title=div('nr-rowtitle',span(m.location+' · '+ref.t.title),close)
  const box=div('nr-answer lk-answer',title,node('h3','',ref.title))
  box.setAttribute('role','region');box.setAttribute('aria-label',ref.title)
  const t=ref.t,c=r.cells
  if(ref.type!=='desc'&&ref.type!=='omnibus')details(box,ref,mark)
  else if(ref.type==='desc'){
   const at=key=>c[t.headers.indexOf(key,t.left)]
   box.append(div('lk-metrics',metric('Mean',at('Mean')),metric('SD',at('SD')),metric('n',at('n'))))
   const within=t.help?.includes('within-subject method')
   const label=t.headers.at(-1)+(within?' · within subjects':' for the mean')
   if(c.at(-1)!=='—')box.append(div('lk-interval',span(label),node('strong','',c.at(-1))))
   const bars=m.saved.notes.find(x=>x[0]==='Error bars')
   if(bars)box.append(node('p','lk-fact','Figure error bars · '+bars[1]))
  }else{
   const vals=t.headers.slice(1).map((s,i)=>s+(/^[<>]/.test(c[i+1])?' ':' = ')+c[i+1])
   box.append(node('p','lk-result',vals.join('  ·  ')))
   const headers=m.link.descr.headers
   const label=r.scope==='interaction'?'Does the difference between groups vary across '+headers[0].toLowerCase()+' levels?':
    r.scope==='categories'&&m.link.descr.left===2?'Compare '+headers[0].toLowerCase()+' levels, averaging over '+headers[1].toLowerCase()+'.':
    r.scope==='groups'&&m.link.descr.left===2?'Compare '+headers[1].toLowerCase()+' groups, averaging over '+headers[0].toLowerCase()+' levels.':
    'This test considers the levels together.'
   box.append(node('p','lk-fact',label),node('p','lk-scope','The outlines show the scope of the test. See Compare pairs for individual contrasts.'))
  }
  chosen={m,r,tr,box,mark}
  pin(m,r)
  if(mark&&segmentRef(mark)){pinned=segmentRef(mark);sync()}
  if(inlineAnswer()){
   inline(m,box)
   const row=tr.parentElement.insertRow(tr.sectionRowIndex+1)
   row.className='nr-inline';const c=row.insertCell();c.colSpan=tr.cells.length;c.append(box);chosen.box=row
   const clip=stream.getBoundingClientRect(),bottom=box.getBoundingClientRect().bottom
   if(bottom>clip.bottom)stream.scrollTop+=Math.min(bottom-clip.bottom+10,Math.max(0,tr.getBoundingClientRect().top-clip.top-5))
  }else{
   panel.replaceChildren(box);panel.scrollTop=0
  }
  schedule()
 }
 window.addEventListener('keydown',e=>{
  if(!current||e.key!=='Escape'||(!chosen&&!preview)||$('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return
  if($('#ps-exporter')?.style.display==='flex'||$('.ps-dialog-overlay:not([hidden])')?.offsetWidth||$('#ps-contextmenu')?.offsetWidth)return
  e.preventDefault();e.stopPropagation()
  if(chosen)closeRow()
  else{preview=null;sync()}
 },true)
  // Live Statistics links. Neither the SVG nor the project stores a selection.
 let startLive
 ;(()=>{
 const chartSel='#psroot svg[data-role=gb2-chart-svg]'
 const dockSel='#ps-inspector-chart.sl-stats #ps-engine-dock-slot'
 const visible=el=>el&&el.isConnected&&el.getClientRects().length&&el.offsetWidth
 const norm=s=>clean(s).toLowerCase()
 let live,stamp,scheduled=false,mode=false,pending,strip,output,toggle,reset,announce,lastChart,starter
 const signature=r=>JSON.stringify([r.t.key,r.type,r.r.targets,r.r.term||'',r.title])
 const field=(r,key)=>r.r.cells[typeof key==='number'?key:r.t.headers.findIndex(h=>norm(h)===norm(key))]

// Read the identifiers and counts attached to the current result. Fail closed
// whenever an association is ambiguous, including a mismatched denominator.
const samples=(()=>{
 const hook=window.studioSampleBridge
 const sampleKey=ref=>JSON.stringify([signature(ref),ref.level??null,ref.index??null])
 const names={used:'Included',missing:'Missing',excluded:'Excluded',filtered:'Filtered',other:'Outside selection'}
 const colors={used:'#2167b6',missing:'#aa610b',excluded:'#9a4258',filtered:'#7350a7',other:'#63768e'}
 const blue='#2167b6',orange='#b35c03'
 const friendly=k=>word(k).replace(/\bgpa\b/gi,'GPA').replace(/\bwk(\d+)/gi,'week $1').replace(/^./,x=>x.toUpperCase())
 const uniqueCols=keys=>[...new Set(keys.filter(Boolean))]
 const usable=v=>v!=null&&v!==''&&(typeof v!=='number'||Number.isFinite(v))
 const count=n=>Number(String(n).replace(/,/g,''))
 function identify(ref){
  const m=ref.m,chart=m.chart,mod=chart.module,roles=chart.roles[mod]||{}
  const t=app().project.table,d=m.body.studioLive.data
  const {type,r,marks}=ref
  const targets=r.targets
  const xy=mod==='xyplotbuilder',corr=mod==='corrplotbuilder',rm=mod==='rmplotbuilder'
  const dist=mod==='distplotbuilder',freq=mod==='freqplotbuilder',survey=mod==='likertplotbuilder'
  const a=targets?.[0],b=targets?.[1],size=t?.caseIds?.length
  if(!a||!size||!t.columns||size>100000||d.hasFacets)return
  const raw=t.columns,byID=new Map(t.caseIds.map((v,i)=>[String(v),i]))
  if(byID.size!==size)return
  const rows=new Map(),tags=[],groups=new Map()
  let cols=[],keys=[],expected,rule='',unit='rows',kind='strip',measure,group,cat,items,member,level,denom
  const put=(i,values,lane='',tag='')=>{
   if(!Number.isInteger(i)||i<0||i>=size||rows.has(i))throw Error('Ambiguous source row')
   rows.set(i,{i,values,lane,tag})
   if(lane&&!tags.includes(lane))tags.push(lane)
  }
  const allrows=fn=>{for(let i=0;i<size;i++)if(!hook.rowExcluded(t,i)&&!hook.filtered(t,i))fn(i)}
  if(corr||xy){
   kind='scatter'
   if(corr){
    const pair=d.corrCells.filter(c=>id([c.a,c.b].sort())===id(a))
    if(pair.length!==1)return
    cols=[pair[0].a,pair[0].b]
    if(pair[0].n!==count(r.cells.at(-1)))return
    expected=pair[0].n
    allrows(i=>{
     const vals=cols.map(k=>raw[k][i])
     if(vals.every(Number.isFinite))put(i,vals)
    })
    rule='Each dot is one row with both values. Missing values in other columns do not affect this pair.'
   }else{
    cols=[roles.xvar,roles.yvar];expected=count(r.cells[1])
    group=d.hasGroups?roles.groupVar:null
    if(!Array.isArray(d.xyPoints))return
    for(const p of d.xyPoints)if(String(p.group??'')===a[1]){
     const i=p.row-1
     const vals=cols.map(k=>raw[k][i])
     if(!vals.every(Number.isFinite))return
     put(i,vals)
    }
    member=i=>!group||String(raw[group][i])===a[1]
    rule=marks[0].kind==='heat'?'The relationship uses all the points in the heatmap. A tile count describes just one region.':
     'Each point uses both coordinates'+(group?' and belongs to '+a[1]:'')+'.'
   }
   keys=uniqueCols([...cols,group])
  }else if(freq){
   cat=roles.var;group=d.hasGroups?roles.groupVar:null
   if(['pie','donut','pareto'].includes(d.graphType))group=null
   keys=cols=uniqueCols([cat,group]);kind='count'
   const counts=m.link.descr.rows
   const match=row=>targets.some(x=>id(x)===id(row.targets[0]))
   const den=counts.reduce((n,x)=>n+count(x.cells[1]),0)
   // The denominator of a frequency or difference in proportions includes
   // other categories. The dot display isolates the selected counts.
   let total=0
   const seen=new Map()
   allrows(i=>{
    if(!keys.every(k=>usable(raw[k][i])))return
    total++
    const pair=[String(raw[cat][i]),group?String(raw[group][i]):'']
    if(!targets.some(x=>id(x)===id(pair)))return
    seen.set(id(pair),(seen.get(id(pair))||0)+1)
    put(i,[],pair.filter(Boolean).join(' · '))
   })
   if(total!==den||counts.filter(match).some(x=>seen.get(id(x.targets[0]))!==count(x.cells[1])))return
   expected=counts.filter(match).reduce((n,x)=>n+count(x.cells[1]),0)
   if(type==='overall'&&expected!==count(field(ref,'N')))return
   denom=total
   rule=type==='overall'?'Each dot is one observation in the frequency table.':
    'Each dot is one row in the highlighted '+(type==='counts'?'category.':'categories.')+' The full frequency table uses '+total+' rows.'
  }else if(survey){
   const alpha=type==='overall'
   const item=a[0].slice(3)
   items=alpha?d.likertItems:[item]
   if(!items?.length||items.some(k=>!raw[k]))return
   keys=cols=items.slice()
   level=ref.level
   const part=level!=null
   const originalLevel=r.responses?.[ref.index]??level
   const itemN=count(r.cells[1])
   expected=alpha?count(r.cells[2]):part?d.likertCells.find(c=>c.item===item&&String(c.level)===originalLevel)?.n:itemN
   let total=0
   allrows(i=>{
    const values=items.map(k=>raw[k][i])
    if(!values.every(usable))return
    total++
    if(part&&String(values[0])!==originalLevel)return
    put(i,values,alpha?'Complete responses':String(values[0]))
   })
   if(!alpha&&total!==itemN)return
   if(alpha&&expected!==d.likertAlpha?.n)return
   kind=!alpha&&d.likertContinuous?'strip':'count'
   if(!alpha&&kind==='strip')measure=item
   if(!alpha&&d.likertLevels?.length)tags.sort((x,y)=>d.likertLevels.indexOf(x)-d.likertLevels.indexOf(y))
   rule=alpha?'Reliability uses rows with an answer for every item. The table shows original responses.':
    part?(r.responses?'Score '+level+' (original response '+originalLevel+')':'Response '+level)+' accounts for '+expected+' of '+total+' answers. The item mean uses all '+total+' answers.':
     'Each dot represents one answer to this item. Values are shown as recorded in Data.'
   if(part)denom=total
  }else{
   const both=type==='pair',whole=type==='omnibus'
   const paired=rm&&both&&a[1]===b[1]
   group=rm?roles.betweenVar:roles.groupVar
   cat=dist||rm?null:roles.xvar
   measure=dist?roles.var:rm?a[0]:roles.yvar
   const measures=rm?uniqueCols(targets.map(x=>x[0])):[measure]
   if(!measures.length)return
   cols=measures;keys=uniqueCols([...measures,cat,group])
   const index=window.studioSelection.observations(d)
   if(!index)return
   const chosen=[]
   for(const target of targets){
    const key=dist?id(['',target[1]]):id(target)
    const picked=d.bars.filter(v=>id([String(v.x??''),String(v.group??'')])===key)
    if(picked.length!==1)return
    const bar=picked[0],ids=index.get(bar)?.ids
    if(!ids||ids.length!==bar.n||new Set(ids).size!==ids.length||bar.n!==bar.values.length)return
    const indices=ids.map(k=>byID.get(String(k)))
    if(indices.some(i=>i==null))return
    const values=new Map(indices.map((i,j)=>[i,bar.values[j]]))
    const label=target.filter(Boolean).join(' · ')||'All observations'
    chosen.push({target,bar,indices,values,label})
   }
   member=i=>targets.some(([x,g])=>(!cat||String(raw[cat][i])===x)&&(!group||String(raw[group][i])===g))
   if(rm&&(paired||whole)){
    kind=measures.length===2?'paired':'profile'
    const pairedResult=paired&&r.tr?.dataset.cmpApa!=null?
      $('[data-st-act=cmpplace]',m.body)?.studio?.pairs?.[Number(r.tr.dataset.cmpApa)]?.raw:null
    const eligible=[]
    if(pairedResult?.listwise){
     const api=$('#psroot')?.__studioRead?.()
     if(api?.data!==d)return
     for(const bar of d.bars){
      if(String(bar.group??'')!==a[1]||api.hidden(bar.x,bar.group||''))continue
      const ids=index.get(bar)?.ids
      if(!ids||ids.length!==bar.n||new Set(ids).size!==bar.n)return
      eligible.push(new Set(ids))
      keys=uniqueCols([...keys,bar.x])
     }
    }
    for(const cell of chosen){
     if(cell.target[0]!==measures[0])continue
     const block=chosen.filter(v=>v.target[1]===cell.target[1])
     if(block.length!==measures.length)return
     for(const i of cell.indices){
      if(eligible.every(set=>set.has(t.caseIds[i]))&&block.every(v=>v.values.has(i)))put(i,measures.map(k=>raw[k][i]),cell.target[1]||'All participants')
     }
    }
    const ns=r.tr?.dataset.cmpN||r.choice?.n
    if(paired){
     expected=parseInt(ns,10)
     rule=eligible.length?'Each line connects the two selected measurements. This comparison uses only rows with scores at every visible occasion.':
      'Each line connects two measurements from one person. Only rows with both occasions contribute to this comparison.'
    }else{
     const complete=new Set()
     for(const g of new Set(targets.map(x=>x[1]))){
      const byGroup=chosen.filter(v=>v.target[1]===g)
      if(byGroup.length!==measures.length)return
      for(const i of byGroup[0].indices)if(byGroup.every(v=>v.values.has(i)))complete.add(i)
     }
     expected=complete.size
     rule='The repeated-measures test uses complete rows across all occasions. Each line follows one person.'
    }
    unit='participants'
   }else if(type==='bin'){
    const mark=marks[0],v=chosen[0]
    const closed=!r.cells[ref.t.headers.indexOf('Interval')].includes('<')
    const lo=Number(mark.lo),hi=Number(mark.hi)
    if(!(hi>lo))return
    for(const [i,x] of v.values)if(x>=lo&&(x<hi||closed&&x===hi))put(i,[raw[measure][i]],'In interval')
    expected=count(field(ref,'Count'))
    denom=v.indices.length
    rule='Each dot is a value inside the selected interval. The distribution'+(group?' for '+a[1]:'')+' contains '+denom+' values.'
   }else{
    for(const cell of chosen){
     const k=rm?cell.target[0]:measure
     for(const i of cell.indices)put(i,[raw[k][i]],cell.label,k)
    }
    expected=chosen.reduce((sum,v)=>sum+v.indices.length,0)
    if(both){
     const sizes=(r.tr?.dataset.cmpN||'').split(/,\s*/).map(Number)
     if(sizes.length!==2||sizes.some((v,j)=>v!==chosen[j].indices.length))return
    }else if(!whole&&expected!==count(r.cells[1]))return
    rule=both?'Each dot represents one observation in the two selected groups. Some tests also use a pooled estimate from other groups.':
     whole?'Each dot is one observation in a cell used by the overall test.':
     type==='normality'?'The normality test uses the values shown here.':'Each dot is one observed value in this distribution.'
    if(rm&&!both&&chosen[0].bar.withinN!=null&&chosen[0].bar.withinN!==expected)
     rule='The mean uses '+expected+' observations. The within-subject interval uses '+chosen[0].bar.withinN+' complete cases.'
   }
  }
  if(!expected||expected!==rows.size||keys.some(k=>!raw[k])||!cols.length)return
  if([...rows.values()].some(z=>z.values.some(v=>kind==='count'?!usable(v):!Number.isFinite(v))))return
  const records=[],whyFiltered=hook.filters(t)
  for(let i=0;i<size;i++){
   const rec=rows.get(i)||{i}
   const out=(status,text,k)=>Object.assign(rec,{status,text,k:k||keys[0],uid:t.caseIds[i]})
   if(hook.rowExcluded(t,i))out('excluded','Row excluded')
   else if(hook.filtered(t,i)){
    const why=whyFiltered(i)
    out('filtered',why?.text||'Outside active filter',why?.column)
   }
   else{
    const scope=uniqueCols([cat,group]),eligible=scope.every(k=>usable(raw[k][i]))
    const relevant=rm&&type==='pair'&&a[1]!==b[1]?uniqueCols([group,targets.find(x=>String(raw[group]?.[i])===x[1])?.[0]]):keys
    const cut=relevant.filter(k=>t.excluded?.[k]?.[i])
    const absent=relevant.filter(k=>!usable(raw[k][i]))
    if(rows.has(i)){
     if(cut.length||absent.length)return
     out('used',rec.lane||'Included',rec.tag||keys[0])
    }else if(eligible&&member&&!member(i))out('other','Different group',cat||group)
    else if(cut.length)out('excluded','Excluded · '+cut.map(word).join(', '),cut[0])
    else if(absent.length)out('missing',(hook.missing(t,absent[0],i)?'Missing':'Unavailable')+' · '+absent.map(word).join(', '),absent[0])
    else out('other',type==='bin'?'Outside interval':level!=null?'Another response':freq?'Another category':'Outside selection')
   }
   if((rec.status==='used')!==rows.has(i))return
   if(!groups.has(rec.status))groups.set(rec.status,[])
   groups.get(rec.status).push(rec);records.push(rec)
  }
  return {ref,chart,t,mod,records,groups,kind,rule,unit,keys,cols,measure,tags,rows,size,expected,denom,epoch:hook.epoch(),key:sampleKey(ref),part:ref.m.pane.dataset.stPane,title:caption(ref).title}
 }
 function resolve(ref){
  if(!ref)return
  const cached=ref.m.recentSample
  if(cached?.ref===ref&&cached.epoch===hook.epoch())return cached.model
  let model
  try{model=identify(ref)}catch(e){console.warn('Could not identify this sample',e.message)}
  ref.m.recentSample={ref,epoch:hook.epoch(),model}
  return model
 }

 function buildPlot(s){
  const {model:m}=s,rows=[...m.rows.values()].sort((a,b)=>a.i-b.i)
  const scatter=m.kind==='scatter',paired=['paired','profile'].includes(m.kind)
  const countPlot=m.kind==='count'
  const series=scatter&&m.ref.type==='scatter'&&m.ref.marks.find(mark=>mark.kind==='cloud')?.ink
  const shade=series&&CSS.supports('color',series)?series:blue
  const title=scatter?'Paired observations':paired?'Individual profiles':countPlot?'Observed responses':'Individual observations'
  const W=600,lanes=m.tags.length,H=scatter?208:paired?200:Math.max(110,Math.min(290,lanes*34+50))
  const chart=sv('svg',{class:'ss-plot',viewBox:'0 0 '+W+' '+H,role:'img','aria-label':title+' · '+m.expected+' '+m.unit})
  const ink=sv('g'),glow=sv('g',{'pointer-events':'none'})
  const put=(tag,attrs,layer=chart)=>{const el=sv(tag,attrs);layer.append(el);return el}
  const text=(x,y,v,anchor='middle',attrs={})=>{const el=put('text',{x,y,'text-anchor':anchor,'font-size':11.8,fill:'#4b6482',...attrs});el.textContent=v;return el}
  const line=(x1,y1,x2,y2,attrs={})=>put('line',{x1,y1,x2,y2,stroke:'#dfe8f2',...attrs})
  const shorten=(v,n=20)=>v.length<=n?v:v.slice(0,n-1)+'…'
  const digits=x=>String(+x.toPrecision(4)).replace(/^-/,'−')
  const points=new Map(),selectable=new Map()
  const remember=(rec,el)=>{el.dataset.ssRow=rec.i;points.set(rec.i,el);selectable.set(rec.i,rec)}
  const vals=(arr,low,high)=>{
   let a=Infinity,b=-Infinity
   for(const v of arr){a=Math.min(a,v);b=Math.max(b,v)}
   if(a===b){a-=.5;b+=.5}
   const jump=(b-a)/5,scale=10**Math.floor(Math.log10(jump))
   const step=([1,2,2.5,5,10].find(v=>v*scale>=jump)||10)*scale
   const lo=Math.floor(a/step)*step,hi=Math.ceil(b/step)*step
   return {at:v=>low+(v-lo)*(high-low)/(hi-lo),ticks:Array.from({length:Math.max(1,Math.min(12,1+Math.round((hi-lo)/step)))},(_,i)=>lo+i*step)}
  }
  const top=12,bottom=H-41,left=scatter||paired?55:137,right=W-20
  const dot=(rec,x,y,shade=blue,r=3.6)=>{
   const el=put('circle',{cx:x,cy:y,r,fill:shade,'fill-opacity':rows.length>800?.53:.76,stroke:'white','stroke-width':.6},ink)
   remember(rec,el)
  }
  let extra=false
  const subset=rows.length>4500?rows.filter((v,i)=>i%Math.ceil(rows.length/4500)===0):rows
  if(scatter||paired){
   const y=vals(rows.flatMap(r=>paired?r.values:r.values[1]),bottom-5,top+3)
   for(const tick of y.ticks){
    const h=y.at(tick)
    line(left,h,right,h);text(left-10,h+4,digits(tick),'end')
   }
   if(scatter){
    const x=vals(rows.map(r=>r.values[0]),left+5,right-4)
    for(const tick of x.ticks){const px=x.at(tick);line(px,top,px,bottom);text(px,bottom+16,digits(tick))}
    text((left+right)/2,H-4,shorten(friendly(m.cols[0]),45),'middle',{'font-weight':560})
    text(0,0,shorten(friendly(m.cols[1]),19),'middle',{transform:'translate(13 '+((bottom+top)/2)+') rotate(-90)','font-weight':560})
    for(const rec of subset)dot(rec,x.at(rec.values[0]),y.at(rec.values[1]),shade,rows.length>800?2.2:3.85)
    // Mark an available coordinate on the margin. Never impute the other.
    for(const rec of (m.groups.get('missing')||[]).slice(0,150)){
     const horizontal=rec.k===m.cols[1],v=m.t.columns[m.cols[horizontal?0:1]][rec.i]
     if(!m.cols.includes(rec.k)||!Number.isFinite(v)||m.keys.some(k=>!m.cols.includes(k)&&!usable(m.t.columns[k][rec.i])))continue
     const px=horizontal?x.at(v):left,py=horizontal?bottom:y.at(v)
     if(px<left||px>right||py<top||py>bottom)continue
     remember(rec,put('line',{x1:px-(horizontal?0:3.5),x2:px+(horizontal?0:3.5),y1:py-(horizontal?3.5:0),y2:py+(horizontal?3.5:0),stroke:'#c57a18','stroke-width':3.6,'stroke-linecap':'round'},ink))
     extra=true
    }
   }else{
    const px=i=>left+43+(right-left-86)*i/(m.cols.length-1)
    m.cols.forEach((k,i)=>{
     if(m.cols.length<7||i===0||i===m.cols.length-1)text(px(i),bottom+21,shorten(friendly(k),Math.min(26,Math.floor(79/m.cols.length))))
     line(px(i),top,px(i),bottom)
    })
    for(const rec of subset){
     const path=rec.values.map((v,j)=>(j?'L':'M')+px(j)+' '+y.at(v)).join('')
     remember(rec,put('path',{d:path,fill:'none',stroke:blue,'stroke-opacity':rows.length>50?.18:.46,'stroke-width':1.6},ink))
    }
   }
  }else{
   const labels=m.tags.length?m.tags:['All observations']
   const laneH=(H-(countPlot?10:39))/labels.length
   const buckets=new Map(labels.map(x=>[x,[]]))
   for(const rec of subset)buckets.get(rec.lane||labels[0])?.push(rec)
   const max=Math.max(...Array.from(buckets.values(),b=>b.length))
   const x=countPlot?null:vals(rows.map(r=>r.values[0]),left+5,right-3)
   if(x)for(const tick of x.ticks){const px=x.at(tick);line(px,5,px,H-37);text(px,H-20,digits(tick))}
   labels.forEach((k,j)=>{
    const y=5+laneH*(j+.5)
    text(left-11,y+4,shorten(word(k),19),'end')
    const members=buckets.get(k),radius=Math.min(3.4,Math.max(1.2,laneH/9))
    const shade=[blue,'#277c7b','#6952af','#995533'][j%4]
    const ncol=Math.min(Math.ceil((right-left)/8.5),Math.ceil(max/Math.max(1,Math.min(Math.floor(laneH/8),Math.ceil(max/50)))))
    const cols=Math.max(1,ncol)
    members.forEach((rec,i)=>{
     const px=countPlot?left+6+i%cols*8.5:x.at(rec.values[0])
     const py=countPlot?y+((i/cols|0)-(Math.ceil(members.length/cols)-1)/2)*Math.min(8.5,(laneH-3)/Math.ceil(members.length/cols)):
      y+((((rec.i+1)*.618033989)%1)-.5)*Math.min(47,laneH*.75)
     dot(rec,px,py,s.lessonInk?.get(rec.uid)||shade,radius)
    })
   })
   if(x)text((right+left)/2,H-3,shorten(friendly(m.measure),47),'middle',{'font-weight':560})
  }
  chart.append(ink,glow)
  s.plotFocus=rec=>{
   glow.replaceChildren()
   const src=points.get(rec?.i)
   if(!src)return
   const n=src.cloneNode(false)
   n.removeAttribute('data-ss-row')
   n.setAttribute('stroke-opacity',1);n.setAttribute('fill-opacity',1)
   n.setAttribute('stroke',rec.status==='used'?'#0d4389':orange)
   if(n.localName==='circle'){n.setAttribute('r',5.3);n.setAttribute('fill','#fff')}
   n.setAttribute('stroke-width',n.localName==='line'?6:2.7);glow.append(n)
  }
  const from=e=>selectable.get(Number(e.target.dataset.ssRow))
  chart.addEventListener('pointerover',e=>{const rec=from(e);if(rec)focusRecord(s,rec,true)})
  chart.addEventListener('pointerleave',()=>focusRecord(s,s.selected))
  chart.addEventListener('click',e=>{const rec=from(e);if(rec)selectRecord(s,rec,true)})
  const label=subset.length!==rows.length?'Showing '+subset.length+' of '+rows.length+' rows':paired?'One line per person':'One dot per row'
  const legend=div('ss-legend',span(label,'ss-blue'))
  if(scatter)legend.style.setProperty('--ss-mark',shade)
  if(extra)legend.append(span('One value missing','ss-gold'))
  return div('ss-figure',div('ss-plot-title',node('strong','',title),legend),chart)
 }

 let current=null,route=null,panel,trigger,introTimer,restoreToken=0
 const numeral=new Intl.NumberFormat('en-US')
 const labelOf=(s,r)=>'Row '+(r.i+1)
 const valueOf=(m,k,r)=>{const v=m.t.raw[k][r.i];return v!=null&&String(v).trim()!==''?String(v):'—'}
 function inspect(ref,opts={}){
  if(!ref||!live||live!==ref.m)return
  const model=resolve(ref)
  if(!model){
   bridge().notice('This result has no verified link to individual rows.')
   return
  }
  clearTimeout(introTimer)
  const old=current
  if(!old){
   const rect=$('#ps-settings-panel').getBoundingClientRect()
   const expand=rect.width<510&&innerWidth>1140&&visible($('#pd-wide'))&&!$('.ps-app-body.pd-wide')
   if(expand)$('#pd-wide').click()
   opts.shrink=opts.shrink||expand
  }
  const s=current={model,ref,shrink:old?.shrink||opts.shrink,buttons:new Map(),items:new Map(),limit:240,selected:null}
  live.hot=null;live.pin=ref;refresh()
  const header=div('ss-nav')
  const back=btn('Results','back',()=>close(),'ss-back','Back to Statistics')
  const list=live.refs.filter(x=>x.t.key===ref.t.key)
  const index=list.findIndex(x=>x.r===ref.r)
  const step=delta=>{
   const next=list[index+delta]
   if(!next)return
   chooseRef(next)
   inspect(next,{move:delta})
  }
  const prev=btn('','back',()=>step(-1),'ss-page','Previous result')
  const next=btn('','arrow',()=>step(1),'ss-page','Next result')
  prev.disabled=index<1;next.disabled=index<0||index>=list.length-1
  header.append(back,span('Sample','ss-label'))
  if(list.length>1&&index>=0)header.append(span((index+1)+' of '+list.length,'ss-index'),prev,next)
  header.append(btn('','x',()=>close(),'ss-page ss-x','Close sample'))
  const stats=caption(ref),first=stats.fields.filter(([label])=>!['N','Sample','Count','Complete N'].includes(label)).slice(0,2)
  const heading=node('h2','',model.title);heading.id='ss-heading'
  const intro=div('ss-intro',div('ss-heading',heading,span(first.map(([key,v])=>key+(String(v).startsWith('<')?' ':' = ')+v).join('   ·   '),'ss-figures')))
  const summary=div('ss-size',node('strong','',numeral.format(model.expected)),span('of '+numeral.format(model.size)+' '+model.unit+' included'))
  const meter=div('ss-meter');meter.setAttribute('aria-hidden','true')
  const tabs=div('ss-filters')
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Show rows by status')
  for(const [k,name] of Object.entries(names)){
   const n=model.groups.get(k)?.length
   if(!n)continue
   const piece=span('')
   piece.style.cssText='flex:'+n+';background:'+colors[k];meter.append(piece)
   const f=btn(name,null,()=>setFilter(s,k),'ss-filter')
   f.append(node('strong','',numeral.format(n)));f.style.setProperty('--group',colors[k]);f.dataset.status=k
   tabs.append(f);s.buttons.set(k,f)
  }
  summary.append(meter)
  const match=opts.ink&&model.expected===opts.ink.size&&model.groups.get('used')?.every(rec=>opts.ink.has(rec.uid))
  if(match)s.lessonInk=opts.ink
  intro.append(summary,node('p','ss-rule',match&&opts.omnibus?'Each dot is one observation. The omnibus test uses all the included groups.':match?'Each dot is one observation. '+opts.method+' uses only the two selected groups.':model.rule))
  const plot=buildPlot(s)
  const go=btn('Find in Data','grid',()=>jump(s,s.selected),'ss-go')
  const detail=s.detail=div('ss-detail')
  detail.setAttribute('aria-live','polite')
  const listbox=s.list=div('ss-list')
  const footer=div('ss-footer',detail,go)
  panel.replaceChildren(header,div('ss-scroll',intro,plot,tabs,listbox),footer)
  const dock=$('#ps-engine-dock')
  if(dock)dock.inert=true
  panel.hidden=false;trigger.setAttribute('aria-expanded','true')
  position()
  const filter=model.groups.has(opts.filter)?opts.filter:'used'
  const row=model.groups.get(filter).find(r=>r.uid===opts.uid)
  setFilter(s,filter,row)
  if(!opts.intro)(opts.move<0&&!prev.disabled?prev:opts.move>0&&!next.disabled?next:back).focus({preventScroll:true})
 }
 function setFilter(s,k,rec){
  if(current!==s)return
  for(const [status,b] of s.buttons)b.setAttribute('aria-pressed',String(k===status))
  s.filter=k;s.collection=s.model.groups.get(k)
  const idx=Math.max(0,s.collection.indexOf(rec))
  s.offset=Math.floor(idx/s.limit)*s.limit
  s.selected=rec||s.collection[0]
  drawRows(s)
  focusRecord(s,s.selected,true)
 }
 function drawRows(s){
  const m=s.model
  const keys=m.keys
  const table=node('table','ss-table')
  table.setAttribute('aria-label',names[s.filter]+' rows for '+m.title)
  const head=table.createTHead().insertRow()
  const reason=s.filter!=='used'
  for(const text of ['Row',...keys,reason?'Reason':'', '']){
   const th=node('th','',text);th.scope='col';th.title=text;head.append(th)
  }
  const body=table.createTBody()
  s.items=new Map()
  for(const rec of s.collection.slice(s.offset,s.offset+s.limit)){
   const tr=body.insertRow()
   tr.dataset.row=rec.i+1
   const choose=btn(String(rec.i+1),null,()=>selectRecord(s,rec),'ss-number','Select row '+(rec.i+1))
   tr.insertCell().append(choose)
   for(const k of keys){
    const cell=tr.insertCell(),value=valueOf(m,k,rec)
    cell.textContent=value;cell.title=value
    if(!usable(m.t.columns[k][rec.i]))cell.className='ss-gap'
   }
   const message=tr.insertCell()
   if(reason){message.textContent=rec.text;message.style.color=colors[rec.status];message.title=rec.text}
   const find=btn('','external',()=>jump(s,rec),'ss-jump','Find row '+(rec.i+1)+' in Data')
   tr.insertCell().append(find)
   tr.addEventListener('pointerenter',()=>focusRecord(s,rec))
   tr.addEventListener('pointerleave',()=>focusRecord(s,s.selected))
   tr.addEventListener('click',()=>selectRecord(s,rec))
   choose.addEventListener('keydown',e=>{
    const idx=s.collection.indexOf(rec)
    const next=s.collection[({ArrowUp:idx-1,ArrowDown:idx+1,Home:0,End:s.collection.length-1})[e.key]]
    if(!next)return
    e.stopPropagation();e.preventDefault()
    selectRecord(s,next,true);$('.ss-number',s.items.get(next.i)).focus({preventScroll:true})
   })
   s.items.set(rec.i,tr)
  }
  s.list.replaceChildren(table)
  if(s.collection.length>s.limit){
   const controls=div('ss-pagination',span((s.offset+1)+'–'+Math.min(s.offset+s.limit,s.collection.length)+' of '+s.collection.length))
   for(const dir of [-1,1]){
    const to=s.offset+dir*s.limit
    const b=btn(dir<0?'Previous':'Next',null,()=>setFilter(s,s.filter,s.collection[to]),'ss-link')
    b.disabled=!s.collection[to];controls.append(b)
   }
   s.list.append(controls)
  }
 }
 function focusRecord(s,rec,reveal=false){
  if(!rec||current!==s)return
  if(s.focused!==rec||reveal){
   s.focused=rec
   for(const [i,tr] of s.items){
    tr.classList.toggle('ss-focus',i===rec.i)
    tr.classList.toggle('ss-picked',i===s.selected?.i)
    $('.ss-number',tr).setAttribute('aria-pressed',String(i===s.selected?.i))
   }
   s.plotFocus(rec)
   const txt=rec.status==='used'?s.model.keys.map(k=>word(k)+' '+valueOf(s.model,k,rec)).join('    ·    '):rec.text
   s.detail.replaceChildren(node('strong','',labelOf(s,rec)),span(txt));s.detail.title=txt
   if(reveal){
    const tr=s.items.get(rec.i)
    if(tr){
     const a=tr.getBoundingClientRect(),b=s.list.getBoundingClientRect()
     if(a.bottom>b.bottom||a.top<b.top+29)s.list.scrollTop+=a.top-b.top-b.height/2
    }
   }
  }
 }
 function selectRecord(s,rec,reveal=false){
  if(current!==s)return
  if(rec.status!==s.filter||!s.items.has(rec.i))return setFilter(s,rec.status,rec)
  s.selected=rec
  focusRecord(s,rec,true)
 }
 function position(){
  if(panel.hidden)return
  const frame=$('#ps-settings-panel')?.getBoundingClientRect()
  if(!frame?.width)return
  const tools=$('#cv-tools')?.getBoundingClientRect()
  const top=(tools?.bottom||frame.top)+8,width=Math.min(innerWidth-16,Math.max(490,frame.width-22))
  const right=Math.max(8,innerWidth-frame.right+10)
  panel.style.cssText='top:'+Math.max(6,Math.min(top,innerHeight-244))+'px;bottom:'+Math.max(9,innerHeight-frame.bottom+8)+'px;right:'+right+'px;width:'+width+'px'
 }
 function close(focus=true,keep=false){
  clearTimeout(introTimer)
  if(!current)return
  const s=current;current=null
  const dock=$('#ps-engine-dock')
  if(dock)dock.inert=false
  panel.hidden=true;panel.replaceChildren();trigger.setAttribute('aria-expanded','false')
  if(s.shrink&&!keep&&app().workspace()==='chart'&&$('.ps-app-body.pd-wide')&&visible($('#pd-wide')))$('#pd-wide').click()
  if(focus&&visible(trigger))trigger.focus({preventScroll:true})
 }
 function jump(s,rec){
  if(!rec||current!==s||hook.epoch()!==s.model.epoch)return
  selectRecord(s,rec)
  route={model:s.model,rec,filter:rec.status,wide:!!$('.ps-app-body.pd-wide'),shrink:s.shrink,stale:false}
  close(false,true)
  $('#pd-to-data').click()
  if(app().workspace()!=='data'){route=null;return}
  mountRoute()
 }
 let routeBar
 function removeRoute(){
  route=null;routeBar?.remove();routeBar=null
  for(const el of all('#ps-datagrid [data-ss-mark]'))el.removeAttribute('data-ss-mark')
 }
 function mountRoute(){
  const bar=routeBar=div('ss-route')
  $('#ps-datagrid').before(bar)
  bar.append(btn('Back to chart','back',goBack,'ss-return'),div('ss-where'),div('ss-browse'),btn('','x',()=>removeRoute(),'ss-page','End sample navigation'))
  bar.addEventListener('click',e=>e.stopPropagation())
  showRoute()
 }
 function showRoute(){
  if(!route)return
  const {model:m,rec}=route
  const list=m.groups.get(rec.status),idx=list.indexOf(rec)
  const left=$('.ss-where',routeBar),nav=$('.ss-browse',routeBar)
  const cols=uniqueCols([rec.k,...m.keys])
  const found=hook.jump(m.t,rec.uid,cols)
  const reason=rec.status==='used'?m.title:rec.text
  left.replaceChildren(node('strong','','Row '+(rec.i+1)),span(found?reason:'Source columns are hidden'))
  left.title=reason
  const button=dir=>{
   const b=btn('',dir<0?'back':'arrow',()=>{if(route&&list[idx+dir]){route.rec=list[idx+dir];showRoute()}},'ss-page',(dir<0?'Previous':'Next')+' matching row')
   b.disabled=!list[idx+dir]
   return b
  }
  nav.replaceChildren(span(names[rec.status]+'  ·  '+(idx+1)+' of '+list.length),button(-1),button(1))
  paintData()
 }
 function paintData(){
  if(!route||!routeBar)return
  const {model:m,rec}=route
  if(app().workspace()!=='data'||app().chart()!==m.chart||m.t!==app().project.table)return removeRoute()
  if(!route.stale&&hook.epoch()!==m.epoch){
   route.stale=true
   $('.ss-where',routeBar).replaceChildren(span('Data changed. Return to refresh the sample.'))
   $('.ss-browse',routeBar).replaceChildren()
  }
  const keys=new Set(m.keys)
  for(const el of all('#ps-datagrid [data-gr],#ps-datagrid [data-grid-row]')){
   const i=Number(el.dataset.gr??el.dataset.gridRow)
   const status=!route.stale&&m.records[i]?.status===rec.status&&(!el.dataset.gc||keys.has(el.dataset.gc)||el.dataset.gc===m.records[i]?.k)
   if(status)el.dataset.ssMark=i===rec.i?'current':rec.status==='used'?'member':'omitted'
   else el.removeAttribute('data-ss-mark')
  }
 }
 function goBack(){
  if(!route)return
  const {model:m,rec,wide,shrink}=route
  removeRoute()
  const token=++restoreToken
  $('#pd-to-chart').click()
  const until=Date.now()+3600
  let opened=0,expanded=0,tabbed=0
  const run=()=>{
   if(token!==restoreToken||app().workspace()!=='chart'||app().chart()!==m.chart)return
   if(Date.now()>=until){bridge().notice('The previous result is no longer available.');return}
   if(!$(dockSel)){
    if(Date.now()>opened&&visible($('#pd-stats'))){opened=Date.now()+440;$('#pd-stats').click()}
   }else if(wide&&!$('.ps-app-body.pd-wide')&&visible($('#pd-wide'))&&Date.now()>expanded){
    expanded=Date.now()+550;$('#pd-wide').click()
   }else if(live?.chart===m.chart&&live.svg.isConnected){
    const tab=m.part&&all('[data-st-tab]',live.body).find(el=>el.dataset.stTab===m.part)
    if(tab&&live.pane.dataset.stPane!==m.part){
     if(Date.now()>tabbed){tabbed=Date.now()+400;tab.click()}
    }else{
     let ref=[...live.link.rows.values()].find(r=>signature(r)===signature(m.ref))
     if(ref&&m.ref.level!=null)ref=segmentRef(ref.marks.find(v=>v.level===m.ref.level)||{})||null
     if(ref&&sampleKey(ref)===m.key&&resolve(ref)){
      if(visible(ref.tr))chooseRef(ref)
      else selectRow(ref)
      const r=resolve(ref).records.find(r=>r.uid===rec.uid)
      inspect(ref,{filter:r?.status,uid:r?.uid,shrink});return
     }
    }
   }
   setTimeout(run,90)
  }
  setTimeout(run,155)
 }
 function paint(m,active){
  const ref=m.pin||m.refs[0]
  trigger.hidden=!ref
  trigger.disabled=!ref
  const n=ref&&['desc','normality','distribution','scatter','matrix','item','counts','bin'].includes(ref.type)&&ref.level==null?
   field(ref,ref.type==='counts'||ref.type==='bin'?'Count':'N'):null
  trigger.lastChild.textContent=n&&m.pin&&(!active||active===m.pin)?'Sample '+n:'Sample'
  if(current&&!m.pin)close(false,true)
  if(current&&m.pin&&current.ref!==m.pin){
   const prev=current
   requestAnimationFrame(()=>{
    if(prev!==current||live!==m||!m.pin)return
    if(m.chart!==prev.model.chart||!resolve(m.pin)){close(false,true);return}
    const same=prev.model.key===sampleKey(m.pin)
    inspect(m.pin,{filter:same?prev.filter:null,uid:same?prev.selected?.uid:null})
   })
  }
 }
 function link(ref){
  const tr=ref.tr
  let size=$('.ls-n,.rp-n',tr)
  if(!size&&tr.cells){
   const i=ref.t.headers.findIndex(h=>/^(n|count|complete n)$/i.test(h))
   if(i>=0)size=tr.cells[i]
  }
  if(size)size.dataset.ssSize=''
 }
 function install(){
  paths.back='M15 5l-7 7 7 7'
  paths.grid='M3 4h18v16H3zM3 9h18M3 14h18M10 4v16'
  paths.sample='M15 20v-2c0-2.5-2.4-4-6-4s-6 1.5-6 4v2M12.5 7.5A3.5 3.5 0 1 1 5.5 7.5a3.5 3.5 0 0 1 7 0M16 5a3 3 0 0 1 0 6m2 3c2 1 3 2 3 5'
  trigger=btn('Sample','sample',()=>{
   if(current)return close()
   const ref=live?.pin||live?.refs[0]
   if(ref){if(!live.pin)chooseRef(ref);inspect(ref,trigger.lessonSample||{})}
  },'ss-trigger','Inspect the sample for this result')
  trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','ss-panel')
  toggle.before(trigger)
  panel=node('section','ss-panel')
  panel.id='ss-panel';panel.hidden=true;panel.setAttribute('aria-labelledby','ss-heading')
  panel.addEventListener('click',e=>e.stopPropagation())
  document.body.append(panel)
  new ResizeObserver(position).observe($('#ps-settings-panel'))
  window.addEventListener('resize',position)
  let flag=false
  const changed=()=>{if(route&&!flag){flag=true;requestAnimationFrame(()=>{flag=false;paintData()})}}
  new MutationObserver(changed).observe($('#ps-datagrid'),{subtree:true,childList:true,characterData:true})
  window.addEventListener('keydown',e=>{
   if(route&&e.key==='Escape'&&!e.target.closest?.('input,textarea,select,[contenteditable=true],[role=dialog]')&&!$('.ps-dialog-overlay:not([hidden])')?.offsetWidth){
    e.stopImmediatePropagation();e.preventDefault();goBack()
   }
  },true)
 }
 function intro(){
  if(window.__noSampleIntro)return
  introTimer=setTimeout(()=>{
   if(live?.pin?.type==='matrix'&&!current&&live.chart===app().chart())inspect(live.pin,{intro:true,filter:'missing'})
  },360)
 }
 function sync(){
  if(route&&app().workspace()!=='data')removeRoute()
  if(current&&(app().workspace()!=='chart'||app().chart()!==current.model.chart||!$(dockSel)))close(false,true)
  if(current)position()
 }
 function lost(){
  const prev=current
  if(prev)setTimeout(()=>{if(prev===current&&!live)close(false,true)},250)
 }
 return {install,paint,link,show:inspect,close,intro,sync,lost,get open(){return !!current}}
})()


 function tables(c,body,payload){
  const parts=[],mod=c.module,main=['plotbuilder','rmplotbuilder'].includes(mod)
  const tabs=Object.fromEntries(all('[data-st-tab]',body).map(t=>[t.dataset.stTab,clean(t.textContent)]))
  const panes=all('[data-st-pane]',body)
  if(!panes.length)panes.push(body)
  for(const pane of panes){
   const part=pane.dataset.stPane||'other'
   const title=tabs[part]||({corrplotbuilder:'Correlation',xyplotbuilder:'Relationship'})[mod]||'Statistics'
   for(const [i,table] of all('table',pane).entries()){
    const result=simpleTable(table,part,true)
    if(!result)continue
    if(main&&part==='pairs'&&i===0){
     // Reuse the chart's displayed choice of adjustment and effect.
     const enhanced=pairsSection(pane)
     if(enhanced){
      const byId=new Map(enhanced.rows.map(r=>[JSON.stringify(r.targets),r]))
      const rows=result.rows.map(r=>byId.get(JSON.stringify(r.targets)))
      if(rows.every(Boolean)){
       rows.forEach((r,i)=>r.tr=result.rows[i].tr)
       Object.assign(result,enhanced,{rows})
      }
     }
    }
    parts.push({...result,key:part+i,title,part,table,pane})
   }
  }
  const descr=parts.find(t=>t.key===primaryTable[mod])
  if(!descr)return
  if(main){
   if(payload.hasFacets||body.studioStats?.faceted||descr.rows.some(r=>r.targets?.length!==1))return
   for(const r of descr.rows)r.cells[0]=r.targets[0].filter(Boolean).join(' · ')
   const roles=c.roles?.[mod]||{},rm=mod==='rmplotbuilder'
   const omni=parts.find(t=>t.key==='omnibus0')
   for(const r of omni?.rows||[]){
    if(!['mainEffect','interactionEffect','omnibusEffect','welchF'].includes(r.term))continue
    r.scope=r.term==='interactionEffect'?'interaction':'overall'
    if(r.term==='mainEffect'){
     const key=norm(word(r.cells[0]))
     if(key===norm(word(rm?'Measure':roles.xvar)))r.scope='categories'
     if(key===norm(word(rm?roles.betweenVar:roles.groupVar)))r.scope='groups'
    }
    r.targets=descr.rows.map(x=>x.targets[0])
   }
  }else saveTargets(mod,payload,parts)
  return {parts,descr}
 }
 window.studioSelection.guideGeometry={measure,targetFor}
 function measure(svg,mod,readingData=null){
  const view=svg.viewBox.baseVal.width?svg.getAttribute('viewBox'):'0 0 '+svg.width.baseVal.value+' '+svg.height.baseVal.value
  const allMarks=new Map(),inverse=svg.getCTM().inverse()
  let count=0
  const putMark=(el,raw,kind,meta={})=>{
   if(el.closest('[data-halo-for]'))return
   if(++count>10000)throw Error('Drawing exceeds the live highlight limit')
   const key=id(raw),b=el.getBBox(),mat=inverse.multiply(el.getCTM())
   const pts=[0,1,2,3].map(i=>new DOMPoint(b.x+(i%2)*b.width,b.y+(i>>1)*b.height).matrixTransform(mat))
   const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
   const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
   if(![x,y,w,h].every(Number.isFinite))return
   const color=el.getAttribute('fill')
   const v={kind,x,y,w,h,cx:x+w/2,cy:y+h/2,ink:/^#[\da-f]{3,8}$/i.test(color)?color:null,el,...meta}
   if(kind==='curve'||kind==='slice')v.path={d:el.getAttribute('d'),transform:'matrix('+[mat.a,mat.b,mat.c,mat.d,mat.e,mat.f].join(' ')+')'}
   if(!allMarks.has(key))allMarks.set(key,[])
   allMarks.get(key).push(v)
  }
  const split=readingData?.facetLevels?.length
  const dots=mod==='distplotbuilder'&&readingData?.graphType==='dot'&&svg.querySelectorAll('[data-role=data-point]')
  if(dots?.length){
   for(const e of dots)putMark(e,[split?e.__psReading?.bar?.x||'':'',e.dataset.pointGroup||''],'cloud')
  }else if(split&&mod==='distplotbuilder'&&['histogram','histdensity','density','ecdf','qq'].includes(readingData.graphType)){
   for(const e of svg.querySelectorAll('[data-role=dist-hist-bar],[data-role=dist-qq-point],[data-role=dist-density-line],[data-role=dist-ecdf-line]')){
    const b=e.__psReading?.bar
    if(!b)continue
    const {role,bin,binLo,binHi}=e.dataset
    if(role==='dist-hist-bar')putMark(e,['bin:'+bin+'\u001f'+b.x,b.group||''],'bin',{lo:binLo,hi:binHi})
    else putMark(e,[b.x,b.group||''],role==='dist-qq-point'?'cloud':'curve')
   }
  }else if(split&&mod==='xyplotbuilder'&&svg.querySelector('[data-role=xy-point]')){
   for(const e of svg.querySelectorAll('[data-role=xy-point]')){
    const point=e.studioHalo?.Qt??e.nextElementSibling?.Qt
    if(point)putMark(e,[point.facet||'',e.dataset.barGroup||''],'cloud')
   }
  }else if(!collect(svg,mod,putMark))return
  // Keep the outline clear of the error bars, even for a rotated chart.
  for(const stem of all('g[data-role=error-bar][data-bar-cat]',svg)){
   const v=allMarks.get(id([stem.dataset.barCat,stem.dataset.barGroup||'']))?.[0]
   if(v?.kind!=='bar')continue
   const box=stem.getBBox(),mat=inverse.multiply(stem.getCTM())
   const ends=[0,1,2,3].map(i=>new DOMPoint(box.x+(i%2)*box.width,box.y+(i>>1)*box.height).matrixTransform(mat))
   v.frame=bounds([v,...ends.map(p=>({x:p.x,y:p.y,w:0,h:0}))])
   v.stem=stem
  }
  return {view,allMarks}
 }
 function caption(ref){
  const {type,t,marks,r}=ref,H=t.headers
  const label=({desc:'Descriptives',matrix:'Correlation',scatter:'Relationship',item:'Item mean',overall:t.key==='alpha0'?'Reliability':'Chi-square',bin:'Histogram bin',counts:'Frequencies',pair:r.choice?.test||'Compare pairs',proportion:'Pairwise',normality:'Normality',distribution:'Descriptives',omnibus:'Omnibus'})[type]
  const fields=[],get=k=>field(ref,k)
  const add=(k,name,value=get(k))=>{
   if(value!=null&&value!==''&&value!=='—')fields.push([name||(typeof k==='number'?H[k]:k),value])
  }
  const pct=(k,label)=>{if(get(k)&&get(k)!=='—')add(k,label,get(k)+'%')}
  let title=ref.title
  if(type==='matrix'){
   add(1);add(H.length-2);add('N')
   if(H.length>4)add(2,'Raw p')
  }else if(type==='scatter'){
   const tile=marks.length===1&&marks[0].kind==='heat'&&ref!==marks[0].ref
   if(tile){add(null,'In tile',marks[0].count);title='All points · relationship'}
   add(2);add('p');add('N');if(!tile)add('95% CI')
  }else if(type==='item'){
   if(ref.level!=null)pct(ref.index,(r.responses?'Score ':'Response ')+ref.level)
   add('Mean');add('N');add('95% CI')
  }else if(type==='pair'){
   if(r.choice){
    const v=r.choice
    add(null,v.sym,v.effect);add(H.length-1);add(null,'95% CI',v.ci);add(null,'Sample',v.n)
   }else{add('Effect');add('p (adj)','Adj. p');add('p',get('p (adj)')&&get('p (adj)')!=='—'?'Raw p':'p');add('Statistic')}
  }else if(type==='counts'||type==='bin'){
   add('Count');pct(type==='bin'?'%':'% of panel','Share');pct('Cumulative %','Cumulative');add('Std. residual')
  }else if(type==='overall'){
   if(t.key==='alpha0'){title='All items';add(0,'α');add(1);add(2)}
   else{title='Full frequency table';add('χ²');add('df');add('p');add('N')}
  }else if(type==='proportion'){add(1);add(4);add(3);add(2)}
  else if(type==='normality'){add('W');add('p');add('N')}
  else if(type==='omnibus'){add('F');add('p');add('df');add(4)}
  else {add('Mean');add('SD');add('N');add('Median')}
  return {title,label,fields}
 }
 function install(){
  paths.selectMark='M4 4l6.4 16 2.4-6.5L19.5 11 4 4zm9-1v3m5 0 2-2m-2 12 3 3'
  toggle=btn('Select on chart','selectMark',()=>{mode=!mode;refresh()},'lv-mode')
  reset=btn('','x',()=>{clearSelection();toggle.focus({preventScroll:true})},'lv-clear','Unpin row (Esc)')
  output=div('lv-readout')
  announce=span('','lv-sr');announce.setAttribute('role','status');announce.setAttribute('aria-atomic','true')
  strip=div('lv-rail',div('lv-wrap',output,reset,toggle),announce)
  strip.hidden=true
  strip.setAttribute('role','region');strip.setAttribute('aria-label','Linked statistics')
  $('#psroot').after(strip)
  samples.install()
 }
 function refresh(){
  if(!live)return
  const m=live,active=m.hot||m.pin,hover=!!m.hot&&m.hot!==m.pin
  const state=active?(hover?'Preview':'Selected'):''
  const info=active?caption(active):null
  const title=info?.title||(mode?'Select a mark to find its row':'Hover over the chart or a row')
  const label=info?(hover?'Preview':'Pinned')+' · '+info.label:mode?'Chart selection on':'Linked statistics'
  const block=div('lv-topic',span(label,'lv-tag'),node('strong','',title))
  block.title=active?[title,...info.fields.map(x=>x.join(' '))].join(' · '):m.link.guide
  const metric=([name,value])=>div('lv-value',span(name),node('strong','',value))
  const items=info?info.fields.slice(0,4).map(metric):[span(mode?'Turn selection off to edit the chart.':'Click a row to pin it.','lv-note')]
  output.replaceChildren(div('lv-emblem',icon('link')),block,...items)
  toggle.setAttribute('aria-label','Select on chart')
  toggle.setAttribute('aria-pressed',String(mode))
  toggle.title=mode?'Turn off selection to edit chart marks':'Click chart marks to find their rows. '+m.link.guide
  reset.hidden=!m.pin
  strip.dataset.state=state
  m.layer.classList.toggle('lv-select',mode)
  const hot=new Set(active?.marks||[])
  for(const ref of m.refs){
   const on=active?.r===ref.r
   ref.tr.classList.toggle('row-pinned',m.pin?.r===ref.r)
   const related=m.onChart&&active&&ref.marks.some(v=>hot.has(v))&&!on&&
    (ref.type==='matrix'||ref.type==='pair'||ref.type==='proportion'||ref.type==='normality'||ref.type==='distribution')
   ref.tr.classList.toggle('lv-on',on)
   ref.tr.classList.toggle('lv-related',!!related)
   if(ref.tr.localName==='tr'){
    if(m.pin?.r===ref.r)ref.tr.setAttribute('aria-current','true')
    else ref.tr.removeAttribute('aria-current')
   }
   for(const [i,td] of ref.segments||[])td.classList.toggle('lv-pct',on&&i===active.index)
  }
  analysisStats.refresh(m,active,hover)
  draw(m.view,active)
  if(!m.inline)samples.paint(m,active)
  m.layer.classList.toggle('lv-drawing',!!active)
  if(!hover)announce.textContent=info?['Pinned',title,...info.fields.map(x=>x.join(' '))].join(', '):''
 }
 function clearSelection(){
  if(!live)return
  const was=live.pin
  live.pin=live.hot=null;live.onChart=false
  if(was?.type==='pair'&&was.r.tr.hasAttribute('data-link-pinned'))was.r.tr.click()
  live.body.studioStats?.clear?.()
  live.pin=null
  if(was?.tr.matches('button'))was.tr.setAttribute('aria-pressed','false')
  if(was){
   window.studioSelection.setMarks(live.chart,[])
   Object.assign(window.studioSelection.state(live.chart),{cleared:true,pair:null})
  }
  refresh()
 }
 function previewRow(ref,onChart=false){
  if(!live||live.hot===ref&&live.onChart===onChart)return
  live.hot=ref;live.onChart=onChart
  refresh()
 }
 function selectRow(ref,scroll=false){
  if(!live||live!==ref.m)return
  window.studioSelection.state(live.chart).cleared=false
  live.hot=null;live.pin=ref;live.onChart=false
  refresh()
  if(scroll){
   const target=ref.index?ref.tr.cells?.[ref.index]:ref.tr
   target?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
 }
 function wireRows(m){
  m.byEl=new WeakMap()
  const pairs=new Map(all('.rp-data[data-source]',m.body).map(b=>[b.dataset.source,b]))
  for(const ref of m.link.rows.values()){
   const {r,t,type}=ref
   const i=t.rows.indexOf(r)
   let tr=r.tr
   if(type==='pair')tr=pairs.get(tr.dataset.link)||tr
   if(t.pane.classList.contains('ls-live')){
    if(type==='desc')tr=$('.ls-row[data-cell="'+i+'"]',t.pane)||tr
    if(type==='omnibus')tr=$('.ls-effect[data-effect="'+i+'"]',t.pane)||tr
   }
   ref.tr=tr
   if(!visible(tr))continue
   m.refs.push(ref);m.byEl.set(tr,ref)
   if(!m.inline)samples.link(ref)
   tr.classList.add('lv-row')
   tr.dataset.lvType=type
   if(tr.localName==='tr'){
    const anchor=tr.cells[0]
    if(!anchor)continue
    m.focus.push([anchor,anchor.getAttribute('tabindex')])
    anchor.tabIndex=0
    if(r.levels){
     ref.segments=new Map()
     for(const v of ref.marks){
      const part=segmentRef(v)
      if(!part)continue
      const cell=tr.cells[part.index]
      if(!cell||ref.segments.has(part.index))continue
      if(r.responses){
       const target=cell.querySelector('[data-lk-pct]')
       if(target)target.dataset.level=part.level
       if(!cell.dataset.studioScored){
        cell.dataset.studioScored='1'
        cell.addEventListener('mouseenter',e=>e.stopPropagation(),true)
       }
      }
      ref.segments.set(part.index,cell)
      m.byEl.set(cell,part)
      cell.classList.add('lv-response')
      m.focus.push([cell,cell.getAttribute('tabindex')]);cell.tabIndex=0
     }
    }
   }
  }
  m.refs.sort((a,b)=>a.tr.compareDocumentPosition(b.tr)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)
 }
 function addOverlay(m){
  const {svg,link}=m
  const layer=sv('svg',{class:'lv-map',viewBox:link.view,'aria-hidden':'true',focusable:'false'})
  const ink=sv('g',{class:'lv-ink','pointer-events':'none'}),hits=sv('g',{class:'lv-hits',fill:'transparent'})
  m.view={m,ink,small:false}
  m.layer=layer
  layer.append(ink,hits)
  m.lookup=new WeakMap()
  const marks=Array.from(link.marks.values())
  m.hitOrder=[]
  const byKey=new Map(marks.map(v=>[v.key,v]))
  for(const [key,list] of m.geometry.allMarks){
   const v=byKey.get(key)
   if(v&&['summary','estimate'].includes(v.kind))for(const q of list)m.lookup.set(q.el,v)
  }
  // Bins and points take precedence over a line or region behind them.
  for(const v of marks.sort((x,y)=>(x.kind==='curve')-(y.kind==='curve'))){
   const hit=targetFor(v,false)
   hit.setAttribute('class','lv-hit lv-'+v.kind)
   hit.setAttribute('data-kind',v.kind)
   hit.setAttribute('data-label',v.title)
   hit.removeAttribute('pointer-events')
   if(v.el)m.lookup.set(v.el,v)
   if(v.stem)m.lookup.set(v.stem,v)
   m.lookup.set(hit,v)
   hits.append(hit)
   m.hitOrder.push({v,hit,radius:v.point?Number(hit.getAttribute('r')):0})

  }
  svg.after(layer)
  align(m)
 }
 function align(m){
  const {svg,layer}=m
  if(!svg.isConnected||!layer.isConnected)return
  // Both elements are in the renderer's zoomed coordinate space.
  const a=svg.getBoundingClientRect(),p=svg.parentElement,b=p.getBoundingClientRect()
  const w=svg.width.baseVal.value,h=svg.height.baseVal.value
  if(!a.width||!a.height)return
  layer.style.cssText='width:'+w+'px;height:'+h+'px;left:'+((a.left-b.left)*w/a.width-p.clientLeft+p.scrollLeft)+'px;top:'+((a.top-b.top)*h/a.height-p.clientTop+p.scrollTop)+'px'
 }
 function toggleStrip(on){
  if(strip.hidden===!on)return
  strip.hidden=!on
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))
 }
 function discard(){
  if(!live)return
  const m=live
  analysisStats.remove(m)
  live=null
  for(const ref of m.refs){
   const row=ref.tr
   row.classList.remove('row-pinned','lv-on','lv-related','lv-row')
   delete row.dataset.lvType
   for(const n of all('[data-ss-size]',row))n.removeAttribute('data-ss-size')
   if(row.localName==='tr')row.removeAttribute('aria-current')
   for(const td of ref.segments?.values()||[])td.classList.remove('lv-pct','lv-response')
  }
  for(const [el,tab] of m.focus)if(tab==null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',tab)
  m.layer?.remove()
 }
 // Keep native statistics, model choices, copy and save intact. Only read
 // result cells, never insert controls or interpretation into a source table.
 const analysisStats=(()=>{
  const modules=new Set(['xyplotbuilder','corrplotbuilder','distplotbuilder','freqplotbuilder','likertplotbuilder'])
  const mainCols={
   scatter:[0,1,2,'p'],matrix:[0,1,'N'],distribution:[0,'N','Mean','Median','SD'],
   counts:[0,'Count','% of panel'],bin:['Interval','Count','%'],item:[0,'N','Mean'],
   normality:[0,'N','W','p'],proportion:[0,1,4],overall:[0,1,2,'p']
  }
  const isNumber=v=>Number.isFinite(Number(String(v).replace('−','-')))&&String(v).trim()!==''
  const numeric=v=>Number(String(v).replace('−','-'))
  const shown=v=>v!=null&&v!==''&&v!=='—'
  const value=(ref,k)=>field(ref,k)||'—'
  function read(ref){
   const {t,type}=ref,h=t.headers,cell=k=>value(ref,k)
   const n=cell('N')
   if(type==='matrix'||type==='scatter'){
    const i=type==='matrix'?1:2,coef=cell(i)
    if(!isNumber(coef))return 'A coefficient could not be estimated. Check for too few pairs or a variable with no spread.'
    const r=numeric(coef),rank=/spearman|kendall|ρ|τ/i.test(h[i])
    const trend=r===0?'The association rounds to zero. Check the plot for other patterns.':
     'Higher '+(rank?'ranks':'values')+' on one variable tend to go with '+(r>0?'higher':'lower')+' '+(rank?'ranks':'values')+' on the other.'
    return trend+' '+n+' complete pairs contribute. '+(type==='matrix'?'Each pair can have a different N.':'This alone cannot establish cause.')
   }
   if(type==='distribution')return 'The middle value is '+cell('Median')+'. '+(shown(cell('SD'))?'The standard deviation of '+cell('SD')+' describes spread around the mean.':'Check the number of observations before interpreting spread.')
   if(type==='normality')return 'Shapiro–Wilk tests how well a normal distribution fits. A small p-value is evidence of a departure. A large one does not establish normality.'
   if(type==='bin')return cell('Count')+' observations fall in this interval. Cumulative percentage includes this bin and the lower bins.'
   if(type==='item'){
    if(ref.level!=null&&ref.r.responses)return cell(ref.index)+'% scored '+ref.level+' after reverse scoring. Their original response was '+ref.r.responses[ref.index]+'. This share uses '+n+' answers.'
    if(ref.level!=null)return cell(ref.index)+'% chose response '+ref.level+'. This percentage uses the '+n+' people who answered this item.'
    return 'The mean uses the response codes of '+n+' people. Check the response shares for disagreement that an average can hide.'
   }
   if(type==='counts'){
    const v=cell('Std. residual')
    return (shown(cell('% of panel'))?cell('Count')+' observations make up '+cell('% of panel')+'% of this table. ':'')+
     (isNumber(v)?'The count is '+(numeric(v)===0?'close to':numeric(v)>0?'above':'below')+' its expected value.':'Compare the observed and expected counts in Chi-square.')
   }
   if(type==='overall'&&t.key==='alpha0')return 'Alpha summarizes how consistently the items vary together. Only complete responses contribute. Check the scoring direction before interpreting it.'
   if(type==='overall'){
    const test=ref.m.body.studioLive?.data?.freqTests?.[0]
    return test?.type==='gof'?'This compares the full set of observed counts with equal shares. It cannot identify a specific pair on its own.':'This compares the observed counts with those expected if the two variables were independent. Check the cell residuals to locate differences.'
   }
   if(type==='proportion')return 'The difference is the first proportion minus the second. Read the adjusted p-value when comparing several pairs.'
   return ''
  }
  function meter(ref){
   const {type,r,t}=ref
   if(type==='scatter'||type==='matrix'){
    const coef=value(ref,type==='matrix'?1:2)
    if(!isNumber(coef))return
    const v=Math.max(-1,Math.min(1,numeric(coef)))
    const mark=span('','ap-dot')
    mark.style.left=(50+v*50)+'%'
    const track=div('ap-track',mark)
    const scale=div('ap-meter',span('−1'),track,span('+1'))
    scale.setAttribute('aria-hidden','true')
    return scale
   }
   if(type==='item'&&r.levels){
    const parts=div('ap-levels')
    r.levels.forEach((l,i)=>{
     if(l==null||!ref.segments?.has(i))return
     const td=ref.segments.get(i),pct=value(ref,i)
     if(!isNumber(pct))return
     const piece=btn(l+' · '+pct+'%',null,()=>{
      const child=ref.m.byEl.get(td)
      if(child)selectRow(child)
     },'ap-segment',(r.responses?'Score ':'Response ')+l+', '+pct+' percent')
     piece.style.setProperty('--ap-pct',pct+'%')
     piece.setAttribute('aria-pressed',String(ref.index===i))
     parts.append(piece)
    })
    if(parts.childNodes.length)return parts
   }
  }
  function target(ref){
   const k=ref.r.targets?.length===1&&id(ref.r.targets[0])
   if(!k)return
   const old=window.studioSelection.state(ref.m.chart).guideTarget
   return {key:k,part:ref.t.part,level:ref.level,row:old?.key===k?old.row:null,reading:old?.key===k?old.reading:null}
  }
  function prepare(m){
   if(!modules.has(m.chart.module)||!m.refs.length)return
   const groups=new Map()
   for(const ref of m.refs)groups.set(ref.t,ref)
   const host=[...groups.keys()].at(-1).table.closest('[data-st-tablecard]')
   if(!host)return
   const details=div('ap-details'),body=div('ap-reading')
   const open=btn('Explain',null,()=>{
    const state=window.studioSelection.state(m.chart)
    const pick=target(m.ap.ref)
    if(pick)state.guideTarget=pick
    $(m.inline?'#pd-quick':'#pd-info')?.click()
   },'ap-open','Open this chart in Explain')
   const caption=div('ap-overline'),head=div('ap-top',caption,open)
   details.append(head,body)
   host.after(details)
   m.body.setAttribute('data-ap-stats',m.chart.module)
   m.ap={details,body,caption,open}
   if(m.inline)requestAnimationFrame(()=>{
    if(!details.isConnected)return
    const panel=details.closest('.gb2-panel'),workspace=details.closest('#ps-main-workspace')
    if(!panel||!workspace)return
    const rect=panel.getBoundingClientRect(),view=workspace.getBoundingClientRect()
    const delta=Math.min(rect.top-view.top-8,rect.bottom-view.bottom+8)
    if(delta>0)workspace.scrollTop+=delta
   })
   for(const [t,ref] of groups){
    const keys=mainCols[ref.type]
    if(!keys)continue
    const keep=t.headers.map((h,i)=>keys.includes(i)||keys.includes(h)||(ref.type==='matrix'&&i===t.headers.length-2))
    if(!keep.includes(false))continue
    for(const row of t.table.rows)for(const cell of row.cells)if(!keep[cell.cellIndex])cell.classList.add('ap-secondary')
   }
   // Keep the default compact view readable, with all columns accessible
   // via the existing Expand table control and unchanged clipboard actions.
   const state=window.studioSelection.state(m.chart)
   const request=state.guideRequest
   if(!request||Date.now()>request.until)return
   const tab=all('[data-st-tab]',m.body).find(b=>b.dataset.stTab===request.part)
   if(tab&&request.part!==m.pane.dataset.stPane){tab.click();scheduleLive();return true}
   state.guideRequest=null
   const match=m.refs.slice().reverse().find(v=>v.r.targets?.length===1&&id(v.r.targets[0])===request.key)
   if(!match)return
   const mark=request.level!=null&&match.marks.find(v=>v.level===request.level)
   chooseRef(mark&&segmentRef(mark)||match)
   return true
  }
  function refresh(m,active,hover){
   const a=m.ap
   if(!a)return
   const ref=active||m.refs[0]
   const status=hover?'Preview':active?'Pinned':m.refs.length>1?'First row':'Result'
   if(a.ref===ref&&a.status===status)return
   a.ref=ref;a.status=status
   if(active&&!hover){
    const goal=target(ref)
    if(goal)window.studioSelection.state(m.chart).guideTarget=goal
   }
   const {title,fields}=caption(ref)
   a.caption.replaceChildren(span(status,'ap-tag'),node('strong','',title))
   const list=div('ap-readings')
   for(const [k,v] of fields)list.append(div('ap-metric',span(k),node('strong','',v)))
   const note=node('p','ap-brief',read(ref)),viz=meter(ref)
   a.body.replaceChildren(...[list,viz,note].filter(Boolean))
   a.details.classList.toggle('ap-active',!!active)
  }
  function remove(m){
   if(!m.ap)return
   m.ap.details.remove()
   m.body.removeAttribute('data-ap-stats')
   for(const cell of all('.ap-secondary',m.body))cell.classList.remove('ap-secondary')
  }
  return {prepare,refresh,remove,supports:mod=>modules.has(mod)}
 })()

 function syncLive(){
  scheduled=false
  samples.sync()
  const c=app()?.chart(),body=window.__gb2_statsBody
  const inline=document.body.classList.contains('pd-compact')&&analysisStats.supports(c?.module)
  const host=inline?body?.closest('#psroot [data-gb2-inspector]'):$(dockSel)
  const svg=$(chartSel),props=body?.studioLive
  if(!visible(host)||!c||!props||!host.contains(body)||!svg||!svg.getClientRects().length||props.svg!==svg||document.body.dataset.pdWs!=='chart'){
   discard();stamp=null;toggleStrip(false);samples.lost()
   if(!host||document.body.dataset.pdWs!=='chart')mode=false
   return
  }
  if(lastChart!==c)mode=false
  lastChart=c
  const pane=all('[data-st-pane]',body).find(visible)||body
  const chip=$('[data-role=gb2-crumb-chip]',host),scope=props.data.studioScope
  const missing=scope?.missing?.match(/^\d+ of \d+ /)
  if(chip&&scope&&(scope.filtered||scope.excluded||missing)){
   const label=scope.filtered?(scope.excluded?'Filtered · exclusions':'Filtered'):scope.excluded?'Exclusions applied':'Missing values'
   if(chip.textContent!==label)chip.textContent=label
   const tip=[missing?scope.missing:'',scope.filtered?'An active filter limits the rows in this analysis.':'',
              scope.excluded?scope.excluded+' excluded by hand in this analysis.':'',
              ['pairs','omnibus'].includes(pane.dataset.stPane)?'Hidden bars are also left out.':''].filter(Boolean).join(' ')
   if(chip.title!==tip)chip.title=tip
  }
  if(pane.dataset.stPane==='means'&&c.module==='likertplotbuilder'){
   for(const note of all('[data-st-note]',pane)){
    const text=scoreNote(note.textContent)
    if(text!==note.textContent)note.textContent=text
   }
  }
  const tokens=[c,props,svg,pane,host,$('table',pane),$('tr:nth-child(2)',pane),$('.ls-row,.ls-effect,.rp-data',pane),$('.ls-root',pane),$('tr[data-link]',body),svg.width.baseVal.value,svg.height.baseVal.value]
  if(stamp&&stamp.every((v,i)=>v===tokens[i])&&(!live||live.layer?.isConnected)){
   if(live)align(live)
   return
  }
  const was=live?.chart===c&&live?.pin?signature(live.pin):null
  stamp=tokens;discard()
  try{
   const payload=props.data,mod=c.module
   const data=tables(c,body,payload)
   if(!data)return
   const m={live:true,inline,body,chart:c,saved:{module:mod},parts:data.parts,geometry:measure(svg,mod),svg,refs:[],focus:[],pane,pin:null,hot:null}
   attach(m,data.descr)
   if(!m.link)return
   live=m
   wireRows(m)
   addOverlay(m)
   if(inline)mode=false
   toggleStrip(!inline)
   if(analysisStats.prepare(m))return
   const incoming=pending?.chart===c&&Date.now()<pending.until&&pending
   let next=incoming&&m.refs.find(r=>signature(r)===incoming.key)
   if(next){
    if(next.type!=='desc'||next.tr.localName==='button')pending=null
    const v=next.marks.find(x=>x.level!=null&&x.level===incoming.level)
    if(v)next=segmentRef(v)||next
    chooseRef(next)
   }else{
    const pressed=m.refs.filter(r=>r.tr.getAttribute('aria-pressed')==='true')
    if(pressed.length===1)m.pin=pressed[0]
    else if(was)m.pin=m.refs.find(r=>signature(r)===was)||null
    if(starter===c&&mod==='corrplotbuilder'&&m.refs.length){
     samples.intro()
     starter=null
     m.pin=m.refs.find(r=>r.t.key==='other1'&&r.title.includes('sleep_hours')&&r.title.includes('gpa'))||m.refs.at(-1)
    }
    refresh()
   }
  }catch(e){discard();console.warn('Live statistics unavailable',e.message)}
  finally{if(!live)toggleStrip(false)}
 }
 function scheduleLive(){
  if(!scheduled){scheduled=true;requestAnimationFrame(syncLive)}
 }
 function chooseRef(ref){
  if(!live||!ref)return
  if(ref.type==='desc')window.studioSelection?.setMarks(live.chart,[id(ref.r.targets[0])])
  if(!visible(ref.tr)){
   const tab=all('[data-st-tab]',live.body).find(b=>b.dataset.stTab===ref.t.part)
   if(tab&&ref.t.pane!==live.pane){
    pending={chart:live.chart,until:Date.now()+1200,key:signature(ref),level:ref.level}
    tab.click();scheduleLive()
   }
   return
  }
  if(ref.tr.matches('button')||ref.type==='pair'&&!ref.tr.hasAttribute('data-link-pinned'))ref.tr.click()
  selectRow(ref,true)
 }
 function refForMark(m,v){
  const part=segmentRef(v)
  if(part)return part
  if(v.kind==='curve'||v.kind==='cloud'||v.kind==='summary'){
   const matching=m.refs.find(ref=>ref.type==='normality'&&ref.marks.includes(v))
   if(matching)return matching
  }
  return v.ref
 }
 function fromRow(el){
  return live?.byEl.get(el.closest?.('.lv-response,.lv-row'))
 }
 function fromChart(el){
  if(!live)return
  for(let n=el;n&&n!==live.svg&&n!==live.layer;n=n.parentElement){
   const hit=live.lookup.get(n)
   if(hit)return hit
  }
 }
 // Editing handles, point halos and value labels can cover the original
 // shape. Test the same overlay geometry without intercepting an edit.
 function markAt(e){
  const m=live
  if(!m||!m.svg.contains(e.target))return
  const a=m.layer.getBoundingClientRect(),view=m.layer.viewBox.baseVal
  if(!a.width||!a.height)return
  const x=view.x+(e.clientX-a.left)*view.width/a.width
  const y=view.y+(e.clientY-a.top)*view.height/a.height
  for(let i=m.hitOrder.length-1;i>=0;i--){
   const {v,hit,radius}=m.hitOrder[i]
   if(v.point){
    if((x-v.cx)**2+(y-v.cy)**2<=radius**2)return v
    continue
   }
   const pad=v.kind==='curve'?5:0
   if(x<v.x-pad||y<v.y-pad||x>v.x+v.w+pad||y>v.y+v.h+pad)continue
   if(v.path){
    const mat=hit.transform.baseVal.getItem(0)?.matrix
    if(!mat)continue
    const pt=new DOMPoint(x,y).matrixTransform(mat.inverse())
    if(v.kind==='curve'?hit.isPointInStroke(pt):hit.isPointInFill(pt))return v
   }else return v
  }
 }
 function onMove(e){
  if(samples.open||!live||e.buttons||e.pointerType==='touch')return
  const r=fromRow(e.target)||live.byEl.get(e.target.closest?.('.rp-row')?.querySelector('.rp-data'))
  if(r)return previewRow(r)
  const mark=fromChart(e.target)||markAt(e)
  if(mark)return previewRow(refForMark(live,mark),true)
  if(live.hot)previewRow(null)
 }
 const control='a,input,label,select,textarea,button:not(.lv-row),[role=button]:not(.lv-row),[data-stterm]'
 function isPinned(ref){
  const pin=live?.pin
  return !!pin&&pin.r===ref.r&&pin.index===ref.index
 }
 function onPress(e){
  if(!live)return
  const el=e.target
  if(mode&&el.closest?.('.lv-hit')){
   const v=fromChart(el)
   e.stopImmediatePropagation()
   if(e.type==='click'&&v){e.preventDefault();chooseRef(refForMark(live,v))}
   return
  }
  if(e.type!=='click'||el.closest?.(control))return
  if(el.closest?.('[data-ss-size]')){
   const ref=fromRow(el)
   if(ref){
    e.preventDefault();e.stopImmediatePropagation()
    chooseRef(ref);samples.show(ref);return
   }
  }
  const r=fromRow(el)
  if(r){
   if(e.isTrusted&&isPinned(r)){
    e.preventDefault();e.stopImmediatePropagation()
    clearSelection()
    return
   }
   if(r.tr.localName==='tr'&&r.type!=='pair')e.stopImmediatePropagation()
   selectRow(r)
  }
 }
 function onKey(e){
  if(samples.open&&e.key==="Escape"){e.stopImmediatePropagation();e.preventDefault();samples.close();return}
  if(!live||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,select,textarea,[contenteditable=true],[role=dialog],.ps-dialog-overlay'))return
  if(e.key==='Escape'&&!$('#ps-contextmenu')?.offsetWidth&&!$('#ps-exporter')?.offsetWidth&&!$('.ps-dialog-overlay:not([hidden])')?.offsetWidth){
   if(live.pin||live.hot||mode){
    e.preventDefault();e.stopImmediatePropagation()
    mode=false;clearSelection()
   }
   return
  }
  const ref=fromRow(e.target)
  if(!ref||e.target.closest?.(control))return
  const {refs}=live
  const i=refs.findIndex(r=>r.r===ref.r)
  const idx=({ArrowUp:i-1,ArrowDown:i+1,Home:0,End:refs.length-1})[e.key]
  let next=refs[idx]
  if(idx!=null){
   e.preventDefault();e.stopImmediatePropagation()
   if(!next)return
   let v=ref.level!=null&&next.marks.find(x=>x.level===ref.level)
   if(v)next=segmentRef(v)||next
  }else if(ref.segments&&['ArrowLeft','ArrowRight'].includes(e.key)){
   const opts=[refs[i],...[...ref.segments].sort(([a],[b])=>a-b).map(([,cell])=>fromRow(cell))]
   next=opts[opts.indexOf(ref)+(e.key==='ArrowRight'?1:-1)]
  }else if(ref.tr.localName==='tr'&&[' ','Enter'].includes(e.key)){
   if(isPinned(ref)){e.preventDefault();e.stopImmediatePropagation();clearSelection();return}
   next=ref
  }
  if(!next)return
  e.preventDefault();e.stopImmediatePropagation()
  const focus=next.tr.cells?.[next.index||0]||next.tr
  focus.focus({preventScroll:true})
  chooseRef(next)
 }
 window.addEventListener('load',()=>{
  install()
  const ob=new MutationObserver(scheduleLive)
  ob.observe($('#ps-engine-dock-slot'),{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style']})
  ob.observe($('#psroot'),{childList:true,subtree:true})
  ob.observe($('#ps-inspector-chart'),{attributes:true,attributeFilter:['class']})
  ob.observe(document.body,{attributes:true,attributeFilter:['data-pd-ws','class']})
  window.addEventListener('resize',scheduleLive)
  document.addEventListener('pointermove',onMove,true)
  document.addEventListener('pointerover',onMove,true)
  document.addEventListener('pointerout',e=>{if(live&&live.hot&&!e.relatedTarget)previewRow(null)},true)
  document.addEventListener('focusin',e=>{const r=fromRow(e.target);if(r)previewRow(r)},true)
  document.addEventListener('focusout',e=>{if(live?.hot&&fromRow(e.target))previewRow(null)},true)
  for(const name of ['pointerdown','mousedown','pointerup','mouseup','click','dblclick'])window.addEventListener(name,onPress,true)
  window.addEventListener('keydown',onKey,true)
  scheduleLive()
 },{once:true})
 startLive=demo=>{
  const until=Date.now()+3000
  starter=demo
  let opened=false,expanded=false
  function open(){
   if(Date.now()>until||app().chart()!==demo)return
   if(!$(dockSel)){
    if(!opened&&visible($('#pd-stats'))){$('#pd-stats').click();opened=true}
   }else if(innerWidth>=1440&&!$('.ps-app-body.pd-wide')&&visible($('#pd-wide'))&&!expanded){
    $('#pd-wide').click();expanded=true
   }else if(live)return
   setTimeout(open,90)
  }
  setTimeout(open,240)
 }
 })()

 return {startLive,attach,row,response,closeRow,clear,pin,choose,deselect,schedule,inline}
})()


// Compose a physical document once. Screen zoom never changes the document.
// Measurements are taken from a normal unscaled page in the preview dialog.
function makeSheets(items,opt,stage){
 const dimensions=opt.size==='a4'?[210*96/25.4,297*96/25.4]:[816,1056]
 if(opt.landscape)dimensions.reverse()
 const [w,h]=dimensions.map(x=>Math.floor(x))
 const gap=+opt.margin,usable=h-2*gap-86
 const style='--pw:'+w+'px;--ph:'+h+'px;--pm:'+gap+'px;--pic:'+Math.floor(Math.min(410,usable*.475))+'px'
 const sheets=[]
 let body,sheet,entry,bad=false
 // Include the sample details even in a statistics-only document.
 const firstItem=new Map()
 for(const it of items)if(it.on&&!firstItem.has(it.m))firstItem.set(it.m,it)
 function source(item,box){
  if(item!==firstItem.get(item.m))return
  const info=reportLine(item.m)
  if(info)box.append(node('p','pr-source',info))
 }
 stage.replaceChildren()
 const overflow=()=>body.scrollHeight>body.clientHeight||body.scrollWidth>body.clientWidth+1
 function fresh(m){
  sheet=node('article','pp-paper')
  sheet.style.cssText=style
  const head=div('pr-head',span(opt.title.trim()||'Notebook'),span(m.board.name))
  body=div('pr-body')
  const foot=div('pr-foot',span(m.title),span('','pr-count'))
  sheet.append(head,body,foot)
  stage.append(sheet);sheets.push(sheet)
  entry=m
 }
 function caption(item,again){
  const cap=node(item.kind==='figure'?'figcaption':'caption','pr-cap')
  const head=node('h2')
  if(opt.numbered)head.append(node('strong','',item.number+'. '))
  head.append(span(item.caption.trim()||item.base))
  if(again)head.append(node('em','','(continued)'))
  cap.append(head)
  if(!again)source(item,cap)
  return cap
 }
 function place(item,box){
  box.dataset.out=item.id
  const previous=body.childElementCount
  body.append(box)
  if(previous&&overflow()){
   box.remove();fresh(item.m);body.append(box)
  }
  if(overflow()&&item.kind==='figure'){
   const img=$('img',box)
   const available=body.clientHeight-$('.pr-cap',box).offsetHeight-16
   if(available>90)box.style.setProperty('--pic',available+'px')
  }
  if(overflow())bad=true
 }
 function imageItem(item){
  const img=node('img')
  const pin=item.m.pin
  img.alt=clean(pin.srcAlt)||clean(pin.srcDesc)||item.caption.trim()||item.base
  img.src=item.image
  const box=node('figure','pr-fig')
  const next=items.slice(items.indexOf(item)+1).find(it=>it.on&&it.m===item.m)
  if(!next||next.newPage)box.style.setProperty('--pic',Math.floor(usable*.76)+'px')
  box.append(img,caption(item,false));place(item,box)
 }
 function tableItem(item){
  const t=item.t
  const rows=item.rows.filter(r=>r.on).map(r=>r.r)
  if(!rows.length)return
  const fewer=rows.length!==item.rows.length
  let box,table,tbody,previous,lastGroup,first=true,n=0
  function start(){
   previous=body.childElementCount
   box=div('pr-block');box.dataset.out=item.id
   const cap=caption(item,!first)
   const context=[t.info]
   if(fewer)context.push(subsetNote(item.key,rows.length,item.rows.length))
   if(context.some(Boolean))cap.append(node('p','pr-sub',context.filter(Boolean).join('   ·   ')))
   table=node('table',t.headers.length>=9?'pr-compact':'')
   table.append(cap)
   const head=table.createTHead().insertRow()
   t.headers.forEach((v,i)=>{
    const th=node('th',i<t.left?'pr-left':'',v)
    th.scope='col';head.append(th)
   })
   tbody=table.createTBody();box.append(table)
   if(t.help)box.append(node('p','pr-help',t.help))
   body.append(box);lastGroup=null;n=0
  }
  const insert=r=>{
    const added=[]
    if(r.group&&r.group!==lastGroup){
     const g=tbody.insertRow(),cell=node('th','pr-group',r.group)
     cell.colSpan=t.headers.length
     g.append(cell);added.push(g)
    }
    const tr=tbody.insertRow()
    r.cells.forEach((v,i)=>{
     const td=node('td',i<t.left?'pr-left':'',v)
     if(r.bold===i||r.sig&&i===r.cells.length-1)td.classList.add('pr-bold')
     tr.append(td)
    })
    added.push(tr);return added
   }
  // A table that fits on its own sheet should never be fragmented.
  start()
  for(const row of rows){insert(row);lastGroup=row.group}
  if(!overflow())return
  if(previous){
   box.remove();fresh(item.m);body.append(box)
   if(!overflow())return
  }
  box.remove()
  start()
  for(const r of rows){
   const added=insert(r)
   if(overflow()&&(n||previous)){
    added.forEach(el=>el.remove())
    if(!n)box.remove()
    else first=false
    fresh(item.m);start();insert(r)
   }
   if(overflow())bad=true
   n++;lastGroup=r.group
  }
 }
 function textItem(item){
  // Try the full text once. If it spills, bisect at word boundaries.
  // Bound even unbroken strings and long runs of whitespace.
  const tokens=item.text.match(/(?:\r\n|[^\S\r\n]{1,64}|[\r\n]|\S{1,64})/gu)||[]
  let offset=0
  while(offset<tokens.length){
   const again=offset>0
   const box=div('pr-block',node('h2','',item.label+(again?' (continued)':'')))
   if(!again)source(item,box)
   box.dataset.out=item.id
   const para=node('p','pr-text')
   const previous=body.childElementCount
   box.append(para);body.append(box)
   const put=end=>{para.textContent=tokens.slice(offset,end).join('')}
   put(tokens.length)
   if(!overflow())return
   let lo=offset,hi=tokens.length
   while(hi-lo>1){
    const mid=Math.floor((lo+hi)/2)
    put(mid)
    if(overflow())hi=mid
    else lo=mid
   }
   put(lo)
   if(previous&&!para.textContent.trim())box.remove()
   else if(lo===offset){bad=true;return}
   else offset=lo
   fresh(item.m)
  }
 }

 for(const item of items){
  if(!item.on)continue
  if(item.m!==entry||item.newPage&&body.childElementCount)fresh(item.m)
  if(item.kind==='figure')imageItem(item)
  else if(item.kind==='table')tableItem(item)
  else textItem(item)
 }
 sheets.forEach((paper,i)=>{
  $('.pr-count',paper).textContent=(i+1)+' / '+sheets.length
  paper.setAttribute('aria-label','Page '+(i+1)+' of '+sheets.length)
 })
 return {sheets,w,h,bad}
}


const studioPrint=(()=>{
 Object.assign(paths,{
  back:'M19 12H4m7-7-7 7 7 7',left:'m15 6-6 6 6 6',
  grid:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
  note:'M5 3h14v14l-4 4H5zM9 8h6m-6 4h6m0 9v-4h4',
  portrait:'M5 3h14v18H5zM9 7h6m-6 4h6',landscape:'M3 5h18v14H3zM7 9h9m-9 4h7',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',gear:'M4 6h7m4 0h5M4 12h3m4 0h9M4 18h9m4 0h3M11 4v4h4V4zM7 10v4h4v-4zM13 16v4h4v-4z',
  list:'M4 6h1m3 0h12M4 12h1m3 0h12M4 18h1m3 0h12'
 })
 const projects=new WeakMap()
 const byKey=(p,k)=>typeof p.pageCaptions?.[k]==='string'?p.pageCaptions[k]:null
 const tb=(s,i,f,c='pp-btn',a)=>btn(s,i,f,c,a)
 const choice=(options,value,aria)=>{
  const el=node('select','pp-select')
  el.setAttribute('aria-label',aria)
  for(const [k,label] of options)el.append(new Option(label,k))
  el.value=value;return el
 }
 function check(label,cls,handler){
  const el=node('input',cls);el.type='checkbox';el.setAttribute('aria-label',label)
  el.onchange=()=>handler(el.checked)
  return el
 }
 const field=(text,el)=>{const label=node('label','pp-field');label.append(span(text),el);return label}
 const mark=(cb,options)=>{
  cb.checked=!!options.length&&options.every(r=>r.on&&!r.partial)
  cb.indeterminate=!cb.checked&&options.some(r=>r.on)
  cb.disabled=!options.length
 }
 function open(demo=false){
  if($('#pp'))return
  const entries=kept()
  if(!entries.length)return
  const project=app().project,home=bridge().board()
  let drafts=projects.get(project)
  if(!drafts){drafts={prefs:{size:'letter',landscape:false,margin:'60',numbered:true,title:project.name||'Notebook'},captions:new WeakMap(),views:new Map()};projects.set(project,drafts)}
  const opt=drafts.prefs,viewKey=mode+'/'+(every?'all':home.id)
  const state=drafts.views.get(viewKey)||{pins:new WeakMap(),preset:mode,all:demo||every}
  drafts.views.set(viewKey,state)
  const items=[],groups=[]
  let includeHidden=false
  for(const m of entries){
   const pin=m.pin,s=m.saved
   let group=groups.at(-1)
   if(!group||group.board!==m.board){group={board:m.board,items:[],pages:[]};groups.push(group)}
   const pg={m,items:[]};group.pages.push(pg)
   const memo=state.pins.get(pin)||new Map()
   state.pins.set(pin,memo)
   const texts=drafts.captions.get(pin)||new Map();drafts.captions.set(pin,texts)
   const add=(key,kind,label,extra={})=>{
    const it={id:'o'+items.length,key,kind,m,label,...extra,texts}
    it.base=kind==='figure'?m.title:label
    it.caption=texts.get(key)??byKey(pin,key)??it.base
    const prior=kind==='personal'?null:memo.get(key)
    it.wanted=prior?.on??((state.all||home===m.board)&&include(it,state.preset==='custom'?mode:state.preset))
    it.newPage=!!prior?.newPage
    if(it.t)it.rows=it.t.rows.map((r,i)=>({
      wanted:prior?.selection?.[i]??it.wanted,hidden:it.hidden||it.excluded.has(i),r
    }))
    it.remember=()=>kind!=='personal'&&memo.set(key,{on:it.wanted,newPage:it.newPage,selection:it.rows?.map(r=>r.wanted)})
    items.push(it);group.items.push(it);pg.items.push(it)
   }
   const src=storedFigure(pin)
   if(src)add('figure','figure',m.isFinding?'Finding with figure':'Figure',{image:src})
   if(m.isFinding)add('finding','finding',pin.momTitle||'Saved finding',{text:pin.momText})
   if(s){
    const records=pageView.records({...m,parts:s.parts})
    // Section-specific methods use the saved section title. Keep the
    // page-wide notes, and omit a hidden section's note with its table.
    const hiddenTitles=new Set(records.filter(pageView.hidden).map(r=>r.part.title))
    for(const pref of records)if(!pageView.hidden(pref))hiddenTitles.delete(pref.part.title)
    for(const pref of records){
     const t=pref.part,hidden=pageView.hidden(pref)
     if(t.rows?.length)add(t.key,'table',t.title,{t,hidden,excluded:pref.off})
     else if(t.notes?.length){
       const joined=rows=>rows.map(row=>row.join('   ·   ')).join('\n')
       const visibleNotes=joined(t.notes.filter(([title])=>!hiddenTitles.has(title)))
       add('analysis','analysis',t.title,{hidden,visibleNotes,allNotes:joined(t.notes)})
     }
     else if(t.notice)add(t.key,'notice',t.title,{hidden,text:t.notice})
    }
   }
   if(pin.note?.trim())add('personal','personal','My notes',{text:pin.note})
  }
  function include(it,preset){
   if(it.kind==='personal'||it.kind==='analysis')return false
   if(it.kind==='figure')return preset!=='stats'
   if(it.kind==='finding')return preset==='stats'||!storedFigure(it.m.pin)
   return preset!=='fig'
  }
  const dialog=node('dialog');dialog.id='pp'
  dialog.setAttribute('aria-label','Print and export preview')
  const priorFocus=document.activeElement
  let built,active,at=0,scale=1,printing=false,feedbackTimer,frame,dirty=false,resize
  const close=()=>{
   if(printing)return
   window.removeEventListener('keydown',keys,true)
   clearTimeout(feedbackTimer);cancelAnimationFrame(frame)
   resize?.disconnect()
   if(dialog.open)dialog.close()
   dialog.remove()
   if(dirty)render(true)
   const restore=priorFocus?.isConnected&&priorFocus!==document.body?priorFocus:$('#nr-export')
   restore?.focus({preventScroll:true})
  }
  const back=tb('Notebook','back',close,'pp-back','Back to Notebook')
  paths.picture='M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 1 1 2.2 0'
  const figures=tb('Export figures only','picture',()=>{
   const currentPaper=built.sheets[at]
   const id=currentPaper?.querySelector('[data-out]')?.dataset.out
   const target=items.find(it=>it.id===id)?.m||visible()||entries[0]
   const chosen=items.filter(it=>it.kind==='figure'&&it.on).map(it=>it.m.pin)
   bridge().files(target.pin,chosen,toast)
  },'pp-btn pp-art','Export figures only, without tables or captions')
  const html=tb('Export HTML','export',()=>output(false),'pp-btn pp-download')
  const print=tb('Print / Save report PDF','print',()=>output(true),'pp-btn pp-go','Print / Save report PDF with the selected figures, tables and captions')
  const top=div('pp-top',div('pp-heading',back,node('h1','','Print preview')),span(project.name||'','pp-project'),div('pp-actions',figures,html,print))
  const left=node('aside','pp-left'),right=node('aside','pp-right'),center=div('pp-center')
  left.setAttribute('aria-label','Report contents');right.setAttribute('aria-label','Report settings')
  const stage=div('pp-stage');stage.setAttribute('aria-hidden','true')
  const measure=div('pr-measure')
  stage.attachShadow({mode:'open'}).append(node('style','',$('#pp-paper').textContent),measure)
  const status=div('pp-feedback');status.setAttribute('role','status');status.hidden=true
  function toast(msg){
   status.textContent=msg;status.hidden=false
   clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>status.hidden=true,3400)
  }
  const preset=choice([['both','Figures + Statistics'],['fig','Figures only'],['stats','Statistics only'],['custom','Custom selection']],state.preset,'Contents preset')
  const tree=div('pp-tree'),counts=div('pp-counts')
  const sectionCount=span('','pp-sectionCount')
  const allBtn=tb('All',null,()=>select(items,true),'pp-link','Select all available content except My notes')
  const noneBtn=tb('None',null,()=>select(items,false),'pp-link','Clear selection')
  const lhead=div('pp-lhead',div('pp-between',node('h2','','Contents'),div('pp-actions',allBtn,noneBtn)),preset)
  const customized=items.some(it=>it.hidden||it.rows?.some(row=>row.hidden))
  const message=node('span','pp-mask-state')
  message.setAttribute('role','status')
  const show=check('Include hidden results','pp-check',checked=>{
    includeHidden=checked
    refresh(active)
  })
  const reset=tb('Reset selection',null,()=>{
    show.checked=includeHidden=false
    state.preset=preset.value=mode
    for(const it of items)toggleItem(it,(state.all||it.m.board===home)&&include(it,mode))
    refresh()
  },'pp-link pp-reset','Reset selection to the current Notebook view')
  if(customized){
    allBtn.setAttribute("aria-description","Includes only available rows. Turn on Include hidden results to offer all saved rows.")
    const label=node('label','pp-show-hidden')
    label.append(show,span('Include hidden results'))
    lhead.append(div('pp-visibility',label,message))
  }
  lhead.append(reset)
  if(items.some(it=>it.kind==='personal')){
   lhead.append(node('p','pp-hint pp-private-help','Personal notes are off by default. Include them one page at a time.'))
  }
  left.append(lhead,tree,counts)
  function toggleItem(item,on){
   item.wanted=on
   if(item.rows)item.rows.forEach(row=>row.wanted=on)
  }
  function applyView(){
    for(const it of items){
      it.available=includeHidden||!it.hidden
      if(it.kind==='analysis'){
        it.text=includeHidden?it.allNotes:it.visibleNotes
        if(!it.text)it.available=false
      }
      it.line.hidden=!it.available
      if(it.rows){
        for(const row of it.rows)if(row.heading)row.heading.hidden=true
        for(const row of it.rows){
          row.available=includeHidden||!row.hidden
          row.on=row.wanted&&row.available
          if(row.heading&&row.available)row.heading.hidden=false
          row.cb.parentElement.hidden=!row.available
        }
        it.on=it.rows.some(row=>row.on)
      }else it.on=it.wanted&&it.available
    }
    if(customized){
      const text=includeHidden?'Rows and sections hidden in the Notebook are available.':'Rows and sections hidden in the Notebook stay out.'
      if(message.textContent!==text)message.textContent=text
    }
  }

  function select(arr,on){
   for(const it of arr)if(!on||it.kind!=='personal')toggleItem(it,on)
   custom()
   refresh(on?arr.find(it=>it.kind!=='personal'):null)
  }
  function custom(){state.preset=preset.value='custom'}
  preset.onchange=()=>{
   state.preset=preset.value
   if(state.preset==='custom')return
   const some=items.some(i=>i.on)
   for(const g of groups){
    const selected=!some||g.items.some(i=>i.on)
    for(const it of g.items)toggleItem(it,selected&&include(it,state.preset))
   }
   refresh(items.find(i=>i.on))
  }
  function makeHeading(obj,title,cls){
   const cb=check(title,'pp-check',v=>select(obj.items,v))
   const fold=tb(title,'down',b=>{
    obj.list.hidden=!obj.list.hidden
    b.setAttribute('aria-expanded',!obj.list.hidden)
   },'pp-fold',title)
   fold.setAttribute('aria-expanded','true')
   obj.cb=cb;obj.list=div('pp-list')
   return div(cls,cb,fold)
  }
  for(const g of groups){
   const line=makeHeading(g,g.board.name,'pp-section')
   tree.append(line,g.list)
   for(const pg of g.pages){
    const row=makeHeading(pg,pg.m.title,'pp-page')
    const base=div('pp-entry',row,pg.list)
    g.list.append(base)
    for(const it of pg.items){
     if(it.kind==='personal'){
      const cb=check('Include My notes for '+pg.m.title,'pp-check',v=>{
       toggleItem(it,v)
       custom()
       refresh(v?it:null)
      })
      cb.autocomplete='off'
      const line=node('label','pp-item pp-personal')
      line.dataset.key=it.key
      line.append(cb,span('Include My notes'))
      pg.list.append(line)
      it.cb=cb;it.line=line
      continue
     }
     const cb=check(it.label,'pp-check',v=>select([it],v))
     const title=tb(it.label,it.kind==='figure'?'bar':it.kind==='table'?'grid':'note',()=>{
      if(!it.on)select([it],true)
      focusItem(it,true)
     },'pp-name','Find '+it.label+' on the page')
     const line=div('pp-item',cb,title);line.dataset.key=it.key
     pg.list.append(line);it.cb=cb;it.line=line
     if(it.rows){
      const box=div('pp-subset');box.hidden=true
      const toggle=tb('','down',b=>{
       box.hidden=!box.hidden;b.setAttribute('aria-expanded',!box.hidden)
      },/^pairs/.test(it.key)?'pp-pairs pp-row-toggle':'pp-rows pp-row-toggle','Choose rows for '+it.label+' on '+pg.m.title)
      toggle.setAttribute('aria-expanded','false')
      it.total=span('');toggle.prepend(it.total)
      line.append(toggle);pg.list.append(box);box.id='pp-rows-'+it.id;toggle.setAttribute('aria-controls',box.id)
      let group='',heading=null
      for(const r of it.rows){
       const text=r.r.cells.slice(0,Math.max(1,it.t.left||1)).join(' · ')
       if(r.r.group&&group!==r.r.group){group=r.r.group;heading=node('h4','',group);box.append(heading)}
       r.heading=heading
       const input=check([group,text].filter(Boolean).join(' · '),'pp-check',v=>{
        r.wanted=v;it.wanted=it.rows.some(x=>x.wanted);custom();refresh(it)
       })
       const label=node('label','pp-pair')
       label.append(input,span(text));box.append(label);r.cb=input
      }
     }
    }
    if(!pg.m.saved&&!pg.m.isFinding)pg.list.append(node('p','pp-legacy','No saved statistics'))
   }
  }


  const setup=node('section','pp-setup')
  const paper=choice([['letter','US Letter'],['a4','A4']],opt.size,'Paper size')
  const margins=choice([['48','Narrow'],['60','Standard'],['96','Wide']],opt.margin,'Margins')
  const portrait=tb('Portrait','portrait',()=>orient(false),'pp-orient')
  const landscape=tb('Landscape','landscape',()=>orient(true),'pp-orient')
  const numbered=check('Number figures and tables','pp-check',v=>{opt.numbered=v;refresh()})
  numbered.checked=opt.numbered
  const numLabel=node('label','pp-tick')
  numLabel.append(numbered,span('Number figures and tables'))
  const title=node('input','pp-input');title.type='text';title.maxLength=100;title.value=opt.title
  title.oninput=()=>{opt.title=title.value;refresh()}
  function orient(v){
   opt.landscape=v
   portrait.setAttribute('aria-pressed',!v);landscape.setAttribute('aria-pressed',v)
   if(built)refresh()
  }
  orient(opt.landscape)
  paper.onchange=()=>{opt.size=paper.value;refresh()}
  margins.onchange=()=>{opt.margin=margins.value;refresh()}
  setup.append(node('h2','','Page setup'),field('Report title',title),
   div('pp-two',field('Paper size',paper),field('Margins',margins)),
   div('pp-field',span('Orientation'),div('pp-orientation',portrait,landscape)),numLabel)
  const editor=node('section','pp-edit')
  const which=choice([],'','Item to edit'),cap=node('textarea','pp-caption')
  cap.setAttribute('aria-label','Caption');cap.rows=3;cap.maxLength=420
  const capLabel=field('Caption',cap)
  const before=check('Start on a new page','pp-check',v=>{if(active){active.newPage=v;refresh(active)}})
  const beforeRow=node('label','pp-tick');beforeRow.append(before,span('Start on a new page'))
  const revert=tb('Reset',null,()=>{
   if(!active)return
   active.caption=byKey(active.m.pin,active.key)??active.base
   active.texts.delete(active.key)
   displayEditor();compose(active)
  },'pp-link','Reset to the saved caption')
  const commit=tb('Save to page','keep',()=>{
   if(!active)return
   const it=active
   const txt=it.caption.trim()||it.base
   if(bridge().caption(it.m.pin,it.key,txt===it.base?null:txt)){
    it.texts.delete(it.key);dirty=true;it.caption=txt
    displayEditor();compose(it)
    toast('Caption saved to '+it.m.board.name+' · Page '+it.m.index)
   }
  },'pp-btn pp-store','Save this caption to the Notebook page')
  const capButtons=div('pp-between',revert,commit)
  const help=node('p','pp-hint','Changes apply to this report. Save to page keeps the caption in your Notebook.')
  const previewTip=node('p','pp-hint','Choose a figure or table in the preview to edit its caption.')
  const editBox=div('pp-editbox',which,capLabel,capButtons,help,beforeRow)
  editor.append(node('h2','','Captions & breaks'),editBox,previewTip)
  right.append(setup,editor)
  which.onchange=()=>focusItem(items.find(i=>i.id===which.value),true)
  function editState(){
   const original=byKey(active.m.pin,active.key)??active.base
   revert.disabled=active.caption===original
   commit.disabled=original===(active.caption.trim()||active.base)
  }
  cap.oninput=()=>{
   if(!active)return
   active.caption=cap.value
   active.texts.set(active.key,active.caption);editState()
   compose(active)
  }
  function displayEditor(){
   editBox.hidden=!active
   previewTip.hidden=!!active
   if(!active)return
   which.value=active.id
   const canCap=active.kind==='figure'||active.kind==='table'
   capLabel.hidden=capButtons.hidden=help.hidden=!canCap
   if(canCap){cap.value=active.caption;cap.placeholder=active.base;editState()}
   before.checked=active.newPage
   beforeRow.hidden=items.find(it=>it.m===active.m&&it.on)===active
  }
  const wrap=div('pp-view')
  wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Print preview')
  const indicator=span('','pp-pagination')
  const previous=tb('','left',()=>navigate(at-1),'pp-icon','Previous page')
  const next=tb('','arrow',()=>navigate(at+1),'pp-icon','Next page')
  const sizes=choice([['page','Fit page'],['width','Fit width'],...[.5,.65,.75,.85,1,1.1,1.25,1.5,2].map(n=>[String(n),Math.round(n*100)+'%'])],'page','Preview zoom')
  const smaller=tb('','minus',()=>zoom(-1),'pp-icon','Zoom out')
  const bigger=tb('','plus',()=>zoom(1),'pp-icon','Zoom in')
  const sectionToggle=tb('Contents','list',()=>drawer('left'),'pp-icon pp-mobile','Show content choices')
  const editToggle=tb('Settings','gear',()=>drawer('right'),'pp-icon pp-mobile','Show page setup and captions')
  const nav=div('pp-nav',previous,indicator,next)
  const zoomBar=div('pp-scales',smaller,sizes,bigger)
  const header=div('pp-bar',sectionToggle,nav,zoomBar,editToggle)
  const shade=tb('',null,()=>drawer(''),'pp-shade','Close side panel')
  shade.tabIndex=-1
  sectionToggle.setAttribute('aria-expanded','false')
  editToggle.setAttribute('aria-expanded','false')
  function drawer(key){
   const previous=dialog.dataset.drawer
   const next=key===previous?'':key
   dialog.dataset.drawer=next
   sectionToggle.setAttribute('aria-expanded',String(next==='left'))
   editToggle.setAttribute('aria-expanded',String(next==='right'))
   top.inert=center.inert=!!next
   left.inert=next==='right'
   right.inert=next==='left'
   if(next){
     const panel=next==='left'?left:right
     $('.pp-done',panel).focus()
   }else{
     const toggle=previous==='left'?sectionToggle:editToggle
     ;(toggle.getClientRects().length?toggle:wrap).focus({preventScroll:true})
   }
  }
  center.append(header,wrap)
  const dismiss=()=>tb('Done',null,()=>drawer(''),'pp-done','Close side panel')
  $('.pp-lhead .pp-actions',left).append(dismiss())
  const settingsHeading=$('h2',setup)
  setup.prepend(div('pp-between',settingsHeading,dismiss()))
  const beds=div('pp-beds',left,center,right,shade)
  dialog.append(top,beds,status,stage);document.body.append(dialog)
  dialog.addEventListener('close',()=>{if(dialog.isConnected)close()})
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(dialog.dataset.drawer)drawer('');else close()})
  function keys(e){
   if(!dialog.open||$('#fx-dialog[open]'))return
   if(e.key==='Tab'){
     bridge().trapTab(dialog.dataset.drawer==='left'?left:dialog.dataset.drawer==='right'?right:dialog,e)
     e.stopImmediatePropagation()
     return
   }
   if(e.key==='Escape'&&!e.isComposing){
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat){if(dialog.dataset.drawer)drawer('');else close()}
    return
   }
   if((e.metaKey||e.ctrlKey)&&e.shiftKey&&e.key.toLowerCase()==='e'){e.preventDefault();if(!e.repeat)figures.click()}
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='p'){e.preventDefault();output(true)}
   e.stopImmediatePropagation()
  }
  function setCurrent(index){
   at=index
   indicator.textContent='Page '+(built.sheets.length?at+1:0)+' of '+built.sheets.length
   previous.disabled=at<=0;next.disabled=at+1>=built.sheets.length
  }
  function navigate(i){
   if(!built.sheets.length)return
   setCurrent(Math.max(0,Math.min(i,built.sheets.length-1)))
   const el=built.sheets[at].parentElement
   wrap.scrollTop+=el.getBoundingClientRect().top-wrap.getBoundingClientRect().top-17
  }
  wrap.onscroll=()=>{
   if(!built?.sheets.length)return
   const y=wrap.getBoundingClientRect().top+wrap.clientHeight*.42
   const hit=built.sheets.findIndex(x=>x.parentElement.getBoundingClientRect().bottom>=y)
   if(hit>=0&&hit!==at)setCurrent(hit)
  }
  function zoom(dir){
   const options=Array.from(sizes.options).map(o=>+o.value).filter(Boolean)
   const size=dir>0?options.find(x=>x>scale+.005):options.filter(x=>x<scale-.005).at(-1)
   if(size){sizes.value=String(size);applyZoom();navigate(at)}
  }
  sizes.onchange=()=>{applyZoom();navigate(at)}
  function applyZoom(){
   if(!built)return
   const {w,h,sheets}=built,fill=(wrap.clientWidth-38)/w
   scale=Math.max(.12,Number(sizes.value)||(sizes.value==='width'?fill:Math.min(fill,(wrap.clientHeight-34)/h)))
   for(const paper of sheets){
    const el=paper.parentElement
    el.style.width=w*scale+'px';el.style.height=h*scale+'px'
    paper.style.transform='scale('+scale+')'
   }
   bigger.disabled=scale>=2;smaller.disabled=scale<=.5
  }
  function point(){
   for(const it of items)it.line.classList.toggle('pp-current',it===active)
   for(const el of all('[data-out]',wrap))el.classList.toggle('pp-chosen',active?.id===el.dataset.out)
  }
  function jumpTo(it){
   const i=built.sheets.findIndex(p=>$('[data-out="'+it.id+'"]',p))
   if(i<0)return
   navigate(i)
   const el=$('[data-out="'+it.id+'"]',built.sheets[i])
   const top=el.getBoundingClientRect().top-wrap.getBoundingClientRect().top
   if(top>wrap.clientHeight*.55)wrap.scrollTop+=top-32
  }
  function focusItem(it,go){
   if(!it)return
   active=it;displayEditor();point()
   if(go)jumpTo(it)
  }
  wrap.addEventListener('click',e=>{
   const hit=e.target.closest('[data-out]')
   if(!hit)return
   const it=items.find(i=>i.id===hit.dataset.out)
   focusItem(it,false)
   if(getComputedStyle(editToggle).display!=='none')drawer('right')
   if(e.target.closest('.pr-cap')){cap.focus({preventScroll:true});cap.select()}
  })


  function refresh(target){
   applyView()
   let figures=0,tables=0
   which.replaceChildren()
   for(const it of items){
    it.partial=it.on&&it.rows?.some(r=>r.available&&!r.on)
    if(it.total){
     for(const row of it.rows)row.cb.checked=row.on
     it.total.textContent=it.rows.filter(r=>r.on).length+'/'+it.rows.filter(r=>r.available).length
    }
    it.cb.checked=it.on;it.cb.indeterminate=!!it.partial
    it.line.classList.toggle('pp-off',!it.on)
    it.remember()
    if(!it.on)continue
    it.number=it.kind==='figure'?'Figure '+(++figures):it.kind==='table'?'Table '+(++tables):''
    which.append(new Option((it.number?it.number+' · ':'')+(it.kind==='figure'?it.m.title:it.label),it.id))
   }
   const bulk=it=>it.available&&it.kind!=='personal'
   for(const g of groups){
    mark(g.cb,g.items.filter(bulk))
    for(const pg of g.pages)mark(pg.cb,pg.items.filter(bulk))
   }
   if(target?.on)active=target
   if(!active?.on)active=items.find(it=>it.on)
   displayEditor()
   counts.replaceChildren(icon('page'),span([plural(figures,'figure'),plural(tables,'table')].join('  ·  ')),sectionCount)
   compose(target?.on?target:null)
  }
  function compose(focus){
   const oldScroll=wrap.scrollTop
   built=makeSheets(items,opt,measure)
   const invalid=!built.sheets.length||built.bad
   html.disabled=print.disabled=invalid
   wrap.replaceChildren()
   for(const paper of built.sheets)wrap.append(div('pp-sleeve',paper))
   sectionCount.textContent=plural(built.sheets.length,'page')
   if(!built.sheets.length){
    wrap.append(div('pp-empty',icon('page'),node('h2','','Nothing selected'),node('p','','Include a figure, table or note to preview it here.')))
   }
   if(built.bad)toast('Some content does not fit. Try another orientation or narrower margins.')
   setCurrent(Math.min(at,Math.max(0,built.sheets.length-1)))
   applyZoom();point()
   if(focus)jumpTo(focus)
   else wrap.scrollTop=oldScroll
  }
  function htmlText(){
   const doc=document.implementation.createHTMLDocument(opt.title.trim()||'Notebook')
   doc.documentElement.lang='en'
   const enc=doc.createElement('meta');enc.setAttribute('charset','utf-8')
   doc.head.prepend(enc)
   const style=doc.createElement('style')
   style.textContent=$('#pp-paper').textContent+'\n@page{size:'+(opt.size==='letter'?'letter':'A4')+(opt.landscape?' landscape':' portrait')+';margin:0}\n'+
    'body{margin:0}@media screen{body{padding:24px;background:#e6edf4}.pp-paper{margin:0 auto 24px;box-shadow:0 2px 15px #213b571c}.pp-paper .pr-body{overflow:visible}.pp-paper{height:auto;min-height:var(--ph)}.pr-body{flex:1}}'
   doc.head.append(style)
   for(const p of built.sheets){
    const el=p.cloneNode(true)
    if(p===built.sheets[0]){
     const title=$('.pr-head span',el)
     title.replaceWith(node('h1','',title.textContent))
    }
    // The original finding is part of the image. Give it a selectable text
    // equivalent on screen unless the same text already has its own block.
    for(const fig of all('figure[data-out]',el)){
     const it=items.find(x=>x.id===fig.dataset.out)
     if(!it?.m.isFinding||items.some(x=>x.on&&x.m===it.m&&x.kind==='finding'))continue
     const details=node('details','pr-transcript')
     details.open=true
     details.append(node('summary','','Finding text'),node('p','pr-text',it.m.pin.momText))
     $('figcaption',fig).append(details)
    }
    el.style.removeProperty('transform')
    for(const x of all('[data-out]',el)){x.removeAttribute('data-out');x.classList.remove('pp-chosen')}
    doc.body.append(el)
   }
   return '<!doctype html>\n'+doc.documentElement.outerHTML
  }
  async function output(printingNow){
   if(printing||html.disabled)return
   const text=htmlText()
   if(!printingNow){
    const a=node('a')
    a.href=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}))
    a.download=(opt.title.trim()||'Notebook').replace(/[^\w .-]/g,'_')+' - Notebook.html'
    dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    toast('HTML export prepared');return
   }
   printing=true
   const f=node('iframe','pp-frame');f.title='Printable notebook'
   const finish=()=>{printing=false;setTimeout(()=>f.remove(),500)}
   f.onload=async()=>{
    try{
     const win=f.contentWindow,doc=win.document
     await doc.fonts.ready
     await Promise.all(Array.from(doc.images,im=>im.decode?.().catch(()=>{})))
     if(Array.from(doc.images).some(i=>!i.naturalWidth))throw Error()
     win.addEventListener('afterprint',finish,{once:true})
     win.focus();win.print();printing=false
     setTimeout(()=>f.remove(),240000)
    }catch(e){finish();toast('Print preview unavailable. Export HTML and print it in your browser.')}
   }
   f.srcdoc=text;dialog.append(f)
  }
  window.addEventListener('keydown',keys,true)
  dialog.showModal()
  refresh()
  resize=new ResizeObserver(()=>{
    const openSide=dialog.dataset.drawer
    if(openSide&&!(openSide==='left'?sectionToggle:editToggle).getClientRects().length)drawer('')
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{applyZoom();navigate(at)})
  })
  resize.observe(wrap)
 }
 return {open}
})()


window.addEventListener('load',mount,{once:true})
})()
