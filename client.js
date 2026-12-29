/**
 * 图片编辑 — 客户端入口块。
 *
 * 2026-12-21：新增矩形工具、修复复制（桌面壳剪贴板桥 + 手势内同步写入）。
 * 2026-12-28：顶栏新增文字按钮「重置」：清掉底图与全部笔迹，工具 / 颜色 / 粗细恢复默认，
 *             画布有内容时先弹确认（重置不可撤销）。
 * 2026-12-29：工具栏新增「直线」工具：拖拽起点 → 终点实时预览直线，进撤销栈，颜色 / 粗细沿用画笔。
 * 入口文件被改动是为了让 DSH 的插件 rev 变化，浏览器才会重新拉取子代码块。
 *
 * 它在 Web 界面里提供两样东西：
 *   1. 左侧全局图标栏的一行（`sidebar.panellist`），点击把主区切到本面板；
 *   2. 整页画布面板（`main`，key = `image-editor`）。
 *
 * 代码按职责拆成几个包内代码块（DSH 的模块系统用 require.async 加载同目录文件）：
 *   - client.styles.js   样式表与 class 名；
 *   - client.dicts.js    中英文案；
 *   - client.icons.js    SVG 图标；
 *   - client.model.js    画布模型、图片加载、导出与剪贴板；
 *   - client.editor.js   插件级编辑器 store（切走面板不丢内容）；
 *   - client.view.js     React 画布面板。
 *
 * 入口只负责装载、注册插槽和注入样式，不承载业务逻辑。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor',
  factory(require) {
    /** 包名，同时是客户端模块 id。 */
    const PLUGIN_ID = '@local/dsh-image-editor';
    /** 主面板 key；侧边栏那一行的 id 必须与它一致，点击才会切到本面板。 */
    const PANEL_ID = 'image-editor';
    /** 词典命名空间。 */
    const NS = 'image-editor';
    /** 样式表身份标记，避免 HMR 时重复插入。 */
    const CSS_ID = PLUGIN_ID + '/client.css';
    /** 包内代码块清单；顺序与 loadChunks 的解构一致。 */
    const CHUNK_FILES = [
      './client.styles.js',
      './client.dicts.js',
      './client.icons.js',
      './client.model.js',
      './client.editor.js',
      './client.view.js',
      './client.window.js',
    ];

    /**
     * 并行加载全部代码块。
     * @param {Function} require - 模块加载器传入的 require（带 async）。
     * @returns {Promise<object>} 按名字打包的代码块。
     */
    function loadChunks(require) {
      if (typeof require.async !== 'function') {
        return Promise.reject(new Error('client module loader 不支持包内代码块（require.async 缺失）'));
      }
      return Promise.all(CHUNK_FILES.map((file) => require.async(file)))
        .then(([styles, dicts, icons, model, editor, view, window]) => ({
          styles,
          dicts,
          icons,
          model,
          editor,
          view,
          window,
        }));
    }

    /** 每个 factory 实例只装载一次；apply 里 await 它。 */
    const chunks = loadChunks(require);

    /**
     * 极小的快照 store：记录一个值（浮动编辑器开关，或当前查看的图片）。
     *
     * 用 store 而不是普通变量，是因为「多工作区平铺」的按钮与浮窗渲染方
     * 可能在任何时刻读取；store 同时给 React（useSyncExternalStore）和服务
     * 调用方一个统一的订阅面。
     * @param {*} initial - 初始状态。
     * @returns {{getSnapshot: Function, subscribe: Function, set: Function}} store。
     */
    function createFlagStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => value,
        subscribe: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        set: (next) => {
          if (next === value) return;
          value = next;
          for (const listener of [...listeners]) listener();
        },
      };
    }

    /**
     * 注册样式、词典、侧边栏图标与主面板。
     * @param {object} ctx - 客户端插件上下文。
     */
    async function apply(ctx) {
      /*
       * 把浮窗开关与服务入口**先**发布：它们不依赖任何代码块，所以「多工作区平铺」
       * 的按钮可以在本插件还在下载代码块时查询可用性；点开后浮窗会在注册完成后
       * 按这个 store 的当前状态挂载，不会丢开。
       *
       * 服务方法保持极薄：open/close/toggle 只改布尔值，绘制逻辑仍在面板里。
       */
      const floatingStore = createFlagStore(false);
      /** 当前只读预览的图片：`{ url, alt }` 或 null。不覆盖编辑器正在画的底图。 */
      const previewStore = createFlagStore(null);
      ctx.provide('imageEditor', {
        open() {
          floatingStore.set(true);
          return true;
        },
        close() {
          floatingStore.set(false);
        },
        toggle() {
          floatingStore.set(!floatingStore.getSnapshot());
        },
        isOpen() {
          return floatingStore.getSnapshot();
        },
        /**
         * 打开只读图片预览。
         *
         * 这是给「多工作区平铺」里的会话文件卡片兜底的：那些面板下平台右侧栏
         * 没有挂载会话 surface，点击图片文件会失败。这里不碰编辑器的文档，免得
         * 用户正在标注的内容被悄悄清掉。
         *
         * @param {string} url - 同源、带认证的文件地址。
         * @param {string} [alt] - 文件名或替代文本。
         * @returns {boolean} 是否已受理。
         */
        previewImage(url, alt) {
          if (typeof url !== 'string' || url === '') return false;
          previewStore.set({ url, alt: typeof alt === 'string' ? alt : '' });
          return true;
        },
        /** 关闭只读图片预览。 */
        closePreview() {
          previewStore.set(null);
        },
        subscribe: floatingStore.subscribe,
      });

      const mods = await chunks;

      /* 样式表：同一页面重复加载时只插一次，卸载时移除。 */
      ctx.effect(() => {
        if (typeof document === 'undefined') return () => {};
        const existing = document.querySelector('style[data-plugin-css=' + JSON.stringify(CSS_ID) + ']');
        if (existing !== null) return () => {};
        const tag = document.createElement('style');
        tag.dataset.plugin = PLUGIN_ID;
        tag.dataset.pluginCss = CSS_ID;
        tag.textContent = mods.styles.CSS;
        document.head.appendChild(tag);
        return () => {
          tag.remove();
        };
      }, 'image-editor: styles');

      /* 中英文案。 */
      ctx.effect(
        () => ctx.locale.register(NS, { zh: mods.dicts.zh, en: mods.dicts.en }),
        'image-editor: dictionaries',
      );
      const t = ctx.locale.bind(NS);

      /*
       * 插件级 store：文档、笔迹、撤销栈与当前工具。
       *
       * 放在 apply 里而不是组件里，正是因为 main 插槽切换面板时会卸载组件；
       * 状态在插件生命周期内保持，用户切回对话再切回来，画到一半的图还在。
       */
      const store = mods.editor.createEditorStore(mods.model);
      const view = mods.view.createView({
        model: mods.model,
        icons: mods.icons,
        classes: mods.styles.classes,
        store,
      });
      /*
       * 浮窗外壳。它与主面板共用同一个 store 和同一个 EditorPanel：
       * 从平铺界面打开浮窗画的内容，切回侧边栏的「图片编辑」页仍然在。
       */
      const floating = mods.window.createWindow({
        css: mods.styles.classes,
        icons: mods.icons,
        EditorPanel: view.EditorPanel,
      });

      /*
       * 侧边栏图标：id 就是 main 的 key。侧边栏点击时调用 layout.selectPanel(id)，
       * 主面板槽位按同一个 key 找到这里的整页组件。
       */
      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 40,
        label: () => t('panel.title'),
      }, mods.icons.PanelIcon)), 'image-editor: sidebar row');

      /* 整页画布面板。 */
      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, view.EditorPanel)), 'image-editor: main panel');

      /*
       * 浮窗注册在 `shell.overlay` 上，与调用方所在面板的生死无关 ——
       * 用户在平铺界面打开浮窗、切走面板时窗口不会被连带卸载；
       * 插件卸载时条目随 effect 自动移除。
       */
      ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'image-editor.float',
        order: 40,
        label: () => t('panel.title'),
        locale: NS,
        inject: () => ({ store: floatingStore }),
      }, floating.FloatingEditor)), 'image-editor: floating window');

      /*
       * 只读图片预览浮层。和编辑浮窗共用同一个 shell.overlay 通道，但使用单独的
       * store，所以打开预览不会覆盖正在编辑的底图或笔迹。
       *
       * 预览样式在 client.styles.js、文案在 client.dicts.js；改完子块后要确保入口
       * 文件也被刷新（或 touch），否则浏览器会继续使用旧 chunk。
       */
      ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'image-editor.preview',
        order: 41,
        label: () => t('preview.title'),
        locale: NS,
        inject: () => ({ store: previewStore }),
      }, floating.ImagePreview)), 'image-editor: image preview');
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    };
  },
});
