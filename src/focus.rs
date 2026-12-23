use std::{sync::{Mutex,atomic::{AtomicBool,Ordering}},time::{Instant,Duration},thread};
use serde::Serialize;

#[link(name="user32")]
extern "system" {
 fn GetForegroundWindow()->isize;
 fn GetWindowThreadProcessId(hwnd:isize,pid:*mut u32)->u32;
 fn GetWindowTextW(hwnd:isize,title:*mut u16,max:i32)->i32;

}
#[link(name="kernel32")]
extern "system" {
 fn OpenProcess(access:u32,inherit:i32,pid:u32)->isize;
 fn QueryFullProcessImageNameW(h:isize,flags:u32,buf:*mut u16,n:*mut u32)->i32;
 fn CloseHandle(h:isize)->i32;
}
extern "C" {fn practice_alert(text:*const u16,warning:i32,path:*const u16,seconds:i32,label:*const u16,bytes:*const u8,size:u32);fn end_notice();fn browser_address(h:isize,out:*mut u16,size:i32)->i32;}
fn distracted(strict:bool,custom:&str,sites:&str)->bool{
 unsafe{
  let h=GetForegroundWindow();
  let mut pid=0;
  GetWindowThreadProcessId(h,&mut pid);
  if pid==0||pid==std::process::id(){return false}
  let handle=OpenProcess(0x1000,0,pid);
  if handle==0{return false}
  let mut buf=[0u16;2048];
  let mut n=buf.len() as u32;
  let ok=QueryFullProcessImageNameW(handle,0,buf.as_mut_ptr(),&mut n);
  CloseHandle(handle);
  if ok==0{return false}
  let path=String::from_utf16_lossy(&buf[..n as usize]).to_lowercase();
  let app=path.rsplit('\\').next().unwrap_or("").trim_end_matches(".exe");
  if matches!(app,"wps"|"et"|"wpp"|"wpspdf"|"wpscloudsvr"|"wpscenter"|"wpsoffice"|"wpsnote"|"ksomisc"|"lockapp"|"shellexperiencehost"|"searchhost"|"startmenuexperiencehost")||path.contains("\\kingsoft\\wps office\\"){return false}
  if matches!(app,"chrome"|"msedge"|"firefox"|"brave"|"opera"|"opera_gx"|"vivaldi"|"360se"|"360chrome"|"360chromex"|"qqbrowser"|"quark"|"arc"|"iexplore"|"chromium"|"sogouexplorer"|"maxthon"|"waterfox"|"zen"|"librewolf"|"browser"|"ucbrowser"|"yandex"|"thorium"|"floorp"|"360browser"|"baidubrowser"|"liebao"|"hao123"|"comet"){
   let mut address=[0u16;8192];
   let len=browser_address(h,address.as_mut_ptr(),address.len() as i32);
   return GetForegroundWindow()==h && (len<=0||!crate::sites::allowed(&String::from_utf16_lossy(&address[..len as usize]),sites))
  }
  if strict{return true}
  if matches!(app,"steam"|"steamwebhelper"|"epicgameslauncher"|"wegame"|"battle.net"|"leagueclientux"|"league of legends"|"valorant-win64-shipping"|"cs2"|"dota2"|"genshinimpact"|"yuanshen"|"starrail"|"zenlesszonezero"|"monsterhunterwilds"|"tslgame"|"douyin"|"bilibili"|"iqiyiclient"|"qqlive"|"youku"|"wechat"|"weixin"|"qq"|"discord"|"huya"|"douyu"|"telegram")||path.contains("\\steamapps\\common\\"){return true}
  if custom.is_empty(){return false}
  let len=GetWindowTextW(h,buf.as_mut_ptr(),buf.len() as i32);
  let title=String::from_utf16_lossy(&buf[..len as usize]).to_lowercase();
  custom.split([',','，','、',';','；']).map(str::trim).any(|k|!k.is_empty()&&(app.contains(k)||title.contains(k)))
 }
}
static ALERT:AtomicBool=AtomicBool::new(false);
static DEFAULT_IMAGE:&[u8]=include_bytes!("warning.png");
static OPTIONS:Mutex<(String,bool)>=Mutex::new((String::new(),true));
static WALL:std::sync::OnceLock<Vec<u16>>=std::sync::OnceLock::new();
pub fn background(path:std::path::PathBuf){
 use std::os::windows::ffi::OsStrExt;
 let _=WALL.set(path.as_os_str().encode_wide().chain(Some(0)).collect());
}
fn notice(message:&'static str,mode:i32,seconds:u32){
 let warning=mode!=0;
 if warning&&ALERT.swap(true,Ordering::SeqCst){return}
 thread::spawn(move||{
  let wide=|s:&str|s.encode_utf16().chain(Some(0)).collect::<Vec<_>>();
  let (label,custom)=OPTIONS.lock().unwrap().clone();
  let caption=if label.trim().is_empty(){"关闭提醒"}else{label.trim()};
  let file=if custom{WALL.get().unwrap().as_ptr()}else{std::ptr::null()};
  unsafe{practice_alert(wide(message).as_ptr(),mode,file,seconds as i32,wide(caption).as_ptr(),DEFAULT_IMAGE.as_ptr(),DEFAULT_IMAGE.len() as u32);}
  if warning{ALERT.store(false,Ordering::SeqCst)}
 });
}

