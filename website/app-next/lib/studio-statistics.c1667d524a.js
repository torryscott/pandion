;(()=>{
'use strict'
// Carry visual focus by chart and category/group keys, independent of row order.
// Deliberately separate from comparison checkboxes, tests and project data.
const charts=new WeakMap()
const state=chart=>{
 if(!charts.has(chart))charts.set(chart,{keys:[],pair:null,section:'desc',mark:null})
 return charts.get(chart)
}
function setMarks(chart,keys){
 const s=state(chart)
 s.keys=keys.slice()
 if(keys.length)s.cleared=false
 if(!keys.includes(s.mark))s.mark=keys[0]
}
function findPair(chart,items){
 const s=state(chart),prior=items.find(i=>i.row.dataset.link===s.pair)
 const matches=(i)=>s.keys.every(k=>k===JSON.stringify(i.a)||k===JSON.stringify(i.b))
 if(!s.keys.length)return prior
 if(prior&&matches(prior))return prior
 return items.find(matches)||items.find(i=>[i.a,i.b].some(id=>JSON.stringify(id)===s.mark))||prior
}
function useMark(chart,key){
 const s=state(chart)
 if(s.mark===key)return
 s.cleared=false
 s.mark=key
 s.keys=[key]
 s.section='desc'
}
function usePair(chart,hit){
 const s=state(chart)
 s.pair=hit.row.dataset.link
 s.section='pairs'
 setMarks(chart,[JSON.stringify(hit.a),JSON.stringify(hit.b)])
}
// The standalone chart stores excluded values at their original positions
// for crossed-out markers. The renderer has already compacted b.values,
// but caseIds and rowIds still refer to those original positions.
// Never filter b.values again or alter the renderer's arrays.
function observations(data){
 const omitted=new Map(), records=new Map()
 if(data.hiddenPoints?.length&&data.pointMenuVerb!=='exclude')return
 for(const h of data.hiddenPoints||[]){
  if(!h||!Number.isInteger(h.idx)||h.idx<0)return
  const key=JSON.stringify([h.cat??'',h.group??''])
  if(!omitted.has(key))omitted.set(key,new Set())
  omitted.get(key).add(h.idx)
 }
 for(const b of data.bars){
  const skip=omitted.get(JSON.stringify([b.x??'',b.group??'']))
  const n=b.n+(skip?.size||0)
  if(skip){
   // Work with the public fields. The original value array is private
   // and its property name changes between renderer bundles.
   if(!b.statsExcludeHidden||b.values?.length!==b.n)return
   for(const i of skip)if(i>=n)return
  }
  const ids=[b.caseIds,b.rowIds].find(a=>Array.isArray(a)&&a.length===n)
  const included=skip?ids?.filter((_,i)=>!skip.has(i)):ids
  const removed=skip&&ids?Array.from(skip,i=>ids[i]):[]
  records.set(b,{ids:included,removed,excluded:skip?.size||0})
 }
 return records
}
window.studioSelection={state,setMarks,findPair,useMark,usePair,observations}
})()
;

