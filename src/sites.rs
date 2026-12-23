const SITES:&[&str]=&[
    "deepseek.com","chatgpt.com","chat.openai.com","claude.ai","gemini.google.com",
    "aistudio.google.com","notebooklm.google.com","copilot.microsoft.com","perplexity.ai",
    "grok.com","chat.mistral.ai","poe.com","kimi.com","kimi.moonshot.cn","doubao.com",
    "yuanbao.tencent.com","tongyi.aliyun.com","qianwen.com","qwen.ai","chatglm.cn",
    "z.ai","yiyan.baidu.com","wenxiaoyan.com","xinghuo.xfyun.cn","metaso.cn",
    "ima.qq.com","chat.baidu.com","ai.wps.cn","chat.qwenlm.ai","chat.minimax.io"
];

pub fn allowed(address:&str,extra:&str)->bool{
    let raw=address.trim();
    if raw.is_empty()||raw.chars().any(char::is_whitespace){return false}
    let full=if raw.contains("://"){raw.to_owned()}else{format!("https://{raw}")};
    let Ok(url)=url::Url::parse(&full) else{return false};
    if !matches!(url.scheme(),"https"|"http"){return false}
    let Some(host)=url.domain() else{return false};
    let host=host.trim_end_matches('.');
    SITES.iter().copied().chain(extra.split([',','，','、',';','；',' '])).any(|domain|{
        let d=domain.trim().trim_end_matches('/');
        d.contains('.') && (host==d || host.strip_suffix(d).is_some_and(|prefix|prefix.ends_with('.')))
    })
}
#[cfg(test)]
mod tests{
 use super::allowed;
 #[test]
 fn domains(){
  for s in ["https://chat.deepseek.com/a/b","chatgpt.com","Gemini.Google.com/","https://kimi.com/"]{assert!(allowed(s,""))}
  for s in ["","DeepSeek 使用教程","https://example.org/?q=deepseek.com","https://deepseek.com.example.org","notdeepseek.com","https://deepseek.com@www.example.com","edge://newtab"]{assert!(!allowed(s,""))}
  assert!(allowed("chat.example.org","foo.cn，example.org"));
 }
}
