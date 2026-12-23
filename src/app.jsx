import {Weekly,WindowPrefs,DeleteTopic} from './Extras.jsx'
import Search from '../node_modules/lucide-react/dist/esm/icons/search.mjs'
import React,{useState as state,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {invoke} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import Shapes from '../node_modules/lucide-react/dist/esm/icons/shapes.mjs'
import BookOpen from '../node_modules/lucide-react/dist/esm/icons/book-open.mjs'
import ChartNoAxesCombined from '../node_modules/lucide-react/dist/esm/icons/chart-no-axes-combined.mjs'
import Calculator from '../node_modules/lucide-react/dist/esm/icons/calculator.mjs'
import Landmark from '../node_modules/lucide-react/dist/esm/icons/landmark.mjs'
import Globe2 from '../node_modules/lucide-react/dist/esm/icons/globe-2.mjs'
import Feather from '../node_modules/lucide-react/dist/esm/icons/feather.mjs'
import Minus from '../node_modules/lucide-react/dist/esm/icons/minus.mjs'
import Plus from '../node_modules/lucide-react/dist/esm/icons/plus.mjs'
import Square from '../node_modules/lucide-react/dist/esm/icons/square.mjs'
import X from '../node_modules/lucide-react/dist/esm/icons/x.mjs'
import ChevronDown from '../node_modules/lucide-react/dist/esm/icons/chevron-down.mjs'
import ChevronLeft from '../node_modules/lucide-react/dist/esm/icons/chevron-left.mjs'
import ChevronRight from '../node_modules/lucide-react/dist/esm/icons/chevron-right.mjs'
import CalendarDays from '../node_modules/lucide-react/dist/esm/icons/calendar-days.mjs'
import Clock3 from '../node_modules/lucide-react/dist/esm/icons/clock-3.mjs'
import Check from '../node_modules/lucide-react/dist/esm/icons/check.mjs'
import Pencil from '../node_modules/lucide-react/dist/esm/icons/pencil.mjs'
import Trash2 from '../node_modules/lucide-react/dist/esm/icons/trash-2.mjs'
import SlidersHorizontal from '../node_modules/lucide-react/dist/esm/icons/sliders-horizontal.mjs'
import Target from '../node_modules/lucide-react/dist/esm/icons/target.mjs'
import NotebookPen from '../node_modules/lucide-react/dist/esm/icons/notebook-pen.mjs'
import HardDrive from '../node_modules/lucide-react/dist/esm/icons/hard-drive.mjs'
const presets=[
 ['判断推理',Shapes,'图形推理','逻辑判断','定义判断','类比推理'],
 ['言语理解',BookOpen,'逻辑填空','片段阅读','语句表达'],
 ['资料分析',ChartNoAxesCombined,'增长','比重','平均数','倍数','综合判断'],
 ['数量关系',Calculator,'数学运算'],['政治理论',Landmark,'政治理论'],['常识判断',Globe2,'常识判断'],
 ['申论',Feather,'归纳概括','综合分析','提出对策','贯彻执行','文章写作']]
const classes=['行测','申论小题','申论作文']
const defaults=t=>t===2?[1,2,3,5]:[5,10,20,30]
const fixedGroups=presets.map(g=>g[0])
function categoryType(group,name,prior){
 if(group==='申论')return /作文|文章写作|议论文|大文章/.test(name)||prior?.group==='申论'&&prior.type===2?2:1
 if(fixedGroups.includes(group))return 0
 return prior?.type??0
}
const isRoot=t=>!!t&&t.name===t.group
function ensureGroups(list){
 for(const t of list){
  if(!t.deleted)t.type=categoryType(t.group,t.name,t)
  if(isRoot(t)&&!t.deleted)t.hidden=false
 }
 for(const group of new Set([...fixedGroups,...list.filter(t=>!t.deleted).map(t=>t.group)])){
  if(list.some(t=>t.group===group&&!t.hidden&&!t.deleted))continue
  const old=list.find(t=>t.name===group)
  if(old&&!isRoot(old))continue
  const base={name:group,group,type:categoryType(group,group,old)}
  if(old)Object.assign(old,base,{hidden:false,deleted:false})
  else list.push(base)
 }
 return list
}
function catalogFor(book){
 const list=book.Catalog?JSON.parse(book.Catalog):presets.flatMap(([group,_,...ks],i)=>ks.map(name=>({name,group,type:i!==6?0:name==='文章写作'?2:1})))
 for(const {Kind:name} of [...book.Records.Entry,...book.Goals.Entry])
  if(!list.some(t=>t.name===name))list.push({name,group:'其他',type:0})
 return ensureGroups(list)
}
function Calendar({value,today,rows,onPick,hero=false}){
 const [month,change]=state(value.slice(0,7)),[hover,point]=state('')
 const panel=useRef(), first=month+'-01', offset=(new Date(first+'T12:00').getDay()+6)%7
 const step=n=>{let d=new Date(first+'T12:00');d.setMonth(d.getMonth()+n);return date(d).slice(0,7)}
 const days=new Map()
 for(const r of rows){
  const d=r.Time.slice(0,10)
  if(d.startsWith(month))days.set(d,(days.get(d)||0)+1)
 }
 const preview=hover||(value.startsWith(month)?value:'')
 function pick(d){panel.current.close();onPick(d)}
 function turn(n){point('');change(step(n))}
 return <>
 <button type="button" className={hero?'heroDate':'date'} onClick={()=>{point('');change(value.slice(0,7));panel.current.showModal()}}>{hero?<><span>{+value.slice(5,7)}月{+value.slice(8)}日{value===today&&<b>今日</b>}</span><small>{value.slice(0,4)} 年 · 星期{'日一二三四五六'[new Date(value+'T12:00').getDay()]}<ChevronDown size={15}/></small></>:<><CalendarDays size={16}/>{value.replace('-',' 年 ').replace('-',' 月 ')} 日<ChevronDown size={15}/></>}</button>
 <dialog className="calendar" ref={panel} onClick={e=>{if(e.target===panel.current)panel.current.close()}}>
 <div className="calBody">
 <div className="calHead"><div><small>练习日历</small><h2>{month.slice(0,4)} 年 {+month.slice(5)} 月</h2></div>
 <button title="上个月" type="button" onClick={()=>turn(-1)}><ChevronLeft/></button>
 <button title="下个月" type="button" disabled={month>=today.slice(0,7)} onClick={()=>turn(1)}><ChevronRight/></button>
 <button title="收起" type="button" onClick={()=>panel.current.close()}><X/></button></div>
 <div className="calGrid" onMouseLeave={()=>point('')}>
 {Array.from('一二三四五六日',s=><span key={s}>{s}</span>)}
 {Array.from({length:Math.ceil((offset+Number(shift(step(1)+"-01",-1).slice(-2)))/7)*7},(_,i)=>{
 const d=shift(first,i-offset),n=days.get(d)
 if(!d.startsWith(month))return <div key={d}/>
 return <button type="button" key={d} onMouseEnter={()=>point(d>today?"":d)} onFocus={()=>point(d)} onClick={()=>pick(d)} disabled={d>today} aria-label={d} className={[d===today?'present':'',n?'marked':'',d===value?'current':''].join(' ')}>{+d.slice(-2)}{n&&<i/>}</button>
 })}
 </div>
 <div className="calFoot"><span>{preview?<>{+preview.slice(-2)} 日 · {days.get(preview)||0} 笔</>:'本月练习 '+days.size+' 天'}</span><button type="button" onClick={()=>pick(today)}>回到今天</button></div>
 </div></dialog></>
}
function GroupPicker({names,initial,onGroup}){
 const [value,setValue]=state(initial),[open,setOpen]=state(false),[query,search]=state(''),[index,highlight]=state(-1)
 const input=useRef(),results=useRef()
 const label='大类名称'
 const q=query.trim()
 const options=names.filter(n=>n.toLowerCase().includes(q.toLowerCase()))
 if(q&&!names.includes(q))options.push(q)
 function reveal(){
  setOpen(true);search('');highlight(-1)
  input.current.select()
 }
 function choose(n){setValue(n);onGroup(n);setOpen(false);highlight(-1)}
 function keys(e){
  if(e.nativeEvent.isComposing)return
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false)}
  if(e.key==='Enter'&&open){e.preventDefault();choose(options[index]||value.trim())}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   if(!open){reveal();return}
   if(!options.length)return
   const next=e.key==='ArrowDown'?(index+1)%options.length:index<1?options.length-1:index-1
   highlight(next);results.current.children[next]?.scrollIntoView({block:'nearest'})
  }
 }
 return <div className="manageLine"><span>{label}</span>
 <div className="groupPicker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
 <input ref={input} name="group" autoComplete="off" aria-label={label} role="combobox" aria-expanded={open} aria-controls="groupOptions" aria-autocomplete="list" required maxLength={14} value={value} placeholder="搜索或输入新大类" onFocus={reveal} onClick={()=>{if(!open)reveal()}} onKeyDown={keys}
 onChange={e=>{setValue(e.target.value);onGroup(e.target.value.trim());search(e.target.value);highlight(-1);setOpen(true)}}/>
 <button aria-label="选择大类" type="button" className="pickerToggle" onMouseDown={e=>e.preventDefault()} onClick={()=>{if(open)setOpen(false);else{input.current.focus();reveal()}}}><ChevronDown size={16}/></button>
 {open&&<div className="groupOptions" id="groupOptions" role="listbox" ref={results}>
 {options.map((n,i)=><button key={n} type="button" tabIndex={-1} role="option" aria-selected={value===n} className={index===i?'keyChoice':''} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(n)}>
 {!names.includes(n)&&<Plus size={14}/>}<span>{names.includes(n)?n:'新建「'+n+'」'}</span>{n===value&&names.includes(n)&&<Check size={15}/>}</button>)}
 </div>}
 </div></div>
}
function initialQty(t){
 const values=t.quick||defaults(t.type)
 const preferred=values.includes(t.preferred)?t.preferred:t.type===2?1:10
 return String(values.includes(preferred)?preferred:values[0])
}
function QuickChoices({item,type}){
 const topic=item?.type===type?item:{type}
 const [values,setValues]=state(()=>(topic.quick||defaults(type)).map(String))
 const [selected,setSelected]=state(()=>values.indexOf(initialQty(topic)))
 const [editing,edit]=state(false)
 const valid=values.every(v=>Number.isInteger(+v)&&+v>0&&+v<=999999)&&new Set(values.map(Number)).size===4
 return <>
 <div className="quickTitle"><span>快捷数量</span><button type="button" onClick={()=>edit(!editing)} disabled={editing&&!valid}>{editing?'完成编辑':'编辑数值'}</button></div>
 <input name="preferred" type="hidden" value={selected}/>
 <div className="shortcuts">{values.map((q,i)=>editing?
  <input key={i} name={'q'+i} aria-label={'快捷数量'+(i+1)} required type="number" min="1" max="999999" value={q} onFocus={e=>e.target.select()} onChange={e=>setValues(values.map((v,k)=>i===k?e.target.value:v))}/>:
  <React.Fragment key={i}><input type="hidden" name={'q'+i} value={q}/><button type="button" aria-pressed={i===selected} onClick={()=>setSelected(i)}>{Number(q)}{i===selected&&<Check size={13}/>}</button></React.Fragment>
 )}</div>
 <div className="quickHint">{editing?(valid?'填写四个不同的正整数。':'请填写四个不同的正整数，最大 999999。'):'点选默认数量，保存后用于该题型。'}</div>
 </>
}
function Manager({list,current,goal,rows,busy,finish,close,remove,initialAction}){
 const confirmation=useRef(),base=useRef(list.find(t=>t.name===current))
 const visible=list.filter(t=>!t.deleted)
 const el=useRef(),[mode,set]=state(initialAction==="add"?"":current),[error,warn]=state('')
 const item=list.find(t=>t.name===mode)
 const [groupValue,setGroup]=state(base.current.group),[topicValue,setTopic]=state(initialAction==='add'||isRoot(base.current)?'':current)
 const type=categoryType(groupValue,topicValue.trim()||groupValue,item)
 const rootItem=isRoot(item)
 const lastChild=item&&item.name!==item.group&&!item.hidden&&!visible.some(t=>t!==item&&!t.hidden&&t.group===item.group)
 const replaceWithGroup=lastChild&&!list.some(t=>t.name===item.group)
 function askDelete(){
  if(rootItem)return
  if(!item.hidden&&visible.filter(t=>!t.hidden).length===1&&!replaceWithGroup)return warn('请先添加一个其他题型，再删除最后一个可用题型')
  confirmation.current.showModal()
 }
 useEffect(()=>{el.current.showModal()},[])
 async function deleteSelected(){
  const next=await remove(item,replaceWithGroup)
  if(next){
   confirmation.current?.close()
   base.current=next;edit(next)
   requestAnimationFrame(()=>el.current?.querySelector('.library .chosen')?.scrollIntoView({block:'nearest'}))
  }
 }
 function edit(t){if(t)base.current=t;set(t?.name||'');setGroup(base.current.group);setTopic(t&&!isRoot(t)?t.name:'');warn('')}
 function submit(e){
  e.preventDefault()
  let f=Object.fromEntries(new FormData(e.target)),group=f.group.trim(),name=f.topic.trim()||group
  if(rootItem&&(group!==item.group||name!==item.name))return warn('大类名称固定，请新增子题型')
  if(group!==name&&(fixedGroups.includes(name)||visible.some(t=>t.group===name)))return warn('子题型不能与大类同名')
  if(!group)return warn('请选择或填写大类名称')
  if(list.some(t=>t.deleted&&t.name===name&&t.type!==type))return warn('同名历史记录的统计类别不同，请换一个名称')
  if(visible.some(t=>t!==item&&t.name===name))return warn('这个题型已存在，请换个名称或恢复已归档的题型')
  const quick=[0,1,2,3].map(i=>+f['q'+i])
  if(new Set(quick).size<4)return warn('请填写四个不同的快捷数量')
  finish(item||list.find(t=>t.deleted&&t.name===name),{...item,name,group,type:categoryType(group,name,item),quick,preferred:quick[+f.preferred],pace:+f.pace},+f.goal)
 }
 const names=[...new Set(visible.map(t=>t.group))]
 return <dialog ref={el} className="manager" onCancel={close}>
 <div className="manageTitle"><h2>管理题型</h2><button onClick={close}><X size={19}/></button></div>
 <div className="manageBody">
 <div className="library"><button className="soft" onClick={()=>edit(null)}><Plus size={16}/>新增题型</button><FadeList>
 {names.map(g=>{
  const members=visible.filter(t=>t.group===g)
  const parent=members.find(t=>t.name===g)
  const children=members.filter(t=>t!==parent)
  const Icon=presets.find(p=>p[0]===g)?.[1]||NotebookPen
  const label=<><Icon size={16}/><span>{g}</span>{parent?.hidden&&<small>已归档</small>}</>
  return <section className="libraryGroup" key={g} aria-label={g}>
   {parent?<button className={'libraryRoot '+(mode===g?'chosen':'')} onClick={()=>edit(parent)}>{label}</button>
          :<div className="libraryRoot">{label}</div>}
   {!!children.length&&<div className="libraryChildren">{children.map(t=><button key={t.name} className={mode===t.name?'chosen':''} onClick={()=>edit(t)}>{t.name}{t.hidden&&<small>已归档</small>}</button>)}</div>}
  </section>
 })}
 </FadeList></div>
 <form key={mode} onSubmit={submit}>
 <h3>{item?'编辑题型':'新增题型'}</h3>
 {rootItem?<><label>大类名称<input name="group" value={item.group} readOnly/></label><input type="hidden" name="topic" value=""/>
 <div className="topicHint">大类固定，可修改目标和快捷数量。</div></>:<>
 <GroupPicker names={names} initial={item?.group||base.current.group} onGroup={setGroup}/>
 <label>子题型名称<input name="topic" aria-label="子题型名称" aria-describedby="topicHint" maxLength={16} value={topicValue} onChange={e=>setTopic(e.target.value)} placeholder="选填，例如空间重构"/></label>
 <div className="topicHint" id="topicHint">{groupValue==='申论'?'作文按篇统计，其他申论题按道统计。':'不填子题型时，按大类打卡。'}</div></>}
 <label>总目标<input name="goal" type="number" min="0" max="2147483647" required defaultValue={goal(mode)}/></label>
 <label>日均目标（{type===2?'篇':'道'}）<input name="pace" aria-label="日均目标" type="number" min="0" max="999999" step="0.01" placeholder="选填，留空按本周日均估算" defaultValue={item?.pace||''}/></label>
 <QuickChoices item={item} type={type} key={type}/>
 <p className={error?'invalid':''}>{error||(item?'已有 '+rows.filter(r=>r.Kind===mode).length+' 笔记录，修改会同步更新历史统计。':'可直接输入新大类。总目标填 0 表示暂不设置。')}</p>
 <div className="actions">{item&&!rootItem&&<button className="removeType" type="button" disabled={busy} onClick={askDelete}><Trash2 size={15}/>删除</button>}{item&&!rootItem&&<button type="button" disabled={busy} onClick={()=>{
 if(!item.hidden&&list.filter(t=>!t.hidden).length===1)return warn('至少保留一个可用题型')
 finish(item,{...item,hidden:!item.hidden},goal(mode))
 }}>{item.hidden?'恢复题型':'归档题型'}</button>}<button disabled={busy} className="primary">{item?'保存修改':'添加并选中'}</button></div>
 </form></div>
 {item&&!rootItem&&<dialog className="deleteType" ref={confirmation} aria-labelledby="deleteHeading" aria-describedby="deleteDetail">
 <div className="deleteHeading"><span><Trash2 size={17}/></span><h2 id="deleteHeading">删除「{item.name}」？</h2></div>
 <p id="deleteDetail">将删除此题型及其目标。{rows.some(r=>r.Kind===mode)?'历史打卡和成绩会保留。':''}{replaceWithGroup?'之后可按「'+item.group+'」打卡。':''}</p>
 <div className="deleteChoices"><button type="button" autoFocus disabled={busy} onClick={()=>confirmation.current.close()}>取消</button><button type="button" disabled={busy} onClick={deleteSelected}>确认删除</button></div>
 </dialog>}
 </dialog>
}
const pad=x=>String(x).padStart(2,'0'),date=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const shift=(day,n)=>{let d=new Date(day+'T12:00');d.setDate(d.getDate()+n);return date(d)}
const sum=rows=>rows.reduce((n,r)=>n+r.Count,0)
function Tomato(){return <svg width="40" height="40" viewBox="0 0 48 48"><rect x="3" y="9" width="42" height="37" rx="17" fill="#fa5945"/><path fill="#37866b" d="M24 12Q12 14 10 4Q20 2 23 8L25 1H29L27 8Q33 3 39 5Q34 15 24 12"/><path d="m15 27 6 6 12-13" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>}
function Dial({done,target,k,unit}){
 let p=target?Math.min(1,done/target):0
 return <div className="dial">
 <svg viewBox="0 0 260 260">
 {Array.from({length:60},(_,i)=><path key={i} transform={'rotate('+i*6+' 130 130)'} d={i%5?'M130 4v4':'M130 1v9'} stroke={i<60*p?'#f8674e':'#e1d9d2'} strokeWidth="2" strokeLinecap="round"/>)}
 <circle cx="130" cy="130" r="109" fill="none" stroke="#faede6" strokeWidth="13"/>
 <circle cx="130" cy="130" r="109" fill="none" stroke="#ff634c" strokeWidth="13" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100-100*p} transform="rotate(-90 130 130)" style={{transition:'stroke-dashoffset .65s'}}/>
 <g transform={'rotate('+360*p+' 130 130)'}><circle cx="130" cy="21" r="9" fill="#ff6048"/><circle cx="130" cy="21" r="4" fill="white"/></g></svg>
 <div><span>累计完成</span><strong style={{fontSize:done>9999?32:undefined}}>{done}</strong><span>{target?'目标 '+target+' '+unit(k):'未设目标'}</span></div></div>
}
function percent(n,d){
 return d>0 && n!=null && n!=='' && Number(n)>=0 && Number(n)<=Number(d) ? Number((100*n/d).toFixed(1))+'%' : '—'
}
function scored(isEssay,fields){
 if(isEssay)return fields.full===''?{}:{Full:+fields.full,Earned:+fields.earned}
 return fields.correct===''?{}:{Correct:+fields.correct}
}
const blank={correct:'',full:'',earned:''}
function ScoreInputs({essay,qty,values,change,optional=false}){
 const field=(name,label,min,max,step)=>(
  <label>{label}<input type="number" aria-label={label} min={min} max={max} step={step}
    required={!optional||(essay&&(values.full!==''||values.earned!==''))}
    value={values[name]} placeholder={optional?'留空不统计':'请输入'}
    onChange={e=>change({...values,[name]:e.target.value})}/></label>)
 return essay?<>{field('full',+qty>1?'总满分':'题目满分',0.01,999999,0.01)}
 {field('earned',+qty>1?'总得分':'实际得分',0,values.full||0,0.01)}</>:field('correct','正确数',0,qty||0,1)
}