(()=>{
'use strict'
const q=(s,e=document)=>e.querySelector(s),all=(s,e=document)=>Array.from(e.querySelectorAll(s))
const el=(type,cl='',txt)=>{const n=document.createElement(type);if(cl)n.className=cl;if(txt!=null)n.textContent=txt;return n}
const btn=(cl,label,fn,title)=>{const b=el('button',cl,label);b.type='button';b.addEventListener('click',e=>{e.stopPropagation();fn(e)});if(title)b.setAttribute('aria-label',title);return b}
const fmt=text=>text.replace(/-/g,'−')
let pane,root,content,focusBox,source,items=[],groups=[],guide=false,lastSelected,method,adjusted,autoOn=true,footer,selectedLink
// Desktop presentation over the existing, structured comparison output.
const methods={welch:'Welch’s t',pairedT:'Paired t',studentT:'Student’s t',mannWhitneyU:'Mann–Whitney U',wilcoxonSignedRank:'Wilcoxon signed-rank'}
const cleanName=value=>String(value||'').replace(/_/g,' ').replace(/^./,x=>x.toUpperCase())
const titleOf=x=>x.title
let lastChart=null
function getItems(p,adjusted){
 const api=q('[data-st-act=cmpplace]',p)?.studio
 const rows=all('tr[data-cmp-apa]',p),set=[]
 if(!api||!rows.length||rows.length!==api.pairs.length)return null
 const allGroups=new Set(api.pairs.flatMap(r=>[r.left.group,r.right.group]).filter(Boolean))
 for(const row of rows){
  const pair=api.pairs[Number(row.dataset.cmpApa)],res=pair?.raw
  if(!res?.ok||pair.left.facet||pair.right.facet||!methods[res.testKind]||!row.dataset.link||!q('input[data-cmp-cb]',row))return null
  const [a,b]=JSON.parse(row.dataset.link)
  if(!a||!b||pair.key!==q('input[data-cmp-cb]',row).dataset.key)return null
  const tk=res.testKind,paired=tk==='pairedT'||tk==='wilcoxonSignedRank',rank=res.testFamily==='rank'
  const within=pair.kind==='sameCat',cross=!within&&a[1]!==b[1]
  const n=row.dataset.cmpN||'',ns=n.split(', '),raw=row.cells[4].textContent.trim(),adj=row.cells[5].textContent.trim()
  if(!n||adjusted&&(!pair.adjApplied||!Number.isFinite(pair.adjP)))return null
  const compact=within&&allGroups.size===2
  const title=within?a[0]+' · '+a[1]+' vs '+b[1]:cross?row.cells[1].textContent:(a[1]?a[1]+' · ':'')+a[0]+' vs '+b[0]
  const label=compact?a[0]:within?title:cross?row.cells[1].textContent:a[0]+' vs '+b[0]
  const section=within?'between':cross?'cross':'within'
  const key=JSON.stringify([section,section==='within'?a[1]:'',tk,res.effectSym])
  const hasCI=Number.isFinite(res.effectCi?.lo)&&Number.isFinite(res.effectCi?.hi)
  const sym=res.effectSym||'Effect'
  const measure=row.cells[6].textContent.trim().replace(/^[^=]+\s*=\s*/,'')
  const test=row.cells[2].textContent.trim()==='pooled t'?'Pooled t':methods[tk]
  set.push({a,b,title,label,compact,section,key,paired,rank,tk,test,sym,n,ns,pair,stat:row.cells[3].textContent.trim(),raw,adj,p:adjusted?adj:raw,
   effect:measure,lo:hasCI?res.effectCi.lo.toFixed(2):'',hi:hasCI?res.effectCi.hi.toFixed(2):'',hasCI,sig:!!q('[data-cmp-sig]',row),row})
 }
 return set
}
function heading(x){
 const chart=PS_SHELL.chart(),rm=chart.module==='rmplotbuilder',roles=chart.roles[chart.module]||{}
 if(x.section==='between')return x.compact?x.a[1]+' vs '+x.b[1]:'Groups within each category'
 if(x.section==='cross')return 'Different groups and categories'
 const variable=rm?'Measures':cleanName(roles.xvar)||'Categories'
 if(x.a[1])return variable+' · '+x.a[1]
 return rm?'Comparisons across measures':variable+' comparisons'
}
function drawSections(max,lead){
 const sets=new Map()
 for(const it of items){
  if(!sets.has(it.key))sets.set(it.key,[])
  sets.get(it.key).push(it)
 }
 const sort=!!q('[data-cmp-sorthdr=p][aria-pressed=true]',pane)
 const value=x=>adjusted?x.pair.adjP:x.pair.raw.res.p
 const sections=Array.from(sets.values())
 if(lead)sections.sort((a,b)=>Number(b[0].section===lead)-Number(a[0].section===lead))
 for(const list of sections){
  if(sort)list.sort((a,b)=>value(a)-value(b))
  section(list,max)
 }
}
function sampleNote(){
 const rm=PS_SHELL.chart().module==='rmplotbuilder'
 const complete=items.some(i=>i.pair.raw.listwise)
 if(rm&&complete)return 'Only cases with all measures enter these comparisons.'
 if(rm&&items.every(i=>i.paired))return 'Each comparison includes cases with both measurements.'
 if(rm)return 'Each comparison uses cases with the required measurements.'
 return 'Sample sizes follow the comparison order.'
}
function effectSymbol(node,sym){
 node.append(sym==='dz'?'d':sym)
 if(sym==='dz')node.append(el('sub','','z'))
}
function resultNote(hit,context){
 const {pane,adjusted,method}=context||chartContext()
 const body=el('div','rp-guide')
 const auto=q('[data-cmp-test]',pane)?.value==='auto'
 const family=q('[data-cmp-corr]',pane).value
 if(!['none','bonferroni','holm','fdrBH'].includes(family)){
  const note=q('[data-cmp-effective]',pane)?.textContent?.trim()
  if(note){body.append(el('p','',note));return body}
 }
 const why=hit.test==='Pooled t'?'This test uses a common estimate of variance for the comparison.':({
  welch:'Pandion treats the groups as independent. Welch’s t test compares their means and allows unequal variances.',
  studentT:'Student’s t test compares the means of two independent groups. It assumes equal population variances.',
  pairedT:'Each case contributes two measurements. The paired t test asks whether the mean of the within-case differences is zero.',
  mannWhitneyU:'Mann–Whitney U compares ranks across independent groups. A difference in ranks can reflect differences in shape or spread as well as location.',
  wilcoxonSignedRank:'Wilcoxon’s signed-rank test ranks the sizes of nonzero paired differences and uses their signs. Its null hypothesis is that the differences are spread symmetrically around zero. With asymmetric differences it can reject even when the median difference is zero.'
 })[hit.tk]
 const first=el('p','')
 if(auto)first.append(el('strong','','Auto · '))
 first.append(why)
 body.append(first)
 if(adjusted){
  const how={
   holm:'Holm adjusts p values step by step to control the chance of at least one false positive in the comparison family.',
   bonferroni:'Bonferroni multiplies each p value by the number of tests in the family and caps the result at 1.',
   fdrBH:'Benjamini–Hochberg targets the expected proportion of false positives among rejected hypotheses.'
  }[family]
  if(how)body.append(el('p','',how))
 }else if((context?all("tr[data-cmp-apa]",pane).length:items.length)>1)body.append(el('p','','These p values are unadjusted for multiple comparisons.'))
 return body
}

const keepVisible=()=>{
 const sel=q('.rp-data[aria-pressed=true]',content)
 if(!sel||content.clientHeight>=content.scrollHeight)return
 const area=content.getBoundingClientRect(),row=sel.getBoundingClientRect()
 if(row.bottom>area.bottom)content.scrollTop+=row.bottom-area.bottom+3
 else if(row.top<area.top+60)content.scrollTop-=area.top+60-row.top
}
// A wrapped summary or a narrower panel can move the selected row
// outside the scrollable table without changing the comparison.
const tableSize=new ResizeObserver(entries=>{
 if(!content?.isConnected||!content.clientHeight)return
 const parent=content.parentElement,dock=focusBox.parentElement
 // When the guide is open, the controls, minimum list and footer can
 // exceed the height budget. Keep the exclusion note below all three.
 const rows=parseFloat(getComputedStyle(content).minHeight)
 const controls=content.getBoundingClientRect().top-parent.getBoundingClientRect().top
 const min=rows?Math.ceil(controls+rows+dock.getBoundingClientRect().height)+'px':''
 // Defer resizing the ancestor until this observer delivery is complete.
 if(parent.style.minHeight!==min)requestAnimationFrame(()=>{
  if(parent.isConnected&&dock===focusBox.parentElement)parent.style.minHeight=min
 })
 if(entries.some(e=>e.target===content))keepVisible()
})
const relay=key=>q('[data-role=st-focus-card] [data-ps-moment-'+key+']',pane)?.click()
const ticked=()=>items.filter(x=>x.cb.checked)
function openRow(x){
 if(!x?.row.isConnected)return
 if(!x.row.hasAttribute('data-link-pinned'))x.row.click()
 select()
}
function setChecked(it,on){
 if(it.cb.checked!==on)it.cb.click()
 it.check.checked=it.cb.checked
}
// Use the native chart annotations and comparison keys.
let format='p',editor=null,notice=null,noticeTimer,drag=null
const lifts=new Map(),adopted=new Set()
const bridge=()=>pane?.isConnected&&q('[data-st-act=cmpplace]',pane)?.studio
const pairsOnChart=()=>bridge()?.data?.annotations?.filter(a=>a.kind==='bracket'&&(a.autoGen||adopted.has(a.id)))||[]
const linkOf=a=>JSON.stringify([[a.anchorLeftCat,a.anchorLeftGroup],[a.anchorRightCat,a.anchorRightGroup]])
const existing=i=>pairsOnChart().find(a=>linkOf(a)===i.row.dataset.link)
const byId=id=>pairsOnChart().find(a=>a.id===id)
const byLink=key=>items.find(x=>x.row.dataset.link===key)
const shape=id=>all('g[data-ann-id]').find(g=>g.dataset.annId===id&&g.getClientRects().length&&q('[data-role=bracket-text]',g))
const allowed=()=>!!(root?.offsetWidth&&bridge()&&pane.closest('.sl-stats'))
function icon(path){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
 svg.innerHTML='<path d="'+path+'" stroke-width="1.85" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>'
 return svg
}
const paths={add:'M3 19v-6h18v6 M12 3v6 M9 6h6',placed:'M3 19v-6h18v6 M9 6l2 2 4-5',copy:'M8 8h12v13H8z M4 16V4h11',up:'M5 13l7-7 7 7 M12 6v13',down:'M5 11l7 7 7-7 M12 18V5',close:'M6 6l12 12M6 18L18 6',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'}
function formats(name,custom=false){
 const select=el('select','rp-format')
 select.setAttribute('aria-label',name)
 for(const [id,label] of [['p','p value'],['asterisks','Asterisks'],['pAndEffect','p + effect size'],['apa','Full APA']])select.append(new Option(label,id))
 if(custom)select.append(new Option('Custom text','custom'))
 select.value=format
 return select
}
function speak(message){
 if(!notice){
  notice=el('div','rp-notice');notice.setAttribute('role','status');document.body.append(notice)
 }
 notice.textContent=message
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.textContent='',2400)
}
function currentFocus(link,selector){
 requestAnimationFrame(()=>{sync()
  const it=byLink(link)
  const target=selector&&q(selector,footer)?.offsetWidth?q(selector,footer):it?.action
  target?.focus({preventScroll:true})
 })
}
function insertPairs(chosen,keyboard=false){
 const api=bridge()
 if(!api||!chosen.length)return
 const add=chosen.filter(x=>!existing(x))
 if(!add.length)return
 const old=pairsOnChart()
 const prior=old.map(a=>({left:{cat:a.anchorLeftCat,group:a.anchorLeftGroup},right:{cat:a.anchorRightCat,group:a.anchorRightGroup},ann:a,prior:a,lift:lifts.get(a.id)||0}))
 const extra=add.map(i=>api.pairs.find(p=>p.key===i.cb.dataset.key))
 if(extra.some(pair=>!pair)){speak('Select the comparison again.');return}
 const allPairs=[...prior,...extra.map(pair=>({...pair,studioFormat:format}))]
 const key=add[0].row.dataset.link
 if(chosen.length===1)openRow(chosen[0])
 const retained=api.data.annotations.slice()
 // Reflow labels customized in this session with the other brackets.
 // The native layout removes autoGen entries itself. A custom label has
 // become a manual annotation, so carry that one through exactly once.
 api.data.annotations=retained.filter(a=>!adopted.has(a.id))
 const placed=api.layout(allPairs,api.scope)
 if(placed!==allPairs.length){
  api.data.annotations=retained;api.commit();speak('Placement unavailable. Check the chart points.');return
 }
 api.render()
 speak(add.length===1?'Bracket added. Click it on the chart to edit.':add.length+' brackets added. Click a bracket to edit.')
 if(keyboard)currentFocus(key,chosen.length>1?'.rp-uncheck':null)
}
function removePairs(list,keyboard=false){
 const api=bridge()
 if(!list.length||!api)return
 const key=linkOf(list[0]),ids=new Set(list.map(a=>a.id))
 closeEditor(false)
 for(const id of ids){lifts.delete(id);adopted.delete(id)}
 const clear=q('[data-st-act=cmpclear]',pane)
 if(clear&&list.every(a=>a.autoGen)&&api.data.annotations.every(a=>!a.autoGen||ids.has(a.id))){
   clear.click()
 }else{
  api.data.annotations=api.data.annotations.filter(a=>!ids.has(a.id))
  api.commit();api.render()
 }
 speak(list.length===1?'Bracket removed.':list.length+' brackets removed.')
 if(keyboard)currentFocus(key)
}
function updateAction(it){
 const was=existing(it),next=was?'placed':'add'
 if(it.action.dataset.status===next)return
 const label=(was?'Edit bracket for ':'Add bracket for ')+titleOf(it)
 it.action.replaceChildren(icon(paths[next]));it.action.dataset.status=next
 it.action.setAttribute('aria-label',label);it.action.title=label
}
function makeAction(it){
 it.action=btn('rp-bracket','',e=>{
  const ann=existing(it)
  if(ann)showEditor(ann.id,e.detail===0)
  else insertPairs([it],e.detail===0)
 })
 updateAction(it)
 return it.action
}
function refresh(){
 const batch=ticked(),count=batch.length
 for(const {list,allBox} of groups){
  const k=list.filter(x=>x.cb.checked).length
  allBox.checked=k===list.length;allBox.indeterminate=k>0&&k<list.length
 }
 const clear=q('.rp-uncheck',footer),keep=q('.rp-keep',footer),bulk=q('.rp-bulk',footer)
 const missing=batch.filter(x=>!existing(x)).length
 const n=missing||count
 footer.classList.toggle('rp-active',!!count)
 if(count&&focusBox.previousElementSibling!==footer)focusBox.before(footer)
 if(!count&&focusBox.nextElementSibling!==footer)focusBox.after(footer)
 const name=count===1?titleOf(batch[0]):''
 clear.textContent=name||'Clear all'
 clear.title=name?'Uncheck '+name:'Uncheck all comparisons'
 clear.setAttribute('aria-label',clear.title)
 keep.disabled=!(count||lastSelected)
 keep.textContent=count?'Keep '+count+' checked '+(count===1?'row':'rows'):'Keep in Notebook'
 keep.title=count?'Keep '+(name||'the checked comparisons together')+' in Notebook':'Keep this result and chart in Notebook'
 footer.setAttribute('role','group')
 footer.setAttribute('aria-label',count?'Actions for checked comparisons':'Table and pinned comparison')
 const verb=missing?'Place ':'Remove '
 bulk.textContent=verb+n+(n===1?' bracket':' brackets')
 bulk.classList.toggle('rp-remove',!missing)
 bulk.title=missing?'Place brackets for checked rows that have none':'Remove brackets for checked rows'
 q('.rp-label',footer).hidden=!missing
 for(const x of items)updateAction(x)
}
function bindActions(p){
 const native=q('[data-st-act=cmpcopy]',p).parentElement
 native.classList.add('rp-native')
 footer=el('div','rp-footer')
 const reset=btn('rp-uncheck','',e=>{
  const first=ticked()[0]
  items.forEach(i=>setChecked(i,false));refresh()
  if(!e.detail)first?.check.focus({preventScroll:true})
 },'Uncheck all comparisons')
 reset.title='Uncheck all comparisons'
 const keep=btn('rp-keep','',()=>{
  if(ticked().length)q('[data-ps-moment-keep-ticked]',native)?.click()
  else relay('keep')
 })
 const label=el('label','rp-label','Label')
 const styles=formats('Label for new brackets')
 styles.addEventListener('change',()=>{format=styles.value})
 label.append(styles)
 const place=btn('rp-bulk','',e=>{
  const rows=ticked()
  if(rows.every(x=>existing(x)))removePairs(rows.map(existing),!e.detail)
  else insertPairs(rows,!e.detail)
 })
 const key=el('span','rp-legend',pairsOnChart().length?'Click a bracket to edit or drag to move.':'Hover or focus a row to add a bracket.')
 const copy=btn('rp-table','Copy table',()=>q('[data-st-act=cmpcopy]',native).click())
 copy.prepend(icon(paths.copy))
 footer.append(key,reset,copy,keep,label,place)
 native.before(footer)
}

function closeEditor(restore=true){
 if(!editor)return
 const {id,node,key}=editor
 editor=null
 node.remove()
 shape(id)?.classList.remove('rp-editing')
 if(restore)byLink(key)?.action?.focus({preventScroll:true})
}
function positionEditor(){
 if(!editor)return
 const {id,node}=editor,g=shape(id)
 if(!g||!allowed()){closeEditor(false);return}
 const r=g.getBoundingClientRect(),box=node.getBoundingClientRect()
 const center=r.left+r.width/2
 const x=Math.min(innerWidth-box.width-12,Math.max(12,center-box.width/2))
 const above=r.top-10-box.height
 const top=above>98?above:Math.min(innerHeight-box.height-12,r.bottom+9)
 node.style.left=x+'px';node.style.top=Math.max(8,top)+'px'
 node.style.setProperty('--tip',Math.max(18,Math.min(box.width-18,center-x))+'px')
 node.classList.toggle('rp-below',above<=98)
 g.classList.add('rp-editing')
}
function move(id,delta){
 const a=byId(id)
 if(!a)return
 const change=Math.max(21-a.y,Math.min(delta,a.yRel-9))
 if(!Number.isFinite(change)||change===0)return
 a.y+=change;a.yRel-=change
 lifts.set(id,(lifts.get(id)||0)-change)
 bridge().commit()
 positionEditor()
}
function showEditor(id,keyboard=false){
 const a=byId(id)
 if(!a||!shape(id))return
 closeEditor(false)
 const key=linkOf(a),it=byLink(key)
 if(it)openRow(it)
 const node=el('div','rp-editor'),head=el('div','rp-ehead'),form=el('div','rp-form'),foot=el('div','rp-efoot')
 editor={node,id,key}
 node.setAttribute('role','dialog');node.setAttribute('aria-label','Edit bracket')
 const x=btn('rp-icon','',()=>closeEditor(),'Close bracket editor')
 x.append(icon(paths.close))
 const title=it?titleOf(it):a.anchorLeftGroup+' '+a.anchorLeftCat+' vs '+a.anchorRightGroup+' '+a.anchorRightCat
 head.append(el('strong','',title),x)
 const fmt=formats('Bracket label',true)
 fmt.value=a.autoPValue?a.autoPFormat:'custom'
 const label=el('label','','Label');label.append(fmt)
 const more=el('div','rp-custom'),text=el('input')
 text.type='text';text.maxLength=80;text.setAttribute('aria-label','Custom bracket text')
 text.value=q('[data-role=bracket-text]',shape(id))?.textContent||''
 more.append(text,el('small','','Custom text stays fixed when the data change.'))
 const up=btn('rp-icon','',()=>move(id,-6),'Move bracket up')
 const down=btn('rp-icon','',()=>move(id,6),'Move bracket down')
 up.title='Move up';down.title='Move down'
 up.append(icon(paths.up));down.append(icon(paths.down))
 const position=el('div','rp-position');position.append(el('span','','Height'),up,down)
 form.append(label,position)
 const done=btn('rp-done','',()=>{
  const item=byId(id)
  if(!item)return closeEditor()
  if(fmt.value==='custom'&&text.value.trim()&&(item.autoPValue||text.value.trim()!==item.text)){
   item.text=text.value.trim();item.autoPValue=false;item.autoGen=false;adopted.add(id)
   bridge().commit()
  }
  closeEditor()
 })
 const remove=btn('rp-delete','Remove',e=>removePairs([byId(id)].filter(Boolean),!e.detail))
 remove.prepend(icon(paths.trash));foot.append(remove,done)
 const mode=()=>{
  const manual=fmt.value==='custom'
  more.hidden=!manual
  done.disabled=manual&&!text.value.trim()
  done.textContent=manual?'Apply text':'Done'
 }
 mode()
 fmt.addEventListener('change',()=>{
  const item=byId(id)
  if(!item)return closeEditor()
  mode()
  if(fmt.value==='custom'){text.focus();text.select()}
  else{
   item.autoPFormat=fmt.value;item.autoPValue=true;item.autoGen=true;adopted.delete(id)
   bridge().commit()
   text.value=q('[data-role=bracket-text]',shape(id))?.textContent||''
  }
  positionEditor()
 })
 text.addEventListener('input',mode)
 text.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();done.click()}})
 node.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();closeEditor()}
  if(e.key==='Tab'){
   const focusable=all('button:not(:disabled),select,input',node).filter(x=>x.offsetWidth)
   if(e.shiftKey&&e.target===focusable[0]){e.preventDefault();focusable.at(-1).focus()}
   else if(!e.shiftKey&&e.target===focusable.at(-1)){e.preventDefault();focusable[0].focus()}
  }
 })
 node.append(head,form,more,foot);document.body.append(node);positionEditor()
 if(keyboard)fmt.focus({preventScroll:true})
}
function bracketHit(target,ev){
 if(!allowed()||!target?.closest)return
 const hit=target.closest('g[data-ann-id]')
 if(hit&&byId(hit.dataset.annId)&&q('[data-role=bracket-text]',hit))return hit
 // Include whitespace between the italic p and its number, even when
 // the browser reports the surrounding SVG as the pointer target.
 const svg=target.closest('svg[data-role=gb2-chart-svg]')
 if(!svg||!ev)return
 for(const label of all('[data-role=bracket-text]',svg)){
  const box=label.getBoundingClientRect(),g=label.closest('g[data-ann-id]')
  if(g&&byId(g.dataset.annId)&&ev.clientX>=box.left-3&&ev.clientX<=box.right+3&&ev.clientY>=box.top-2&&ev.clientY<=box.bottom+1)return g
 }
}
// While comparing, keep the chart editor beside its mark. Other annotation
// types and other workspaces retain the standard inspector.
window.addEventListener('pointerdown',e=>{
 if(editor?.node.contains(e.target))return
 if(editor)closeEditor(false)
 const group=bracketHit(e.target,e)
 if(!group||e.button!==0)return
 e.stopImmediatePropagation();e.preventDefault()
 const id=group.dataset.annId
 drag={group,id,y:e.clientY,scale:group.getScreenCTM()?.d||1,prior:group.getAttribute('transform'),dy:0}
},true)
window.addEventListener('pointermove',e=>{
 if(!drag)return
 const {group,id,y,scale}=drag,a=byId(id)
 if(!a||!group.isConnected){drag=null;return}
 e.stopImmediatePropagation()
 if(Math.abs(y-e.clientY)<3&&!drag.dy)return
 drag.dy=Math.min(a.yRel-9,Math.max(21-a.y,(e.clientY-y)/scale))
 group.setAttribute('transform',(drag.prior||'')+' translate(0 '+drag.dy+')')
},true)
function release(e){
 if(!drag)return
 const {id,group,dy,prior}=drag
 drag=null
 if(prior)group.setAttribute('transform',prior)
 else group.removeAttribute('transform')
 if(e.type!=='pointerup'||!allowed())return
 e.stopImmediatePropagation();e.preventDefault()
 if(dy)move(id,dy)
 else showEditor(id)
}
for(const kind of ['pointerup','pointercancel','blur'])window.addEventListener(kind,release,kind!=='blur')
for(const kind of ['mousedown','click','dblclick'])window.addEventListener(kind,e=>{
 const group=bracketHit(e.target,e);if(!group)return
 e.stopImmediatePropagation();e.preventDefault()
 if(kind==='click'&&e.detail===0)showEditor(group.dataset.annId,true)
},true)
window.addEventListener('keydown',e=>{
 if(!editor)return
 if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();closeEditor()}
 else if(e.target===document.body&&e.key==='Tab'){
  e.preventDefault();q('select',editor.node).focus()
 }
},true)
window.addEventListener('resize',positionEditor)
document.addEventListener('scroll',positionEditor,true)

