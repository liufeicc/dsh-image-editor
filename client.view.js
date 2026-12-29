/**
 * 图片编辑 — 视图块。
 *
 * 这里只有 React 组件与浏览器交互：
 *   - 双层画布：底层画白色背景和图片，上层画笔迹（橡皮只擦上层）；
 *   - 工具栏：画笔/橡皮/矩形/直线、颜色、粗细、撤销/重做/清空；
 *   - 顶栏：打开图片、粘贴、复制、保存、重置；
 *   - 输入路径：文件选择、Ctrl+V 粘贴、拖文件进画布。
 *
 * 纯逻辑在 client.model.js，插件级状态在 client.editor.js，图标/样式/文案
 * 分别在 client.icons.js / client.styles.js / client.dicts.js。它们由入口
 * client.js 装载后注入本块的 createView()，因为 DSH 的包内代码块之间不能互相 require。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.view.js',
  factory(require) {
    const React = require('react');
    const {
      useCallback,
      useEffect,
      useLayoutEffect,
      useRef,
      useState,
      useSyncExternalStore,
    } = React;
    const h = React.createElement;

    /**
     * 组装画布面板组件。
     *
     * @param {{model: object, icons: object, classes: object, store: object}} deps -
     *   画布模型、图标组件、class 名表和编辑器 store。
     * @returns {{EditorPanel: Function}} 主面板组件。
     */
    function createView({ model, icons, classes, store }) {
      /*
       * 同一个编辑器可能同时挂在两个地方：侧边栏的整页面板 + 平铺界面唤起的浮窗。
       * 两边共用同一个 store（内容同步），但 window 上的 Ctrl+V / Ctrl+Z 监听
       * 不能都响应 —— 否则一次粘贴会加载两遍、一次撤销会退两步。
       *
       * 这里记录「最后获得交互的那个实例」：挂载时后挂载者成为活跃方（浮窗打开时
       * 正是它），用户点击任一面板会切回它；活跃实例卸载后置空，下一次点击恢复。
       */
      const activePanelRef = { current: null };
      /** 当前挂载着的实例集合，用于活跃实例卸载后回退到另一个面板。 */
      const mountedPanels = new Set();

      const {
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
      } = icons;

      /** 拼 className：过滤掉 false / undefined，只保留非空字符串。 */
      function cx(...names) {
        return names.filter((name) => typeof name === 'string' && name !== '').join(' ');
      }

      /**
       * 画布面板。
       *
       * @param {{t: Function}} props - `t` 是 main 插槽按 `locale` 注入的翻译函数。
       * @returns {object} React 元素。
       */
      function EditorPanel({ t, chromeless = false }) {
        /*
         * 订阅插件级 store。快照没变时 getSnapshot 返回同一对象，
         * React 会跳过渲染 —— 指针移动期间不会因为画布而触发组件更新。
         */
        const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
        const { doc, tool, color, width, canUndo, canRedo, status } = snapshot;

        const stageRef = useRef(null);
        const wrapRef = useRef(null);
        const bgCanvasRef = useRef(null);
        const drawCanvasRef = useRef(null);
        const fileInputRef = useRef(null);
        /** 本实例的身份标记，用于判断 window 级快捷键/粘贴该由谁处理。 */
        const instanceRef = useRef({});
        /** 正在画、还没提交的那一条笔迹；只活在组件里，不进 React 状态。 */
        const liveStrokeRef = useRef(null);
        /** 画布在屏幕上的显示尺寸（逻辑尺寸按容器等比缩放）。 */
        const [display, setDisplay] = useState({ width: 0, height: 0 });
        const [dragging, setDragging] = useState(false);
        const [busy, setBusy] = useState(false);

        /**
         * 把自己的实例登记为活跃面板；卸载时只在「活跃的仍是我」时清空，
         * 避免浮窗关闭时把另一个仍然存在的主面板实例一起清掉。
         */
        useEffect(() => {
          const self = instanceRef.current;
          mountedPanels.add(self);
          activePanelRef.current = self;
          return () => {
            mountedPanels.delete(self);
            if (activePanelRef.current === self) {
              // 回退到仍然挂载的另一个实例（例如浮窗关闭后回到整页面板）。
              activePanelRef.current = [...mountedPanels].pop() ?? null;
            }
          };
        }, []);

        /**
         * 按当前文档尺寸与舞台可用空间，计算画布的显示尺寸。
         *
         * 只缩不放大会让大图缩得太小；这里允许放大到容器，方便在小截图上标注。
         * 导出始终按 `doc.width/height` 的像素输出，与显示比例无关。
         */
        const recomputeDisplay = useCallback(() => {
          const stage = stageRef.current;
          if (stage === null) return;
          const style = window.getComputedStyle(stage);
          const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
          const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
          const availableWidth = Math.max(1, stage.clientWidth - padX);
          const availableHeight = Math.max(1, stage.clientHeight - padY);
          const scale = Math.min(availableWidth / doc.width, availableHeight / doc.height);
          const nextWidth = Math.max(1, Math.floor(doc.width * scale));
          const nextHeight = Math.max(1, Math.floor(doc.height * scale));
          setDisplay((previous) => (previous.width === nextWidth && previous.height === nextHeight
            ? previous
            : { width: nextWidth, height: nextHeight }));
        }, [doc.width, doc.height]);

        /* 舞台尺寸变化（窗口缩放、侧栏折叠、面板切换）时重新适配。 */
        useLayoutEffect(() => {
          recomputeDisplay();
          const stage = stageRef.current;
          if (stage === null || typeof ResizeObserver === 'undefined') return undefined;
          const observer = new ResizeObserver(() => recomputeDisplay());
          observer.observe(stage);
          return () => observer.disconnect();
        }, [recomputeDisplay]);

        /*
         * 底层画布：白底 + 图片。
         *
         * 每次文档尺寸变化都要重设 canvas 的 width/height 属性（这会清空画布），
         * 然后重画背景。笔迹层也在这里一起改尺寸，避免两层像素坐标不一致。
         */
        useLayoutEffect(() => {
          const background = bgCanvasRef.current;
          const drawing = drawCanvasRef.current;
          if (background === null || drawing === null) return;
          if (background.width !== doc.width || background.height !== doc.height) {
            background.width = doc.width;
            background.height = doc.height;
            drawing.width = doc.width;
            drawing.height = doc.height;
          }
          const ctx = background.getContext('2d');
          ctx.clearRect(0, 0, doc.width, doc.height);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, doc.width, doc.height);
          if (doc.image !== null && doc.image !== undefined) {
            ctx.drawImage(doc.image, 0, 0, doc.width, doc.height);
          }
        }, [doc.width, doc.height, doc.image]);

        /* 笔迹层：撤销/重做/清空/提交一条新笔迹后，都从这里整层重画。 */
        useLayoutEffect(() => {
          const drawing = drawCanvasRef.current;
          if (drawing === null) return;
          if (drawing.width !== doc.width || drawing.height !== doc.height) {
            drawing.width = doc.width;
            drawing.height = doc.height;
          }
          const ctx = drawing.getContext('2d');
          model.redrawStrokes(ctx, doc.width, doc.height, doc.strokes);
        }, [doc.width, doc.height, doc.strokes]);

        /* 状态条自动消失：成功/提示 4.5 秒，错误留 9 秒，避免用户还没看清就没了。 */
        useEffect(() => {
          if (status.kind === 'idle') return undefined;
          const delay = status.kind === 'error' ? 9000 : 4500;
          const timer = window.setTimeout(() => store.setStatus('idle', ''), delay);
          return () => window.clearTimeout(timer);
        }, [status]);

        /**
         * 把一次鼠标/触控事件换算成文档坐标。
         *
         * 画布显示尺寸与逻辑像素不同（按容器缩放），必须按 rect 宽高比例换算；
         * 直接用 clientX 会把线画到错误的位置。
         */
        const pointOf = useCallback((event) => {
          const canvas = drawCanvasRef.current;
          if (canvas === null) return { x: 0, y: 0 };
          const rect = canvas.getBoundingClientRect();
          return {
            x: (event.clientX - rect.left) * (doc.width / rect.width),
            y: (event.clientY - rect.top) * (doc.height / rect.height),
          };
        }, [doc.width, doc.height]);

        /** 按下：开始一条新笔迹，并立刻画出一个圆点（单击也能留下痕迹）。 */
        const onPointerDown = useCallback((event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          event.preventDefault();
          const canvas = drawCanvasRef.current;
          if (canvas === null) return;
          try {
            canvas.setPointerCapture(event.pointerId);
          } catch {
            /* 指针捕获失败不影响绘制；松开时仍会收到 pointerup */
          }
          const point = pointOf(event);
          const stroke = {
            tool,
            color,
            width,
            /*
             * 矩形和直线都用「起点 + 当前终点」两个点；按下时两点相同，等移动时更新终点。
             * 画笔/橡皮仍从单点开始（单击也能留下一个圆点）。
             */
            points: tool === 'rect' || tool === 'line' ? [point, point] : [point],
          };
          liveStrokeRef.current = stroke;
          const ctx = canvas.getContext('2d');
          // 矩形 / 直线要等拖拽出终点才成形，按下时不画预览。
          if (tool !== 'rect' && tool !== 'line') model.drawStroke(ctx, stroke);
        }, [tool, color, width, pointOf]);

        /**
         * 移动：往当前笔迹追加一个点，并增量画出「上一点 → 当前点」这一段。
         *
         * 不在这里 setState：手指/鼠标每秒能产生上百个点，逐点触发 React 渲染
         * 会明显掉帧。整条笔迹只在松开时提交一次。
         */
        const onPointerMove = useCallback((event) => {
          const stroke = liveStrokeRef.current;
          if (stroke === null) return;
          event.preventDefault();
          const canvas = drawCanvasRef.current;
          if (canvas === null) return;
          const point = pointOf(event);
          if (stroke.tool === 'rect' || stroke.tool === 'line') {
            /*
             * 矩形 / 直线要实时预览：每次移动都把笔迹层整层重画 —— 已提交的笔迹 + 当前图形。
             * 它们只有两个端点，整层重绘比增量路径简单，也不会留下上一帧的残影。
             * 终点夹在画布范围内，拖出画布时图形不会跑到画布外。
             */
            const current = store.getSnapshot().doc;
            stroke.points[1] = {
              x: Math.min(Math.max(point.x, 0), current.width),
              y: Math.min(Math.max(point.y, 0), current.height),
            };
            const ctx = canvas.getContext('2d');
            model.redrawStrokes(ctx, current.width, current.height, current.strokes);
            model.drawStroke(ctx, stroke);
            return;
          }
          const previous = stroke.points[stroke.points.length - 1];
          // 过滤 0.7 像素以内的抖动点，减少数据量与无意义的重复绘制。
          if (Math.hypot(point.x - previous.x, point.y - previous.y) < 0.7) return;
          stroke.points.push(point);
          const ctx = canvas.getContext('2d');
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = stroke.width;
          if (stroke.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
          } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = stroke.color;
          }
          ctx.beginPath();
          ctx.moveTo(previous.x, previous.y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
          ctx.restore();
        }, [pointOf]);

        /** 松开/取消：把当前笔迹交给 store（入撤销栈、触发整层重绘）。 */
        const finishStroke = useCallback((event) => {
          const stroke = liveStrokeRef.current;
          if (stroke === null) return;
          liveStrokeRef.current = null;
          const canvas = drawCanvasRef.current;
          if (canvas !== null) {
            try {
              canvas.releasePointerCapture(event.pointerId);
            } catch {
              /* 指针可能已经释放；忽略 */
            }
          }
          /*
           * 矩形 / 直线几乎没拖开（只是点了一下）：不入历史，并把预览清掉。
           * 两者「没拖开」的判据不同：矩形要宽高都够，直线只要两点距离够
           * （水平线 / 竖直线有一个方向差值为 0，仍是合法直线）。
           * 画笔/橡皮的单击是一个圆点，保留原来的提交行为。
           */
          if (stroke.tool === 'rect' || stroke.tool === 'line') {
            const start = stroke.points[0];
            const end = stroke.points[1];
            const tiny = start === undefined || end === undefined
              || (stroke.tool === 'line'
                ? Math.hypot(end.x - start.x, end.y - start.y) < 0.5
                : Math.abs(end.x - start.x) < 0.5 || Math.abs(end.y - start.y) < 0.5);
            if (tiny) {
              if (canvas !== null) {
                const current = store.getSnapshot().doc;
                model.redrawStrokes(canvas.getContext('2d'), current.width, current.height, current.strokes);
              }
              return;
            }
          }
          store.commitStroke(stroke);
        }, []);

        /**
         * 接收一张图片作为新底图。
         *
         * 新图尺寸通常与旧图不同，旧笔迹坐标会错位，所以换图 = 清空标注。
         * 已有笔迹时先让用户确认，避免误触把画的工作全丢掉。
         */
        const acceptImage = useCallback(async (blob, labelKey) => {
          try {
            if (store.getSnapshot().doc.strokes.length > 0
              && !window.confirm(t('status.replaceConfirm'))) {
              return;
            }
            const loaded = await model.loadImage(blob);
            store.replaceImage(loaded);
            store.setStatus('success', t(labelKey)
              + (loaded.scaled ? ' ' + t('status.imageTooLarge') : ''));
          } catch (reason) {
            store.setStatus('error', t('status.loadFailed', {
              reason: reason instanceof Error ? reason.message : String(reason),
            }));
          }
        }, [t]);

        /* 打开本地图片。 */
        const openFile = useCallback(() => {
          fileInputRef.current?.click();
        }, []);

        const onFileChange = useCallback((event) => {
          const file = event.target.files?.[0];
          // 清空 value，让用户连续选同一张图也能再次触发 change。
          event.target.value = '';
          if (file !== undefined && file !== null) void acceptImage(file, 'status.loaded');
        }, [acceptImage]);

        /**
         * 「粘贴图片」按钮：主动读剪贴板。
         *
         * 走 `navigator.clipboard.read()` 需要用户手势与权限；被拒绝时退回提示
         * 「直接按 Ctrl+V」，那条路（paste 事件）不需要额外权限。
         */
        const pasteFromButton = useCallback(async () => {
          try {
            if (navigator.clipboard === undefined || typeof navigator.clipboard.read !== 'function') {
              store.setStatus('info', t('status.pasteDenied', { reason: 'Clipboard API 不可用' }));
              return;
            }
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const type = item.types.find((entry) => entry.startsWith('image/'));
              if (type !== undefined) {
                const blob = await item.getType(type);
                await acceptImage(blob, 'status.pasted');
                return;
              }
            }
            store.setStatus('info', t('status.pasteEmpty'));
          } catch (reason) {
            store.setStatus('info', t('status.pasteDenied', {
              reason: reason instanceof Error ? reason.message : String(reason),
            }));
          }
        }, [acceptImage, t]);

        /*
         * Ctrl+V：监听 window 的 paste。
         *
         * 只在事件里真的有图片时拦截；粘贴文字（比如从文档复制一句话）必须放行，
         * 否则用户在输入框以外的地方粘贴文字会被吞掉。输入框里的粘贴也不处理。
         */
        useEffect(() => {
          const onPaste = (event) => {
            if (activePanelRef.current !== instanceRef.current) return;
            if (model.isEditableTarget(event.target)) return;
            const file = model.imageFromPaste(event);
            if (file === null) return;
            event.preventDefault();
            void acceptImage(file, 'status.pasted');
          };
          window.addEventListener('paste', onPaste);
          return () => window.removeEventListener('paste', onPaste);
        }, [acceptImage]);

        /* Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y：撤销与重做。输入框里的快捷键放行。 */
        useEffect(() => {
          const onKeyDown = (event) => {
            if (activePanelRef.current !== instanceRef.current) return;
            if (model.isEditableTarget(event.target)) return;
            if (!(event.ctrlKey || event.metaKey)) return;
            const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
            if (key === 'z' && !event.shiftKey) {
              event.preventDefault();
              store.undo();
              return;
            }
            if ((key === 'z' && event.shiftKey) || key === 'y') {
              event.preventDefault();
              store.redo();
            }
          };
          window.addEventListener('keydown', onKeyDown);
          return () => window.removeEventListener('keydown', onKeyDown);
        }, []);

        /** 合成导出画布；复制与保存共用。 */
        const exportPng = useCallback(async () => {
          const canvas = model.renderDocument(store.getSnapshot().doc);
          return model.canvasToBlob(canvas);
        }, []);

        /** 复制到系统剪贴板，回到对话里 Ctrl+V 即可作为图片附件发送。 */
        const copyToClipboard = useCallback(async () => {
          if (busy) return;
          setBusy(true);
          try {
            /*
             * 先不 await 导出：把 Promise 直接交给复制函数。
             * 浏览器路径里 ClipboardItem 接受 Promise<Blob>，于是 navigator.clipboard.write
             * 在点击手势内**同步**发起，不会等 canvas.toBlob 编码完才写；
             * 桌面壳路径（window.dshDesktopClipboard）在模型内部自己 await。
             */
            const exported = exportPng();
            await model.copyBlobToClipboard(exported);
            store.setStatus('success', t('status.copied'));
          } catch (reason) {
            const message = reason instanceof Error ? reason.message : String(reason);
            if (reason?.code === 'unsupported') {
              store.setStatus('error', t('status.clipboardUnsupported'));
            } else if (/Document is not focused/i.test(message)) {
              store.setStatus('error', t('status.copyFocusLost'));
            } else {
              store.setStatus('error', t('status.copyFailed', { reason: message }));
            }
          } finally {
            setBusy(false);
          }
        }, [busy, exportPng, t]);

        /** 下载 PNG。 */
        const savePng = useCallback(async () => {
          if (busy) return;
          setBusy(true);
          try {
            const blob = await exportPng();
            model.downloadBlob(blob, model.pngFileName(new Date()));
            store.setStatus('success', t('status.saved'));
          } catch (reason) {
            store.setStatus('error', t('status.copyFailed', {
              reason: reason instanceof Error ? reason.message : String(reason),
            }));
          } finally {
            setBusy(false);
          }
        }, [busy, exportPng, t]);

        /** 清空标注；底图保留，清空本身可以 Ctrl+Z 撤销。 */
        const clearStrokes = useCallback(() => {
          store.clear();
          store.setStatus('info', t('status.cleared'));
        }, [t]);

        /**
         * 重置画布：清掉底图与全部笔迹，并把工具 / 颜色 / 粗细恢复默认。
         *
         * 重置会连同撤销与重做历史一起清空，没法用 Ctrl+Z 退回来，所以画布上
         * 有图片或笔迹时先弹确认框（和「打开新图片会清空标注」的确认策略一致）；
         * 画布本来就空时不打扰用户，直接重置画笔设置即可。
         */
        const resetCanvas = useCallback(() => {
          const current = store.getSnapshot();
          const hasImage = current.doc.image !== null && current.doc.image !== undefined;
          const hasContent = hasImage || current.doc.strokes.length > 0;
          if (hasContent && !window.confirm(t('status.resetConfirm'))) return;
          store.resetAll();
          store.setStatus('success', t('status.reset'));
        }, [t]);

        /* ===== 拖拽图片 ===== */
        const onDragOver = useCallback((event) => {
          if (event.dataTransfer?.types?.includes('Files') !== true) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
          setDragging(true);
        }, []);

        const onDragLeave = useCallback((event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setDragging(false);
        }, []);

        const onDrop = useCallback((event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer?.files?.[0];
          if (file !== undefined && file !== null && typeof file.type === 'string'
            && file.type.startsWith('image/')) {
            void acceptImage(file, 'status.loaded');
          }
        }, [acceptImage]);

        const showEmpty = doc.image === null && doc.strokes.length === 0;
        const statusClass = status.kind === 'success'
          ? classes.statusSuccess
          : status.kind === 'error' ? classes.statusError : classes.statusInfo;
        const StatusGlyph = status.kind === 'success' ? CheckIcon : AlertIcon;

        return h('div', {
          className: classes.root,
          /*
           * 根节点捕获 pointerdown：用户点哪一块（主面板或浮窗），
           * 哪一块就成为快捷键/粘贴的接收方。
           */
          onPointerDownCapture: () => {
            activePanelRef.current = instanceRef.current;
          },
        },
          /* ===== 顶栏 ===== */
          h('header', {
            className: cx(classes.header, chromeless ? classes.headerCompact : ''),
          },
          /*
           * 浮窗模式（chromeless）：外壳已经有标题栏，这里只保留动作按钮，
           * 不再重复画一遍「图片编辑 / 画图或标注截图」。隐藏的是标题块，
           * 顶栏本身仍保留，因为打开/粘贴/复制/保存/重置这些动作是面板的一部分。
           */
          chromeless
            ? null
            : h('div', { className: classes.heading },
              h('span', { className: classes.headingIcon }, h(EditorIcon, { size: 22 })),
              h('div', { className: classes.titleBlock },
                h('h1', { className: classes.title }, t('panel.title')),
                h('p', { className: classes.subtitle }, t('panel.subtitle')))),
            h('div', { className: classes.headerActions },
              h('button', {
                type: 'button',
                className: classes.button,
                onClick: openFile,
                title: t('action.open'),
              }, h(OpenIcon, { size: 15 }), t('action.open')),
              h('button', {
                type: 'button',
                className: classes.button,
                onClick: () => { void pasteFromButton(); },
                title: t('action.paste'),
              }, h(PasteIcon, { size: 15 }), t('action.paste')),
              h('button', {
                type: 'button',
                className: cx(classes.button, classes.buttonPrimary),
                onClick: () => { void copyToClipboard(); },
                disabled: busy,
                title: t('action.copy'),
              }, h(CopyIcon, { size: 15 }), t('action.copy')),
              h('button', {
                type: 'button',
                className: classes.button,
                onClick: () => { void savePng(); },
                disabled: busy,
                title: t('action.save'),
              }, h(SaveIcon, { size: 15 }), t('action.save')),
              /*
               * 重置放在动作区最后，并用分隔线和前面的文件/导出动作隔开：
               * 它是会清空内容的操作，位置靠边、视觉上独立，减少误触。
               */
              h('span', { className: classes.sep, 'aria-hidden': true }),
              h('button', {
                type: 'button',
                className: classes.button,
                onClick: resetCanvas,
                title: t('action.resetTitle'),
              }, h(ResetIcon, { size: 15 }), t('action.reset')),
              h('input', {
                ref: fileInputRef,
                type: 'file',
                accept: 'image/*',
                style: { display: 'none' },
                onChange: onFileChange,
              }))),

          /* ===== 工具栏 ===== */
          h('div', { className: classes.toolbar },
            h('div', { className: classes.group },
              h('div', { className: classes.segmented, role: 'group', 'aria-label': t('tool.group') },
                h('button', {
                  type: 'button',
                  className: cx(classes.segment, tool === 'pen' ? classes.segmentSelected : ''),
                  onClick: () => store.setTool('pen'),
                  'aria-pressed': tool === 'pen',
                  title: t('tool.pen'),
                }, h(BrushIcon, { size: 15 }), t('tool.pen')),
                h('button', {
                  type: 'button',
                  className: cx(classes.segment, tool === 'eraser' ? classes.segmentSelected : ''),
                  onClick: () => store.setTool('eraser'),
                  'aria-pressed': tool === 'eraser',
                  title: t('tool.eraser'),
                }, h(EraserIcon, { size: 15 }), t('tool.eraser')),
                h('button', {
                  type: 'button',
                  className: cx(classes.segment, tool === 'rect' ? classes.segmentSelected : ''),
                  onClick: () => store.setTool('rect'),
                  'aria-pressed': tool === 'rect',
                  title: t('tool.rect'),
                }, h(RectIcon, { size: 15 }), t('tool.rect')),
                h('button', {
                  type: 'button',
                  className: cx(classes.segment, tool === 'line' ? classes.segmentSelected : ''),
                  onClick: () => store.setTool('line'),
                  'aria-pressed': tool === 'line',
                  title: t('tool.line'),
                }, h(LineIcon, { size: 15 }), t('tool.line')))),
            h('span', { className: classes.sep, 'aria-hidden': true }),
            h('div', { className: classes.group },
              h('span', { className: classes.groupLabel }, t('tool.color')),
              h('div', { className: classes.swatches },
                model.PRESET_COLORS.map((preset) => h('button', {
                  key: preset,
                  type: 'button',
                  className: cx(classes.swatch,
                    color.toLowerCase() === preset.toLowerCase() ? classes.swatchSelected : ''),
                  style: { backgroundColor: preset },
                  onClick: () => store.setColor(preset),
                  'aria-label': preset,
                  title: preset,
                })),
                h('input', {
                  type: 'color',
                  className: classes.colorInput,
                  value: color,
                  onChange: (event) => store.setColor(event.target.value),
                  'aria-label': t('tool.customColor'),
                  title: t('tool.customColor'),
                }))),
            h('span', { className: classes.sep, 'aria-hidden': true }),
            h('div', { className: classes.group },
              h('span', { className: classes.groupLabel }, t('tool.width')),
              h('input', {
                type: 'range',
                className: classes.range,
                min: model.MIN_WIDTH,
                max: model.MAX_WIDTH,
                step: 1,
                value: width,
                onChange: (event) => store.setWidth(event.target.value),
                'aria-label': t('tool.width'),
              }),
              h('span', { className: classes.rangeValue }, String(width))),
            h('span', { className: classes.sep, 'aria-hidden': true }),
            h('div', { className: classes.group },
              h('button', {
                type: 'button',
                className: classes.iconButton,
                onClick: () => store.undo(),
                disabled: !canUndo,
                'aria-label': t('tool.undo'),
                title: t('tool.undo'),
              }, h(UndoIcon, { size: 16 })),
              h('button', {
                type: 'button',
                className: classes.iconButton,
                onClick: () => store.redo(),
                disabled: !canRedo,
                'aria-label': t('tool.redo'),
                title: t('tool.redo'),
              }, h(RedoIcon, { size: 16 })),
              h('button', {
                type: 'button',
                className: cx(classes.iconButton, classes.iconButtonDanger),
                onClick: clearStrokes,
                disabled: doc.strokes.length === 0,
                'aria-label': t('tool.clear'),
                title: t('tool.clear'),
              }, h(TrashIcon, { size: 16 })))),

          /* ===== 状态条 ===== */
          status.kind === 'idle' ? null : h('div', {
            className: cx(classes.status, statusClass),
            role: 'status',
            'aria-live': 'polite',
          },
          h('span', { className: classes.statusIcon }, h(StatusGlyph, { size: 13 })),
          h('span', null, status.text)),

          /* ===== 画布 ===== */
          h('div', {
            className: classes.stage,
            ref: stageRef,
            onDragOver,
            onDragLeave,
            onDrop,
          },
          h('div', {
            className: cx(classes.canvasWrap,
              tool === 'eraser' ? classes.canvasWrapEraser : '',
              dragging ? classes.dropActive : ''),
            style: { width: display.width, height: display.height },
            ref: wrapRef,
          },
          h('canvas', {
            ref: bgCanvasRef,
            className: classes.canvas,
            'aria-hidden': true,
          }),
          h('canvas', {
            ref: drawCanvasRef,
            className: cx(classes.canvas, classes.canvasDraw),
            role: 'img',
            'aria-label': t('panel.title'),
            onPointerDown,
            onPointerMove,
            onPointerUp: finishStroke,
            onPointerCancel: finishStroke,
            onLostPointerCapture: finishStroke,
          }),
          h('div', {
            className: cx(classes.emptyHint, showEmpty ? '' : classes.emptyHintHidden),
            'aria-hidden': showEmpty ? undefined : true,
          },
          h('span', { className: classes.emptyArt }, h(EmptyArt, { size: 54 })),
          h('p', { className: classes.emptyTitle }, t('empty.title')),
          h('p', { className: classes.emptyDesc }, t('empty.desc')),
          h('p', { className: classes.emptyHintText }, t('empty.hint'))))),

          /* ===== 页脚 ===== */
          h('footer', { className: classes.footer },
            h('span', { className: classes.footerHint }, t('stage.hint')),
            h('span', { className: classes.size }, doc.width + ' × ' + doc.height + ' px')));
      }

      return { EditorPanel };
    }

    return { createView };
  },
});
