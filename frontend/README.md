# DS Virtual Companion

独立的 Vue 3 单页原型，当前覆盖第一、二阶段。使用 Node.js 24 和 pnpm 12.29.0，在 frontend 目录运行

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端显示的本地地址。用 `pnpm build` 执行 TypeScript 检查和生产构建，`pnpm preview` 预览 dist。

## 体验

- 点击 DS 循环触发挥手、害羞、惊讶和跳跃。移动鼠标观察视线变化。右上角可关闭动画，初始设置尊重系统的减少动态效果偏好。
- Enter 发送，Shift + Enter 换行，生成时点击方形按钮停止。试试「你好」「今天很开心」「好累」「你好可爱」。
- 回复来自本地关键词规则，只展示当前轮，刷新后重置。没有录音、联网对话或持久化。麦克风按钮仅提示功能状态。

## 实现边界

- src/components/DSCharacter.vue 是基于用户提供的三视图重绘的透明立绘（public/ds.png），使用 SVG 裁剪区域模拟局部动作。public/sky.png 是生成的海天背景。useAnimation.ts 使用 GSAP 驱动角色，CharacterEffects.vue 按需加载 PixiJS 渲染装饰。不支持 WebGL2 时省略粒子。
- src/stores/character.ts 管理状态、动作、表情。src/live2d/driver.ts 定义将来接入 Cubism 的接口，尚未集成 SDK 或模型。嘴部动画由文字播放状态触发，未同步音频。
- src/stores/chat.ts 组织交互，src/services/mock.ts 提供本地回复。第三阶段再接入 FastAPI 会话和流式事件，第四阶段接入语音。.env.example 记录拟用变量，当前固定使用 Mock，修改变量不会发起连接。不要在 VITE_ 变量中放入密钥。

[桌面预览](docs/desktop.png) · [手机预览](docs/mobile.png)
