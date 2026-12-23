# 公考刷题打卡

一款在 Windows 上离线使用的公考练习记录工具。做完一组题，选题型、填题量，就能看到今天练了多少、离目标还差多少。无需注册，记录保存在本机。

[下载 Windows x64 便携版](https://github.com/Lirous587/gongkao-checkin/releases/latest/download/gongkao-checkin-windows-x64.exe) · [版本记录与校验文件](https://github.com/Lirous587/gongkao-checkin/releases) · [构建状态](https://github.com/Lirous587/gongkao-checkin/actions/workflows/windows.yml)

将下载的 EXE 放到一个可写的独立文件夹中，双击运行。需要 WebView2 Runtime。升级时先从托盘退出，在原目录替换 EXE，保留旁边的 `data` 文件夹。

![打卡首页，左侧同时展开判断推理和言语理解，中间展示图形推理目标进度，右侧为当日明细](docs/images/home.png)

*截图使用示例账本。左侧可以同时展开多个大类，中间记录练习量，右侧查看当天的每一笔打卡。*

## 一天分几次练，怎么算？

假设把「图形推理」的目标设为 600 道，同一天分两次打卡。

| 时间 | 本次练习 | 答对数 / 题量 | 正确率 |
| --- | ---: | ---: | ---: |
| 09:00 | 10 道 | 8/10 | 80% |
| 15:30 | 10 道 | 6/10 | 60% |
| 当日合计 | 20 道 | 14/20 | 70% |

两笔明细都会保留。如果从零开始，累计进度为 **20/600**，还剩 **580 道**。只填题量也能打卡，未填成绩的记录不参与正确率计算。

## 日常使用

- **管理题型**　左侧可同时展开判断推理、言语理解等多个大类。右键题型可设置目标，调整目标会保留已有记录。
- **回看明细**　切换日期可以补录、修改或删除记录。右侧点击「全部题型」，可选整个大类，也可只看一个细分题型。
- **查看周报**　按周回顾练习量和成绩。行测统计正确率，申论统计得分率，文章写作单独计篇。
- **专注练习**　可设置专注与休息时长，导入 MP3 或 WAV 音频，选择全屏提醒背景。按 Esc 可关闭当前提醒。
- **窗口与托盘**　首次启动时最大化，之后恢复上次关闭时的尺寸。默认点击关闭会隐藏到托盘，右键托盘图标可彻底退出。

### 按大类筛选

点击右侧「全部题型」，选择「判断推理　全部」即可合并查看图形推理、逻辑判断等题型。只想看某一项时，点击下方对应的子题型。

![当日明细的大类和细分题型筛选菜单](docs/images/filter.png)

### 回顾一周的练习

点击右上角「周报」，选择行测、申论小题或申论作文，查看每天的练习量。下方的题型明细会列出各项成绩和比率。

![练习周报展示每日练习量、各题型答对数和正确率](docs/images/weekly.png)

## 数据和隐私

启用分心提醒后，程序会在专注期间检查前台应用、窗口标题及支持的浏览器地址栏，在本机判断是否提醒。可在「分心提醒」中选择「关闭检测」。休息期间不检测。

程序会在 EXE 旁创建 `data` 目录，请将程序放在有写入权限的文件夹中。

| 路径 | 内容 |
| --- | --- |
| `data/book.xml` | 题型、目标、成绩和打卡明细 |
| `data/sounds/` | 导入的音频副本 |
| `data/focus-background.img` | 自选提醒背景 |
| `data/window-size.txt` | 窗口尺寸和最大化状态 |
| `data/close-mode.txt` | 关闭窗口时的行为 |

应用内导出的 XML 包含题型、目标、成绩和打卡明细。换电脑时，如需连同背景和音频一起迁移，请先从托盘退出，再复制整个 `data` 目录。部分偏好保存在当前用户的 WebView2 本地存储中，换机后可能需要重新设置。

## 从源码构建

目标平台为 Windows x64。运行需要 Microsoft Edge WebView2 Runtime。构建前请安装 Node.js 24、Rust stable（MSVC）、Visual Studio Build Tools 的 C++ 桌面开发组件和 Windows SDK。

在 x64 开发者 PowerShell 中执行以下命令。

```powershell
git clone https://github.com/Lirous587/gongkao-checkin.git
Set-Location gongkao-checkin
npm.cmd ci
node build.mjs
cargo build --release --locked
Copy-Item .\target\release\practice-tomato.exe .\公考刷题打卡.exe
```

双击项目根目录的 `公考刷题打卡.exe` 即可运行。更新程序前请先从托盘退出。依赖已缓存时，可给 Cargo 构建命令加上 `--offline`。

开发时如需隔离测试账本，可在当前 PowerShell 中设置 `$env:GK_CHECK='1'` 后启动程序。此时账本写入 EXE 旁的 `acceptance` 目录。清除该环境变量后再启动即可恢复正常路径。

## 打包和发布

在项目根目录执行 `.\scripts\package.ps1`，脚本会安装锁定的前端依赖、编译 Windows x64 程序，并在 `release/` 下生成 EXE 和 `SHA256SUMS.txt`。已安装 npm 依赖且本机有 Cargo 缓存时，可加 `-Offline`。

- 推送到 `main` 会自动构建。在 GitHub Actions 对应运行的 Artifacts 中下载 `windows-x64`。
- 发布新版本时，同步修改 `Cargo.toml` 和 `tauri.conf.json` 的版本号，更新并提交 `Cargo.lock`，推送代码。确认构建成功后，推送对应的版本标签。工作流将校验版本并创建带 EXE 和校验文件的 GitHub Release。

例如，发布 2.0.1 时，在对应提交上执行以下命令。

```powershell
git tag v2.0.1
git push origin v2.0.1
```

## 代码结构

| 入口 | 职责 |
| --- | --- |
| `src/app.jsx`、`src/Extras.jsx` | 打卡、题型、明细筛选和周报 |
| `src/main.rs`、`src/desktop.rs` | Tauri 启动、账本读写、窗口和托盘 |
| `src/Focus.jsx`、`src/focus.rs`、`src/sites.rs` | 专注计时和分心提醒规则 |
| `src/*.cpp` | Windows 原生对话框、地址栏读取和全屏提醒 |

欢迎通过 [Issues](https://github.com/Lirous587/gongkao-checkin/issues) 反馈问题。请注明 Windows 版本、显示缩放比例和复现步骤，截图前请遮挡个人信息，避免上传真实账本。

## 许可证

项目源码采用 [MIT License](LICENSE)。第三方依赖遵循各自的许可证。
