/**
 * 图片编辑 —— Host 半边。
 *
 * 这个插件不需要任何 Host 能力：
 *   - 画布绘制走浏览器 Canvas 2D；
 *   - 打开图片、拖拽与粘贴走浏览器 File / Clipboard API；
 *   - 复制到剪贴板、下载 PNG 也都只在浏览器里完成。
 *
 * Host 侧留一个空的 apply，只是让 bundle 在 profile 里有一行可管理的入口，
 * 插件管理页才能显示它的标题、描述和图标。
 */
export function apply() {}
