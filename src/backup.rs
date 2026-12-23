use super::{Book,Storage};
use std::{fs,io::Write,os::windows::ffi::OsStringExt,path::PathBuf};
extern "C"{fn backup_dialog(owner:isize,saving:i32,file:*mut u16,capacity:u32)->i32;}

async fn choose(window:tauri::Window,saving:i32)->Result<Option<PathBuf>,String>{
 let owner=window.hwnd().map_err(|e|e.to_string())?.0 as isize;
 std::thread::spawn(move||{
  let mut buf=vec![0u16;32768];
  if saving==1{
   let name="公考刷题打卡备份.xml".encode_utf16().collect::<Vec<_>>();
   buf[..name.len()].copy_from_slice(&name);
  }
  match unsafe{backup_dialog(owner,saving as i32,buf.as_mut_ptr(),buf.len() as u32)}{
   1=>{
    let n=buf.iter().position(|v|*v==0).unwrap_or(buf.len());
    Ok(Some(PathBuf::from(std::ffi::OsString::from_wide(&buf[..n]))))
   },
   0=>Ok(None),
   _=>Err("无法打开文件选择窗口".into())
  }
 }).join().map_err(|_|"文件选择失败".to_string())?
}
#[tauri::command]
pub async fn export_book(window:tauri::Window,state:tauri::State<'_,Storage>,book:Book)->Result<bool,String>{
 let Some(path)=choose(window,1).await? else{return Ok(false)};
 if !path.extension().is_some_and(|x|x.eq_ignore_ascii_case("xml")){return Err("请使用 .xml 扩展名".into())}
 if path==state.path || (path.exists() && state.path.exists() && path.canonicalize().ok()==state.path.canonicalize().ok()){
  return Err("请选择其他文件，不能覆盖当前账本".into())
 }
 let xml=quick_xml::se::to_string(&book).map_err(|e|e.to_string())?;
 let tmp=path.with_extension(format!("export-{}.tmp",std::process::id()));
 let mut f=fs::OpenOptions::new().create_new(true).write(true).open(&tmp).map_err(|e|e.to_string())?;
 f.write_all(xml.as_bytes()).and_then(|_|f.sync_all()).map_err(|e|e.to_string())?;
 drop(f);
 fs::rename(tmp,path).map_err(|e|e.to_string())?;
 Ok(true)
}
#[tauri::command]
pub async fn import_book(window:tauri::Window)->Result<Option<Book>,String>{
 let Some(path)=choose(window,0).await? else{return Ok(None)};
 let xml=fs::read_to_string(path).map_err(|e|e.to_string())?;
 let book:Book=quick_xml::de::from_str(xml.trim_start_matches('\u{feff}')).map_err(|_|"无法识别备份，请选择本软件导出的 XML 文件。".to_string())?;
 Ok(Some(book))
}

extern "C"{fn valid_wall(path:*const u16)->i32;}
#[tauri::command]
pub async fn wallpaper(window:tauri::Window,state:tauri::State<'_,Storage>,action:String)->Result<bool,String>{
 use std::os::windows::ffi::OsStrExt;
 let path=state.path.with_file_name("focus-background.img");
 if action=="choose"{
  if let Some(source)=choose(window,2).await?{
   if !matches!(source.extension().and_then(|s|s.to_str()).unwrap_or("").to_lowercase().as_str(),"png"|"jpg"|"jpeg"){
    return Err("请选择 JPG 或 PNG 图片".into())
   }
   let wide:Vec<u16>=source.as_os_str().encode_wide().chain(Some(0)).collect();
   if unsafe{valid_wall(wide.as_ptr())}==0{return Err("图片无法读取，或超过 5000 万像素".into())}
   std::fs::create_dir_all(path.parent().unwrap()).map_err(|e|e.to_string())?;
   let temp=path.with_extension("img.part");
   std::fs::copy(source,&temp).map_err(|e|e.to_string())?;
   std::fs::rename(temp,&path).map_err(|e|e.to_string())?;
  }
 }
 Ok(path.exists())
}

fn sound_files(dir:&PathBuf)->Result<Vec<String>,String>{
 if !dir.exists(){return Ok(vec![])}
 let mut files=vec![];
 for entry in fs::read_dir(dir).map_err(|e|e.to_string())?.flatten(){
  let name=entry.file_name().to_string_lossy().into_owned();
  if entry.file_type().is_ok_and(|t|t.is_file())&&name.starts_with("noise-")&&
     matches!(entry.path().extension().and_then(|x|x.to_str()).unwrap_or("").to_lowercase().as_str(),"mp3"|"wav"){
   files.push(name)
  }
 }
 files.sort();
 Ok(files)
}
#[tauri::command]
pub async fn sounds(window:tauri::Window,state:tauri::State<'_,Storage>,action:String,name:String)->Result<Vec<String>,String>{
 let dir=state.path.with_file_name("sounds");
 let files=sound_files(&dir)?;
 match action.as_str(){
  "add"=>{
   if let Some(src)=choose(window,3).await?{
    let file=src.file_name().and_then(|n|n.to_str()).ok_or("无法识别文件名")?;
    let name=format!("noise-{}",file);
    if !matches!(src.extension().and_then(|x|x.to_str()).unwrap_or("").to_lowercase().as_str(),"mp3"|"wav"){return Err("请选择 MP3 或 WAV 文件".into())}
    let len=fs::metadata(&src).map_err(|e|e.to_string())?.len();
    if len==0||len>128*1024*1024{return Err("请选择不超过 128 MB 的非空音频".into())}
    fs::create_dir_all(&dir).map_err(|e|e.to_string())?;
    let path=dir.join(&name);
    if path.exists(){return Err("同名音频已存在，请直接选择或先修改文件名".into())}
    let mut input=fs::File::open(&src).map_err(|e|e.to_string())?;
    let mut output=fs::OpenOptions::new().create_new(true).write(true).open(&path).map_err(|e|e.to_string())?;
    if let Err(e)=std::io::copy(&mut input,&mut output).and_then(|_|output.sync_all()){
     drop(output);let _=fs::remove_file(&path);return Err(e.to_string())
    }
   }
  },
  "remove" if files.contains(&name)=>fs::remove_file(dir.join(name)).map_err(|e|e.to_string())?,
  "list"=>return Ok(files),
  _=>return Err("音频不存在".into())
 }
 sound_files(&dir)
}
#[tauri::command]
pub async fn audio_data(state:tauri::State<'_,Storage>,name:String)->Result<tauri::ipc::Response,String>{
 let dir=state.path.with_file_name("sounds");
 if !sound_files(&dir)?.contains(&name){return Err("未找到音频".into())}
 Ok(tauri::ipc::Response::new(fs::read(dir.join(name)).map_err(|e|e.to_string())?))
}