function makeBox(label,fn){
 const wrap=el('label','rp-check'),box=el('input')
 box.type='checkbox';box.setAttribute('aria-label',label);wrap.title=label
 box.addEventListener('change',()=>{fn(box.checked);refresh()})
 wrap.append(box)
 return {wrap,box}
}
function section(list,max){
 const first=list[0],{paired,rank,section:kind,sym}=first
 const sect=el('section','rp-block rp-'+kind+(rank?' rp-rank':''))
 const name=heading(first)
 const h=el('div','rp-group')
 h.append(el('h3','',name),el('span','rp-type',first.test))
 sect.append(h)
 function appendRow(it){
  const head=!it
  const row=el('div',head?'rp-head':'rp-row')
  const b=head?el('div','rp-cols'):btn('rp-data','',e=>{e.currentTarget.focus({preventScroll:true});openRow(it)})
  const {wrap,box}=makeBox(head?'Check all comparisons in '+name:'Check '+titleOf(it),on=>{
   if(head)list.forEach(x=>setChecked(x,on))
   else setChecked(it,on)
  })
  if(head)groups.push({list,allBox:box})
  else{
   b.setAttribute('aria-description','Enter pins or unpins this comparison. Space toggles its checkbox. Escape clears the pin.')
   it.button=b;b.dataset.source=it.row.dataset.link;it.check=box;it.cb=q('input[data-cmp-cb]',it.row);box.checked=it.cb.checked
   b.setAttribute('aria-pressed','false')
   b.setAttribute('aria-label',[titleOf(it),it.n,it.stat,it.sym,it.effect,it.hasCI?'95% confidence interval '+it.lo+' to '+it.hi:'','raw p '+it.raw,adjusted?method+' adjusted p '+it.p:''].filter(Boolean).join(', '))
   b.addEventListener('mouseenter',()=>it.row.dispatchEvent(new MouseEvent('mouseenter')))
   b.addEventListener('mouseleave',()=>it.row.dispatchEvent(new MouseEvent('mouseleave')))
   b.addEventListener('keydown',e=>{
    const key=e.key
    if(key===' '){e.preventDefault();box.click();return}
    if(!['ArrowUp','ArrowDown','Home','End'].includes(key))return
    e.preventDefault()
    const i=items.indexOf(it),next=items[key==='Home'?0:key==='End'?items.length-1:i+(key==='ArrowUp'?-1:1)]
    if(next){next.button.focus({preventScroll:true});openRow(next);if(content.scrollHeight>content.clientHeight)keepVisible();else next.button.scrollIntoView({block:'nearest'})}
   })
  }
  const label=head?(first.compact?(PS_SHELL.chart().module==='rmplotbuilder'?'Measure':'Category'):'Comparison'):it.label
  const id=el('span','rp-contrast',label)
  if(!head)id.title=titleOf(it)
  const samples=el('span','rp-n',head?(paired?'Pairs':'n₁ / n₂'):(paired?it.n.split(' ')[0]:it.ns.join(' / ')))
  if(!head)samples.title=it.row.dataset.cmpNlong||it.n
  const stat=el('span','rp-stat',head?(rank?'Statistic':'t (df)'):fmt(it.stat.replace(/^t\(([^)]+)\) = (.+)$/,'$2 ($1)')))
  const eff=el('span','rp-est',head?'':fmt(it.effect))
  if(head)effectSymbol(eff,sym)
  const ci=el('span','rp-ci',head?'95% CI':!it.hasCI?'—':'['+fmt(it.lo)+', '+fmt(it.hi)+']')
  const plot=el('span','rp-plot')
  plot.setAttribute('aria-hidden','true')
  if(head)plot.append(el('span','','−'+max),el('span','','0'),el('span','','+'+max))
  else if(it.hasCI&&Number.isFinite(it.pair.raw.effect)){
   const range=el('i','rp-range'),dot=el('i','rp-dot')
   const pos=v=>50+50*Number(v)/max
   const interval=it.pair.raw.effectCi
   range.style.left=pos(interval.lo)+'%';range.style.width=(pos(interval.hi)-pos(interval.lo))+'%'
   dot.style.left=pos(it.pair.raw.effect)+'%';plot.append(range,dot)
   plot.title='Effect '+fmt(it.effect)+' · 95% CI '+ci.textContent
  }
  const pval=el('span','rp-p'+(it?.sig?' rp-under':''),head?(adjusted?'Adj. p':'p'):it.p)
  b.append(id,samples,stat,eff,ci,plot)
  if(adjusted)b.append(el('span','rp-raw',head?'Raw p':it.raw))
  b.append(pval);row.append(wrap,b,head?el('span','rp-slot'):makeAction(it))
  sect.append(row)
 }
 appendRow(null);list.forEach(appendRow);content.append(sect)
}
// Keep the selected result readable on its own. Use the same formatted
// values and full-precision decision as the pinned row, including adjustments.
// Present the same tests, numerical decisions and teaching text as Compare pairs.
window.notebookPairs=function(p){
 const corr=q('[data-cmp-corr]',p),alpha=q('[data-cmp-alpha]',p)
 if(!corr||!alpha)return
 const ctx={pane:p,adjusted:corr.value!=='none',method:corr.selectedOptions[0].textContent}
 const rows=getItems(p,ctx.adjusted)
 if(!rows?.length)return
 const heading=it=>it.compact?it.a[1]+' vs '+it.b[1]:it.section==='within'?it.a[1]:''
 const grouped=new Map()
 for(const it of rows){
  if(!grouped.has(it.key))grouped.set(it.key,[])
  grouped.get(it.key).push(it)
 }
 const choices=[...grouped.values()].flat().map(it=>{
  const [stats]=resultSummary(it,ctx)
  const note=resultNote(it,ctx)
  return {targets:[it.a,it.b],head:heading(it)||(it.section==='cross'?'Different groups and categories':it.section==='between'?'Groups within each category':''),name:it.label,title:it.title,stat:fmt(it.stat),
    test:it.test,n:it.paired?it.n:it.ns.join(' / '),sym:it.sym,effect:fmt(it.effect),p:it.p,raw:it.raw,sig:it.sig,
    ci:it.hasCI?'['+fmt(it.lo)+', '+fmt(it.hi)+']':'—',
    lines:Array.from(stats.children,t=>t.textContent),why:Array.from(note.children,t=>t.textContent)}
 })
 return {choices,adjusted:ctx.adjusted,method:ctx.method,alpha:alpha.selectedOptions[0].textContent}
}

