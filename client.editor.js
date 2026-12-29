/**
 * 图片编辑 — 插件级编辑器状态。
 *
 * ## 为什么状态不放在 React 组件里
 *
 * 画布挂在 `main` 面板的 keyed 插槽上：用户切回对话、再切回来时组件会被卸载重挂。
 * 如果文档（底图 + 笔迹）只是组件的 useState，切一次就全丢了；而「画两笔 → 切回
 * 对话粘贴 → 再切回来接着画」恰恰是这个功能最常用的节奏。所以文档与历史放在
 * 插件级 store 里，组件只是它的一层视图。
 *
 * ## 不可变快照
 *
 * `getSnapshot()` 在状态没变时返回同一个对象，React 的 useSyncExternalStore 才能
 * 跳过无意义渲染；每次真实变化整体替换 state，笔迹数组也用新数组，画布重绘的
 * effect 就能用引用比较判断「真的变了」。
 *
 * 加载方式：入口 client.js 通过 require.async('./client.editor.js') 取得本块。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.editor.js',
  factory() {
    /**
     * 造一个编辑器 store。
     *
     * @param {object} model - client.model.js 的导出（默认尺寸、颜色、文档工厂）。
     * @returns {object} store：snapshot / subscribe / 各种修改动作。
     */
    function createEditorStore(model) {
      /**
       * 默认画笔粗细。model 里只有画布默认尺寸和默认颜色，画笔粗细的初始值
       * 一直是 6，这里提成常量，初始状态与「重置」共用同一个值，避免两处漂移。
       */
      const DEFAULT_BRUSH_WIDTH = 6;

      /** 撤销与重做各存「笔迹数组」的快照；注意只复制数组，不复制 stroke 对象。 */
      const undoStack = [];
      const redoStack = [];

      let state = {
        doc: model.createDocument(),
        tool: 'pen',
        color: model.DEFAULT_COLOR,
        width: DEFAULT_BRUSH_WIDTH,
        canUndo: false,
        canRedo: false,
        status: { kind: 'idle', text: '' },
      };

      const listeners = new Set();

      /** 通知所有订阅者；快照已经换成新对象。 */
      function emit() {
        for (const listener of [...listeners]) listener();
      }

      /**
       * 合并发布一个补丁。
       * @param {object} patch - 要覆盖的字段。
       */
      function publish(patch) {
        state = { ...state, ...patch };
        emit();
      }

      /** 把历史栈的长度同步成 canUndo / canRedo，避免视图自己数。 */
      function syncHistoryFlags(patch) {
        return {
          ...patch,
          canUndo: undoStack.length > 0,
          canRedo: redoStack.length > 0,
        };
      }

      /** 读取快照；没有变化时返回同一引用。 */
      function getSnapshot() {
        return state;
      }

      /** 订阅变化。 */
      function subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      }

      /** 只改工具，不碰文档与历史。 */
      function setTool(tool) {
        if (tool === state.tool) return;
        // 白名单只放行真实存在的工具，未知值一律回落到画笔。
        publish({ tool: tool === 'eraser' || tool === 'rect' || tool === 'line' ? tool : 'pen' });
      }

      /** 改画笔颜色；非法颜色忽略。 */
      function setColor(color) {
        if (typeof color !== 'string' || color === '' || color === state.color) return;
        publish({ color });
      }

      /** 改粗细，夹到模型允许的范围。 */
      function setWidth(width) {
        const next = Math.min(model.MAX_WIDTH, Math.max(model.MIN_WIDTH, Math.round(Number(width) || 1)));
        if (next === state.width) return;
        publish({ width: next });
      }

      /**
       * 设置状态条文案。
       *
       * `kind`：idle / info / success / error。组件按 kind 选图标与颜色；
       * 自动消失由组件负责（它知道当前语言下的展示时长）。
       */
      function setStatus(kind, text) {
        publish({ status: { kind, text } });
      }

      /**
       * 提交一条画完的笔迹。
       *
       * 只在这里入历史：按下到抬起之间的「当前笔迹」在组件里用 ref 管理，
       * 逐点绘制不进 state，避免手指移动的每一帧都触发 React 渲染。
       */
      function commitStroke(stroke) {
        if (stroke === null || stroke === undefined) return;
        const points = stroke.points;
        if (!Array.isArray(points) || points.length === 0) return;
        undoStack.push(state.doc.strokes);
        if (undoStack.length > 80) undoStack.shift();
        redoStack.length = 0;
        publish(syncHistoryFlags({
          doc: { ...state.doc, strokes: [...state.doc.strokes, stroke] },
        }));
      }

      /** 撤销一步。 */
      function undo() {
        if (undoStack.length === 0) return;
        redoStack.push(state.doc.strokes);
        const previous = undoStack.pop();
        publish(syncHistoryFlags({
          doc: { ...state.doc, strokes: previous },
        }));
      }

      /** 重做一步。 */
      function redo() {
        if (redoStack.length === 0) return;
        undoStack.push(state.doc.strokes);
        const next = redoStack.pop();
        publish(syncHistoryFlags({
          doc: { ...state.doc, strokes: next },
        }));
      }

      /**
       * 清空全部笔迹（底图保留）。清空本身可以撤销：它把当前笔迹压进撤销栈。
       */
      function clear() {
        if (state.doc.strokes.length === 0) return;
        undoStack.push(state.doc.strokes);
        if (undoStack.length > 80) undoStack.shift();
        redoStack.length = 0;
        publish(syncHistoryFlags({
          doc: { ...state.doc, strokes: [] },
        }));
      }

      /**
       * 换一张底图。
       *
       * 新图片的尺寸不同，旧笔迹的坐标没有意义，所以连历史一起清掉。
       * 调用方应在有笔迹时先征得用户确认（见 client.view.js）。
       *
       * @param {{image:CanvasImageSource,width:number,height:number}} loaded - loadImage 的结果。
       */
      function replaceImage(loaded) {
        undoStack.length = 0;
        redoStack.length = 0;
        publish(syncHistoryFlags({
          doc: {
            width: loaded.width,
            height: loaded.height,
            image: loaded.image,
            strokes: [],
          },
        }));
      }

      /**
       * 整体重置编辑器。
       *
       * 一次做三件事：
       *   1. 文档换回默认空白画布（1280×800、无底图、无笔迹）；
       *   2. 画笔设置恢复默认（工具 → 画笔，颜色 → 默认红，粗细 → 默认 6）；
       *   3. 清空撤销 / 重做历史 —— 重置本身不可撤销，所以组件在画布有内容时
       *      会先弹确认框（见 client.view.js 的 resetCanvas）。
       *
       * 工具 / 颜色 / 粗细和文档放在同一次 publish 里：订阅者只会收到一次新快照，
       * 画布和工具栏同一帧更新，不会出现「底图清了但工具还是橡皮」的中间态。
       */
      function resetAll() {
        undoStack.length = 0;
        redoStack.length = 0;
        publish(syncHistoryFlags({
          doc: model.createDocument(),
          tool: 'pen',
          color: model.DEFAULT_COLOR,
          width: DEFAULT_BRUSH_WIDTH,
        }));
      }

      return {
        getSnapshot,
        subscribe,
        setTool,
        setColor,
        setWidth,
        setStatus,
        commitStroke,
        undo,
        redo,
        clear,
        replaceImage,
        resetAll,
      };
    }

    return { createEditorStore };
  },
});
