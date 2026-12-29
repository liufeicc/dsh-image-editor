/**
 * 图片编辑 — 画布模型与浏览器能力封装。
 *
 * 这里全是**纯逻辑**，不依赖 React：
 *   - 文档结构（宽、高、底图、笔迹数组）；
 *   - 把一条笔迹画到 2D 上下文（画笔 / 橡皮两种合成方式）；
 *   - 导出：底图 + 笔迹合成为一张 PNG；
 *   - 打开文件 / 剪贴板 Blob、尺寸限制、下载与复制到剪贴板。
 *
 * ## 为什么把「笔迹」存成矢量而不是位图
 *
 * 撤销/重做要能回到任意一步，而位图快照每步都要复制整张画布，图片一大内存就爆。
 * 笔迹只存点列、颜色、粗细，重绘一次的成本很低；导出时再一次性合成为位图。
 *
 * ## 橡皮擦为什么在「单独一层」
 *
 * 底图（截图）和笔迹必须分开：橡皮擦的语义是「擦掉标注」，不是「在截图上擦一个洞」。
 * 所以笔迹层是透明画布，橡皮用 `destination-out` 擦；导出时先画底图，再叠笔迹层。
 *
 * 加载方式：入口 client.js 通过 require.async('./client.model.js') 取得本块。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.model.js',
  factory() {
    /** 没有底图时的默认画布尺寸（16:10，适合大多数截图与示意图）。 */
    const DEFAULT_WIDTH = 1280;
    const DEFAULT_HEIGHT = 800;
    /** 单边最大像素；超过时等比缩小，避免超大截图把浏览器内存打满。 */
    const MAX_DIM = 4096;
    /** 画笔/橡皮的粗细范围。 */
    const MIN_WIDTH = 1;
    const MAX_WIDTH = 40;
    /** 默认画笔颜色：偏红的强调色，在浅色截图与白色画布上都清楚。 */
    const DEFAULT_COLOR = '#e5484d';
    /** 几个常用预设色：红、橙、黄、绿、蓝、紫、黑、白。 */
    const PRESET_COLORS = [
      '#e5484d',
      '#f76b15',
      '#ffc53d',
      '#30a46c',
      '#0091ff',
      '#8e4ec6',
      '#111111',
      '#ffffff',
    ];

    /**
     * 造一份空白文档。
     * @returns {{width:number,height:number,image:(CanvasImageSource|null),strokes:Array}} 文档。
     */
    function createDocument() {
      return {
        width: DEFAULT_WIDTH,
        height: DEFAULT_HEIGHT,
        image: null,
        strokes: [],
      };
    }

    /**
     * 把一条笔迹画到 2D 上下文。
     *
     * 画笔与橡皮共用同一条路径：线段 + 圆头圆角。单点（按下没移动）画实心圆点，
     * 否则整条折线一次 stroke —— 逐段 stroke 会在拐角留下明显的接缝。
     * 矩形与直线是「两点定形」的工具：只看首尾两个点，不参与逐点增量绘制。
     *
     * @param {CanvasRenderingContext2D} ctx - 目标上下文（笔迹层）。
     * @param {{tool:string,color:string,width:number,points:Array<{x:number,y:number}>}} stroke - 一条笔迹。
     */
    function drawStroke(ctx, stroke) {
      const points = stroke.points;
      if (!Array.isArray(points) || points.length === 0) return;
      const brushWidth = Math.max(MIN_WIDTH, Number(stroke.width) || 1);
      /*
       * 矩形工具：用起止两点确定一个**空心边框**矩形，线宽与颜色沿用当前画笔。
       * 坐标先归一化（左上角 + 正宽高），从任意方向拖拽都得到同一块区域；
       * 宽或高几乎为 0 时视为只点了一下，不画。
       */
      if (stroke.tool === 'rect') {
        const start = points[0];
        const end = points[points.length - 1];
        if (start === undefined || end === undefined) return;
        const left = Math.min(start.x, end.x);
        const top = Math.min(start.y, end.y);
        const rectWidth = Math.abs(end.x - start.x);
        const rectHeight = Math.abs(end.y - start.y);
        if (rectWidth < 0.5 || rectHeight < 0.5) return;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = brushWidth;
        ctx.lineJoin = 'miter';
        ctx.lineCap = 'butt';
        ctx.strokeRect(left, top, rectWidth, rectHeight);
        ctx.restore();
        return;
      }
      /*
       * 直线工具：同样取起止两点，直接连一条线段，线宽与颜色沿用当前画笔。
       * 两端用圆头，和画笔笔迹视觉一致；两点几乎重合（只是点了一下）时不画。
       * 注意这里只判断「两点距离」，不能用矩形的「宽或高为 0」——
       * 水平线和竖直线有一个方向差值为 0，但它们是合法的直线。
       */
      if (stroke.tool === 'line') {
        const start = points[0];
        const end = points[points.length - 1];
        if (start === undefined || end === undefined) return;
        if (Math.hypot(end.x - start.x, end.y - start.y) < 0.5) return;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = brushWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushWidth;
      if (stroke.tool === 'eraser') {
        /*
         * 橡皮：destination-out 会按「源 alpha」擦掉已有像素。
         * 颜色取纯黑、alpha 1，意味着完全擦除；线宽就是擦除半径的两倍。
         */
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
      }
      if (points.length === 1) {
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, brushWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let index = 1; index < points.length; index += 1) {
          ctx.lineTo(points[index].x, points[index].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /**
     * 清空笔迹层并按文档重画全部笔迹。
     *
     * 撤销/重做、打开新图、组件重新挂载都走这里 —— 只有一个重绘入口，
     * 不会出现「某条路径忘了重画」的状态不一致。
     *
     * @param {CanvasRenderingContext2D} ctx - 笔迹层上下文。
     * @param {number} width - 逻辑宽度（像素）。
     * @param {number} height - 逻辑高度（像素）。
     * @param {Array} strokes - 笔迹数组。
     */
    function redrawStrokes(ctx, width, height, strokes) {
      ctx.clearRect(0, 0, width, height);
      for (const stroke of strokes) drawStroke(ctx, stroke);
    }

    /**
     * 把文档合成为一张不透明 PNG 画布。
     *
     * 顺序：白底 → 底图 → 笔迹层。白底是刻意的：截图本身可能带透明通道，
     * 但交给 AI 的标注图应该是稳定可读的；画在透明底上的黑字在白底聊天窗口里也会消失。
     *
     * @param {{width:number,height:number,image:CanvasImageSource|null,strokes:Array}} doc - 文档。
     * @returns {HTMLCanvasElement} 可直接 toBlob 的画布。
     */
    function renderDocument(doc) {
      const output = document.createElement('canvas');
      output.width = doc.width;
      output.height = doc.height;
      const ctx = output.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, doc.width, doc.height);
      if (doc.image !== null && doc.image !== undefined) {
        ctx.drawImage(doc.image, 0, 0, doc.width, doc.height);
      }
      const layer = document.createElement('canvas');
      layer.width = doc.width;
      layer.height = doc.height;
      const layerCtx = layer.getContext('2d');
      for (const stroke of doc.strokes) drawStroke(layerCtx, stroke);
      ctx.drawImage(layer, 0, 0);
      return output;
    }

    /**
     * 按最长边限制图片尺寸；没超限就原样返回。
     *
     * 为什么不直接改 canvas 的 width/height 属性：那只会把画布放大，
     * 图片依然是原分辨率，内存不会省。这里用一张缩放后的离屏画布代替原图，
     * 既限住内存，也让后续 drawImage 的目标尺寸与实际像素一致。
     *
     * @param {HTMLImageElement} image - 已解码的图片。
     * @returns {{image:CanvasImageSource,width:number,height:number,scaled:boolean}} 结果。
     */
    function fitImage(image) {
      const naturalWidth = image.naturalWidth || image.width;
      const naturalHeight = image.naturalHeight || image.height;
      if (!(naturalWidth > 0 && naturalHeight > 0)) {
        throw new Error('图片尺寸为 0');
      }
      const longest = Math.max(naturalWidth, naturalHeight);
      if (longest <= MAX_DIM) {
        return { image, width: naturalWidth, height: naturalHeight, scaled: false };
      }
      const ratio = MAX_DIM / longest;
      const width = Math.max(1, Math.round(naturalWidth * ratio));
      const height = Math.max(1, Math.round(naturalHeight * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, width, height);
      return { image: canvas, width, height, scaled: true };
    }

    /**
     * 从文件/Blob 解码图片。
     *
     * 走 `URL.createObjectURL` + `<img>` 而不是 `createImageBitmap`：后者在部分
     * 旧版浏览器/内嵌 WebView 里对 GIF、带色彩配置的 PNG 支持不全；`<img>` 是
     * 各浏览器最稳的解码路径。加载完立刻 revoke，避免 Blob URL 泄漏。
     *
     * @param {Blob} blob - 图片文件。
     * @returns {Promise<{image:CanvasImageSource,width:number,height:number,scaled:boolean}>} 解码结果。
     */
    function loadImage(blob) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
          URL.revokeObjectURL(url);
          try {
            resolve(fitImage(image));
          } catch (reason) {
            reject(reason);
          }
        };
        image.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('无法解码这张图片'));
        };
        image.src = url;
      });
    }

    /**
     * `canvas.toBlob` 的 Promise 包装。
     * @param {HTMLCanvasElement} canvas - 画布。
     * @returns {Promise<Blob>} PNG Blob。
     */
    function canvasToBlob(canvas) {
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob === null || blob === undefined) {
            reject(new Error('PNG 编码失败'));
            return;
          }
          resolve(blob);
        }, 'image/png');
      });
    }

    /**
     * 生成 `drawing-YYYYMMDD-HHmmss.png` 这样的文件名。
     * @param {Date} date - 当前时间。
     * @returns {string} 文件名。
     */
    function pngFileName(date) {
      const pad = (value) => String(value).padStart(2, '0');
      const stamp = String(date.getFullYear())
        + pad(date.getMonth() + 1)
        + pad(date.getDate())
        + '-'
        + pad(date.getHours())
        + pad(date.getMinutes())
        + pad(date.getSeconds());
      return 'drawing-' + stamp + '.png';
    }

    /**
     * 触发浏览器下载。
     * @param {Blob} blob - 文件内容。
     * @param {string} fileName - 文件名。
     */
    function downloadBlob(blob, fileName) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // 给浏览器留出开始下载的时间，再释放 URL。
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    /**
     * 把 Blob 转成不带 `data:` 前缀的 base64 字符串。
     *
     * 给桌面壳主进程的剪贴板桥用（IPC 传输字符串最稳，不必操心结构化克隆）。
     * 分块拼接，避免大图的 `String.fromCharCode(...bytes)` 把调用栈撑爆。
     *
     * @param {Blob} blob - 图片内容。
     * @returns {Promise<string>} base64。
     */
    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        if (blob === null || blob === undefined || typeof blob.arrayBuffer !== 'function') {
          reject(new Error('图片数据不可用'));
          return;
        }
        blob.arrayBuffer().then((buffer) => {
          const bytes = new Uint8Array(buffer);
          let binary = '';
          const chunkSize = 0x8000;
          for (let index = 0; index < bytes.length; index += chunkSize) {
            binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunkSize));
          }
          resolve(btoa(binary));
        }, reject);
      });
    }

    /**
     * 把 PNG 写进系统剪贴板。
     *
     * 两条路：
     *   1. **桌面壳优先**：`window.dshDesktopClipboard.writeImage(base64)`（dsh-desktop 的
     *      preload 暴露）→ 主进程 `clipboard.writeImage`。Electron 里渲染进程的
     *      `navigator.clipboard.write` 要求文档处于聚焦状态，DSH 桌面壳里会报
     *      `Document is not focused`；主进程写入不受这个限制。
     *   2. **浏览器兜底**：`navigator.clipboard.write` + `ClipboardItem`。
     *
     * `source` 可以是 Blob，也可以是 Promise<Blob>：浏览器路径必须**同步**调用
     * `write`，绝不能先 await 导出结果（编码耗时可能让 Click 手势/文档焦点失效）；
     * ClipboardItem 的值允许直接是 Promise<Blob>，所以把 Promise 原样交给它。
     *
     * 需要安全上下文（127.0.0.1 / HTTPS）与用户手势；浏览器不支持图片 ClipboardItem
     * 时抛 `unsupported`，由调用方给出「改用保存」的提示。
     *
     * @param {Blob|Promise<Blob>} source - PNG 内容（或它的 Promise）。
     * @returns {Promise<void>} 完成。
     */
    async function copyBlobToClipboard(source) {
      const bridge = typeof window !== 'undefined'
        && window.dshDesktopClipboard !== undefined
        && window.dshDesktopClipboard !== null
        && typeof window.dshDesktopClipboard.writeImage === 'function'
        ? window.dshDesktopClipboard
        : null;
      if (bridge !== null) {
        const blob = await source;
        const base64 = await blobToBase64(blob);
        const result = await bridge.writeImage(base64);
        if (result !== null && result !== undefined && result.ok === true) return;
        throw new Error(typeof result?.reason === 'string' && result.reason !== ''
          ? result.reason
          : '桌面剪贴板写入失败');
      }
      if (typeof navigator === 'undefined'
        || navigator.clipboard === undefined
        || typeof navigator.clipboard.write !== 'function'
        || typeof window.ClipboardItem === 'undefined') {
        const error = new Error('ClipboardItem 不可用');
        error.code = 'unsupported';
        throw error;
      }
      const pending = source !== null && typeof source === 'object' && typeof source.then === 'function'
        ? source
        : Promise.resolve(source);
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pending })]);
    }

    /**
     * 从 `paste` 事件里找第一张图片。
     *
     * 只认 `image/*`：复制网页文字时也会触发 paste，但没有文件项，
     * 这时应该让事件走默认行为（在输入框里粘贴文字）。
     *
     * @param {ClipboardEvent} event - 粘贴事件。
     * @returns {File|null} 图片文件，或 null。
     */
    function imageFromPaste(event) {
      const items = event?.clipboardData?.items;
      if (items === undefined || items === null) return null;
      for (const item of items) {
        if (typeof item.type === 'string' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file !== null && file !== undefined) return file;
        }
      }
      return null;
    }

    /**
     * 光标是否落在可编辑控件里。
     *
     * 画布面板也监听 window 的粘贴与快捷键；用户在输入框里按 Ctrl+Z / Ctrl+V 时
     * 必须让浏览器处理原生行为，不能被画布拦截。
     *
     * @param {EventTarget|null} target - 事件目标。
     * @returns {boolean} 是输入控件就返回 true。
     */
    function isEditableTarget(target) {
      if (target === null || target === undefined || typeof target !== 'object') return false;
      const tag = typeof target.tagName === 'string' ? target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
      return target.isContentEditable === true;
    }

    return {
      DEFAULT_WIDTH,
      DEFAULT_HEIGHT,
      MAX_DIM,
      MIN_WIDTH,
      MAX_WIDTH,
      DEFAULT_COLOR,
      PRESET_COLORS,
      createDocument,
      drawStroke,
      redrawStrokes,
      renderDocument,
      fitImage,
      loadImage,
      canvasToBlob,
      pngFileName,
      downloadBlob,
      copyBlobToClipboard,
      imageFromPaste,
      isEditableTarget,
    };
  },
});
