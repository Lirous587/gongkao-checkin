import Trend from '../node_modules/lucide-react/dist/esm/icons/chart-no-axes-combined.mjs'
import Target from '../node_modules/lucide-react/dist/esm/icons/target.mjs'
import Notes from '../node_modules/lucide-react/dist/esm/icons/notebook-pen.mjs'
import Feather from '../node_modules/lucide-react/dist/esm/icons/feather.mjs'
import React,{useEffect,useRef,useState} from 'react'
import {invoke} from '@tauri-apps/api/core'
import X from '../node_modules/lucide-react/dist/esm/icons/x.mjs'
import Left from '../node_modules/lucide-react/dist/esm/icons/chevron-left.mjs'
import Right from '../node_modules/lucide-react/dist/esm/icons/chevron-right.mjs'
import Trash from '../node_modules/lucide-react/dist/esm/icons/trash-2.mjs'

export function Panel({title,styleName,close,children}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog className={'extraPanel '+styleName} ref={ref} onCancel={close}>
 <div className="extraTitle"><h2>{title}</h2><button aria-label="关闭面板" onClick={close}><X size={19}/></button></div>
 {children}</dialog>
}
export function WindowPrefs({close}){
 const [keep,set]=useState(null)
 const [error,fail]=useState('')
 function apply(keep){invoke('close_mode',{keep}).then(set).catch(e=>fail(String(e)))}
 useEffect(()=>apply(null),[])
 return <Panel title="窗口设置" styleName="prefs" close={close}>
 <p>关闭主窗口时</p>
 {[true,false].map(value=><label key={String(value)}><input type="radio" name="closeMode" checked={keep===value} onChange={()=>apply(value)}/>{value?'隐藏到任务栏托盘':'退出应用'}</label>)}
 <p>{error||(keep?'托盘中单击番茄图标恢复窗口，右键可退出。专注计时、音效与提醒会继续运行。':'退出后，计时、音效与提醒都会停止。')}</p>
 <div className="deleteChoices"><button onClick={close}>完成</button><button onClick={()=>invoke('quit_app')}>立即退出</button></div>
 </Panel>
}
export function DeleteTopic({item,close,remove,list,busy,rows}){
 const fallback=!list.some(t=>t.name===item.group||(!t.hidden&&t.group===item.group&&t.name!==item.name))
 return <Panel title={'删除「'+item.name+'」？'} styleName="deleteType" close={close}>
 <p>将删除此题型及其目标。{rows.some(r=>r.Kind===item.name)&&'历史打卡和成绩会保留。'}{fallback&&'之后可按大类打卡。'}</p>
 <div className="deleteChoices"><button disabled={busy} onClick={close}>取消</button><button disabled={busy} onClick={async()=>{if(await remove(item,fallback))close()}}><Trash size={15}/>确认删除</button></div>
 </Panel>
}
export function Weekly({FadeList,start,today,rows,info,shift,accuracy,close,go}){
 const [week,set]=useState(start),[type,select]=useState(0)
 const end=shift(week,6)
 const data=rows.filter(r=>r.Time.slice(0,10)>=week&&r.Time.slice(0,10)<=end)
 const days=Array.from({length:7},(_,i)=>shift(week,i))
 const names=['行测','申论小题','申论作文']
 const qty=list=>list.reduce((n,r)=>n+r.Count,0)
 const byType=(items,i)=>items.filter(r=>info(r.Kind).type===i)
 const dist=days.map(d=>byType(data.filter(r=>r.Time.startsWith(d)),type))
 const peak=Math.max(1,...dist.map(qty))
 const groups=[...new Set(data.map(r=>r.Kind))].map(k=>[k,data.filter(r=>r.Kind===k)]).sort((a,b)=>info(a[0]).type-info(b[0]).type||qty(b[1])-qty(a[1]))
 const unit=i=>i===2?'篇':'道'
 const fmt=d=>d.slice(5).replace('-','/')
 const study=new Set(data.map(r=>r.Time.slice(0,10))).size
 const current=week<=today&&today<=end
 const range=week.slice(0,4)+' 年 '+fmt(week)+' – '+(end.slice(0,4)!==week.slice(0,4)?end.slice(0,4)+' 年 ':'')+fmt(end)
 const firstDay=shift(today,-((new Date(today+'T12:00').getDay()+6)%7))
 return <Panel title={<><Trend size={21}/>练习周报</>} styleName="weekly" close={close}>
 <div className="weekRange">
 <button aria-label="上一周周报" onClick={()=>set(shift(week,-7))}><Left size={16}/></button>
 <b>{range}</b>
 <button aria-label="下一周周报" disabled={current} onClick={()=>set(shift(week,7))}><Right size={16}/></button>
 {!current&&<button className="weekNow" onClick={()=>set(firstDay)}>本周</button>}
 <span>练习 <b>{study}</b> 天　·　<b>{data.length}</b> 笔打卡</span>
 </div>
 <div className="weekStats">{names.map((name,i)=>{
  const list=byType(data,i),score=accuracy(list,i!==0),Icon=[Target,Notes,Feather][i]
  return <button key={name} aria-pressed={type===i} onClick={()=>select(i)} title={'显示'+name+'每日练习量'}>
   <span><Icon size={16}/>{name}</span>
   <strong>{qty(list)} <small>{unit(i)}</small></strong>
   <span className="weekRate">{i?'得分率':'正确率'} <b>{score.rate}</b></span>
   <svg className="weekRing" viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="22" r="18"/>
    {score.total>0&&<circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray="100" strokeDashoffset={100-score.n/score.total*100}/>}
   </svg>
  </button>
 })}</div>
 <div className="reportPlot">
 <div className="weekCaption"><b>每日练习量</b><span>{names[type]} · 单位（{unit(type)}）</span></div>
 <div className="weekBars">{days.map((d,i)=>{
  const n=qty(dist[i]),date=fmt(d),future=d>today
  return <button key={d} aria-label={date+' '+n+unit(type)} title={future?date:date+' · '+n+unit(type)+' · '+accuracy(dist[i],type!==0).rate} disabled={future} onClick={()=>go(d)}>
   <div className="weekTrack"><div style={{'--amount':n?Math.max(6,100*n/peak)+'%':'0%'}}/></div>
   <div className="weekDay"><strong>{future?'':n}</strong><small className={d===today?'isToday':''}>{d===today?'今天':'周'+'一二三四五六日'[i]}</small><small>{date}</small></div>
  </button>
 })}</div>
 </div>
 <div className="weekCaption"><b>题型明细</b><span>申论总得分率 <strong>{accuracy(data,true).rate}</strong></span></div>
 <div className="reportLine reportHead"><span>题型</span><span>练习量</span><span>答对 / 已统计　或　得分 / 满分</span><span>正确率 / 得分率</span></div>
 <FadeList className="reportRows" key={week} label="周报题型明细">
 {groups.map(([k,list])=>{
  const t=info(k).type,{total,n,rate}=accuracy(list,t!==0)
  return <div className="reportLine" key={k}><b title={k}>{k}</b><span>{qty(list)} {unit(t)}</span><span>{total?n+' / '+total+(t?' 分':' 道'):'未统计'}</span><div className="reportScore"><div><div style={{width:total?(100*n/total)+'%':'0%'}}/></div>{rate}</div></div>
 })}
 {!groups.length&&<p>本周暂无打卡记录</p>}
 </FadeList>
 </Panel>
}

