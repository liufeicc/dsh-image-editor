/**
 * 图片编辑 — 中英词典。
 *
 * 只包含本插件界面自己显示的文案；注册到 DSH 的 locale 命名空间
 * `image-editor`。组件里的 `t` 由 main 插槽的 locale 选项提供。
 *
 * 加载方式：入口 client.js 通过 require.async('./client.dicts.js') 取得本块。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.dicts.js',
  factory() {
    const zh = {
      'panel.title': '图片编辑',
      'panel.subtitle': '画图或标注截图 · 复制后直接粘进对话',

      'tool.pen': '画笔',
      'tool.eraser': '橡皮',
      'tool.rect': '矩形',
      'tool.line': '直线',
      'tool.group': '绘图工具',
      'tool.color': '颜色',
      'tool.width': '粗细',
      'tool.customColor': '自定义颜色',
      'tool.undo': '撤销',
      'tool.redo': '重做',
      'tool.clear': '清空',

      'action.open': '打开图片',
      'action.paste': '粘贴图片',
      'action.copy': '复制',
      'action.save': '保存',
      'action.reset': '重置',
      'action.resetTitle': '重置画布：清空图片和标注，画笔设置恢复默认',

      'empty.title': '在画布上画，或放一张截图',
      'empty.desc': '直接用画笔在下面画；也可以打开图片、把文件拖进来，或按 Ctrl+V 粘贴截图，然后在上面圈重点。',
      'empty.hint': '画完点右上角「复制」，回到对话里 Ctrl+V 就能发给 AI。',
      'stage.hint': '拖动绘制 · Ctrl+Z 撤销 · Ctrl+Shift+Z 重做 · 可直接拖入图片文件',

      'status.copied': '已复制到剪贴板。回到对话里按 Ctrl+V 就能发送。',
      'status.copyFailed': '复制失败：{reason}。可以改用「保存」下载 PNG。',
      'status.copyFocusLost': '复制失败：窗口没有获得焦点。请点一下编辑器窗口后再试一次。',
      'status.clipboardUnsupported': '当前浏览器不支持写入图片剪贴板，请改用「保存」。',
      'status.pasted': '已粘贴剪贴板里的图片。',
      'status.pasteEmpty': '剪贴板里没有图片。先截图或复制一张图，再按 Ctrl+V。',
      'status.pasteDenied': '读不到剪贴板：{reason}。可以直接按 Ctrl+V 粘贴。',
      'status.loaded': '已打开图片，可以开始标注。',
      'status.loadFailed': '打开图片失败：{reason}',
      'status.saved': '已保存 PNG。',
      'status.cleared': '已清空标注。',
      'status.reset': '画布已重置。',
      'status.resetConfirm': '重置会清空当前图片和全部标注，且无法撤销，继续吗？',
      'status.replaceConfirm': '打开新图片会清空当前标注，继续吗？',
      'status.imageTooLarge': '图片过大，已按最长边 4096 像素缩小。',
      'status.paintHint': '小提示：橡皮只擦笔迹，不会擦掉底图。',

      'float.dragHint': '拖动标题栏移动 · 双击最大化 / 还原',
      'float.maximize': '最大化',
      'float.restore': '还原',
      'float.close': '关闭',
      'float.resize': '拖动调整窗口大小',

      'preview.title': '图片预览',
    };

    const en = {
      'panel.title': 'Image Editor',
      'panel.subtitle': 'Draw or annotate a screenshot, then paste it into chat',

      'tool.pen': 'Brush',
      'tool.eraser': 'Eraser',
      'tool.rect': 'Rectangle',
      'tool.line': 'Line',
      'tool.group': 'Drawing tools',
      'tool.color': 'Color',
      'tool.width': 'Size',
      'tool.customColor': 'Custom color',
      'tool.undo': 'Undo',
      'tool.redo': 'Redo',
      'tool.clear': 'Clear',

      'action.open': 'Open image',
      'action.paste': 'Paste image',
      'action.copy': 'Copy',
      'action.save': 'Save',
      'action.reset': 'Reset',
      'action.resetTitle': 'Reset canvas: clear the image and annotations, restore default brush settings',

      'empty.title': 'Draw here, or drop in a screenshot',
      'empty.desc': 'Draw with the brush, open an image, drop a file, or press Ctrl+V to paste a screenshot, then mark what matters.',
      'empty.hint': 'When done, click Copy and press Ctrl+V in the conversation to send it.',
      'stage.hint': 'Drag to draw · Ctrl+Z undo · Ctrl+Shift+Z redo · drop an image file here',

      'status.copied': 'Copied. Press Ctrl+V in the conversation to send it.',
      'status.copyFailed': 'Copy failed: {reason}. Try Save to download a PNG instead.',
      'status.copyFocusLost': 'Copy failed: the window is not focused. Click the editor window and try again.',
      'status.clipboardUnsupported': 'This browser cannot write images to the clipboard. Use Save instead.',
      'status.pasted': 'Pasted the image from the clipboard.',
      'status.pasteEmpty': 'No image in the clipboard. Copy a screenshot first, then press Ctrl+V.',
      'status.pasteDenied': 'Could not read the clipboard: {reason}. Press Ctrl+V directly instead.',
      'status.loaded': 'Image opened. You can start annotating.',
      'status.loadFailed': 'Could not open the image: {reason}',
      'status.saved': 'PNG saved.',
      'status.cleared': 'Annotations cleared.',
      'status.reset': 'Canvas reset.',
      'status.resetConfirm': 'Resetting clears the current image and all annotations and cannot be undone. Continue?',
      'status.replaceConfirm': 'Opening a new image clears the current annotations. Continue?',
      'status.imageTooLarge': 'The image was scaled down to 4096 px on its longest side.',
      'status.paintHint': 'Tip: the eraser only removes strokes, not the image beneath.',

      'float.dragHint': 'Drag the title bar to move · double-click to maximize / restore',
      'float.maximize': 'Maximize',
      'float.restore': 'Restore',
      'float.close': 'Close',
      'float.resize': 'Drag to resize',

      'preview.title': 'Image preview',
    };

    return { zh, en };
  },
});
