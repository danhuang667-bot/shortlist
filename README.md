# Shortlist

**改完了，真的更好吗？** 把原稿和几份改稿混在一起，隐藏名字和旧分数，等你全评完再揭晓。

Shortlist 是一套中文离线评审工具，也可以作为 Codex Skill 使用。适合挑选图片、角色设计、三视图、文案和网页方案。

[体验四版开篇盲测](./Shortlist.html) · [空白评审台](./Blank.html) · [Skill 源码](./shortlist/SKILL.md)

> 打开上方 HTML 文件，点 GitHub 文件页的 **Download raw file**，下载后用浏览器打开。也可以从 **Code → Download ZIP** 下载整个项目。直接运行 HTML 无需安装依赖。

![Shortlist 的改稿盲测界面](./preview.jpg)

## 用三分钟试一轮

1. 打开 `Shortlist.html`。示例是《夜班书店》的四种开篇。每版打 0–100 分，支持两位小数。点字母可以回看和改分。
2. 全部评完，点 **揭晓结果**。如果原稿这次得 70 分，改稿得 82.50 分，增幅就是 +12.50 分。即使你上周给原稿打了 60 分，计算时仍用本轮的 70 分。
3. 点一份改稿，对照原文或原图。逐条标注哪些问题解决了、哪些还差一点。可以再开一轮，旧结果仍可查看。
4. 选择 **导出反馈**，下载 JSON 继续评审，或导出 Markdown 发给改稿的人。

## 用自己的作品

打开 `Blank.html`，一次拖入原稿和改稿。在「改稿盲测」里选定原稿、勾选参评版本。只比画风可以选「只看图片」，只比措辞可以选「只看文案」。

| 想做什么 | 用哪个功能 |
| --- | --- |
| 快速过一遍几十张草图 | 逐项评审。分数、赞踩、五档评价各自独立，任选一项即可 |
| 两张都喜欢，拿不定主意 | 擂台。用 A、B 选择，等号判平，Z 撤回。对决不覆盖原分 |
| 指出眼睛、衣领或某句话要怎么改 | 局部批注。拖出矩形或选中原文，加一条意见 |
| 看改稿有没有解决问题 | 改稿盲测。顺序随机，揭晓后锁分，保留并列和负分差 |
| 对照不同作品找共性 | 偏好总结。先核对评分和批注，再编辑下一轮要求 |

支持 PNG、JPEG、WebP、AVIF、GIF、BMP、Markdown、TXT 和静态 HTML，单个文件上限 40 MiB。网页预览禁用脚本和外部资源。要评交互页面的外观，请用截图。Blender 或 Blockbench 模型请先导出渲染图。

## 作为 Codex Skill 使用

将仓库内的 `shortlist` 文件夹复制到本机 Codex 的 `skills` 目录下，确认目录结构为 `skills/shortlist/SKILL.md`。在新会话里可以这样说。

> 用 $shortlist 给这组头像做盲测。保留原图和三张改稿，只比图片，揭晓后逐条核对上轮批注。

> 用 $shortlist 读这份反馈。分开整理有证据的偏好和仍需验证的猜测，给我看一组修改前后对照，等我确认再记入这个项目。

浏览器负责展示、计分和整理证据。语义分析和改稿由拿到反馈的助手完成。离线页面不会自行调用模型或改动项目。

## 从命令行生成单文件

需要 Node.js 18 或更高版本。使用 Node 内置模块即可。在仓库根目录运行，每次指定一个新的输出文件名。

```sh
node shortlist/scripts/build.cjs --out desk.html
node shortlist/scripts/build.cjs --duel --out picks.html first.png second.png third.png
node shortlist/scripts/build.cjs --blind --out compare.html original.png edit-1.png edit-2.png
node shortlist/scripts/build.cjs --manifest examples/copy.json --blind --out reading.html
node shortlist/scripts/build.cjs --manifest examples/copy.json --feedback Shortlist-打分反馈.json --out review-again.html
node --test tests/round.test.cjs
```

盲测默认以第一份文件为原稿。用 [示例清单](./examples/copy.json) 可以指定原稿 ID、参评版本、评审内容和核对事项。文件内容完全相同的散装文件会合并。需要给同一张图配不同文案时，使用清单并分配不同的 ID。

## 隐私和续评

- 评审页面离线运行。浏览器存储可能被清理，重要结果请及时导出。进行中的盲测只留在本机，揭晓后才会进入导出文件。
- 导入散装文件的作品要自行保留。续评时把相同的原文件和反馈 JSON 一起导入。反馈中会带有文件名、批注、摘录和评分，请确认后再分享。
- 盲测隐藏界面上的版本信息，文件本身保留对应关系。请先去掉图里的署名、水印和正文中的版本提示。
- 自行生成的单文件可能包含完整作品和反馈。公开分享前请逐项核对内容。本仓库示例只含虚构文稿。