// Use calendar dates, so a skipped day counts even across daylight-saving shifts.
function practicePace(rows,kind,today,goal,pace){
 const amounts=new Map()
 for(const r of rows){
  if(r.Kind!==kind)continue
  const d=r.Time.slice(0,10)
  if(d<=today)amounts.set(d,(amounts.get(d)||0)+r.Count)
 }
 const dates=[...amounts.keys()].sort()
 const span=d=>1+(Date.parse(d)-Date.parse(dates[0]))/86400000
 let done=0,completed=0,met=0
 for(const d of dates){
  done+=amounts.get(d)
  if(pace>0&&amounts.get(d)>=pace)met++
  if(goal>0&&!completed&&done>=goal)completed=span(d)
 }
 // Keep overall completion and target history independent of the current week.
 const monday=shift(today,-((new Date(today+'T12:00').getDay()+6)%7))
 const weekDates=dates.filter(d=>d>=monday)
 const first=weekDates[0]
 const days=first?1+(Date.parse(today)-Date.parse(first))/86400000:0
 const weekly=weekDates.reduce((n,d)=>n+amounts.get(d),0)
 const avg=days?weekly/days:0
 const remaining=Math.max(0,goal-done)
 const estimate=q=>!goal?null:q===0?0:pace>0?Math.ceil(q*100/Math.round(pace*100)):weekly?Math.ceil(q*days/weekly):null
 return {done,days,met,completed,first,weekly,average:avg>0&&avg<0.005?'<0.01':Number(avg.toFixed(2)),left:estimate(remaining),plan:estimate(goal)}
}
function GoalFields({rows,kind,today,target,pace,unit}){
 const [amount,setAmount]=state(target||''),[daily,setDaily]=state(pace||'')
 const total=Number(amount),paceValue=Number(daily)
 const validTotal=Number.isInteger(total)&&total>0&&total<=2147483647
 const validPace=paceValue>0&&paceValue<=999999&&Math.round(paceValue*100)>0
 const stats=practicePace(rows,kind,today,validTotal?total:0,validPace?paceValue:0)
 const fraction=validTotal?Math.min(1,stats.done/total):0
 const values=[
  ['本周日均',stats.days?stats.average:null,unit,stats.days?stats.first+' 至今，'+stats.days+' 个自然日共 '+stats.weekly+' '+unit:'本周暂无打卡'],
  ['累计达标',validPace?stats.met:null,'天','达到日均目标的总天数'],
  ['计划总用时',stats.plan,'天','从零开始完成总目标所需天数'],
  [stats.completed?'实际用时':'预计还需',stats.completed||stats.left,'天',stats.completed?'已达成目标':validPace?'按日均目标估算':'按本周日均估算']
 ]
 return <>
 <div className="goalFields">
 <label>总目标<span><input autoFocus type="number" aria-label="总目标" name="qty" min="0" max="2147483647" placeholder="选填" value={amount} onChange={e=>setAmount(e.target.value)}/>{unit}</span></label>
 <label>日均目标<span><input name="pace" aria-label="日均目标" type="number" min="0" max="999999" step="0.01" placeholder="选填" value={daily} onChange={e=>setDaily(e.target.value)}/>{unit}</span></label>
 </div>
 <div className="goalPreview">
 <div className="goalProgress"><span>已完成 <b>{stats.done}</b> {unit}</span><strong>{validTotal?Math.floor(fraction*100)+'%':'未设总目标'}</strong></div>
 <div className="goalTrack"><div style={{width:fraction*100+'%'}}/></div>
 <dl>{values.map(([label,n,u,hint],i)=><div key={i} title={hint}><dt>{label}</dt><dd className={n==null?'missing':''}><b>{n??'—'}</b>{n!=null&&u}</dd></div>)}</dl>
 </div>
 <p>日均目标留空时按本周日均估算。已有记录会保留。</p>
 </>
}
function TopicMenu({menu,dismiss}){
 const ref=useRef()
 React.useLayoutEffect(()=>{
  const el=ref.current
  el.style.left=Math.max(8,Math.min(menu.x,innerWidth-el.offsetWidth-8))+'px'
  el.style.top=Math.max(8,Math.min(menu.y,innerHeight-el.offsetHeight-8))+'px'
  const outside=e=>{if(!el.contains(e.target))dismiss(null)}
  const close=()=>dismiss(null)
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('scroll',outside,true)
  window.addEventListener('blur',close)
  window.addEventListener('resize',close)
  el.focus({preventScroll:true})
  return ()=>{
   document.removeEventListener('pointerdown',outside,true)
   document.removeEventListener('scroll',outside,true)
   window.removeEventListener('blur',close)
   window.removeEventListener('resize',close)
  }
 },[menu])
 function keys(e){
  if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();dismiss(null);menu.trigger.focus();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const items=[...ref.current.querySelectorAll('button:enabled')]
  const i=items.indexOf(document.activeElement)
  items[(i+(e.key==='ArrowDown'?1:i===-1?0:-1)+items.length)%items.length].focus()
 }
 return <div className="topicMenu" ref={ref} role="menu" tabIndex={-1} aria-label={menu.name} onKeyDown={keys} onContextMenu={e=>e.preventDefault()}>
 <div className="menuLabel">{menu.name}</div>
 {menu.actions.map(([text,Icon,run,danger])=><button key={text} role="menuitem" className={danger?'danger':''} onClick={()=>{dismiss(null);run()}}><Icon size={16}/>{text}</button>)}
 </div>
}
function readBackup(book){
 const {Entry:entries}=book.Records
 const catalog=catalogFor(book)
 if(!Array.isArray(catalog)||!catalog.some(t=>!t.hidden&&!t.deleted)||catalog.some(t=>
   typeof t.name!=='string'||!t.name.trim()||typeof t.group!=='string'||!t.group.trim()||
   ![0,1,2].includes(t.type)||(t.deleted&&!t.hidden)||
   (t.pace!=null&&(!Number.isFinite(t.pace)||t.pace<0))||
   (t.quick!=null&&(!Array.isArray(t.quick)||t.quick.length!==4||t.quick.some(x=>!Number.isInteger(x)||x<=0)))
 )||new Set(catalog.map(t=>t.name)).size!==catalog.length)throw Error('备份中的题型设置不完整')
 const dates=entries.map(r=>{
  const day=r.Time.slice(0,10)
  if(!r.Count||!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d/.test(r.Time)||date(new Date(day+'T12:00'))!==day||
   r.Correct>r.Count||(r.Full==null)!==(r.Earned==null)||(r.Full!=null&&!(r.Full>0&&r.Earned>=0&&r.Earned<=r.Full&&r.Correct==null)))throw Error('备份包含无效日期、数量或成绩')
  return day
 }).sort()
 return {book,catalog,range:dates.length?dates[0]+' 至 '+dates.at(-1):'暂无记录'}
}
function Restore({data,close,confirm,busy,count}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} className="restore" onCancel={close}>
 <h2>导入刷题备份</h2>
 <div className="forecast"><b>{data.book.Records.Entry.length} 笔打卡 · {data.catalog.filter(t=>!t.deleted).length} 个题型</b><div>{data.range}</div></div>
 <p>导入将替换当前的 {count} 笔打卡、题型和目标。原账本会先保存到 data\backups 文件夹。</p>
 <div className="deleteChoices"><button autoFocus disabled={busy} onClick={close}>取消</button><button disabled={busy} onClick={confirm}>确认替换</button></div>
 </dialog>
}
function TopicPicker({list,value,onPick,filtering=false}){
 const button=useRef(),panel=useRef(),search=useRef()
 const [query,setQuery]=state(''),[open,setOpen]=state(false)
 const q=query.trim().toLowerCase()
 const matches=list.filter(t=>(t.group+' '+t.name).toLowerCase().includes(q))
 const sections=[...new Set(matches.map(t=>t.group))]
 const label=filtering?'筛选题型':'修改题型'
 function position(){
  const rect=button.current.getBoundingClientRect()
  const width=Math.min(innerWidth-24,filtering?278:rect.width)
  const below=innerHeight-rect.bottom-18,above=rect.top-18
  const up=below<310&&above>below
  Object.assign(panel.current.style,{
   width:width+'px',left:Math.max(12,Math.min(innerWidth-12-width,rect.right-width))+'px',
   top:up?'auto':rect.bottom+6+'px',bottom:up?innerHeight-rect.top+6+'px':'auto',
   maxHeight:Math.min(365,up?above:below)+'px'
  })
 }
 useEffect(()=>{
  const box=panel.current
  function sync(){
   const visible=box.matches(':popover-open')
   setOpen(visible)
   if(!visible)setQuery('')
  }
  function outside(e){
   if(box.matches(':popover-open')&&!box.contains(e.target)&&!button.current?.contains(e.target))box.hidePopover()
  }
  function blur(){if(box.matches(':popover-open'))box.hidePopover()}
  window.addEventListener('blur',blur)
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('focusin',outside,true)
  box.addEventListener('toggle',sync)
  window.addEventListener('resize',position)
  return ()=>{window.removeEventListener('blur',blur);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true);box.removeEventListener('toggle',sync);window.removeEventListener('resize',position)}
 },[])
 function choose(k){
  panel.current.hidePopover()
  onPick(k)
  button.current.focus({preventScroll:true})
 }
 function keys(e){
  if(e.nativeEvent.isComposing)return
  const opts=[...panel.current.querySelectorAll('[role=option]')]
  const i=opts.indexOf(document.activeElement)
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();panel.current.hidePopover();button.current.focus()}
  if(e.key==='Enter'&&i<0){e.preventDefault();opts[0]?.click()}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   const next=opts[i+(e.key==='ArrowDown'?1:-1)]||search.current
   next.focus({preventScroll:true})
   if(next!==search.current)next.scrollIntoView({block:'nearest'})
  }
 }
 const caption=value?.group?value.group+' · 全部':value||'全部题型'
 function option(k,group=false){
  const selected=group?value?.group===k:value===k
  return <button key={(group?'group:':'topic:')+k} className={group?'groupOption':undefined} type="button" role="option" aria-selected={selected} onClick={()=>choose(group?{group:k}:k)}>
   <span>{k||'全部题型'}{group&&<small>全部</small>}</span>{selected&&<Check size={16}/>}
  </button>
 }
 return <>
 <button ref={button} type="button" aria-label={label+' · '+caption} aria-expanded={open} aria-haspopup="listbox" className={filtering?'filter':'recordTopic'}
 onMouseDown={e=>{if(panel.current.matches(':popover-open'))e.preventDefault()}}
 onClick={()=>{
  if(open){panel.current.hidePopover();return}
  position();panel.current.showPopover();search.current.focus({preventScroll:true})
  requestAnimationFrame(()=>panel.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'}))
 }}>
 {filtering&&<SlidersHorizontal size={15}/>}<span>{caption}</span><ChevronDown size={15}/></button>
 <div popover="manual" className="pickPanel" ref={panel} onKeyDown={keys}>
 <div className="pickSearch"><Search size={16}/><input ref={search} placeholder="搜索大类或题型" aria-label="搜索大类或题型" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <FadeList className="pickResults" key={query} label={label}>
 <div role="listbox" aria-label={label}>
 {filtering&&!q&&option('')}
 {sections.map(group=>{
  const entries=matches.filter(t=>t.group===group)
  return <section key={group}>
   {(entries.length>1||entries[0].name!==group)&&(filtering&&group.toLowerCase().includes(q)?option(group,true):<h4>{group}</h4>)}
   {entries.map(t=>option(t.name))}
  </section>
 })}
 {!matches.length&&<div className="noTopic">没有匹配的题型</div>}
 </div></FadeList>
 </div></>
}
function ScoreSummary({editing,points}){
 const {qty,correct,full,earned}=editing
 const rate=points?percent(earned,full):percent(correct,qty)
 const extra=rate==='—'?'—':points?Number((full-earned).toFixed(2))+' 分':(qty-correct)+' 道'
 return <div className="recordResult"><span>{points?'本笔得分率':'本笔正确率'}<strong>{rate}</strong></span><span>{points?'失分':'错题'}<b>{extra}</b></span></div>
}
function App({initial}){
 const [book,setBook]=state(initial),[now,tick]=state(new Date()),today=date(now)
 const list=catalogFor(book),active=list.filter(t=>!t.hidden)
 const groups=[...new Set(active.map(t=>t.group))].map(g=>[g,presets.find(p=>p[0]===g)?.[1]||NotebookPen,...active.filter(t=>t.group===g).map(t=>t.name)])
 const info=k=>list.find(t=>t.name===k),unit=k=>info(k)?.type===2?'篇':'道'
 const [scores,setScores]=state(blank),[editing,setEditing]=state(null)
 const [panel,setPanel]=state(null)
 const [menu,openMenu]=state(null)
 const [manage,show]=state(false),[editDate,changeDate]=state(today)
 const [day,setDay]=state(today),[kind,choose]=state(active[0].name),[expanded,setExpanded]=state([active[0].group])
 function toggleGroup(name){
  setExpanded(prev=>prev.includes(name)?prev.filter(g=>g!==name):[...prev,name])
 }
 function revealGroup(name){
  setExpanded(prev=>prev.includes(name)?prev:[...prev,name])
 }
 const [qty,setQty]=state(initialQty(active[0])),[time,setTime]=state(''),[filter,select]=state(''),[modal,setModal]=state(null)
 const goalKind=modal?.topic||kind
 const [toast,notify]=state(''),[busy,lock]=state(false),timer=useRef(),dialog=useRef()
 useEffect(()=>{let t=setInterval(()=>tick(new Date()),10000);return ()=>clearInterval(t)},[])
 useEffect(()=>{if(modal)dialog.current.showModal()},[modal])
 const rows=book.Records.Entry||[],goals=book.Goals.Entry||[],daily=rows.filter(r=>r.Time.slice(0,10)===day)
 const count=k=>sum(rows.filter(r=>r.Kind===k)),goal=k=>goals.find(g=>g.Kind===k)?.Count||0
 const done=count(kind),target=goal(kind),week=shift(day,-((new Date(day+'T12:00').getDay()+6)%7))
 const pace=info(kind).pace||0,progress=practicePace(rows,kind,today,target,pace)
 const log=daily.filter(r=>filter.group?info(r.Kind).group===filter.group:!filter||r.Kind===filter).reverse().sort((a,b)=>b.Time.localeCompare(a.Time))
 const essay=k=>info(k).type!==0
 const scoreTypes=filter.group?[...new Set(list.filter(t=>t.group===filter.group).map(t=>essay(t.name)))]:filter?[essay(filter)]:[false,true]
 function accuracy(items,points){
  let n=0,total=0
  for(const r of items){
   if(essay(r.Kind)!==points)continue
   if(points&&r.Full!=null&&r.Earned!=null){n+=Math.round(r.Earned*100);total+=Math.round(r.Full*100)}
   if(!points&&r.Correct!=null){n+=r.Correct;total+=r.Count}
  }
  const scale=points?100:1
  return {n:n/scale,total:total/scale,rate:percent(n,total)}
 }
 const points=essay(kind),metric=points?'得分率':'正确率'
 const lifetime=accuracy(rows.filter(r=>r.Kind===kind),points)
 const {correct,full,earned}=scores
 const preview=points?percent(earned,full):percent(correct,qty)
 const invalid=points?((full!==''&&+full<=0)||(earned!==''&&(+earned<0||(full!==''&&+earned>+full)))):correct!==''&&(+correct>+qty||+correct<0||!Number.isInteger(+correct))
 function message(s){notify(s);clearTimeout(timer.current);timer.current=setTimeout(()=>notify(''),2600)}
 const [restore,previewRestore]=state(null)
 async function transfer(saving){
  if(busy)return
  lock(true)
  try{
   if(saving){
    if(await invoke('export_book',{book}))message('已导出 XML 备份')
   }else{
    const imported=await invoke('import_book')
    if(imported)previewRestore(readBackup(imported))
   }
  }catch(e){window.alert((saving?'导出':'导入')+'失败，当前账本未改动。'+String(e))}
  finally{lock(false)}
 }
 async function confirmRestore(){
  const {book:backup,catalog}=restore
  if(await store(backup.Records.Entry,backup.Goals.Entry,'已导入备份',catalog,true)){
   const first=catalog.find(t=>!t.hidden)
   choose(first.name);setExpanded([first.group]);select('');setDay(today);setScores(blank)
   setQty(initialQty(first));setTime('');previewRestore(null)
  }
 }
 async function store(records,targets,feedback,catalog=list,restoring=false){
  if(busy)return
  lock(true)
  const next={Catalog:JSON.stringify(catalog),Records:{Entry:records},Goals:{Entry:targets}}
  try{await invoke('save',{book:next,restoring});setBook(next);setModal(null);message(feedback);return true}
  catch(err){window.alert('保存失败。'+err)}finally{lock(false)}
 }
 async function remove(item,replaceWithGroup){
  if(isRoot(item))return
  const catalog=list.filter(t=>t.name!==item.name).map(t=>({...t}))
  if(rows.some(r=>r.Kind===item.name))catalog.push({name:item.name,group:item.group,type:item.type,deleted:true,hidden:true})
  if(replaceWithGroup)catalog.splice(list.indexOf(item),0,{name:item.group,group:item.group,type:item.type})
  ensureGroups(catalog)
  const next=catalog.find(t=>!t.hidden&&t.name===kind)||catalog.find(t=>!t.hidden&&t.group===item.group)||catalog.find(t=>!t.hidden)
  if(!next)return
  if(await store(rows,goals.filter(g=>g.Kind!==item.name),'题型已删除',catalog)){
   if(kind!==next.name){choose(next.name);setScores(blank);setQty(initialQty(next))}
   select('');revealGroup(next.group)
   const neighbors=catalog.filter(t=>!t.deleted&&t.group===item.group)
   return neighbors.find(t=>catalog.indexOf(t)>=list.indexOf(item))||neighbors.at(-1)||next
  }
 }
 async function update(old,t,n){
 if(isRoot(old)&&(t.hidden||!isRoot(t)||t.name!==old.name))return
 const catalog=ensureGroups((old?list.map(x=>x.name===old.name?t:x):[...list,t]).map(x=>({...x})))
 const records=rows.map(r=>r.Kind===old?.name?{...r,Kind:t.name}:r)
 const targets=[...goals.filter(g=>g.Kind!==old?.name),{Kind:t.name,Time:'0001-01-01T00:00:00',Count:n}]
 if(await store(records,targets,t.hidden?'已归档，历史记录保留':'题型已保存',catalog)){
 const next=t.hidden?(catalog.find(x=>!x.hidden&&x.name===kind)||catalog.find(x=>!x.hidden)):t
 setScores(blank);choose(next.name);setQty(initialQty(next));select('')
 revealGroup(next.group)
 show(false)
 }
 }
 async function add(e){
  e.preventDefault()
  const item={Time:day+'T'+(time||new Date().toTimeString().slice(0,5))+':00',Kind:kind,Count:Number(qty),...scored(points,scores)}
  if(await store([...rows,item],goals,kind+'  +'+qty+' '+unit(kind)+(' · '+preview))){setScores(blank);setTime('');select('')}
 }
 function submit(e){
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.target)),r=modal.row
  if(modal.type==='目标')return store(rows,[...goals.filter(g=>g.Kind!==goalKind),{Kind:goalKind,Count:+f.qty,Time:'0001-01-01T00:00:00'}],'目标已更新',list.map(t=>t.name===goalKind?{...t,pace:+f.pace}:t))
  if(modal.type==='删除')return store(rows.filter(x=>x!==r),goals,'已删除该笔记录')
  return store(rows.map(x=>x===r?{Kind:f.kind,Time:editDate+'T'+f.time+':00',Count:+f.qty,...scored(essay(f.kind),editing)}:x),goals,'已保存修改')
 }
 const win=getCurrentWindow(),same=day===today
 function overview(){
  const buckets=items=>{
   const groups=[[],[],[],[]]
   for(const r of items){
    const type=info(r.Kind).type
    groups[type].push(r)
    if(type!==0)groups[3].push(r)
   }
   return groups
  }
  const selected=buckets(daily),all=buckets(rows)
  return [...classes,'申论总得分率'].map((title,i)=>{
   const Icon=[Target,NotebookPen,Feather,ChartNoAxesCombined][i]
   const todayScore=accuracy(selected[i],i!==0),overall=accuracy(all[i],i!==0)
   const measure=i===2?'篇':'道',metric=i===0?'正确率':'得分率'
   const detail=score=>!score.total?'暂无成绩':metric+' '+score.rate+'（'+score.n+' / '+score.total+(i?' 分':' 道')+'）'
   const count=sum(selected[i])
   return <section key={title} className="overviewItem">
    <div className="overviewName"><Icon size={15} strokeWidth={1.9}/>{title}</div>
    <div className="overviewValue" title={detail(todayScore)}>
     {i===3?<strong>{todayScore.rate}</strong>:<>
      <strong className={count>9999?'longCount':''}>{count}</strong><span>{measure}</span>
      {todayScore.total>0&&<b aria-label={metric+todayScore.rate}>{todayScore.rate}</b>}
     </>}
    </div>
    <div className="overviewTotal" title={detail(overall)}>累计 {i!==3&&<>{sum(all[i])} {measure}<span>·</span></>}{overall.rate}</div>
   </section>
  })
 }
 function rateBadge(k){
  const points=essay(k)
  const {n,total}=accuracy(rows.filter(r=>r.Kind===k),points)
  const label=points?'累计得分率':'累计正确率'
  const value=total?Math.round(100*n/total)+'%':'—'
  const detail=total?label+' '+value+'（'+n+' / '+total+'）':label+'暂无数据'
  return <b className={'rateBadge'+(total?'':' unscored')} title={detail} aria-label={detail}>{value}</b>
 }
 function context(e,name,topic,group){
  e.preventDefault()
  const trigger=e.currentTarget,rect=trigger.getBoundingClientRect()
  const edit=action=>show({topic,action})
  const actions=group?[
    ['新增子题型',Plus,()=>edit('add')],
    ['管理子题型',SlidersHorizontal,()=>edit('edit')],
    [expanded.includes(name)?'收起大类':'展开大类',ChevronDown,()=>toggleGroup(name)]
  ]:[
    ['设置目标',Target,()=>setModal({type:'目标',topic})],
    ['编辑题型',Pencil,()=>edit('edit')],
    ['新增子题型',Plus,()=>edit('add')],
    ...(isRoot(info(topic))?[]:[['归档题型',HardDrive,()=>{
      if(active.length===1)return message('至少保留一个可用题型')
      const t=info(topic);update(t,{...t,hidden:true},goal(topic))
    }],
    ['删除题型',Trash2,()=>setPanel({topic}),true]])
  ]
  openMenu({name,actions,trigger,x:e.clientX||rect.left+30,y:e.clientY||rect.bottom})
 }
 function pick(k){setScores(blank);choose(k);setQty(initialQty(info(k)))}
 return <>
 <aside>
 <header data-tauri-drag-region=""><Tomato/>公考刷题打卡</header>
 <div className="sideTitle">题型进度<button onClick={()=>show(true)}><SlidersHorizontal size={14}/>管理题型</button></div>
 <FadeList as="nav">{groups.map(([name,Icon,...ks])=><section key={name}>
 {ks.length===1&&ks[0]===name?<button aria-haspopup="menu" onContextMenu={e=>context(e,name,name,false)} className={'group direct '+(kind===name?'chosen':'')} onClick={()=>pick(name)}><Icon size={19}/><span title={name}>{name}</span>{rateBadge(name)}<small>{count(name)} / {goal(name)||'—'}</small></button>:<>
 <button aria-haspopup="menu" onContextMenu={e=>context(e,name,ks.includes(kind)?kind:ks[0],true)} className="group" aria-expanded={expanded.includes(name)} onClick={()=>toggleGroup(name)}><Icon size={19}/>{name}<ChevronDown className={expanded.includes(name)?'rotate-180':''} size={15}/></button>
 {expanded.includes(name)&&ks.map(k=><button key={k} aria-haspopup="menu" onContextMenu={e=>context(e,k,k,false)} onClick={()=>pick(k)} className={'topic '+(k===kind?'chosen':'')}><i/><span title={k}>{k}</span>{rateBadge(k)}<small>{count(k)} / {goal(k)||'—'}</small></button>)}
 </>}</section>)}</FadeList>
 <Focus/> <footer className="backupTools"><HardDrive size={15} aria-label="本地自动保存"/><button disabled={busy} title="导入 XML 备份" onClick={()=>transfer(false)}>导入</button><button disabled={busy} title="导出 XML 备份" onClick={()=>transfer(true)}>导出</button></footer>
 </aside>
 <main>
 <div className="bar" data-tauri-drag-region=""><button className="reportLink" onClick={()=>setPanel('weekly')}><ChartNoAxesCombined size={15}/>周报</button><button aria-label="窗口设置" title="窗口设置" onClick={()=>setPanel('prefs')}><SlidersHorizontal size={17}/></button><button aria-label="最小化" onClick={()=>win.minimize()}><Minus/></button><button aria-label="最大化" onClick={()=>win.toggleMaximize()}><Square/></button><button aria-label="关闭" onClick={()=>win.close()}><X/></button></div>
 <div className="heading flex items-center justify-between">
 <div><Calendar hero value={day} rows={rows} today={today} onPick={setDay}/></div>
 <div className="overview" aria-label="当日与累计练习统计">{overview()}</div></div>
 <div className="week flex items-center">
 <button className="weekArrow" aria-label="上一周" onClick={()=>setDay(shift(day,-7))}><ChevronLeft/></button>
 {Array.from('一二三四五六日',(s,i)=>{let d=shift(week,i);return <button key={s} disabled={d>today} className={'day '+(day===d?'active':'')} onClick={()=>setDay(d)}><span>{d===today?'今天':'周'+s}</span><b>{+d.slice(-2)}</b>{rows.some(r=>r.Time.startsWith(d))&&<i/>}</button>})}
 <button className="weekArrow" aria-label="下一周" disabled={shift(week,7)>today} onClick={()=>setDay(shift(day,7)>today?today:shift(day,7))}><ChevronRight/></button>
 {!same&&<button className="today" onClick={()=>setDay(today)}>今天</button>}</div>
 <div className="panels">
 <form className="focusCard" onSubmit={add}>
 <div className="flex items-center justify-between w-full"><button type="button" className="editKind" title="编辑当前题型" onClick={()=>show(true)}><h2>{kind}</h2><Pencil size={14}/></button><button type="button" className="soft" onClick={()=>setModal({type:'目标'})}><Target size={16}/>{target?'修改目标':'设置目标'}</button></div>
 <Dial unit={unit} done={done} target={target} k={kind}/>
 <div className="summary">{target?<><b>{Math.floor(Math.min(done/target,1)*100)}%</b>　{done>=target?'目标已达成':'还剩 '+(target-done)+' '+unit(kind)}</>:<>{same?'今日':'当日'}已练 {sum(daily.filter(r=>r.Kind===kind))} {unit(kind)}</>}<span className="overall" title={lifetime.n+' / '+lifetime.total+(points?' 分':' 道')}>累计{metric} <strong>{lifetime.rate}</strong></span></div>
 <div className="quick">{(info(kind).quick||defaults(info(kind).type)).map(n=><button type="button" key={n} className={+qty===n?'selected':''} onClick={()=>setQty(String(n))}>{n} {unit(kind)}</button>)}</div>
 <div className="scoreFields">
 <label>{unit(kind)==='篇'?'作文篇数':'做题数'}<input required aria-label={unit(kind)==='篇'?'作文篇数':'做题数'} type="number" min="1" max="999999" value={qty} onChange={e=>setQty(e.target.value)}/></label>
 <ScoreInputs essay={points} qty={qty} values={scores} change={setScores}/>
 <label>时间<input aria-label="时间" type="time" required value={time||now.toTimeString().slice(0,5)} onChange={e=>setTime(e.target.value)}/></label>
 </div>
 <button disabled={busy||invalid} className="primary"><Check size={20}/>{invalid?(points?'请检查满分和得分范围':'正确数应为 0 至 '+qty+' 的整数'):<>{same?'打卡':'补录'} {qty} {unit(kind)}{preview!=='—'&&' · '+metric+' '+preview}</>}</button>
 </form>
 <div className="rightStack">
 <button className="paceCard" onClick={()=>setModal({type:'目标'})} title="从本题型本周首次打卡到今天，含未打卡日。点击设置目标">
 <span className="paceHeading"><ChartNoAxesCombined size={17}/><b>{kind}</b>练习进度<Pencil size={14}/></span>
 <span className="paceNumbers">
 <span>本周日均<strong>{progress.average} {unit(kind)}</strong></span>
 <span>日均目标<strong>{pace?pace+' '+unit(kind):'去设置'}</strong></span>
 <span>{progress.completed?'达成用时':pace?'预计还需':'按本周还需'}<strong>{progress.completed?progress.completed+' 天':progress.left!=null?progress.left+' 天':target?'本周待打卡':'待设总量'}</strong></span>
 </span></button>
 <article><div className="flex items-center justify-between"><h2>{same?'今日':'当日'}明细 <small>{log.length} 笔</small></h2><TopicPicker list={list.filter(t=>!t.deleted||rows.some(r=>r.Kind===t.name))} value={filter} filtering onPick={select}/></div>

 <div className="scoreBand" title="未填写成绩的记录不计入比率">
 {scoreTypes.map(p=>{
  const score=accuracy(log,p)
  return <div key={String(p)}><span>{p?'申论得分率':'行测正确率'}</span><strong>{score.rate}</strong>
  <small>{score.total?score.n+' / '+score.total+(p?' 分':' 道 · 错 '+(score.total-score.n)+' 道'):'暂无成绩'}</small></div>
 })}</div>
 <FadeList className="logs" label="打卡明细" key={JSON.stringify([day,filter])}>{!log.length&&<div className="empty"><div className="sheet"><NotebookPen size={42} strokeWidth={1.5}/></div><b>{filter?'该题型暂无记录':'还没有打卡记录'}</b><p>{filter?'切换题型查看其他记录':'每次打卡都会在这里单独记录'}</p></div>}
 {log.map((r,i)=><div className="row" key={i}><span>{r.Time.slice(11,16)}</span><b>{r.Kind}</b><em>+{r.Count} {unit(r.Kind)}<small>{essay(r.Kind)?(r.Full==null?'未统计':r.Earned+'/'+r.Full+' 分 · '+percent(r.Earned,r.Full)):(r.Correct==null?'未统计':r.Correct+'/'+r.Count+' · '+percent(r.Correct,r.Count))}</small></em>
 <button title="修改" onClick={()=>{changeDate(day);setEditing({kind:r.Kind,qty:r.Count,correct:r.Correct??'',full:r.Full??'',earned:r.Earned??''});setModal({type:'修改',row:r})}}><Pencil/></button><button title="删除" onClick={()=>setModal({type:'删除',row:r})}><Trash2/></button></div>)}</FadeList>
 </article></div></div>
 </main>
 {panel==='weekly'&&<Weekly FadeList={FadeList} start={week} today={today} rows={rows} info={info} shift={shift} accuracy={accuracy} close={()=>setPanel(null)} go={d=>{setDay(d);select('');setPanel(null)}}/>}
 {panel==='prefs'&&<WindowPrefs close={()=>setPanel(null)}/>}
 {panel?.topic&&<DeleteTopic item={info(panel.topic)} close={()=>setPanel(null)} remove={remove} list={list} busy={busy} rows={rows}/>}
 {restore&&<Restore data={restore} count={rows.length} busy={busy} close={()=>previewRestore(null)} confirm={confirmRestore}/> }
 {menu&&<TopicMenu menu={menu} dismiss={openMenu}/> }
 {manage&&<Manager list={list} initialAction={manage.action} current={manage.topic||kind} goal={goal} rows={rows} busy={busy} finish={update} remove={remove} close={()=>show(false)}/>}
 {modal&&<dialog className={modal.type==='目标'?'goalDialog':modal.type==='修改'?'recordDialog':''} ref={dialog} onCancel={()=>setModal(null)}>
 <form onSubmit={submit}><div className="flex items-center justify-between"><h2>{modal.type==='目标'?goalKind+' · 练习目标':modal.type+'记录'}</h2><button type="button" onClick={()=>setModal(null)}><X/></button></div>
 {modal.type==='删除'?<p>确认删除 {modal.row.Time.slice(11,16)} 的{modal.row.Kind} {modal.row.Count} {unit(modal.row.Kind)}？</p>:<>
 {modal.row?<div className="recordFields">
 <div className="recordKind">题型<input type="hidden" name="kind" value={editing.kind}/>
 <TopicPicker list={list.filter(t=>!t.deleted||t.name===modal.row.Kind)} value={editing.kind} onPick={k=>setEditing({...editing,kind:k})}/></div>
 <div className="recordWhen"><div>日期<Calendar value={editDate} rows={rows} today={today} onPick={changeDate}/></div>
 <label>时间<input type="time" required name="time" defaultValue={modal.row.Time.slice(11,16)}/></label></div>
 <div className="recordNumbers"><label>{unit(editing.kind)==='篇'?'作文篇数':'做题数'}<input type="number" required name="qty" min="1" max="99999999" value={editing.qty} onChange={e=>setEditing({...editing,qty:e.target.value})}/></label>
 <ScoreInputs essay={essay(editing.kind)} qty={editing.qty} values={editing} change={setEditing} optional/></div>
 <ScoreSummary editing={editing} points={essay(editing.kind)}/>
 </div>:<GoalFields rows={rows} kind={goalKind} today={today} target={goal(goalKind)} pace={info(goalKind).pace||0} unit={unit(goalKind)}/>}
 </>}
 <button className="primary" disabled={busy}>{modal.type==='删除'?'确认删除':'保存'}</button></form></dialog>}
 {toast&&<div className="toast" role="status"><Check size={18}/>{toast}</div>}
 </>
}
document.addEventListener('copy',e=>{
 if(!document.activeElement?.matches('input:not([readonly]):not([disabled]),textarea:not([readonly]),[contenteditable=true]'))e.preventDefault()
})
const root=createRoot(document.getElementById('root'))
invoke('load').then(initial=>root.render(<App initial={initial}/>)).catch(e=>root.render(<div className="p-8">{String(e)}<button onClick={()=>getCurrentWindow().close()}>关闭</button></div>))






import Focus from './Focus.jsx'

function FadeList({as:Tag='div',children,className='',label}){
 const ref=useRef()
 React.useLayoutEffect(()=>{
  const box=ref.current
  function edges(){
   box.classList.toggle('above',box.scrollTop>1)
   box.classList.toggle('below',box.scrollHeight-box.scrollTop-box.clientHeight>1)
  }
  const watcher=new ResizeObserver(edges)
  watcher.observe(box)
  watcher.observe(box.firstElementChild)
  box.addEventListener('scroll',edges,{passive:true})
  edges()
  return ()=>{watcher.disconnect();box.removeEventListener('scroll',edges)}
 },[])
 return <Tag className={'fadeList '+className} aria-label={label} ref={ref} tabIndex={0}><div>{children}</div></Tag>
}





