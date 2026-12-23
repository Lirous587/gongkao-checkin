use tauri::{Manager,AppHandle,menu::{Menu,MenuItem},tray::{TrayIconBuilder,TrayIconEvent,MouseButton,MouseButtonState}};
use std::sync::atomic::{AtomicBool,Ordering};
static KEEP:AtomicBool=AtomicBool::new(true);

#[link(name="kernel32")]
extern "system"{
 fn CreateEventW(sa:usize,manual:i32,initial:i32,name:*const u16)->isize;
 fn SetEvent(h:isize)->i32;
 fn WaitForSingleObject(h:isize,timeout:u32)->u32;
 fn GetLastError()->u32;
}
pub fn instance(root:&std::path::Path)->Option<isize>{
 use std::hash::{Hash,Hasher};
 let mut hash=std::collections::hash_map::DefaultHasher::new();
 root.hash(&mut hash);
 let name=format!("Local\\PracticeDesk-{:x}\0",hash.finish()).encode_utf16().collect::<Vec<_>>();
 unsafe{
  let h=CreateEventW(0,0,0,name.as_ptr());
  if h!=0&&GetLastError()==183{SetEvent(h);None}else{Some(h)}
 }
}
fn restore(app:&AppHandle){
 if let Some(w)=app.get_webview_window("main"){
  let _=w.show();
  if w.is_minimized().unwrap_or(false){let _=w.unminimize();}
  let _=w.set_focus();
 }
}
fn pref(app:&AppHandle)->std::path::PathBuf{app.state::<crate::Storage>().path.with_file_name("close-mode.txt")}
#[tauri::command]
pub fn close_mode(app:AppHandle,keep:Option<bool>)->Result<bool,String>{
 if let Some(value)=keep{
  let path=pref(&app);
  std::fs::create_dir_all(path.parent().unwrap()).and_then(|_|std::fs::write(path,if value{"tray"}else{"exit"})).map_err(|e|e.to_string())?;
  KEEP.store(value,Ordering::Relaxed);
 }
 Ok(KEEP.load(Ordering::Relaxed))
}
#[tauri::command]
pub fn quit_app(app:AppHandle){quit(&app)}

const SIZE_FILE:&str="window-size.txt";
fn saved_size(app:&AppHandle)->Option<(bool,f64,f64)>{
 let saved=std::fs::read_to_string(pref(app).with_file_name(SIZE_FILE)).ok()?;
 let mut fields=saved.split_whitespace();
 let maximized=match fields.next()?{"max"=>true,"normal"=>false,_=>return None};
 let width=fields.next()?.parse::<f64>().ok()?;
 let height=fields.next()?.parse::<f64>().ok()?;
 ((1.0..=32768.0).contains(&width)&&(1.0..=32768.0).contains(&height)).then_some((maximized,width,height))
}

fn remember_size(window:&tauri::WebviewWindow){
 extern "C" {fn main_window_size(hwnd:isize,width:*mut i32,height:*mut i32)->i32;}
 let (Ok(hwnd),Ok(scale))=(window.hwnd(),window.scale_factor()) else{return};
 let (mut width,mut height)=(0,0);
 let mode=match unsafe{main_window_size(hwnd.0 as isize,&mut width,&mut height)}{
  0=>"normal",1=>"max",_=>return
 };
 let path=pref(window.app_handle()).with_file_name(SIZE_FILE);
 let value=format!("{mode} {} {}",width as f64/scale,height as f64/scale);
 let _=std::fs::create_dir_all(path.parent().unwrap()).and_then(|_|std::fs::write(path,value));
}
fn quit(app:&AppHandle){
 if let Some(w)=app.get_webview_window("main"){
  if w.is_visible().unwrap_or(false){remember_size(&w);}
 }
 app.exit(0)
}
pub fn setup(app:&AppHandle,event:isize)->tauri::Result<()>{
 let test=std::env::var("GK_CHECK").as_deref()==Ok("1");
 KEEP.store(std::fs::read_to_string(pref(app)).map(|v|v=="tray").unwrap_or(!test),Ordering::Relaxed);
 let show=MenuItem::with_id(app,"restore","打开刷题打卡",true,None::<&str>)?;
 let exit_item=MenuItem::with_id(app,"exit","退出应用",true,None::<&str>)?;
 let menu=Menu::with_items(app,&[&show,&exit_item])?;
 TrayIconBuilder::new().icon(app.default_window_icon().unwrap().clone()).tooltip("公考刷题打卡")
  .menu(&menu).show_menu_on_left_click(false)
  .on_menu_event(|app,e|match e.id().as_ref(){"restore"=>restore(app),"exit"=>quit(app),_=>()})
  .on_tray_icon_event(|tray,e|if matches!(e,TrayIconEvent::Click{button:MouseButton::Left,button_state:MouseButtonState::Up,..}){restore(tray.app_handle())})
  .build(app)?;
 if let Some(w)=app.get_webview_window("main"){
  let mut maximized=true;
  if let Some((mode,width,height))=saved_size(app){
   extern "C" {fn resize_main_window(hwnd:isize,width:i32,height:i32);}
   let scale=w.scale_factor()?;
   unsafe{resize_main_window(w.hwnd()?.0 as isize,(width*scale).round() as i32,(height*scale).round() as i32);}
   w.center()?;
   maximized=mode;
  }
  if maximized{w.maximize()?;}
  w.show()?;
  let window=w.clone();
  w.on_window_event(move|e|if let tauri::WindowEvent::CloseRequested{api,..}=e{
   remember_size(&window);
   if KEEP.load(Ordering::Relaxed)&&window.hide().is_ok(){api.prevent_close()}
  });
 }
 if event!=0{
  let handle=app.clone();
  std::thread::spawn(move||while unsafe{WaitForSingleObject(event,u32::MAX)}==0{restore(&handle)});
 }
 Ok(())
}
