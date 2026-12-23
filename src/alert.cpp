#include <windows.h>
#include <objidl.h>
#include <gdiplus.h>
#include <shlwapi.h>
#include <cwchar>
using namespace Gdiplus;
struct Imaging {
 ULONG_PTR token=0;
 Imaging(){GdiplusStartupInput options;GdiplusStartup(&token,&options,nullptr);}
 ~Imaging(){if(token)GdiplusShutdown(token);}
};
extern "C" int valid_wall(const wchar_t *path){
 Imaging api;
 Image img(path);
 return img.GetLastStatus()==Ok&&img.GetWidth()&&img.GetHeight()&&
  (unsigned long long)img.GetWidth()*img.GetHeight()<=50000000;
}
static void backdrop(Graphics& g,int w,int h,const wchar_t* file,const BYTE* bytes,UINT size){
 g.Clear(Color(23,9,12));
 auto cover=[&](Image& img,bool personal){
  if(img.GetLastStatus()!=Ok||!img.GetWidth()||!img.GetHeight())return false;
  float scale=max(float(w)/img.GetWidth(),float(h)/img.GetHeight());
  float width=scale*img.GetWidth(),height=scale*img.GetHeight();
  g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
  if(g.DrawImage(&img,(w-width)/2,(h-height)/2,width,height)!=Ok)return false;
  if(personal){
   LinearGradientBrush shade(Point(0,0),Point(0,h),Color(137,12,14,23),Color(188,10,12,21));
   g.FillRectangle(&shade,0,0,w,h);
  }
  return true;
 };
 if(file&&GetFileAttributesW(file)!=INVALID_FILE_ATTRIBUTES){
  Image img(file);if(cover(img,true))return;
 }
 IStream* stream=SHCreateMemStream(bytes,size);
 if(stream){
  {Image img(stream);cover(img,false);}
  stream->Release();
 }
}
static HWND alertWindow=nullptr;
extern "C" void end_notice(){
 HWND h=(HWND)InterlockedCompareExchangePointer((PVOID volatile*)&alertWindow,nullptr,nullptr);
 if(h)PostMessageW(h,WM_CLOSE,0,0);
}
struct Notice{
 int w,h,scale,seconds;bool preview,hover=false;ULONGLONG start;
 const wchar_t* label; HDC wall,frame; RECT action,close;
};
static void render(Notice& n){
 int w=n.w,h=n.h,s=n.scale,cx=w/2,cy=h/2;
 HDC dc=n.frame;
 BitBlt(dc,0,0,w,h,n.wall,0,0,SRCCOPY);
 SetBkMode(dc,TRANSPARENT);
 auto text=[&](LPCWSTR content,int y,int height,int weight,COLORREF color,LPCWSTR face=L"Microsoft YaHei UI"){
  HFONT f=CreateFontW(-height,0,0,0,weight,0,0,0,DEFAULT_CHARSET,0,0,ANTIALIASED_QUALITY,0,face);
  auto old=SelectObject(dc,f);RECT line={0,y-height,w,y+height};
  SetTextColor(dc,color);DrawTextW(dc,content,-1,&line,DT_CENTER|DT_VCENTER|DT_SINGLELINE|DT_NOPREFIX);
  SelectObject(dc,old);DeleteObject(f);
 };
 int secs=max(0,n.seconds-int((GetTickCount64()-n.start)/1000));
 wchar_t buf[32];swprintf_s(buf,L"%02d:%02d",secs/60,secs%60);
 text(n.preview?L"番 茄 专 注    /    提 醒 预 览":L"番 茄 专 注    /    分 心 提 醒",cy-s*30/100,s/43,600,RGB(255,202,175));
 text(L"回到练习，继续专注",cy-s*21/100,s/19,700,RGB(255,252,246));
 text(buf,cy-s*6/100,s/6,600,RGB(255,255,255),L"Segoe UI");
 text(L"本轮剩余时间",cy+s*6/100,s/42,400,RGB(243,234,232));
 RECT r=n.action;
 HBRUSH coral=CreateSolidBrush(n.hover?RGB(226,67,41):RGB(247,89,58));
 auto old=SelectObject(dc,coral);auto pen=SelectObject(dc,GetStockObject(NULL_PEN));
 RoundRect(dc,r.left,r.top,r.right,r.bottom,s/12,s/12);
 SelectObject(dc,old);SelectObject(dc,pen);DeleteObject(coral);
 text(n.label,(r.top+r.bottom)/2,min(s/38,(r.right-r.left-s/24)/max(1,(int)wcslen(n.label))),700,RGB(255,255,255));
 text(n.preview?L"按 Esc 返回设置":L"按 Esc 关闭提醒    ·    持续分心会再次提醒",cy+s*30/100,s/50,400,RGB(255,244,235));
 HPEN cross=CreatePen(PS_SOLID,max(2,s/350),RGB(255,255,255));
 auto prev=SelectObject(dc,cross);int x=(n.close.right+n.close.left)/2,y=(n.close.top+n.close.bottom)/2,d=s/80;
 MoveToEx(dc,x-d,y-d,nullptr);LineTo(dc,x+d,y+d);MoveToEx(dc,x+d,y-d,nullptr);LineTo(dc,x-d,y+d);
 SelectObject(dc,prev);DeleteObject(cross);
}
static BOOL CALLBACK findStudy(HWND h,LPARAM param){
 if(!IsWindowVisible(h)||!GetWindowTextLengthW(h))return TRUE;
 DWORD pid=0;GetWindowThreadProcessId(h,&pid);
 HANDLE p=OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,FALSE,pid);
 if(!p)return TRUE;
 wchar_t path[2048];DWORD len=2048;
 BOOL ok=QueryFullProcessImageNameW(p,0,path,&len);CloseHandle(p);
 if(!ok)return TRUE;
 auto name=wcsrchr(path,L'\\');if(!name)return TRUE;
 ++name;
 if(!_wcsicmp(name,L"wps.exe")||!_wcsicmp(name,L"wpspdf.exe")||!_wcsicmp(name,L"et.exe")||!_wcsicmp(name,L"wpp.exe")){
  *(HWND*)param=h;return FALSE;
 }
 return TRUE;
}
static LRESULT CALLBACK alertProc(HWND h,UINT msg,WPARAM wp,LPARAM lp){
 auto n=(Notice*)GetWindowLongPtrW(h,GWLP_USERDATA);
 if(!n)return DefWindowProcW(h,msg,wp,lp);
 POINT pt={(short)LOWORD(lp),(short)HIWORD(lp)};
 if(msg==WM_MOUSEMOVE){
  bool active=PtInRect(&n->action,pt)!=0;
  if(active!=n->hover){n->hover=active;InvalidateRect(h,nullptr,FALSE);}
  SetCursor(LoadCursorW(nullptr,MAKEINTRESOURCEW((active||PtInRect(&n->close,pt))?32649:32512)));return 0;
 }
 if((msg==WM_LBUTTONUP&&PtInRect(&n->action,pt))||(msg==WM_KEYDOWN&&wp==VK_RETURN)){
  HWND study=nullptr;
  if(!n->preview)EnumWindows(findStudy,(LPARAM)&study);
  if(study){if(IsIconic(study))ShowWindowAsync(study,SW_RESTORE);SetForegroundWindow(study);}
  DestroyWindow(h);return 0;
 }
 if(msg==WM_CLOSE||(msg==WM_LBUTTONUP&&PtInRect(&n->close,pt))||(msg==WM_KEYDOWN&&wp==VK_ESCAPE)||msg==WM_HOTKEY||msg==WM_DISPLAYCHANGE){
  DestroyWindow(h);return 0;
 }
 if(msg==WM_DESTROY){UnregisterHotKey(h,1);PostQuitMessage(0);return 0;}
 if(msg==WM_TIMER){
  if(GetTickCount64()-n->start>=1000ULL*n->seconds)DestroyWindow(h);
  else InvalidateRect(h,nullptr,FALSE);return 0;
 }
 if(msg==WM_PAINT){
  PAINTSTRUCT ps;HDC dest=BeginPaint(h,&ps);render(*n);
  BitBlt(dest,0,0,n->w,n->h,n->frame,0,0,SRCCOPY);EndPaint(h,&ps);return 0;
 }
 return DefWindowProcW(h,msg,wp,lp);
}
extern "C" void practice_alert(const wchar_t* text,int warning,const wchar_t* file,int seconds,const wchar_t* label,const BYTE* bytes,UINT size){
 LPCWSTR title=L"公考刷题打卡 · 番茄专注";
 if(!warning){MessageBoxW(nullptr,text,title,MB_TOPMOST|MB_SETFOREGROUND|MB_ICONINFORMATION);return;}
 Imaging api;
 MONITORINFO monitor={sizeof(MONITORINFO)};
 if(!GetMonitorInfoW(MonitorFromWindow(GetForegroundWindow(),MONITOR_DEFAULTTONEAREST),&monitor))return;
 RECT r=monitor.rcMonitor;
 int w=r.right-r.left,h=r.bottom-r.top,s=min(h,w),x=w/2,y=h/2;
 Notice n={w,h,s,seconds,warning==2,false,GetTickCount64()};
 n.label=label;
 n.action={x-s/6,y+s*15/100,x+s/6,y+s*23/100};
 n.close={w-s/11,s/40,w-s/40,s/11};
 WNDCLASSW wc={};wc.lpfnWndProc=alertProc;wc.hInstance=GetModuleHandleW(nullptr);
 wc.hCursor=LoadCursor(nullptr,IDC_ARROW);wc.lpszClassName=L"GKFocusNotice";
 RegisterClassW(&wc);
 HWND win=CreateWindowExW(WS_EX_TOPMOST|WS_EX_TOOLWINDOW,wc.lpszClassName,title,WS_POPUP,
  r.left,r.top,w,h,nullptr,nullptr,wc.hInstance,nullptr);
 if(!win)return;
 HDC dest=GetDC(win);
 n.wall=CreateCompatibleDC(dest);n.frame=CreateCompatibleDC(dest);
 HBITMAP bg=CreateCompatibleBitmap(dest,w,h),frame=CreateCompatibleBitmap(dest,w,h);
 ReleaseDC(win,dest);
 auto oldBg=SelectObject(n.wall,bg),oldFrame=SelectObject(n.frame,frame);
 {Graphics g(n.wall);backdrop(g,w,h,file,bytes,size);}
 SetWindowLongPtrW(win,GWLP_USERDATA,(LONG_PTR)&n);
 if(!n.preview)InterlockedExchangePointer((PVOID volatile*)&alertWindow,win);
 SetTimer(win,1,1000,nullptr);
 SetWindowPos(win,HWND_TOPMOST,r.left,r.top,w,h,SWP_SHOWWINDOW);
 SetForegroundWindow(win);
 RegisterHotKey(win,1,MOD_NOREPEAT,VK_ESCAPE);
 UpdateWindow(win);
 if(!n.preview)MessageBeep(MB_ICONWARNING);
 MSG m;while(GetMessageW(&m,nullptr,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}
 if(!n.preview)InterlockedExchangePointer((PVOID volatile*)&alertWindow,nullptr);
 SelectObject(n.wall,oldBg);SelectObject(n.frame,oldFrame);
 DeleteObject(bg);DeleteObject(frame);DeleteDC(n.wall);DeleteDC(n.frame);
}
