/**
 * 图片编辑 — 图标块。
 *
 * 只画 SVG，不含状态与逻辑。所有图标使用 currentColor，颜色由所在按钮/容器继承，
 * 因此浅色与深色主题都不需要单独配色。图标全部为本插件自绘的线性风格。
 *
 * 加载方式：入口 client.js 通过 require.async('./client.icons.js') 取得本块。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.icons.js',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** 通用外壳：统一 viewBox、尺寸与 aria。 */
    function svg(size, children, extra) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block' },
        ...(extra ?? {}),
      }, children);
    }

    /** 侧边栏用的「画框 + 画笔」图标；active 时把画笔填实一点。 */
    function PanelIcon({ size = 18, active }) {
      return svg(size, [
        h('rect', {
          key: 'frame',
          x: 3.5,
          y: 5,
          width: 17,
          height: 14,
          rx: 2.6,
          stroke: 'currentColor',
          strokeWidth: 1.5,
        }),
        h('circle', { key: 'dot', cx: 8.6, cy: 9.6, r: 1.5, fill: 'currentColor', opacity: 0.75 }),
        h('path', {
          key: 'hill',
          d: 'M4.8 16.4 9.3 12l3 3 2.8-2.6 3.9 4',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          opacity: 0.75,
        }),
        h('path', {
          key: 'brush',
          d: 'M15.6 18.2 20.4 13l1.1 1.1-5.2 5.2-2.1.6z',
          fill: active ? 'currentColor' : 'none',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinejoin: 'round',
        }),
      ]);
    }

    /** 面板标题用的大图标（与侧边栏同一动机，尺寸更大更完整）。 */
    function EditorIcon({ size = 24 }) {
      return svg(size, [
        h('rect', {
          key: 'frame',
          x: 3,
          y: 4.5,
          width: 18,
          height: 15,
          rx: 3,
          stroke: 'currentColor',
          strokeWidth: 1.8,
        }),
        h('circle', { key: 'dot', cx: 8.4, cy: 9.6, r: 1.6, fill: 'currentColor', opacity: 0.7 }),
        h('path', {
          key: 'hill',
          d: 'M4.4 16.6 9.2 12l3.2 3.1 3-2.8 4.2 4.3',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          opacity: 0.7,
        }),
        h('path', {
          key: 'brush',
          d: 'M15.4 18.8 21 13.2l1.4 1.4-5.6 5.6-2.6.8z',
          fill: 'currentColor',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
      ]);
    }

    /** 打开图片：文件夹 + 加号。 */
    function OpenIcon({ size = 15 }) {
      return svg(size, [
        h('path', {
          key: 'folder',
          d: 'M2.5 5.1a1.3 1.3 0 0 1 1.3-1.3h2.6l1.4 1.8h6.1a1.3 1.3 0 0 1 1.3 1.3v6.9a1.3 1.3 0 0 1-1.3 1.3H3.8a1.3 1.3 0 0 1-1.3-1.3z',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'plus', d: 'M12.7 9.3v4.4M10.5 11.5h4.4', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      ]);
    }

    /** 粘贴：剪贴板。 */
    function PasteIcon({ size = 15 }) {
      return svg(size, [
        h('rect', {
          key: 'body',
          x: 4.2,
          y: 4,
          width: 15.6,
          height: 17,
          rx: 2.4,
          stroke: 'currentColor',
          strokeWidth: 1.5,
        }),
        h('rect', {
          key: 'clip',
          x: 8.4,
          y: 2.2,
          width: 7.2,
          height: 3.8,
          rx: 1.2,
          fill: 'var(--dsw-alias-bg-base)',
          stroke: 'currentColor',
          strokeWidth: 1.4,
        }),
        h('path', { key: 'line', d: 'M8.2 11h7.6M8.2 14.6h5.4', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: 0.7 }),
      ]);
    }

    /** 复制：两张叠起来的纸。 */
    function CopyIcon({ size = 15 }) {
      return svg(size, [
        h('rect', { key: 'back', x: 8.2, y: 8.2, width: 12.2, height: 12.2, rx: 2.2, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', {
          key: 'front',
          d: 'M15.8 8.2V6.2A2.2 2.2 0 0 0 13.6 4H5.4A2.2 2.2 0 0 0 3.2 6.2v8.2a2.2 2.2 0 0 0 2.2 2.2h2',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
        }),
      ]);
    }

    /** 保存：向下的箭头 + 托盘。 */
    function SaveIcon({ size = 15 }) {
      return svg(size, [
        h('path', { key: 'arrow', d: 'M12 3.5v11.2M7.8 10.6 12 14.8l4.2-4.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { key: 'tray', d: 'M4 16.6v2.1a1.4 1.4 0 0 0 1.4 1.4h13.2a1.4 1.4 0 0 0 1.4-1.4v-2.1', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      ]);
    }

    /** 画笔。 */
    function BrushIcon({ size = 16 }) {
      return svg(size, [
        h('path', {
          key: 'body',
          d: 'M14.2 4.1a2.4 2.4 0 0 1 3.4 0l2.3 2.3a2.4 2.4 0 0 1 0 3.4L10.6 19l-5.9 1.6L6.3 14.8z',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'hole', d: 'M13.1 5.6 18.4 10.9', stroke: 'currentColor', strokeWidth: 1.3, opacity: 0.55 }),
      ]);
    }

    /** 橡皮：斜放的橡皮块 + 底部擦痕。 */
    function EraserIcon({ size = 16 }) {
      return svg(size, [
        h('path', {
          key: 'block',
          d: 'M8.2 18.8H5.6a2.6 2.6 0 0 1-1.8-4.4l8-8a2.6 2.6 0 0 1 3.7 0l2.1 2.1a2.6 2.6 0 0 1 0 3.7l-5.8 5.8a2.6 2.6 0 0 1-1.8.8z',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'split', d: 'M9.2 7.8 16.2 14.8', stroke: 'currentColor', strokeWidth: 1.4, opacity: 0.6 }),
        h('path', { key: 'line', d: 'M4 20.4h8.2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', opacity: 0.55 }),
      ]);
    }

    /** 矩形：空心方框。 */
    function RectIcon({ size = 16 }) {
      return svg(size, [
        h('rect', {
          key: 'frame',
          x: 4,
          y: 5.5,
          width: 16,
          height: 13,
          rx: 1.5,
          stroke: 'currentColor',
          strokeWidth: 1.6,
        }),
      ]);
    }

    /** 直线：左上到右下的斜线段，两端带实心端点，和画笔的涂鸦形状区分开。 */
    function LineIcon({ size = 16 }) {
      return svg(size, [
        h('path', {
          key: 'line',
          d: 'M6.2 17.8 17.8 6.2',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('circle', { key: 'start', cx: 6.2, cy: 17.8, r: 1.7, fill: 'currentColor' }),
        h('circle', { key: 'end', cx: 17.8, cy: 6.2, r: 1.7, fill: 'currentColor' }),
      ]);
    }

    /** 撤销：向左的回箭头。 */
    function UndoIcon({ size = 16 }) {
      return svg(size, [
        h('path', {
          key: 'curve',
          d: 'M4 8.6h8.7a5.4 5.4 0 0 1 0 10.8H7.2',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'head', d: 'M7.8 4.4 3.6 8.6l4.2 4.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      ]);
    }

    /** 重做：撤销的水平镜像。 */
    function RedoIcon({ size = 16 }) {
      return svg(size, [
        h('path', {
          key: 'curve',
          d: 'M20 8.6h-8.7a5.4 5.4 0 0 0 0 10.8h5.5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'head', d: 'M16.2 4.4l4.2 4.2-4.2 4.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      ]);
    }

    /** 清空：垃圾桶。 */
    function TrashIcon({ size = 16 }) {
      return svg(size, [
        h('path', { key: 'lid', d: 'M4.2 6.4h15.6M9.2 4h5.6', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
        h('path', {
          key: 'body',
          d: 'M6.4 6.4l.9 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.9-12.1',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinejoin: 'round',
        }),
        h('path', { key: 'lines', d: 'M10 10v6.4M14 10v6.4', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: 0.6 }),
      ]);
    }

    /**
     * 重置：逆时针回转箭头。
     *
     * 和「撤销」的向左回箭头区分开：重置是整圈回转，语义是「全部回到初始状态」，
     * 不是「退一步」。
     */
    function ResetIcon({ size = 15 }) {
      return svg(size, [
        h('path', {
          key: 'arc',
          d: 'M3.6 12a8.4 8.4 0 1 0 8.4-8.4 9.1 9.1 0 0 0-6.3 2.56L3.6 8',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'head',
          d: 'M3.6 3.6v4.4h4.4',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ]);
    }

    /** 状态提示：对勾。 */
    function CheckIcon({ size = 13 }) {
      return svg(size, [
        h('path', { key: 'check', d: 'M3.5 12.2 9 17.7 20.5 6.3', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      ]);
    }

    /** 状态提示：感叹号。 */
    function AlertIcon({ size = 13 }) {
      return svg(size, [
        h('circle', { key: 'ring', cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.7 }),
        h('path', { key: 'bar', d: 'M12 7.2v6', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }),
        h('circle', { key: 'dot', cx: 12, cy: 16.7, r: 1.1, fill: 'currentColor' }),
      ]);
    }

    /** 空状态的大图标：画框 + 画笔。 */
    function EmptyArt({ size = 56 }) {
      return svg(size, [
        h('rect', {
          key: 'frame',
          x: 4,
          y: 5,
          width: 22,
          height: 18,
          rx: 3,
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeDasharray: '3 2.6',
          opacity: 0.85,
        }),
        h('path', { key: 'brush', d: 'M13.2 19.2 21.4 11l2.2 2.2-8.2 8.2-3.4 1z', fill: 'currentColor', opacity: 0.9 }),
      ]);
    }

    return {
      PanelIcon,
      EditorIcon,
      OpenIcon,
      PasteIcon,
      CopyIcon,
      SaveIcon,
      BrushIcon,
      EraserIcon,
      RectIcon,
      LineIcon,
      UndoIcon,
      RedoIcon,
      TrashIcon,
      ResetIcon,
      CheckIcon,
      AlertIcon,
      EmptyArt,
    };
  },
});
