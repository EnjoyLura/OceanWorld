# 鲸途 · PELAGIA

[在浏览器中游玩](https://enjoylura.github.io/pelagia/)　·　[运行与构建](#运行与构建)　·　[运行包仓库](https://github.com/EnjoyLura/pelagia)

以小鲸的视角穿过礁谷与石门，潜入银色鱼群和发光水母之间，再浮上海面，迎接蓝天白云。整片海域由 WebGL 2 实时绘制。游戏能单独运行，无需原始视频、账号或后端服务。

## 从哪里开始

**沉浸巡游** 沿一分钟航线穿过六段景观。静置片刻后，控制条会隐去。移动鼠标或轻触画面可以唤回控制条。按移动键或选择「接管游动」，就能从镜头当前所在的位置开始自由探索。航线结束后也会自动交还控制。

**自由探索** 可以在约 452 米 × 526 米的连续海域中游动。打开海图，从 12 处景点中选择一个快速抵达，或为它放置航标。想先看蓝天，可前往「白云之海」或「椰风岛」。面向开阔海面按 E，等待海豚跃出水面。在它们跃起时按 P，可以暂停场景并移动相机。拍照时镜头会保持进入时的高度。按空格可升到海面上方约 15 米俯拍，按 C 可潜入水下。

**试试海面的新效果** 打开海图直达「白云之海」。按 V 切到跟随视角，向下看一点，按住 W 前游，配合 Shift 加速并移动鼠标转弯，可以看到尾波沿刚才的游动路线展开。松开移动键，等小鲸停稳后再环顾四周。按 C 潜水，在「椰风岛」沿浅滩游动可以看见水面下的珊瑚和沙纹。

**鲸歌** 界面显示七段回声。跟随金色航标，靠近发光的回声，在约 6 米内发出声呐。游到光球旁也会自动收集。集齐七段可从「鲸歌」进入 32 秒的「鲸群伴游」。在水下靠近生物发出声呐，可将它们记入图鉴。图鉴中共有 13 种生物，模型可以旋转查看。

### 操作

| 操作 | 键鼠 |
| --- | --- |
| 前后、侧移 | W A S D |
| 转向 | 直接移动鼠标或使用方向键。按住 Alt 可暂时停止转向 |
| 上浮、下潜 | 空格、C |
| 加速、自动前游 | 按住 Shift、按 R 开关 |
| 声呐、收集回声、在海面呼唤海豚 | E 或鼠标右键 |
| 海图、生物图鉴 | M、J |
| 切换第一视角、跟随视角、纯净视角 | V |
| 收起或恢复界面 | H |
| 打开或退出拍照模式、保存 PNG | P、Enter |
| 拍照时变焦 | 滚轮或相机面板 |
| 开始巡游、暂停或继续巡游 | T、B |
| 取消航标或切换自动指引 | X |
| 切换鼠标锁定 | L 或双击画面可连续转身，Esc 释放鼠标 |
| 全屏、静音 | F、K |
| 暂停或返回上一级 | Esc |

触屏上用左侧摇杆游动，在空白处滑动转向。右下角按键控制升降、加速和声呐。小屏幕可以通过暂停菜单切换视角或打开图鉴。横屏时能看到更多两侧的礁壁。支持标准布局手柄的基本移动和部分快捷键，完整菜单推荐用鼠标或触屏操作。

浏览器将设置、收集记录和最近的自由探索位置保存在本地。离线文件和在线网页的进度各自独立。使用隐私浏览、切换浏览器、移动离线文件或清除站点数据可能会影响存档。游戏内「设置 → 重置旅程」有二次确认，保留声音、画质等偏好。

## 运行与构建

建议使用开启硬件加速的近期桌面 Chrome 或 Edge。需要 WebGL 2 和 AVIF 解码支持。画质默认为自动，有流畅、标准和极致三个手动档位。在支持的高性能显卡上，极致档的实时渲染像素预算可达 3840 × 2160。不同设备会有帧率和画面差异。实时渲染的比例跟随窗口，移动端会减少远处的模型细节。

安装 Node.js 24 和 npm 后，克隆工程并启动本地游戏。已下载源码的读者可在项目根目录从 `npm ci` 开始。

```sh
git clone https://github.com/EnjoyLura/OceanWorld.git
cd OceanWorld
npm ci
npm test
npm run build
npm run verify
npm run serve
```

打开 [本地游戏](http://127.0.0.1:4187/pelagia/)。`npm run build` 会生成 `dist/` 目录。开发服务器只监听本机。源文件改动后要重新构建并刷新页面。运行 `node scripts/serve.mjs 8000` 可更换端口。

要生成可直接双击打开的离线版 `outputs/Pelagia.html`，请完成上述构建后，在项目根目录另开终端执行以下命令。

```sh
npm run offline
npm run verify:offline
```

离线构建会把脚本、字体、纹理、模型、声音和许可说明打包进一个 HTML 文件。资源只存一次，浏览器在本机用 DecompressionStream 解压，无需网络。512 × 512 波纹场从固定种子还原，校验脚本会比对所有像素，并检查其余资源、游戏脚本、样式和许可与网页版一致。校验以同一份正式构建为准，请先执行 `npm run build`。

图片导出由浏览器的下载机制处理，电脑长边最高 3840 像素，触屏长边最高 2160 像素，并受设备纹理尺寸上限约束。

## 测试

`npm test` 运行导航、惯性、碰撞、航线、存档、海豚跃水、尾波、网格过渡和离线编码等单元测试。浏览器测试使用 Playwright Core 和本机安装的 Chrome。设置环境变量 `BROWSER=msedge` 可改用 Edge。截图和测试用的相机输出保存在 `work/`。

```sh
npm run build
npm run offline
npm run test:browser -- --name=desktop
npm run test:browser -- --name=mobile --touch --size=393x852
npm run test:browser -- --name=landscape --touch --size=844x390
npm run test:browser -- --name=offline --offline
npm run test:browser -- --name=public --url=https://enjoylura.github.io/pelagia/ --brief
```

桌面完整流程会操作真实控件，完成十二处海域、七枚回声和十三种生物的记录，检查照片导出、重载存档、巡游接管和重置取消。触屏测试用 Chromium 的触摸事件模拟设备。每次测试使用独立的浏览器上下文。

```sh
npm run dev
npm run test:mouse
npm run test:continuity
npm run test:collision
npm run test:journey
npm run build
```

开发构建才提供相机采样接口。鼠标测试会在自由探索、跟随、拍照、巡游和菜单中实测无按键移动，再检查鼠标锁定和释放。连续性检查覆盖天顶接缝、水下改变分辨率后出水、三档画质的礁谷过渡、原地转向、加速转弯、停车和海豚水花。碰撞检查会在真实场景中检测两条路线、出生点、回声与从落点游向回声的路径。连续巡游测试约需一分半钟。发布检查会拒绝带有调试入口的构建。

## 发布到 GitHub Pages

工程源码位于 [EnjoyLura/OceanWorld](https://github.com/EnjoyLura/OceanWorld)。网页运行包由独立仓库 [EnjoyLura/pelagia](https://github.com/EnjoyLura/pelagia) 的 `main` 分支根目录发布。发布脚本使用 Git Credential Manager 中已有的 GitHub 登录，或从环境读取 `GITHUB_TOKEN`。账号需有目标仓库的内容及 Pages 管理权限。请勿把令牌放进源文件或命令参数。

```sh
npm run publish:pages -- --dry-run
npm run publish:pages
npm run publish:pages -- --check
```

- `--dry-run` 只在本机构建与校验。`--check` 比对现有 `dist/`、远端提交、Pages 构建与实际下载文件，不推送。
- 首次向一个全新的独立仓库发布时使用 `--create`。用 `--owner=账号 --repo=仓库名` 指定自己的发布目标。发布账号必须与指定账号一致。
- 默认流程重建网页，检查文件白名单、相对路径和 SHA-256，再从浏览器运行包的字节创建 Git 树。若内容有变化则基于原提交追加一个提交并正常推送。发布完成后检查 Pages 生成的提交号和每个公开文件的摘要。`--rebuild` 可请求 Pages 再构建一次。
- 所有运行资源均带内容哈希。入口在项目子路径下工作。脚本结束时会打印带 `?v=` 的版本链接，便于跨越入口页的旧缓存。`.nojekyll` 通过 Git 树验证，公开文件通过 HTTPS 验证。
- 发布内容只包含入口、`media/`、许可说明、`.nojekyll` 和 `SHA256SUMS`。视频、源码、测试、日志、用户存档、凭据和构建缓存不进入发布仓库。游戏无需跨源隔离，不会触发其他部署服务。

## 维护与影片输出

- `src/route.js` 定义世界边界、海床函数、海域与巡游镜头。`src/terrain.js`、`src/scatter.js` 和 `src/transitions.js` 管理地貌、碰撞和远近网格的连续过渡。
- `src/light.js`、`src/sea.js`、`src/post.js` 和 `src/resolve.js` 处理水体、焦散、体积光、景深、泛光与照片采样。`src/wake.js` 从游动轨迹生成尾波，`src/spray.js` 绘制海豚出入水时的水幕、细流与飞沫。`src/animals.js`、`src/breach.js`、`src/shoal.js` 和 `src/medusae.js` 驱动动物行为与动画。
- `src/session.js`、`src/swimmer.js` 和 `src/follow.js` 控制游动、相机和游戏状态。`src/ui.js`、`src/menus.js`、`src/chart.js` 和 `src/fieldguide.js` 负责界面、海图和模型观察。
- `assets/` 包含可直接参与构建的成品资源。`.reef` 文件包含三档压缩网格和嵌入纹理。`node scripts/previews.mjs` 会用引擎重新拍摄海图缩略图，之后需重新执行正式构建。
- `scripts/prepare.mjs`、`scripts/waves.mjs`、`scripts/fonts.py`、`scripts/score.py` 和 `scripts/sea-sound.py` 是可选的资源制作工具。重新制作模型、字体或乐器采样需要自行准备对应上游原件，输入路径在各脚本开头。常规构建无需下载这些原件。许可及来源见 [CREDITS.txt](CREDITS.txt)。

如果希望从游戏镜头再生成一分钟影片，安装 FFmpeg、Python 3、NumPy、SciPy 和 SoundFile。FFmpeg 需支持 libx264 和 AAC，可以通过 `FFMPEG` 环境变量指定可执行文件。请在支持 WebGL 2 浮点渲染目标的桌面独显上执行。

```sh
npm run dev
python scripts/mix-film.py --reel
npm run film
npm run film -- --reel --preset=medium
npm run build
```

默认输出为 `outputs/Pelagia.mp4`，规格为 3840 × 2160、60 fps、8 个时空采样和 48 kHz 立体声。`--reel` 版本输出 `outputs/Pelagia-water.mp4`，为 32 秒、1920 × 1080、60 fps 的水面和礁谷短片。短片在游动过程中抬高镜头，便于看清转弯时的完整尾波。混音脚本与游戏共用相同的跃水时刻。可先用 `npm run film -- --width=1280 --samples=2 --start=53 --duration=3 --out=work/preview.mp4` 检查出水镜头。混音优先使用制作阶段的 WAV 原件，缺少时使用随游戏提供的音频，因此重新混音的样本可能略有差异。
