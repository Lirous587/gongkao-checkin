#include <windows.h>
#include <UIAutomation.h>
#include <wrl/client.h>
using Microsoft::WRL::ComPtr;

struct Text {
    BSTR value = nullptr;
    ~Text() { SysFreeString(value); }
    bool has(const wchar_t* key) const { return value && wcsstr(value,key); }
};

// Only use browser chrome. Never read document text or form values.
static bool address(IUIAutomationElement* e) {
    Text id, name;
    e->get_CurrentAutomationId(&id.value);
    e->get_CurrentName(&name.value);
    return id.has(L"urlbar-input") || id.has(L"addressEditBox") ||
        id.has(L"omnibox") || name.has(L"地址栏") || name.has(L"地址和搜索") ||
        name.has(L"搜索或输入网址") || name.has(L"搜索或输入地址") ||
        name.has(L"Address and search") || name.has(L"Address bar") ||
        name.has(L"Search with") || name.has(L"地址列");
}

static int inspect(IUIAutomationTreeWalker* walker, IUIAutomationElement* parent,
                   int depth, int& budget, wchar_t* out, int size) {
    if (depth > 16 || budget <= 0) return 0;
    ComPtr<IUIAutomationElement> e;
    walker->GetFirstChildElement(parent, &e);
    while(e && --budget >= 0) {
        CONTROLTYPEID ty = 0;
        if (FAILED(e->get_CurrentControlType(&ty))) return 0;
        if (ty == UIA_EditControlTypeId && address(e.Get())) {
            ComPtr<IUIAutomationValuePattern> pattern;
            Text url;
            if (SUCCEEDED(e->GetCurrentPatternAs(UIA_ValuePatternId,IID_PPV_ARGS(&pattern))) &&
                pattern && SUCCEEDED(pattern->get_CurrentValue(&url.value)) && url.value) {
                int n = (int)SysStringLen(url.value);
                if (n>0 && n<size) { CopyMemory(out,url.value,n*sizeof(wchar_t)); return n; }
            }
        } else if (ty!=UIA_DocumentControlTypeId && ty!=UIA_TabItemControlTypeId &&
                   ty!=UIA_ButtonControlTypeId && ty!=UIA_ListControlTypeId &&
                   ty!=UIA_MenuControlTypeId && ty!=UIA_TextControlTypeId) {
            int n=inspect(walker,e.Get(),depth+1,budget,out,size);
            if(n) return n;
        }
        ComPtr<IUIAutomationElement> next;
        walker->GetNextSiblingElement(e.Get(),&next);
        e=next;
    }
    return 0;
}

extern "C" int browser_address(HWND h,wchar_t* out,int size) {
    struct Automation {
        HRESULT init = CoInitializeEx(nullptr,COINIT_MULTITHREADED);
        ComPtr<IUIAutomation> api;
        ComPtr<IUIAutomationTreeWalker> walker;
        Automation() {
            if (SUCCEEDED(init) && SUCCEEDED(CoCreateInstance(__uuidof(CUIAutomation),nullptr,
                  CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&api)))) api->get_ControlViewWalker(&walker);
        }
        ~Automation() { walker.Reset(); api.Reset(); if(SUCCEEDED(init)) CoUninitialize(); }
    };
    thread_local Automation client;
    ComPtr<IUIAutomationElement> root;
    if (!client.walker || FAILED(client.api->ElementFromHandle(h,&root)) || !root) return 0;
    int budget=350;
    return inspect(client.walker.Get(),root.Get(),0,budget,out,size);
}

