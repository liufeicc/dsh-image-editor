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
     *
     * @param {CanvasRenderingContext2D} ctx - 目标上下文（笔迹层）。
     * @param {{tool:string,color:string,width:number,points:Array<{x:number,y:number}>}} stroke - 一条笔迹。
     */
    function drawStroke(ctx, stroke) {
      const points = stroke.points;
      if (!Array.isArray(points) || points.length === 0) return;
      const width = Math.max(MIN_WIDTH, Number(stroke.width) || 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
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
        ctx.arc(points[0].x, points[0].y, width / 2, 0, Math.PI * 2);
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
     * 把 PNG 写进系统剪贴板。
     *
     * 需要安全上下文（127.0.0.1 / HTTPS）与用户手势；浏览器不支持图片 ClipboardItem
     * 时抛 `unsupported`，由调用方给出「改用保存」的提示。
     *
     * @param {Blob} blob - PNG 内容。
     * @returns {Promise<void>} 完成。
     */
    async function copyBlobToClipboard(blob) {
      if (typeof navigator === 'undefined'
        || navigator.clipboard === undefined
        || typeof navigator.clipboard.write !== 'function'
        || typeof window.ClipboardItem === 'undefined') {
        const error = new Error('ClipboardItem 不可用');
        error.code = 'unsupported';
        throw error;
      }
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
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
