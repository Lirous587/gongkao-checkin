import React,{useState,useEffect,useRef} from 'react'
import {invoke} from '@tauri-apps/api/core'
import Timer from '../node_modules/lucide-react/dist/esm/icons/timer.mjs'
import Music from '../node_modules/lucide-react/dist/esm/icons/music.mjs'
import Bell from '../node_modules/lucide-react/dist/esm/icons/bell.mjs'
import X from '../node_modules/lucide-react/dist/esm/icons/x.mjs'
import Rotate from '../node_modules/lucide-react/dist/esm/icons/rotate-ccw.mjs'
function defaults(){
 const d={caption:'关闭提醒',personal:true,work:25,breakTime:5,track:1,volume:28,mode:1,custom:'',sites:''}
 try{return {...d,...JSON.parse(localStorage.getItem('focus-v1'))}}catch{return d}
}
export default function Focus(){
 const [prefs,set]=useState(defaults),[rest,switchRest]=useState(false)
 const [status,update]=useState({seconds:0}),[err,error]=useState(''),[pending,wait]=useState(false)
 const [customImage,setImage]=useState(false),[loading,choose]=useState(false)
 async function imageAction(action){
  choose(true);error('')
  try{
   const exists=await invoke('wallpaper',{action})
   setImage(exists)
   if(action==='choose'&&exists)change({personal:true})
  }
  catch(e){error(String(e))}
  finally{choose(false)}
 }
 useEffect(()=>{imageAction('status')},[])
 const [files,setFiles]=useState([]),[fileBusy,fileLock]=useState(false),[playing,playingNow]=useState(false)
 const context=useRef(null),level=useRef(null),confirmDelete=useRef(null)
 const volume=useRef(prefs.volume),volumeLabel=useRef(),persist=useRef()
 function adjust(e){
  const v=Number(e.currentTarget.value)
  volume.current=v
  volumeLabel.current.textContent=v+'%'
  e.currentTarget.style.setProperty('--vol',v+'%')
  const ctx=context.current
  if(ctx&&level.current){
   const gain=level.current.gain
   gain.setTargetAtTime(v/100,ctx.currentTime,0.017)
  }
  clearTimeout(persist.current)
  persist.current=setTimeout(()=>{try{
   const current=JSON.parse(localStorage.getItem('focus-v1')||'{}')
   localStorage.setItem('focus-v1',JSON.stringify({...current,volume:v}))
  }catch{}},220)
 }
 function readyAudio(){
  if(!context.current){
   const ctx=new AudioContext()
   context.current=ctx
   level.current=ctx.createGain()
   level.current.gain.value=volume.current/100
   level.current.connect(ctx.destination)
  }
  if(context.current.state==='suspended')context.current.resume().catch(()=>error('无法启用音频设备'))
 }
 useEffect(()=>()=>{clearTimeout(persist.current);context.current?.close()},[])
 const custom=typeof prefs.track==='string'&&prefs.track.startsWith('noise-')
 async function library(action){
  fileLock(true);error('')
  try{
   const next=await invoke('sounds',{action,name:custom?prefs.track:''})
   setFiles(next)
   if(action==='add'){
    const added=next.find(n=>!files.includes(n))
    if(added)change({track:added},true)
   }else if(action==='remove'||(custom&&!next.includes(prefs.track)))change({track:0},true)
  }catch(e){error(String(e))}
  finally{fileLock(false)}
 }
 useEffect(()=>{library('list')},[])
 const ref=useRef(),version=useRef(0)
 const key=rest?'breakTime':'work',total=prefs[key]*60
 const {running,finished}=status,paused=!running&&status.seconds>0
 const left=finished?0:status.seconds||total
 const display=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
 const title=rest?'课间休息':'番茄专注'
 useEffect(()=>{
  if(!running||!prefs.track)return
  readyAudio()
  const ctx=context.current,output=level.current
  let closed=false,url
  const audio=new Audio()
  const source=ctx.createMediaElementSource(audio)
  source.connect(output)
  audio.loop=true
  audio.onplaying=()=>{if(!closed)playingNow(true)}
  audio.onerror=()=>{if(!closed)error('无法播放此文件，请选择有效的 MP3 或 WAV。')}
  const bytes=custom?invoke('audio_data',{name:prefs.track}):invoke('sound_data',{track:prefs.track})
  bytes.then(data=>{
   if(closed)return
   const mime=custom&&prefs.track.toLowerCase().endsWith('.mp3')?'audio/mpeg':'audio/wav'
   url=URL.createObjectURL(new Blob([data],{type:mime}))
   audio.src=url
   return audio.play()
  }).catch(()=>{if(!closed)error('音频无法播放，请检查文件或切换音效。')})
  return ()=>{closed=true;playingNow(false);audio.pause();source.disconnect();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url)}
 },[running,prefs.track])
 async function send(action,p=prefs){
  let v=action==='poll'?version.current:++version.current
  if(action!=='poll'){wait(true);error('')}
  try{
   if(action==='start'&&p.track)readyAudio()
   const result=await invoke('timer',{action,rest,seconds:status.seconds||total,mode:p.mode,custom:p.custom,sites:p.sites,caption:p.caption,personal:p.personal})
   if(v!==version.current)return
   update(result)
  }catch(e){error('计时器操作失败：'+String(e))}
  finally{if(action!=='poll')wait(false)}
 }
 useEffect(()=>{if(!running||pending)return
  const id=setInterval(()=>send('poll'),750)
  return ()=>clearInterval(id)
 },[running,pending,prefs.caption,prefs.personal,prefs.track])
 function change(patch,sound=false){
  const next={...prefs,...patch,volume:volume.current}
  set(next)
  try{localStorage.setItem('focus-v1',JSON.stringify(next))}catch{}
  if(sound){error('');if(running&&next.track)readyAudio()}
 }
 function select(b){if(b!==rest){switchRest(b);send('reset')}}
 return <>
 <button className="timerTab" onClick={()=>ref.current.showModal()}><Timer size={19}/>{title}<b>{finished?'已完成':paused?'已暂停':display}</b></button>
 <dialog ref={ref} className={'pom '+(rest?'rest':'')}>
 <div className="pomHeader"><h2>{title}</h2><button title="收起计时器" onClick={()=>ref.current.close()}><X size={18}/></button></div>
 <div className="pomContent">
 <section>
 <div className="segments">{['专注','休息'].map((s,i)=><button key={s} disabled={running||paused||pending} className={rest===!!i?'on':''} onClick={()=>select(!!i)}>{s}</button>)}</div>
 <div className="clockFace" style={{'--sweep':(total?left/total:0)*360+'deg'}}>
 <div><Timer size={24}/><strong>{display}</strong><span>{finished?'本轮已完成':paused?'已暂停':running?rest?'放松一下':'专注刷题中':rest?'休息时间':'准备专注'}</span></div></div>
 <div className="control"><button className="primary" disabled={pending||!total} onClick={()=>send(running?'pause':'start')}>{running?'暂停':paused?'继续':rest?'开始休息':'开始专注'}</button>
 <button title="结束并重置" disabled={pending} onClick={()=>send('reset')}><Rotate size={19}/></button></div>
 {finished?<button className="nextPhase" onClick={()=>select(!rest)}>{rest?'切换到专注':'切换到休息'}</button>:<p>收起面板或隐藏到托盘后仍会计时。</p>}
 <div className="backdropSettings">
 <div><strong>全屏提醒</strong><span>{customImage&&prefs.personal?'自选图片':'红色警示'}</span></div>
 <label className="captionEdit">按钮文字<input aria-label="按钮文字" value={prefs.caption} placeholder="关闭提醒" maxLength={12} onChange={e=>change({caption:e.target.value})} onBlur={e=>change({caption:e.target.value.trim()||'关闭提醒'})}/></label>
 <div><button disabled={loading} onClick={()=>imageAction('choose')}>{customImage?'更换图片':'选择背景图'}</button>
 {customImage&&<button disabled={loading} onClick={()=>change({personal:!prefs.personal})}>{prefs.personal?'使用默认':'使用自选'}</button>}
 <button disabled={loading||pending} onClick={()=>send('preview')}>全屏预览</button></div>
 </div>
 </section>
 <section>
 <h3><Timer/>时长设置</h3>
 <div className="timeFields">{[['专注','work'],['休息','breakTime']].map(([label,id])=><label key={id}>{label}<input aria-label={label+'分钟'} type="number" min="1" max="180" disabled={running||paused} value={prefs[id]} onChange={e=>change({[id]:e.target.value?Math.min(180,Math.max(1,Math.floor(+e.target.value))):''})} onBlur={()=>{if(!prefs[id])change({[id]:id==='work'?25:5})}}/>分</label>)}</div>
 <h3 className="soundTitle"><Music/>专注音效<button disabled={fileBusy||pending} onClick={()=>library('add')}>＋ 导入白噪音</button></h3>
 <select aria-label="专注音效" value={prefs.track} disabled={pending||fileBusy} onChange={e=>change({track:e.target.value.startsWith('noise-')?e.target.value:+e.target.value},true)}>
 {files.length>0&&<optgroup label="我的白噪音">{files.map(f=><option value={f} key={f}>{f.slice(6)}</option>)}</optgroup>}<option value="1">晴窗 · 轻钢琴</option><option value="2">晚风 · 柔和氛围</option><option value="3">白噪音 · 纯净</option><option value="4">棕噪音 · 低频</option><option value="5">窗边细雨</option><option value="6">潮汐海浪</option><option value="0">关闭音效</option></select>
 {custom&&<div className="soundLibrary"><span>{playing?'正在循环播放':'我的白噪音'}</span><button disabled={fileBusy||pending} onClick={()=>confirmDelete.current.showModal()}>删除音频</button></div>}
 <dialog className="deleteType" ref={confirmDelete}>
 <h2>删除这段白噪音？</h2><p>{custom?prefs.track.slice(6):''}</p>
 <p>只删除软件内的副本，保留原文件。</p>
 <div className="deleteChoices"><button onClick={()=>confirmDelete.current.close()}>取消</button><button onClick={()=>{confirmDelete.current.close();library('remove')}}>确认删除</button></div>
 </dialog>
 <label className="volume">音量<input aria-label="音量" type="range" min="0" max="100" defaultValue={volume.current} style={{'--vol':volume.current+'%'}} onInput={adjust}/><output ref={volumeLabel}>{volume.current}%</output></label>
 <h3><Bell/>分心提醒</h3>
 <select aria-label="分心提醒" value={prefs.mode} disabled={running} onChange={e=>change({mode:+e.target.value})}><option value="1">娱乐应用及非 AI 网页提醒</option><option value="2">只允许 WPS、刷题打卡和 AI 网页</option><option value="0">关闭检测</option></select>
 {prefs.mode!==0&&<input className="extra" aria-label="额外放行的 AI 域名" disabled={running} placeholder="补充 AI 域名，如 ai.example.com" maxLength={260} value={prefs.sites} onChange={e=>change({sites:e.target.value})}/>}
 {prefs.mode===1&&<input className="extra" placeholder="补充关键词，用逗号分隔" aria-label="补充娱乐应用或窗口关键词" disabled={running} value={prefs.custom} maxLength={180} onChange={e=>change({custom:e.target.value})}/>}
 <p>{err||(rest?'休息期间不检测前台应用。':!prefs.mode?'已关闭分心提醒。':'放行 DeepSeek、豆包、Kimi、ChatGPT 等。仅在专注时检查前台浏览器地址栏，分心约 2 秒后全屏提醒，按 Esc 关闭。继续分心会再次提醒。')}</p>
 </section></div>
 </dialog></>
}