function chartContext(){return {pane,adjusted,method}}
function resultSummary(hit,context){
 const {pane,adjusted,method}=context||chartContext()
 const summary=el('div','trim-result')
 const {stat,raw,p,paired,n,ns,effect,hasCI,lo,hi}=hit
 const test=hit.rank?'':hit.test.replace(/t$/,'')
 const pText=value=>'p '+(/^[<>≤≥]/.test(value)?value:'= '+value)
 const family=q('[data-cmp-corr]',pane).value
 const alpha=q('[data-cmp-alpha]',pane).selectedOptions[0].textContent.trim()
 const label={bonferroni:'Bonferroni-adjusted',holm:'Holm-adjusted',fdrBH:'BH-adjusted'}[family]||'Adjusted'
 summary.append(el('span','trim-stat',test+fmt(stat)))
 if(effect&&effect!=='—'){
  const size=el('span','trim-effect')
  effectSymbol(size,hit.sym)
  size.append(' = '+fmt(effect))
  if(hasCI)size.append(', 95% CI ['+fmt(lo)+', '+fmt(hi)+']')
  summary.append(size)
 }
 const probability=el('span','trim-p',(adjusted?label+' ':'')+pText(p))
 if(adjusted)probability.title=method
 summary.append(probability)
 if(p&&p!=='—'&&alpha){
  summary.append(el('span','trim-decision',(hit.sig?'Significant':'Not significant')+' at α = '+alpha))
 }
 // Smaller panels also need the fields that disappear from the table.
 const extra=el('div','trim-hidden-fields')
 extra.append(el('span','trim-n',paired?n:'n = '+ns.join(' / ')))
 if(adjusted)extra.append(el('span','trim-raw','Raw '+pText(raw)))
 return [summary,extra]
}
function select(){
 const hit=items.find(x=>x.row.hasAttribute('data-link-pinned'))
 if(lastSelected===hit)return
 lastSelected=hit
 if(hit){
  selectedLink=hit.row.dataset.link
  window.studioSelection.usePair(PS_SHELL.chart(),hit)
 }
 for(const x of items)x.button.setAttribute('aria-pressed',String(hit===x))
 refresh()
 focusBox.replaceChildren()
 if(!hit){focusBox.append(el('div','rp-empty','Click a row to pin a comparison.'));return}
 const head=el('div','rp-fhead')
 const explain=btn('rp-why','Why this test?',()=>{
   guide=!guide;lastSelected=null;select();q('.rp-why',focusBox)?.focus({preventScroll:true})
   // On short or reduced panels reveal just the newly opened text.
   // Leave chart position and table scroll untouched.
   const box=focusBox
   if(guide)requestAnimationFrame(()=>{
     const panel=q('#ps-settings-panel')
     if(!panel||!guide||!box.isConnected||box!==focusBox)return
     const bounds=box.getBoundingClientRect(),view=panel.getBoundingClientRect()
     const top=q('#cv-tools')?.getBoundingClientRect().bottom||view.top
     const delta=Math.min(bounds.bottom-view.bottom+9,bounds.top-top-4)
     if(delta>0)panel.scrollTop+=Math.ceil(delta)
   })
 })
 explain.setAttribute('aria-expanded',String(guide))
 const copy=btn('rp-copy','Copy pinned with chart',()=>relay('copy'))
 copy.title='Copy pinned with chart · '+titleOf(hit)
 copy.setAttribute('aria-label',copy.title)
 head.append(el('h2','',titleOf(hit)),explain,copy)
 focusBox.append(head,...resultSummary(hit))
 if(hit.row.dataset.cmpNlong?.includes(';')){
  const info=hit.row.dataset.cmpNlong.split('; ').slice(1).map(t=>{
   const missing=t.match(/^(\d+) subjects? measured at only one/)
   if(missing)return missing[1]+(missing[1]==='1'?' case had':' cases had')+' an included value at only one of these two occasions'
   return t.slice(0,1).toUpperCase()+t.slice(1)
  }).join('. ')
  focusBox.append(el('div','rp-pairing',info+'.'))
 }
 if(guide){focusBox.append(resultNote(hit));requestAnimationFrame(keepVisible)}
}
let savedY=0,tableY=0,previousScope,previousSort
function build(p,set){
 if(root)root.remove()
 items=set;pane=p;lastSelected=null;groups=[]
 p.classList.add('rp-one')
 const band=q('[data-cmp-band]',p),parent=band.parentElement
 const scope=q('[data-cmp-scope]',p),corr=q('[data-cmp-corr]',p),test=q('[data-cmp-test]',p)
 corr.parentElement.firstElementChild.textContent='Adjustment'
 if(scope){
  const chart=PS_SHELL.chart(),rm=chart.module==='rmplotbuilder',roles=chart.roles[chart.module]||{}
  const group=cleanName(rm?roles.betweenVar:roles.groupVar)||'Groups'
  const category=rm?'Occasion':cleanName(roles.xvar)||'Categories'
  for(const opt of scope.options){
   if(opt.value==='both')opt.textContent='Both directions'
   if(opt.value==='withinX')opt.textContent=group
   if(opt.value==='withinG')opt.textContent=category
  }
  const dir={withinX:group+' within each '+category,withinG:category+' within each '+group}
  scope.title=dir[scope.value]||dir.withinX+' · '+dir.withinG
 }
 if(test?.options.length===1)test.parentElement.classList.add('rp-auto')
 else if(test?.options[0].value==='auto')test.options[0].textContent='Auto'
 if(!q('.rp-order',band)&&(!scope||test?.options.length===1)){
  const label=el('span','rp-order'),order=el('select')
  order.setAttribute('aria-label','Order within each group')
  order.append(new Option('Chart order','chart'),new Option('Smallest p first','p'))
  order.value=q('[data-cmp-sorthdr][aria-pressed=true]',p)?.dataset.cmpSorthdr||'chart'
  order.addEventListener('change',()=>q('[data-cmp-sorthdr='+order.value+']',p)?.click())
  label.append(el('span','','Order'),order);band.append(label)
 }
 root=el('div','rp-root')
 root.append(el('span','rp-note'+(PS_SHELL.chart().module==='plotbuilder'?' trim-sizes':''),sampleNote()))
 const rankOnly=set.every(i=>i.rank)
 root.append(el('span','rp-key',rankOnly?'Rank-based effects':'Dot = effect · Line = 95% CI'))
 const extra=all('[data-st-note]:not([data-cmp-effective])',p).filter(el=>!/^Each paired comparison uses|^With a correction on, every row/.test(el.textContent.trim()))
 const alert=extra.length||set.some(x=>x.rank||x.test==='Pooled t')||!['none','bonferroni','holm','fdrBH'].includes(corr.value)
 if(alert){
  const detail=el('details','rp-context')
  detail.append(el('summary','',extra.length?'Method and sample notes':'Method details'))
  for(const n of extra)detail.append(el('p','',n.textContent))
  if(extra.length)root.lastElementChild.replaceWith(detail)
 }
 content=el('div','rp-content'+(adjusted?' rp-adjusted':''))
 content.setAttribute('role','region');content.setAttribute('aria-label','Pairwise comparisons')
 content.addEventListener('scroll',e=>{if(e.target===content&&content.offsetWidth)tableY=content.scrollTop})
 const at=q('[data-st-tablecard]',p)
 parent.insertBefore(root,at);parent.insertBefore(content,at)
 const extent=items.reduce((max,x)=>x.hasCI?Math.max(max,Math.abs(x.pair.raw.effectCi.lo),Math.abs(x.pair.raw.effectCi.hi)):max,.5)
 const selection=window.studioSelection.state(PS_SHELL.chart())
 const lead=selection.pairLead,follow=selection.followEffect&&selection.section!=='desc'&&!selection.cleared
 selection.followEffect=false
 drawSections(Math.ceil(extent*2)/2,lead)
 if(scope&&follow&&!items.some(i=>i.section===lead)){
  const target=lead==='within'?'withinG':'withinX'
  const option=Array.from(scope.options).find(o=>o.value===target)
  const message=option&&scope.value!=='both'&&scope.value!=='all'&&scope.value!==target
   ?'To follow this main effect, choose '+option.textContent+' under Compare.'
   :'No comparisons for this main effect are available with these settings.'
  const hint=el('div','rp-direction',message)
  hint.setAttribute('role','status')
  root.prepend(hint)
 }
 if(scope&&groups.length>1&&scope.value==='both'){
  scope.selectedOptions[0].textContent='Both · '+groups.length+' tables'
 }
 items=[...groups].flatMap(g=>g.list)
 if(groups.length>=3&&items.length>=9)content.classList.add('rp-many')
 const dock=el('div','rp-bottom')
 focusBox=el('div','rp-focus');focusBox.setAttribute('aria-live','polite');focusBox.setAttribute('aria-atomic','true')
 bindActions(p)
 footer.before(dock);dock.append(focusBox,footer)
 tableSize.disconnect()
 for(const node of [band,root,content,dock])tableSize.observe(node)
 let pin=window.studioSelection.findPair(PS_SHELL.chart(),items)
 if(follow&&items[0]?.section===lead&&pin?.section!==lead)pin=items[0]
 const request=pin&&pin.row.dataset.link!==selectedLink
 if(pin&&!pin.row.hasAttribute('data-link-pinned'))pin.row.click()
 if(!window.studioSelection.state(PS_SHELL.chart()).cleared&&!items.some(x=>x.row.hasAttribute('data-link-pinned')))(pin||items[0]).row.click()
 select()
 const nextSort=q('[data-cmp-sorthdr][aria-pressed=true]',p)?.dataset.cmpSorthdr
 const newOrder=follow||previousSort!==nextSort||previousScope!==scope?.value
 if(newOrder)tableY=0
 previousScope=scope?.value;previousSort=nextSort
 // Studio finishes sizing its panel after the native inspector redraw.
 // Reapply the original offset after layout, including the last nine pixels
 // that the provisional, slightly taller list can otherwise clip.
 const list=content,y=tableY
 const restore=()=>{
  if(!list.isConnected||list!==content)return
  list.scrollTop=y
  if(newOrder||request)keepVisible()
  tableY=list.scrollTop
 }
 restore()
 requestAnimationFrame(()=>requestAnimationFrame(restore))
 q('#ps-settings-panel').scrollTop=savedY
}
document.addEventListener('scroll',e=>{
 if(e.target.id==='ps-settings-panel'&&root?.offsetWidth)savedY=e.target.scrollTop
},true)
function sync(){
 if(editor&&!allowed()){
  const expected=editor
  setTimeout(()=>{if(editor===expected)positionEditor()},160)
 }
 const p=q('#ps-engine-dock-slot [data-st-pane=pairs]')
 const chart=window.PS_SHELL?.chart()
 if(!p||!p.getClientRects().length||!q('[data-cmp-band]',p)||!['rmplotbuilder','plotbuilder'].includes(chart?.module))return
 if(lastChart!==chart){
  lastChart=chart;selectedLink=undefined;tableY=savedY=0;guide=false;previousScope=previousSort=undefined
 }
 const table=q('[data-st-tablecard] table',p)
 if(!table||!q('[data-st-act=cmpplace]',p)?.studio)return
 if(source!==table||!root?.isConnected){
  const corr=q('[data-cmp-corr]',p),level=q('[data-cmp-alpha]',p)
  if(!corr||!level)return
  method=corr.selectedOptions[0].textContent;adjusted=corr.value!=='none'
  const set=getItems(p,adjusted)
  if(!set?.length){if(p.classList.contains('rp-one'))p.classList.remove('rp-one');root?.remove();content?.remove();return}
  content?.remove()
  build(p,set);source=table;if(editor&&allowed())positionEditor()
 }else{select();for(const it of items)updateAction(it)}
}
let ticket=0
const observe=()=>{if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;sync()})}
function start(){
 const slot=q('#ps-engine-dock-slot')
 new MutationObserver(observe).observe(slot,{subtree:true,childList:true,attributes:true,attributeFilter:['data-link-pinned','class']})
 observe()
 const until=Date.now()+6500
 let opened=false,widened=false
 function reveal(){
  if(!autoOn||Date.now()>until||window.NR)return
  const sample=window.PS_SHELL?.chart()
  if(!q('#ps-welcome')?.offsetWidth&&document.body.classList.contains('pd-desktop')&&['rmplotbuilder','plotbuilder'].includes(sample?.module)&&PS_SHELL.workspace()==='chart'){
   const guide=q('#pd-info')
   if(guide&&!guide.disabled&&guide.offsetWidth){guide.click();return}
  }
  setTimeout(reveal,95)
 }
 document.addEventListener('pointerdown',()=>autoOn=false,{once:true})
 document.addEventListener('keydown',()=>autoOn=false,{once:true})
 setTimeout(reveal,105)
}
// Keep Statistics open when switching between the two comparison charts.
let switchSerial=0
for(const event of ['pointerdown','keydown'])window.addEventListener(event,()=>switchSerial++,true)
window.addEventListener('rpSwitchChart',e=>{
 const serial=++switchSerial,deadline=Date.now()+1300,{id,wide}=e.detail
 let nextOpen=0
 const follow=()=>{
  const chart=window.PS_SHELL?.chart()
  if(serial!==switchSerial||Date.now()>deadline||chart?.id!==id)return
  const st=q('#pd-stats'),expand=q('#pd-wide')
  if(!q('#ps-inspector-chart.sl-stats')){
   if(Date.now()>=nextOpen&&st?.offsetWidth&&!st.disabled){nextOpen=Date.now()+350;st.click()}
  }else if(wide&&!q('.ps-app-body.pd-wide')&&expand?.offsetWidth)expand.click()
  setTimeout(follow,80)
 }
 setTimeout(follow,185)
})
window.addEventListener('load',start,{once:true})
})()
;(()=>{
'use strict'
const $=(s,e=document)=>e?.querySelector(s), many=(s,e=document)=>Array.from(e?.querySelectorAll(s)||[])
const div=(c='',s,tag='div')=>{const d=document.createElement(tag);d.className=c;if(s!=null)d.textContent=s;return d}
const span=(s,c='')=>div(c,s,'span'), box=(c,...children)=>{const d=div(c);d.append(...children);return d}
const label=s=>String(s||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())
const number=s=>String(s).replace(/^-/,'−'), uniq=a=>[...new Set(a)], txt=e=>e?.textContent.trim()||''
const pword=p=>'p '+(/^[<>]/.test(p)?'':'= ')+p
function button(text,fn,cl='ls-link',aria){
 const b=div(cl,text,'button');b.type='button'
 b.onclick=e=>{e.stopPropagation();if(b.matches('.ls-effect,.ls-row'))b.focus({preventScroll:true});fn(e)}
 if(aria)b.setAttribute('aria-label',aria)
 return b
}
function control(name,list,value,onChange){
 const s=div('ls-choice',null,'select')
 s.setAttribute('aria-label',name)
 for(const [key,t] of list)s.add(new Option(t,key,false,key===value))
 s.onchange=()=>onChange(s.value)
 return s
}
function fold(text,...lines){
 const d=div('ls-detail',null,'details')
 d.append(div('',text,'summary'))
 d.addEventListener("click",event=>event.stopPropagation())
 for(const line of lines.filter(Boolean))d.append(typeof line==='string'?div('',line,'p'):line)
 return d
}
function arrows(list){
 list.forEach((b,i)=>b.addEventListener('keydown',e=>{
   let n=({ArrowUp:i-1,ArrowDown:i+1,Home:0,End:list.length-1})[e.key]
   if(n==null)return
   e.preventDefault()
   if(!list[n])return
   list[n].focus({preventScroll:true});list[n].click()
   list[n].scrollIntoView({block:'nearest',inline:'nearest'})
 }))
}
const states=new WeakMap()
let active=null,scheduled=false
const markKey=(id)=>JSON.stringify(id)
function getModel(host,chart){
 let table=$('[data-st-pane=desc] table',host)
 if(!table)return
 let scope=table
 while(scope&&!scope.studioStats)scope=scope.parentElement
 const api=scope?.studioStats
 if(!api||api.faceted||api.rows.length===0||!['cg','rm'].includes(api.kind)||!['bar','line','dot','box','violin','raincloud'].includes(api.data.graphType))return
 const descRows=many('tr[data-link]',table),rm=api.kind==='rm'
 if(descRows.length!==api.rows.length||descRows.some(row=>row.cells.length!==9))return
 const cells=descRows.map((row,i)=>{
  const id=JSON.parse(row.dataset.link)[0],v=api.rows[i],key=markKey(id)
  if(v.bar.x!==id[0]||String(v.bar.group??'')!==id[1])return null
  const [name,n,mean,median,mode,sd,se,lo,hi]=Array.from(row.cells,txt)
  let color
  for(const node of api.targets(...id)){
   const m=$('[data-role="line-marker"]',node)||node
   const fill=m.getAttribute('fill')
   if(fill&&CSS.supports('color',fill)&&!['none','transparent'].includes(fill)){color=fill;break}
  }
  const ci=lo==='—'||hi==='—'?'—':'['+number(lo)+', '+number(hi)+']'
  return {id,key,cat:id[0],group:id[1],i,row,v,name,n,mean:number(mean),median:number(median),mode:number(mode),sd,se,ci,color:color||'#2d5c94'}
 })
 if(cells.some(r=>!r||r.v.hidden||!Number.isFinite(r.v.mean)))return
 const byKey=new Map(cells.map(x=>[x.key,x]))
 const cats=uniq(cells.map(r=>r.cat)),groups=uniq(cells.map(r=>r.group))
 const grouped=!!api.data.hasGroups,roles=chart.roles[chart.module]||{}
 const x=rm?'Measure':label(roles.xvar)||'Category',g=label(rm?roles.betweenVar:roles.groupVar)||'Group'
 const y=rm?'Measure':label(roles.yvar)||'Outcome'
 const omni=$('[data-st-pane=omnibus]',scope)
 const sym=txt(many('th',omni)[4]), effects=many('tr',omni).filter(r=>r.cells.length===5&&r.cells[0].tagName==='TD').map((row,i)=>{
  const [term,F,df,p,size]=Array.from(row.cells,txt)
  const kind=$('[data-stterm]',row)?.dataset.stterm
  const interaction=kind==='interactionEffect',welch=kind==='welchF'
  const group=grouped&&!interaction&&i===(rm?0:1)
  const name=interaction?(rm?'Occasion':x)+' × '+g:welch?'Welch’s F':group?g:rm?'Occasion':x
  return {i,row,kind,name,term,F,df,p,size:number(size),sig:!!$('[data-cmp-sig]',row),interaction,welch,group}
 })
 const pairs=$('[data-st-pane=pairs]',scope)
 // Count only participants who have at least one included observation.
 // Someone excluded at every occasion is outside the table denominator.
 if(rm&&!grouped&&api.data.hiddenPoints?.length){
  const obs=window.studioSelection.observations(api.data)
  const live=new Set()
  if(obs&&cells.every(c=>obs.get(c.v.bar)?.ids?.length===c.v.n)){
   for(const c of cells)for(const id of obs.get(c.v.bar).ids)live.add(id)
   if(live.size===api.total)for(const c of cells){
    c.excluded=obs.get(c.v.bar).removed.filter(id=>live.has(id)).length
   }
  }
 }
 const selection=window.studioSelection.state(chart)
 let state=states.get(chart)
 if(!state){state={sort:'chart',view:'interval',selected:[],effect:0,omniMore:false,notes:false,overall:false};states.set(chart,state)}
 state.selected=selection.keys.filter(key=>byKey.has(key))
 if(state.selected.length>1)state.selected=[byKey.has(selection.mark)?selection.mark:state.selected[0]]
 if(!effects[state.effect])state.effect=0
 const used=rm?api.used:cells.reduce((a,c)=>a+c.v.n,0)
 return {scope,state,chart,api,cells,byKey,cats,groups,grouped,rm,omni,sym,effects,pairs,selection,used,x,y,g,
    within:api.within,level:api.level+'%',desc:table.closest('[data-st-pane]'),pinned:[]}
}
function highlight(m,list,pin=false){
 if(active!==m||!m.scope.isConnected||!m.pane.offsetWidth)return
 if(pin)m.pinned=list
 if(!list.length)m.api.clear()
 else m.api.show(list.map(c=>c.id),pin)
}
function preview(m,b,cells){
 const show=()=>highlight(m,typeof cells==='function'?cells():cells)
 const reset=()=>highlight(m,m.selection.cleared?[]:m.pinned,true)
 b.addEventListener('mouseenter',show);b.addEventListener('mouseleave',reset)
 b.addEventListener('focus',show);b.addEventListener('blur',reset)
}
function symbol(c){
 const d=span('','ls-symbol');d.style.background=c.color;d.setAttribute('aria-hidden','true');return d
}
function answer(m,e){
 const a=e.group?m.g:m.rm?'occasion':m.x,b=e.group?(m.rm?'occasion':m.x):m.g
 const aname=a.toLowerCase(),bname=b.toLowerCase()
 let q,body
 if(e.welch){
   q='Do group means differ when variances may be unequal?'
   body=e.sig?'The test gives evidence of a difference in group means.':'The test did not detect an overall difference. This does not establish that the means are equal.'
 }else if(e.interaction){
   q=m.rm?'Does the pattern across occasions differ by '+bname+'?':'Do differences between '+bname+' groups vary by '+aname+'?'
   body=e.sig?'The evidence suggests the pattern varies across groups. Inspect the individual means and comparisons.':'The test did not detect an interaction. The data are still compatible with some differences in the patterns.'
 }else{
   q='Do '+(m.rm?'the means':('average '+m.y.toLowerCase()+(m.y.toLowerCase().endsWith(' score')?'s':' values')))+' differ by '+aname+(m.grouped?', averaging over '+bname:'')+'?'
   if((e.group?m.groups:m.cats).length>2)
     body=e.sig?'The data support a difference between at least two means. This test alone cannot identify which ones.':'The test did not detect an overall difference. This does not establish that the means are equal.'
   else body=e.sig?'The test gives evidence of an overall difference between the two means.':'The test did not detect an overall difference. This does not establish that the means are equal.'
   if(m.grouped&&e.sig&&!m.effects.some(v=>v.interaction&&v.sig))body='The data support an overall difference by '+aname+'.'
   if(m.effects.some(v=>v.interaction&&v.sig))body+=' The interaction is significant, so check the pattern within each '+bname+' level.'
 }
 return {q,body}
}
const lineFor=(m,e)=>'F('+e.df+') = '+e.F+' · '+pword(e.p)+(e.size!=='—'?' · '+m.sym+' = '+e.size:'')
function methodButton(m,kind){
 const native=$('[data-st-act='+kind+']',m.omni)
 if(!native)return
 const name=kind==='omnieff'?'Effect size':'Sphericity'
 const s=control(name,Array.from(native.options,o=>[o.value,o.text]),native.value,val=>{
   native.value=val;native.dispatchEvent(new Event('change',{bubbles:true}))
   requestAnimationFrame(()=>requestAnimationFrame(()=>$('.ls-select-method select')?.focus({preventScroll:true})))
 })
 return box('ls-select-method',span(name),s)
}
function makeActions(m){
 const actions=div('ls-actions')

 const copy=button('Copy with chart',()=>$('[data-ps-moment-copy-omni]',m.omni)?.click(),'ls-link')
 const keep=button('Keep in Notebook',()=>$('[data-ps-moment-keep-omni]',m.omni)?.click(),'ls-outlined')
 actions.append(copy,keep)
 return actions
}
function methodDetail(m){
 const sp=$('[data-role=spher-check]',m.omni)
 const note=txt($('[data-role=spher-note]',m.omni))
 const foot=txt($('[data-st-note]',m.omni)).replace('with a missing occasion','without an included value at every occasion').replace('Same math as the bracket omnibus, over the visible chart.','Repeated-measures ANOVA compares the occasions for the same people.')
 const size=m.sym==='η²p'?'Partial eta squared compares each effect’s sum of squares with that effect plus its error term.':m.sym==='ω²'?'Omega squared adjusts the estimate for sampling bias. A small estimate can be negative.':'Eta squared divides the effect’s sum of squares by the sum of all model terms and residuals in this ANOVA table.'
 const average=m.grouped?'A main effect compares levels of one factor, averaging over the levels of the other factor. An interaction means that the difference depends on the other factor.':null
 const d=fold(sp?'Model and sphericity':'Model details',foot,average,sp?txt(sp).replace('Epsilon:','Epsilon values are'):null,note,size)
 d.open=m.state.omniMore
 d.ontoggle=()=>m.state.omniMore=d.open
 return d
}
function effects(m,wrapper){
 const title=m.rm?(m.grouped?'Mixed ANOVA':'Repeated-measures ANOVA'):m.grouped?'Two-way ANOVA':'One-way ANOVA'
 const info=[!m.rm&&m.grouped?'Type III':null,m.used?(m.rm?m.used+(m.api.total?' of '+m.api.total:'')+' complete cases':m.used+' observations'):null,'α = '+m.api.alpha].filter(Boolean)
 const top=box('ls-top',box('ls-titles',div('ls-title',title,'h2'),div('ls-light',info.join('  ·  '))))
 const method=methodButton(m,m.rm?'omnispher':'omnieff')
 if(method)top.append(method)
 const table=box('ls-box ls-effects',top)
 const toRow=(e)=>{
  const isHeader=!e
  const b=isHeader?div('ls-ehead'):button('',()=>choose(e,true),'ls-effect')
  const data=isHeader?['Effect','Term','F','df',m.sym,'p']:[e.name,e.interaction?'Interaction':e.welch?'Unequal variances':m.grouped?'Main effect':m.rm?'Within subjects':'Main effect',e.F,e.df,e.size,e.p]
  data.forEach((v,i)=>b.append(span(v,['ls-name','ls-kind','ls-f','ls-df','ls-size','ls-p'][i])))
  if(e){
   $('.ls-name',b).dataset.kind=data[1]
   b.setAttribute('aria-label',e.term+', '+lineFor(m,e))
   b.dataset.effect=e.i
   b.classList.toggle('ls-sig',e.sig)
   preview(m,b,m.cells)
  }
  table.append(b)
  return b
 }
 toRow(null)
 const buttons=m.effects.map(toRow)
 arrows(buttons)
 const explanation=div('ls-answer'),head=div('ls-question'),narrative=div('ls-copy'),note=div('ls-note')
 explanation.setAttribute('aria-live','polite')
 explanation.append(head,narrative,note)
 const spher=$('[data-role=spher-note]',m.omni)
 if(spher){
  const sp=m.api.lines.spher?.sp
  const warn=/none-(large|small)|gg-cautious|hf-generous/.test(spher.dataset.spherState)
  if(warn)note.classList.add('ls-warn')
  note.textContent=warn?txt(spher):sp?(sp.eps>=.9995?'Degrees of freedom unchanged':(sp.kind==='hf'?'Huynh–Feldt':'Greenhouse–Geisser')+' correction')+'  ·  '+txt($('[data-role=spher-check]',m.omni)).split('. Epsilon')[0]:''
 }
 const spherText=note.textContent
 const name=div('ls-inspect-title','Interaction plot','h3')
 const dataArea=div('ls-data')
 function choose(e,user=false){
  m.state.effect=e.i
  m.selection.pairLead=m.grouped&&!e.interaction?(e.group?'between':'within'):null
  m.selection.followEffect=!!m.selection.pairLead
  if(user&&!m.rm&&!m.grouped)m.selection.welchANOVA=e.welch
  if(user&&!m.rm&&m.grouped)m.selection.twEffect=e.i
  buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(e.i===i)))
  const {q,body}=answer(m,e)
  head.textContent=q;narrative.textContent=body
  if(m.selection.pairLead&&m.pairs){
   const lead=e.group?m.g:m.rm?'Occasion':m.x
   const by=e.group?(m.rm?'Occasion':m.x):m.g
   const tab=$('[data-st-tab=pairs]',m.scope)
   const scope=$('[data-cmp-scope]',m.pairs)?.value
   const filtered=scope===(e.group?'withinG':'withinX')
   const action=filtered?'Choose '+lead+' in Compare pairs':'Compare '+lead.toLowerCase()+' levels within each '+by.toLowerCase()
   if(tab){
    const jump=button(action,()=>{
     tab.click()
     requestAnimationFrame(()=>{
      const control=$(filtered?'[data-cmp-scope]':'[data-st-tab=pairs]',$('#ps-engine-dock-slot'))
      control?.focus({preventScroll:true})
     })
    },'ls-link ls-follow')
    narrative.append(jump)
   }
  }
  if(spher&&m.grouped){
   note.textContent=e.group?'Sphericity applies to the occasion and interaction tests only.':spherText
   if(spherText&&/none-(large|small)|gg-cautious|hf-generous/.test(spher.dataset.spherState)){
    // The native example statistic belongs to the occasion effect only.
    const warning=spherText.replace(/:\s*F\(.+$/i,'.')
    note.textContent=e.group?'Sphericity applies to the occasion and interaction tests only. '+warning:warning
   }
  }
  if(user)highlight(m,m.cells,true)
  dataArea.replaceChildren()
  dataArea.hidden=true
  if(e.interaction&&m.api.data.graphType!=='line'&&m.grouped&&m.groups.length>=2&&m.groups.length<=3&&m.cats.length>=2&&m.cats.length<=6&&m.groups.length*m.cats.length===m.cells.length){
    dataArea.hidden=false
    dataArea.append(box('ls-subhead',name,span('Observed means','ls-light')),profile(m,e))
  }
 }
 table.append(explanation)
 wrapper.append(table)
 if(m.api.alerts?.length)wrapper.append(div('ls-warn',m.api.alerts.join(' ')))
 wrapper.append(dataArea)
 const footer=makeActions(m)
 footer.prepend(methodDetail(m)); wrapper.append(footer)
 if(m.selection.cleared)buttons.forEach(b=>b.setAttribute('aria-pressed','false'))
 else choose(m.effects[m.state.effect])
}


// Both plots use unrounded engine estimates. Their axes are independent
// of the editable figure. Repeated-measures intervals retain their own n.
function domain(values){
 const xs=values.filter(Number.isFinite)
 let low=Math.min(...xs),high=Math.max(...xs)
 if(!Number.isFinite(high-low))return [0,1]
 if(low===high){const pad=Math.max(1,Math.abs(low)*.1);low-=pad;high+=pad}
 const p=Math.floor(Math.log10((high-low)/3)),base=Math.pow(10,p)
 const step=[1,2,2.5,5,10].map(z=>z*base).find(k=>k>=(high-low)/3)||base*10
 let a=Math.floor(low/step)*step,b=Math.ceil(high/step)*step
 if(!(b>a))return [low,high]
 if((b-a)/step<2.2){
  const half=step/2
  a=Math.floor(low/half)*half
  b=Math.ceil(high/half)*half
 }
 if(!Number.isFinite(a)||!Number.isFinite(b)||!(b>a))return [low,high]
 a=Math.min(low,a);b=Math.max(high,b)
 return [a,b]
}
// Calculate one scale for the whole interval plot. Never round unrelated
// absolute labels to the same text when a large offset masks the differences.
function intervalScale(lo,hi,parts){
 const range=hi-lo
 const mid=lo+range/2
 const step=range/parts
 const abs=Math.max(Math.abs(lo),Math.abs(hi))
 const unit=Math.pow(10,Math.floor(Math.log10(range)))
 // Round a shared baseline on a coarser grid than the tick spacing.
 const grid=10*unit
 const baseline=abs>500*range&&grid>0&&Number.isFinite(grid)?Math.round(mid/grid)*grid:0
 const base=Number.isFinite(baseline)?baseline:0
 const factor=(range<.1||range>=1000)&&unit>0&&Number.isFinite(unit)?unit:1
 const values=Array.from({length:parts+1},(_,i)=>i===parts?hi:lo+i*step)
 const absolute=values.map(v=>{
  const tidy=Number(v.toPrecision(14))
  return number(Math.abs(v-tidy)<step*1e-8?tidy:v)
 })
 const precision=Math.max(0,Math.min(12,1-Math.floor(Math.log10(step/factor))))
 const scaled=values.map(v=>(v-base)/factor)
 const format=(v,d)=>{
  const rounded=Number(v.toFixed(d))
  return number(rounded)
 }
 let digits=precision
 let ticks=scaled.map(v=>format(v,digits))
 while(digits<12&&new Set(ticks).size<new Set(values).size){
  digits++
  ticks=scaled.map(v=>format(v,digits))
 }
 // If two ticks coincide even at machine precision keep only the endpoints.
 if(parts===2&&new Set(ticks).size<3)ticks[1]=''
 const factorText='× '+number(factor)
 const origin=base.toLocaleString('en-US',{maximumSignificantDigits:17}).replace(/^-/,'−')
 let note=''
 if(base&&factor!==1)note='Scale · '+origin+' + (tick '+factorText+')'
 else if(base)note='Ticks show differences from '+origin
 else if(factor!==1)note='Scale · tick '+factorText
 return {absolute,ticks,note,accessible:'Scale from '+absolute[0]+' to '+absolute[parts]+'. Ticks at '+[...new Set(absolute)].join(', ')+'.'}
}

function profile(m,e){
 const whole=div('ls-profile')
 const pair=div('ls-split')
 const legend=div('trim-series')
 const paths=new Map()
 const hint='Compare the gap between lines across '+(m.rm?'occasions':m.x.toLowerCase()+' categories')+'. A wider gap means a larger observed group difference.'
 const caption=div('trim-caption',hint)
 const bind=(item,rows)=>{
   const show=()=>{
     highlight(m,rows)
     for(const [g,path] of paths)path.style.opacity=rows.some(c=>c.group===g)?'1':'.25'
     if(rows.length===1)caption.textContent=rows[0].name+'  ·  Mean '+rows[0].mean
   }
   const reset=()=>{
     highlight(m,m.pinned,true)
     for(const path of paths.values())path.style.opacity='1'
     caption.textContent=hint
   }
   item.addEventListener('mouseenter',show);item.addEventListener('mouseleave',reset)
   item.addEventListener('focus',show);item.addEventListener('blur',reset)
 }
 const plot=div('ls-plot')
 const svg=(type,attrs={})=>{const el=document.createElementNS('http://www.w3.org/2000/svg',type);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el}
 const w=316,h=161,x0=48,x1=w-36,y0=15,y1=h-36
 const [lo,hi]=domain(m.cells.map(c=>c.v.mean))
 const x=i=>x0+(x1-x0)*i/(m.cats.length-1),y=k=>y1-(y1-y0)*(k-lo)/(hi-lo)
 const labels=intervalScale(lo,hi,3)
 const drawing=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Observed mean profiles for '+m.groups.join(' and ')+'. '+labels.accessible+' Values are available in Descriptives.'})
 if(labels.note)plot.append(div('ls-scale-note',labels.note))
 function labelSvg(value,x,y,anchor='middle'){
  const a=svg('text',{x,y,'text-anchor':anchor,fill:'#526b86','font-size':11.7})
  a.textContent=value;drawing.append(a)
 }
 for(let i=0;i<=3;i++){
  const value=lo+(hi-lo)*i/3,yy=y(value)
  drawing.append(svg('line',{x1:x0-9,x2:x1+12,y1:yy,y2:yy,stroke:'#d8e3ef','stroke-width':1}))
  labelSvg(labels.ticks[i],x0-15,yy+4,'end')
  const title=svg('title')
  title.textContent=labels.absolute[i]
  drawing.lastElementChild.append(title)
 }
 const cap=Math.floor((x1-x0)/((m.cats.length-1)*6.8))
 m.cats.forEach((cat,i)=>labelSvg(cat.length>cap?cat.slice(0,Math.max(3,cap-1))+'…':cat,x(i),y1+20))
 for(const [j,g] of m.groups.entries()){
  const list=m.cats.map(cat=>m.cells.find(c=>c.cat===cat&&c.group===g))
  const series=box('trim-key',symbol(list[0]),span(g))
  series.style.setProperty('--col',list[0].color)
  series.tabIndex=0
  bind(series,list);legend.append(series)
  const points=list.map((c,i)=>[x(i),y(c.v.mean)])
  const path=svg('polyline',{points:points.map(d=>d.join(',')).join(' '),fill:'none',stroke:list[0].color,'stroke-width':2.25,'stroke-linejoin':'round','stroke-linecap':'round'})
  if(j===1)path.setAttribute('stroke-dasharray','5 4')
  drawing.append(path);paths.set(g,path)
  for(const [i,c] of list.entries()){
   const dot=svg('g',{transform:'translate('+points[i].join(',')+')',class:'ls-hit'})
   const outline=svg('circle',{r:8,fill:'none',stroke:c.color,'stroke-width':1.4,class:'ls-halo'})
   const point=svg('circle',{r:j===0?4.6:3,fill:j===0?c.color:'#fff',stroke:j===0?'white':c.color,'stroke-width':j===0?1.25:2.4})
   const area=svg('circle',{r:8,fill:'transparent'})
   dot.setAttribute('tabindex','0')
   dot.setAttribute('aria-label',c.name+', mean '+c.mean)
   dot.append(outline,point,area);drawing.append(dot)
   bind(dot,[c])
  }
 }
 plot.append(drawing)
 pair.append(plot,box('trim-legend',legend,caption))
 whole.append(pair)
 return whole
}
function ordered(m){
 const a=m.cells.slice()
 if(m.state.sort==='mean')a.sort((a,b)=>b.v.mean-a.v.mean)
 else if(m.state.sort==='n')a.sort((a,b)=>a.v.n-b.v.n)
 else if(m.state.sort==='group')a.sort((a,b)=>m.groups.indexOf(a.group)-m.groups.indexOf(b.group))
 else a.sort((a,b)=>m.cats.indexOf(a.cat)-m.cats.indexOf(b.cat)||m.groups.indexOf(a.group)-m.groups.indexOf(b.group))
 return a
}
function estimates(m){
 const rows=ordered(m)
 const all=m.state.view==='values'
 const [lo,hi]=domain(rows.flatMap(d=>[d.v.lo,d.v.mean,d.v.hi]))
 const plot=v=>100*(v-lo)/(hi-lo)+'%'
 const table=div('ls-estimates'+(all?' ls-all':'')+(m.grouped?' ls-grouped':''))
 const heading=div('ls-dhead')
 const ciLabel=m.level+' CI'+(m.within?' (within)':'')
 const name=m.grouped?m.x+' · '+m.g:m.x
 function labelRow(c){
  const id=div('ls-cell-name')
  if(!c){id.append(span(name));return id}
  if(m.grouped)id.append(symbol(c))
  if(c.group){
   const word=span(null,'ls-id')
   word.append(span(c.cat),span(' · ','ls-divider'),span(c.group,'ls-person'))
   id.append(word)
  }else id.append(span(c.name))
  return id
 }
 const scale=div('ls-scale')
 const labels=intervalScale(lo,hi,2)
 scale.setAttribute('role','img')
 scale.setAttribute('aria-label',labels.accessible)
 labels.ticks.forEach((text,i)=>{
  const t=span(text)
  t.title=labels.absolute[i]
  scale.append(t)
 })
 if(!all&&labels.note)table.append(div('ls-scale-note',labels.note))
 if(rows.some(c=>String(c.mean).length>8||String(c.ci).length>23)){
   table.classList.add('ls-long-numbers')
   table.tabIndex=0
   table.setAttribute('role','region')
   table.setAttribute('aria-label','Descriptive statistics, scroll for additional columns')
 }
 heading.append(labelRow(),span('n','ls-n'),span('Mean','ls-m'),span('SD','ls-sd'))
 if(all)heading.append(span('Median','ls-median'),span('Mode','ls-mode'),span('SE'+(m.within?'¹':''),'ls-se'))
 heading.append(span(ciLabel,'ls-ci'))
 if(!all)heading.append(scale)
 table.append(heading)
 const buttons=rows.map(c=>{
  const d=button('',()=>pick(m,c),'ls-row')
  d.dataset.cell=c.i
  d.setAttribute('aria-label',c.name+', n = '+c.n+', mean '+c.mean+', SD '+c.sd+', median '+c.median+', mode '+c.mode+', SE '+c.se+', '+ciLabel+' '+c.ci)
  d.append(labelRow(c),span(c.n,'ls-n'),span(c.mean,'ls-m'),span(c.sd,'ls-sd'))
  if(all)d.append(span(c.median,'ls-median'),span(c.mode,'ls-mode'),span(c.se,'ls-se'))
  d.append(span(c.ci,'ls-ci'))
  if(!all){
   const axis=div('ls-axis')
   axis.setAttribute('aria-hidden','true')
   axis.style.setProperty('--color',c.color)
   if(c.v.lo!==null&&c.v.hi!==null){
    const range=div('ls-span')
    range.style.left=plot(c.v.lo);range.style.right=100-parseFloat(plot(c.v.hi))+'%'
    axis.append(range)
   }
   const dot=div('ls-point')
   dot.style.left=plot(c.v.mean);axis.append(dot)
   d.append(axis)
  }
  preview(m,d,[c]);table.append(d);return d
 })
 arrows(buttons)
 return table
}
function pick(m,c){
 m.state.selected=[c.key]
 describe(m)
}
function describe(m){
 const selected=m.selection.cleared?[]:m.state.selected.map(k=>m.byKey.get(k)).filter(Boolean)
 if(!selected.length&&!m.selection.cleared)selected.push(m.cells[0])
 m.state.selected=selected.map(c=>c.key)
 window.studioSelection.setMarks(m.chart,m.state.selected)
 for(const b of many('.ls-row',m.root))b.setAttribute('aria-pressed',String(selected.includes(m.cells[+b.dataset.cell])))
 highlight(m,selected,true)
 const detail=$('.trim-sample',m.root)
 const notes=[]
 const commonN=m.within&&!m.grouped&&m.cells.every(c=>c.v.ciN===m.cells[0].v.ciN)&&Number.isFinite(m.cells[0].v.ciN)
 if(commonN&&m.cells.some(c=>c.v.ciN!==c.v.n))notes.push('Intervals use '+m.cells[0].v.ciN+' complete cases.')
 for(const c of selected){
   const row=[]
   if(m.rm&&m.api.total&&!m.grouped&&m.api.total>c.v.n){
    const absent=m.api.total-c.v.n
    if(m.api.data.hiddenPoints?.length&&c.excluded==null)row.push(absent+' without an included value')
    else{
     const excluded=c.excluded||0
     if(excluded)row.push(excluded+' excluded')
     if(absent>excluded)row.push((absent-excluded)+' missing')
    }
   }
   if(m.within&&!commonN&&c.v.ciN!==c.v.n&&Number.isFinite(c.v.ciN))row.push(c.v.ciN+' complete cases for the interval')
   if(row.length)notes.push(c.name+' · '+row.join(' · '))
 }
 detail.hidden=!notes.length
 detail.textContent=notes.join('   ')
}
function full(m,root){
 const options=[['chart',m.x+' order'],['mean','Highest mean'],['n','Smallest n']]
 if(m.grouped)options.splice(1,0,['group','By '+m.g.toLowerCase()])
 if(!options.some(x=>x[0]===m.state.sort))m.state.sort='chart'
 const draw=()=>{
   const old=$('.ls-estimates',root)
   old.replaceWith(estimates(m))
   describe(m)
 }
 const order=control('Order descriptive rows',options,m.state.sort,val=>{m.state.sort=val;draw()})
 const view=control('Descriptive columns',[['interval','Interval plot'],['values','All values']],m.state.view,val=>{m.state.view=val;draw();note()})
 const weeks=m.rm&&m.cats.map(x=>x.match(/^(.+)_wk(\d+)$/i))
 const outcome=m.rm?(weeks.every(w=>w&&w[1]===weeks[0][1])?label(weeks[0][1])+' across weeks':'Measurements by occasion'):m.y
 const title=box('ls-titles',div('ls-title',outcome,'h2'),div('ls-light',m.rm?m.cats.length+' measures'+(m.grouped?'  ·  '+m.groups.length+' groups':'')+'  ·  Available cases':m.used+' observations'))
 const top=box('ls-top',title,box('ls-selects',order,view))
 const table=box('ls-box',top,estimates(m))
 const caption=div('ls-preview')
 const note=()=>{
   const all=m.state.view==='values'
   const notes=[]
   if(!all)notes.push('Dots show means. Lines show '+m.level+(m.within?' within-subject':'')+' confidence intervals.')
   if(all&&m.within)notes.push('¹ SE and intervals use the within-subject method.')
   if(all&&m.cells.some(c=>c.mode.includes('*')))notes.push('* Multiple modes. The smallest is shown.')
   if(m.cells.some(c=>[c.ci,c.sd,...(all?[c.mode,c.se]:[])].includes('—')))notes.push('A dash indicates an unavailable value.')
   caption.textContent=notes.join(' ')
   caption.hidden=!notes.length
 }
 note();table.append(caption)
 const card=div('trim-sample')
 card.setAttribute('aria-live','polite')
 table.append(card);root.append(table)
 const explanation=fold('How to read these values',
 'SD describes the spread of individual values. SE describes uncertainty and depends on the method used.',
 txt($('[data-st-note]',m.desc)))
 explanation.open=m.state.notes
 explanation.ontoggle=()=>m.state.notes=explanation.open
 const actions=div('ls-actions')
 actions.append(explanation)
 const copy=button('Copy table',()=>{$('[data-st-act=copycgdesc]',m.desc)?.click()},'ls-outlined')
 copy.title='Copy the full native table in its original order'
 actions.append(copy)
 if(m.within&&m.grouped)table.append(div('ls-preview','Use these intervals for changes across occasions within a group.'))
 root.append(actions);describe(m)
}


function sync(){
 const host=$('#ps-inspector-chart.sl-stats #ps-engine-dock-slot')
 const pane=many('[data-st-pane]',host).find(x=>x.getClientRects().length&&x.offsetWidth)
 if(!host||!pane||!['pairs','omnibus','desc'].includes(pane.dataset.stPane))return
 if(active?.pane===pane&&active.scope.studioStats===active.api)return
 const chart=window.PS_SHELL?.chart()
 if(!chart||!['rmplotbuilder','plotbuilder'].includes(chart.module))return
 const m=getModel(host,chart)
 if(!m)return
 m.pane=pane;active=m
 m.selection.section=pane.dataset.stPane
 if(pane===m.desc){m.selection.pairLead=null;m.selection.followEffect=false}
 if(pane===m.pairs)return
 for(const old of many(':scope > .ls-root',pane))old.remove()
 if(pane===m.omni&&(!m.effects.length||m.api.plain?.length||m.effects.length>3||m.effects.some(e=>!e.kind)))return
 const root=div('ls-root')
 m.root=root
 pane.append(root)
 if(pane===m.desc)full(m,root);else effects(m,root)
 pane.classList.add('ls-live')
 if(pane===m.omni)m.api.clear()
 const surface=$('#ps-settings-panel')
 if(surface)surface.scrollTop=0
}
function observe(){
 if(scheduled)return
 scheduled=true
 requestAnimationFrame(()=>{scheduled=false;sync()})
}
window.addEventListener('rpSwitchChart',e=>{
 const section=e.detail.section
 if(!['pairs','desc','omnibus'].includes(section)||!window.__gb2_statsTab)return
 window.__gb2_statsTab.cg=window.__gb2_statsTab.rm=section
})
window.addEventListener('load',()=>{
 const host=$('#ps-engine-dock-slot')
 new MutationObserver(observe).observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-link-pinned']})
 observe()
})
function reflect(ev){
 const m=active
 if(!m?.pane?.offsetWidth||!m.scope.isConnected)return
 const el=ev.target.closest?.('[data-bar-cat]')
 if(!el?.closest('svg[data-role=gb2-chart-svg]'))return
 const cell=m.byKey.get(markKey([el.dataset.barCat,el.dataset.barGroup||'']))
 if(!cell)return
 for(const b of many('[data-cell="'+cell.i+'"]',m.root))b.classList.toggle('ls-chart-hover',ev.type==='mouseover')
 if(m.pane===m.pairs)for(const b of many('.rp-data',m.pairs))if(JSON.parse(b.dataset.source).some(id=>markKey(id)===cell.key))b.classList.toggle('ls-chart-hover',ev.type==='mouseover')
}
document.addEventListener('mouseover',reflect,true)
document.addEventListener('mouseout',reflect,true)
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!active?.pane?.offsetWidth)return
 const m=active
 if(m.pane===m.desc&&m.state.selected.length===2){m.state.selected=m.state.selected.slice(0,1);describe(m)}
 else if(m.pane===m.omni)highlight(m,[],true)
},true)
})()
