# 3D Stickman Video Studio (`stickman-3d-demo`)

纯代码驱动的 9:16 3D 火柴人短视频渲染工程与交互式 3D 演播室，包含 **Canvas 3D 透视引擎** 与 **Three.js 真实 WebGL2 + Clearcoat PBR + HDR Bloom + `.glb` 工业级车模管线**，支持免费 **Edge Neural 神经网络语音配音**、程序化音效混音与英上中下双语字幕渲染。

## 核心亮点

- **真实 WebGL2 + `.glb` 载具管线（第 3 集 · 高速碰瓷骗保）**
  - 使用 `Three.js` + `GLTFLoader` + `DRACOLoader` 载入官方高精度 **法拉利 458 Italia (`ferrari.glb`)** 与 Kenney CC0 皮卡/建筑/树木模型。
  - Clearcoat 汽车金属清漆反射、`PCFSoftShadowMap` 实时投影、`UnrealBloomPass` 仅对 HDR 车灯/警灯/街灯生效。
  - 2D 纸片火柴人贴图精准坐进 3D 赛车座椅与方向盘后方，还原 `@styxscales` 混搭风格。
- **双语短视频引擎（第 1 集 · 两次卖掉埃菲尔铁塔 / 第 2 集 · 百事汽水海军）**
  - 支持「真 3D 质感」与「B6 动感 Meme 手绘风」双风格切换。
  - 接入微软 **Edge Neural TTS**（自动裁除静音停顿），叠加程序化声呐/汽水/急刹/撞车/警笛/收银音效与节拍底鼓。
  - 内置 `Archivo Black` 粗体英文字幕 + 小 4 号字的中文字幕双行居中排版。
- **交互式 3D 演播室 (`index.html`)**
  - 打开根目录 `index.html`（或开启 GitHub Pages）即可在浏览器 60fps 实时预览、360° 拖拽旋转 3D 镜头、切换表情动作并导出 WebM 视频。

## 实机渲染预览

| 高速法拉利跟拍 | 黄昏三车追尾 | 夜景荧光绿超跑 | 便衣警车爆闪 |
| :---: | :---: | :---: | :---: |
| ![Scene 1](output/highway-keyframes/scene1_peak.png) | ![Scene 3](output/highway-keyframes/scene3_peak.png) | ![Scene 4](output/highway-keyframes/scene4_peak.png) | ![Scene 5](output/highway-keyframes/scene5_peak.png) |

## 目录结构

```text
stickman-3d-demo/
├── index.html                        # 交互式 3D 火柴人演播室（可直接部署 GitHub Pages）
├── engine3d.mjs                      # 第 1 集：3D 巴黎埃菲尔铁塔与火柴人引擎
├── audioMixer.mjs                    # 第 1 集：音频与音效混音器
├── renderVideo.mjs                   # 第 1 集：9:16 MP4 离线渲染入口
├── episodes/
│   ├── pepsi-navy/                   # 第 2 集：1989 百事汽水海军（中/英双版）
│   └── highway-scam/                 # 第 3 集：Three.js WebGL + 法拉利 GLB 高速碰瓷篇
│       ├── scene.html                # Three.js WebGL2 + UnrealBloomPass 主场景
│       ├── generate_audio.mjs        # Edge Neural 英文配音 + 静音裁切 + 车祸/警笛音效
│       ├── renderHighway.mjs         # Edge GPU 30fps 逐帧渲染 + FFmpeg 封装
│       └── models/                   # ferrari.glb / pickup.glb / 建筑与树木 GLB 资源
└── output/
    ├── keyframes/                    # 第 1 集抽帧图
    ├── pepsi-en-keyframes/           # 第 2 集双语抽帧图
    └── highway-keyframes/            # 第 3 集 WebGL 实机抽帧图
```

## 快速运行

环境要求：Node.js 20+、Windows 下自带 Microsoft Edge（供 Playwright 调用独显 WebGL 渲染）。

```bash
# 1. 安装依赖
npm install

# 2. 生成第 3 集（高速碰瓷篇）Neural 英文配音与音效混音
node episodes/highway-scam/generate_audio.mjs

# 3. 调用 Edge GPU 渲染 9:16 30fps 成片 -> output/stickman-3d-highway-scam.mp4
node episodes/highway-scam/renderHighway.mjs
```

> 鸣谢：车辆精模 `ferrari.glb` 来自 [three.js](https://github.com/mrdoob/three.js)（MIT），场景建筑/树木/皮卡来自 [Kenney.nl](https://kenney.nl/)（CC0）。