// Original 16-bar arpeggio. Wrap each note's release into the next loop.
#[tauri::command]
pub async fn sound_data(track:u8)->Result<tauri::ipc::Response,String>{
 if !(1..=6).contains(&track){return Err("未知音效".into())}
 let wav=tauri::async_runtime::spawn_blocking(move||score(track)).await.map_err(|e|e.to_string())?;
 Ok(tauri::ipc::Response::new(wav))
}
fn score(track:u8)->Vec<u8>{
 const RATE:usize=22050;
 let beat=if track==1{0.75}else{1.0};
 let len=(RATE as f32*beat*64.) as usize;
 let mut samples=vec![0f32;len];
 if track>=3{
  let mut seed=41871u32;
  let mut bass=0f32;let mut soft=0f32;let mut drop=0f32;
  let mut phase=0f32;let mut speed=0f32;
  for (i,s) in samples.iter_mut().enumerate(){
   seed=seed.wrapping_mul(1664525).wrapping_add(1013904223);
   let white=seed as f32/2147483648.-1.;
   bass=bass*0.995+white*0.055;
   soft=soft*0.84+white*0.16;
   let t=i as f32/RATE as f32;
   *s=match track{
    3=>white*0.18,
    4=>bass*0.33,
    5=>{
     if seed%1301==0{drop=0.085;speed=0.32+white*0.14;phase=0.;}
     phase+=speed;drop*=0.997;
     soft*0.38+white*0.044+drop*phase.sin()
    },
    _=>(soft*0.5+bass*0.24)*(0.65+0.28*(std::f32::consts::TAU*t/8.).sin()+0.07*(std::f32::consts::TAU*t/16.).sin())
   };
   *s*=((i.min(len-1-i) as f32)/300.).min(1.);
  }
 }else{
 let chords=[[48,55,62,64,67],[43,55,59,62,69],[45,52,60,64,67],[41,53,57,60,67],
 [50,57,60,65,69],[40,52,59,64,67],[41,53,60,64,69],[43,55,62,65,69]];
 let melody=[72,71,69,67,65,67,69,71,76,74,72,69,65,64,62,67];
 for bar in 0..16{
  let c=chords[bar%8];
  for (pos,key,gain) in [(0.,c[0],0.30),(0.5,c[1],0.14),(1.,c[2],0.17),(1.5,c[3],0.12),(2.,melody[bar],0.18),(3.,c[4],0.11)]{
   let f=440.*2f32.powf((key as f32-69.)/12.)*std::f32::consts::TAU;
   let start=((4.*bar as f32+pos)*beat*RATE as f32) as usize;
   for i in 0..(RATE*5){
    let t=i as f32/RATE as f32;
    let phase=t*f;
    let wave=if track==1{phase.sin()+0.22*(phase*2.001).sin()+0.06*(phase*3.002).sin()}else{phase.sin()+0.32*(phase*1.003).sin()};
    let env=if track==1{(t*42.).min(1.)*(-1.45*t).exp()}else{(t*3.).min(1.)*(-0.88*t).exp()};
    samples[(i+start)%len]+=gain*wave*env*(5.-t).min(1.);
   }
  }
 }
 }
 let mut wav=Vec::with_capacity(44+len*2);
 wav.extend(b"RIFF");wav.extend(((36+len*2)as u32).to_le_bytes());
 wav.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
 wav.extend((RATE as u32).to_le_bytes());wav.extend(((RATE*2)as u32).to_le_bytes());
 wav.extend(b"\x02\0\x10\0data");wav.extend(((len*2)as u32).to_le_bytes());
 for s in samples{wav.extend(((s*28000.) as i16).to_le_bytes());}
 wav
}
#[derive(Default)]
pub struct Clock{
 end:Option<Instant>,rest:bool,mode:u8,custom:String,sites:String,away:Option<Instant>,remaining:u32,finished:bool,
}
impl Clock{
 fn tick(&mut self,inspect:Option<bool>)->u32{
  let Some(end)=self.end else{return self.remaining};
  let now=Instant::now();
  self.remaining=end.saturating_duration_since(now).as_secs_f64().ceil() as u32;
  if self.remaining==0{
   self.end=None;self.finished=true;
   unsafe{end_notice();}
   notice(if self.rest{"休息结束，可以开始下一轮刷题了。"}else{"专注完成！记得打卡，起来活动一下吧。"},0,0);
  }else if let Some(away)=inspect{
   if !away||ALERT.load(Ordering::SeqCst){self.away=None}
   else if self.away.get_or_insert(now).elapsed()>=Duration::from_millis(1700){
    notice("请回到 WPS 继续刷题\n\n当前窗口不在专注范围内。继续停留将再次提醒。",1,self.remaining);
    self.away=None;
   }
  }
  self.remaining
 }
}
#[derive(Serialize)]
pub struct Status{seconds:u32,running:bool,finished:bool}
#[tauri::command]
pub fn timer(state:tauri::State<Mutex<Clock>>,action:String,caption:String,personal:bool,seconds:u32,rest:bool,mode:u8,custom:String,sites:String)->Status{
 *OPTIONS.lock().unwrap()=(caption.chars().filter(|x|!x.is_control()).take(12).collect(),personal);
 let mut c=state.lock().unwrap();
 c.tick(None);
 match action.as_str(){
  "start"=>{
   c.rest=rest;c.finished=false;c.away=None;
   c.mode=mode;c.sites=sites.to_lowercase();c.custom=custom.trim().to_lowercase();
   c.end=Some(Instant::now()+Duration::from_secs(seconds.clamp(1,10800) as u64));
  }
  "preview"=>notice("",2,if c.remaining>0{c.remaining}else{seconds.max(1)}),
  "pause"|"reset"=>{unsafe{end_notice();}c.end=None;c.away=None;if action=="reset"{c.remaining=0;c.finished=false}}
  _=>()
 }
 Status{seconds:c.tick(None),running:c.end.is_some(),finished:c.finished}
}
pub fn watch(app:tauri::AppHandle){
 use tauri::Manager;
 thread::spawn(move||loop{
  thread::sleep(Duration::from_millis(220));
  let state=app.state::<Mutex<Clock>>();
  let (end,mode,custom,sites)={
   let mut clock=state.lock().unwrap();
   clock.tick(None);
   if clock.end.is_none()||clock.rest||clock.mode==0{continue}
   (clock.end,clock.mode,clock.custom.clone(),clock.sites.clone())
  };
  // UI Automation can wait on the browser. Leave pause and reset available.
  let away=distracted(mode==2,&custom,&sites);
  let mut clock=state.lock().unwrap();
  if clock.end==end{clock.tick(Some(away));}
 });
}

