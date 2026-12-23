#![windows_subsystem = "windows"]
mod backup;
mod desktop;
mod focus;
mod sites;
use std::{fs,io::Write,path::PathBuf,sync::Mutex};
use serde::{Deserialize,Serialize};

#[derive(Deserialize, Serialize)]
#[serde(rename_all="PascalCase",deny_unknown_fields)]
struct Entry { kind:String, time:String, count:u32,
 #[serde(default,skip_serializing_if="Option::is_none")]
 correct:Option<u32>,
 #[serde(default,skip_serializing_if="Option::is_none")]
 full:Option<f64>,
 #[serde(default,skip_serializing_if="Option::is_none")]
 earned:Option<f64> }

#[derive(Deserialize,Serialize,Default)]
struct Entries { #[serde(rename="Entry",default)] items:Vec<Entry> }

#[derive(Deserialize,Serialize)]
#[serde(rename_all="PascalCase")]
struct Book { records:Entries, goals:Entries, #[serde(default)] catalog:String }

struct Storage { path:PathBuf, snapshot:Mutex<Option<String>> }
fn read_file(path:&PathBuf)->Result<String,String>{
 match fs::read_to_string(path){
  Ok(s)=>Ok(s),
  Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(String::new()),
  Err(e)=>Err(e.to_string())
 }
}
#[tauri::command]
fn load(state:tauri::State<Storage>)->Result<Book,String>{
 let mut snapshot=state.snapshot.lock().unwrap();
 let raw=read_file(&state.path)?;
 let book=if raw.is_empty()&&!state.path.exists(){
  Book{records:Entries::default(),goals:Entries::default(),catalog:String::new()}
 }else{quick_xml::de::from_str(&raw).map_err(|e|format!("无法读取原记录，文件已保留。{}",e))?};
 *snapshot=Some(raw);
 Ok(book)
}
#[tauri::command]
fn save(state:tauri::State<Storage>,book:Book,restoring:Option<bool>)->Result<(),String>{
 if book.records.items.iter().any(|r| r.correct.is_some_and(|n| n>r.count)) {
  return Err("正确数不能大于做题数。".into());
 }
 if book.records.items.iter().any(|r|match (r.full,r.earned){
  (Some(f),Some(e))=>!(f>0. && e>=0. && e<=f && r.correct.is_none()),
  (None,None)=>false,
  _=>true
 }){return Err("请同时填写满分和得分，得分不能超过满分。".into())}
 let mut snapshot=state.snapshot.lock().unwrap();
 let path=&state.path;
 let xml=quick_xml::se::to_string(&book).map_err(|e|e.to_string())?;
 let write=||->std::io::Result<()>{
  fs::create_dir_all(path.parent().unwrap())?;
  if restoring.unwrap_or(false)&&path.exists(){
   let history=path.parent().unwrap().join("backups");
   fs::create_dir_all(&history)?;
   let stamp=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis();
   fs::copy(path,history.join(format!("before-import-{}.xml",stamp)))?;
  }
  let tmp=path.with_extension(format!("tmp-{}",std::process::id()));
  let mut f=fs::File::create(&tmp)?;
  f.write_all(xml.as_bytes())?;
  f.sync_all()?;
  drop(f);
  if path.exists(){fs::copy(path,path.with_extension("xml.bak"))?;}
  fs::rename(tmp,path)
 };
 if snapshot.as_ref()!=Some(&read_file(path)?){return Err("文件已在其他窗口修改，请重开后再试。".into())}
 write().map_err(|e|e.to_string())?;
 *snapshot=Some(xml);
 Ok(())
}
fn main(){
 let root=std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
 let folder=if std::env::var("GK_CHECK").as_deref()==Ok("1"){"acceptance"}else{"data"};
 let Some(event)=desktop::instance(&root.join(folder)) else{return};
 focus::background(root.join(folder).join("focus-background.img"));
 tauri::Builder::default()
  .manage(Storage{path:root.join(folder).join("book.xml"),snapshot:Mutex::new(None)})
  .manage(Mutex::new(focus::Clock::default()))
  .setup(move|app| {desktop::setup(app.handle(),event)?;focus::watch(app.handle().clone());Ok(())})
  .invoke_handler(tauri::generate_handler![load,save,desktop::close_mode,desktop::quit_app,focus::timer,focus::sound_data,backup::wallpaper,backup::sounds,backup::audio_data,backup::export_book,backup::import_book])
  .run(tauri::generate_context!()).expect("无法启动");
}



