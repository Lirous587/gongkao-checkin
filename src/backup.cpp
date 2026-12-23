#include <windows.h>
#include <commdlg.h>
#include <objbase.h>

// Use outer bounds on both paths so the frameless window shadow isn't added twice.
extern "C" void resize_main_window(HWND hwnd, int width, int height) {
    MONITORINFO info = {sizeof(MONITORINFO)};
    if (GetMonitorInfoW(MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), &info)) {
        width = min(width, info.rcWork.right - info.rcWork.left);
        height = min(height, info.rcWork.bottom - info.rcWork.top);
    }
    SetWindowPos(hwnd, nullptr, 0, 0, width, height, SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
}

// Keep the normal bounds even when closing a maximized or minimized window.
extern "C" int main_window_size(HWND hwnd, int* width, int* height) {
    WINDOWPLACEMENT placement = {sizeof(WINDOWPLACEMENT)};
    if (!GetWindowPlacement(hwnd, &placement)) return -1;
    const RECT& rect = placement.rcNormalPosition;
    *width = rect.right - rect.left;
    *height = rect.bottom - rect.top;
    return IsZoomed(hwnd) || (IsIconic(hwnd) && (placement.flags & WPF_RESTORETOMAXIMIZED));
}

// An owned native file picker keeps file access tied to the user's choice.
extern "C" int backup_dialog(HWND owner, int saving, wchar_t* file, DWORD capacity) {
    bool picture=saving==2,audio=saving==3;
    if(picture||audio)saving=0;
    HRESULT init=CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
    OPENFILENAMEW ofn={};
    ofn.lStructSize=sizeof(ofn);
    ofn.hwndOwner=owner;
    ofn.lpstrFile=file;
    ofn.nMaxFile=capacity;
    ofn.lpstrTitle=audio?L"导入白噪音":picture?L"选择提醒背景":saving?L"导出刷题备份":L"选择刷题备份";
    ofn.lpstrFilter=audio?L"音频文件 (*.mp3;*.wav)\0*.mp3;*.wav\0":picture?L"本地图片 (*.jpg;*.jpeg;*.png)\0*.jpg;*.jpeg;*.png\0":saving?L"刷题备份 (*.xml)\0*.xml\0":L"刷题备份 (*.xml;*.bak)\0*.xml;*.bak\0";
    ofn.lpstrDefExt=audio?L"mp3":picture?L"jpg":L"xml";
    ofn.Flags=OFN_EXPLORER|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST|OFN_HIDEREADONLY|
        (saving?OFN_OVERWRITEPROMPT:OFN_FILEMUSTEXIST);
    BOOL ok=saving?GetSaveFileNameW(&ofn):GetOpenFileNameW(&ofn);
    int result=ok?1:(CommDlgExtendedError()?-1:0);
    if(SUCCEEDED(init))CoUninitialize();
    return result;
}
