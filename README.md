# 一眼地球 · One Earth

[![一眼地球。由金色与银蓝色高斯点画出的眼睛，中央是一颗地球。](docs/cover.jpg)](https://trendpioneerai.github.io/one-earth/)

**[打开互动作品与复现实验室 ↗](https://trendpioneerai.github.io/one-earth/)**　·　[查看绘制源码](earth/src)　·　[影像与技术来源](CREDITS.md)

平时，我在飞机上拍地球。这次，我用代码把地球装进了一只眼睛。

《一眼地球》是 Zenth 为「AI眼界」创作的交互作品。12 秒里，地表散成高斯点，旋成星系，再聚回一枚标志。拖动就能接管。想自己做一遍，打开顶部的「复现实验室」。

[第一节 · 转动一粒高斯](https://trendpioneerai.github.io/one-earth/#gaussian)　／　[第二节 · 改变星系旋臂](https://trendpioneerai.github.io/one-earth/#galaxy)　／　[第三节 · 下载与复现](https://trendpioneerai.github.io/one-earth/#rebuild)

## 试试这三个动作

1. **按住地球。** 从球心向地平线移动放大镜，看高斯椭球怎样投影到屏幕上。
2. **点「星系」。** 拖动画面，从侧面看星系的厚度。按空格可从这里继续循环。
3. **按 L 打开实验室。** 选择「四幕拆解」，把旋臂数量从 3 改成 4，再回到作品里对照。第三节可以下载教学页、原版 HTML、源码包以及四臂示例，也有三种练习提示词。

桌面端可以用滚轮缩放，手机可用双指缩放。按 P 显隐实际绘制帧率，按 H 隐藏界面，按 R 复位。启用系统的减少动态效果选项后，点击播放开始。

## 为什么能看见一粒粒椭圆？

完整地球使用影像、高程、云层和夜灯。拆解时，桌面高精度模式会用到 **188,724 粒主高斯**。在 WebGL 2 路径里，三维椭球的轴先投影到屏幕，再根据二维高斯权重叠加。每粒高斯都保留球面位置和标志中的目标位置，星系是两者之间的一段空间运动。

这是程序化生成与实时渲染的实验。它借用 3D Gaussian Splatting 的投影和混合思想，没有用多视角照片训练场景。透明度按绘制顺序近似叠加，部分遮挡会有误差。软件绘制与移动设备会减小采样量，画质和帧率随设备而变。

| 从哪里读起 | 可以改什么 |
| --- | --- |
| [球面采样与标志映射](earth/src/field.js) | 采样密度和立体厚度 |
| [高斯投影](earth/src/project.glsl) · [像素透明度](earth/src/inspect.frag) | 椭圆形状与淡出的边缘 |
| [三维路径](earth/src/splat.vert) · [软件绘制](earth/src/soft.js) | 星系的旋臂和运动 |
| [时间表](earth/src/reel.js) · [交互](earth/src/touch.js) | 过渡节奏和接管 |
| [实验室](lab) | 图解、对照练习和离线导出 |

## 在本地运行

下载仓库并解压，直接用现代浏览器打开 [docs/index.html](docs/index.html)，也可以在实验室的「动手复现」里下载完整 HTML。作品不依赖 CDN、后端或 API 密钥。只想观看时不需要 AI、构建工具或账号。

重建无教学面板的原版，任选一条安装环境支持的命令。两者都只使用标准库。

```sh
python earth/build.py
node earth/build.cjs
```

打开生成的 `earth/index.html`。没有改动原始源码时，命令会输出 `MATCH` 和 SHA-256。想试四臂版，可执行 `node earth/build.cjs --arms=4`，打开 `earth/arms-4.html`。自己修改源码后，请用 `--custom` 输出独立版本。[完整复现说明](earth/README.md)

生成和核对教学页，运行以下两条命令。构建脚本从原版源码和素材组装实验室，不会访问网络。

```sh
node build.cjs
node build.cjs --check
```

## One Earth

A 12-second interactive piece by Zenth. Hold the globe to inspect the Gaussian footprints, drag to take control, then press Space to continue. Press L to explore the three Chinese-language lessons and try changing the number of spiral arms. The artwork uses procedural splats and Earth imagery. No photogrammetric training or external service is required.

[Play in your browser](https://trendpioneerai.github.io/one-earth/) · [Sources and credits](CREDITS.md)
