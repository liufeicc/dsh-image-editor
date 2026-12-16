/**
 * 图片编辑 — 样式块。
 *
 * 只输出一份 CSS 字符串与 class 名对照表，不含逻辑。
 * 颜色全部取 DSH 的主题 token（--dsw-alias-*），因此浅色/深色主题都能跟随；
 * 只有画布本身固定为白色（它是用户要交给 AI 的图片内容，不应随界面主题变化）。
 *
 * 加载方式：入口 client.js 通过 require.async('./client.styles.js') 取得本块。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-image-editor/client.styles.js',
  factory() {
    const CSS = [
      /* ===== 面板骨架 ===== */
      '.dshIe_root{position:relative;box-sizing:border-box;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit}',
      '.dshIe_header{display:flex;flex:none;align-items:center;gap:16px;padding:14px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1)}',
      '.dshIe_headerCompact{justify-content:flex-end;padding:8px 12px}',
      '.dshIe_heading{display:flex;align-items:center;gap:12px;min-width:0}',
      '.dshIe_headingIcon{display:inline-flex;flex:none;align-items:center;justify-content:center;width:40px;height:40px;border-radius:11px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}',
      '.dshIe_titleBlock{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.dshIe_title{margin:0;font-size:16px;font-weight:600;line-height:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dshIe_subtitle{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dshIe_headerActions{display:flex;align-items:center;gap:8px;margin-left:auto;flex:none;flex-wrap:wrap;justify-content:flex-end}',

      /* ===== 按钮 ===== */
      '.dshIe_button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:20px;cursor:pointer;white-space:nowrap;transition:background .15s ease,border-color .15s ease,transform .1s ease}',
      '.dshIe_button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.dshIe_button:active:not(:disabled){transform:translateY(1px)}',
      '.dshIe_button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dshIe_button:disabled{opacity:.45;cursor:not-allowed}',
      '.dshIe_buttonPrimary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}',
      '.dshIe_buttonPrimary:hover:not(:disabled){background:var(--dsw-alias-brand-primary);filter:brightness(1.06);opacity:.94}',
      '.dshIe_iconButton{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:.5px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background .15s ease,color .15s ease}',
      '.dshIe_iconButton:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dshIe_iconButton:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dshIe_iconButton:disabled{opacity:.35;cursor:not-allowed}',
      '.dshIe_iconButtonDanger:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary)}',
      '.dshIe_iconButtonSelected{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}',

      /* ===== 工具栏 ===== */
      '.dshIe_toolbar{display:flex;flex:none;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:9px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
      '.dshIe_group{display:flex;align-items:center;gap:6px;min-width:0}',
      '.dshIe_groupLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.dshIe_sep{width:1px;height:22px;flex:none;background:var(--dsw-alias-border-l1)}',
      '.dshIe_segmented{display:flex;align-items:center;gap:2px;padding:2px;border-radius:9px;background:var(--dsw-alias-bg-layer-2)}',
      '.dshIe_segment{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border:none;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}',
      '.dshIe_segment:hover{color:var(--dsw-alias-label-primary)}',
      '.dshIe_segment:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dshIe_segmentSelected{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.16)}',
      '.dshIe_swatches{display:flex;align-items:center;gap:5px}',
      '.dshIe_swatch{width:20px;height:20px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;cursor:pointer;transition:transform .1s ease,box-shadow .15s ease}',
      '.dshIe_swatch:hover{transform:scale(1.12)}',
      '.dshIe_swatch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dshIe_swatchSelected{box-shadow:0 0 0 2px var(--dsw-alias-bg-base),0 0 0 4px var(--dsw-alias-brand-primary)}',
      '.dshIe_colorInput{width:26px;height:26px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;background:transparent;cursor:pointer}',
      '.dshIe_colorInput::-webkit-color-swatch-wrapper{padding:0}',
      '.dshIe_colorInput::-webkit-color-swatch{border:none;border-radius:50%}',
      '.dshIe_colorInput::-moz-color-swatch{border:none;border-radius:50%}',
      '.dshIe_range{width:112px;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}',
      '.dshIe_rangeValue{min-width:26px;font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);text-align:right}',

      /* ===== 状态条 ===== */
      '.dshIe_status{display:flex;flex:none;align-items:center;gap:7px;padding:7px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1)}',
      '.dshIe_statusIcon{display:inline-flex;flex:none}',
      '.dshIe_statusSuccess{color:var(--dsw-alias-state-success-primary)}',
      '.dshIe_statusError{color:var(--dsw-alias-state-error-primary)}',
      '.dshIe_statusInfo{color:var(--dsw-alias-label-secondary)}',

      /* ===== 画布舞台 ===== */
      '.dshIe_stage{position:relative;display:flex;flex:1;align-items:center;justify-content:center;min-height:0;padding:18px 20px 12px;overflow:auto}',
      '.dshIe_canvasWrap{position:relative;flex:none;border-radius:4px;background:#ffffff;box-shadow:0 2px 18px rgba(0,0,0,.22),0 0 0 .5px rgba(0,0,0,.14);cursor:crosshair;touch-action:none;user-select:none;-webkit-user-select:none}',
      '.dshIe_canvasWrapEraser{cursor:cell}',
      '.dshIe_canvas{position:absolute;inset:0;display:block;width:100%;height:100%}',
      '.dshIe_canvasDraw{touch-action:none}',
      '.dshIe_emptyHint{position:absolute;left:50%;top:50%;display:flex;flex-direction:column;align-items:center;gap:8px;width:min(420px,72%);transform:translate(-50%,-50%);color:#8a8f98;text-align:center;pointer-events:none;transition:opacity .18s ease}',
      '.dshIe_emptyHintHidden{opacity:0}',
      '.dshIe_emptyArt{display:inline-flex;color:#b6bcc6}',
      '.dshIe_emptyTitle{margin:0;font-size:15px;font-weight:600;line-height:22px;color:#6f7680}',
      '.dshIe_emptyDesc{margin:0;font-size:12px;line-height:19px;color:#9aa0a9}',
      '.dshIe_emptyHintText{margin:0;font-size:11px;line-height:17px;color:#aeb4bd}',

      /* ===== 页脚 ===== */
      '.dshIe_footer{display:flex;flex:none;align-items:center;gap:12px;padding:6px 20px 10px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-secondary)}',
      '.dshIe_footerHint{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dshIe_size{flex:none;font-variant-numeric:tabular-nums;opacity:.8}',

      /* ===== 拖拽高亮 ===== */
      '.dshIe_dropActive{outline:2px dashed var(--dsw-alias-brand-primary);outline-offset:4px}',

      /* ===== 浮动窗口（供多工作区平铺等界面唤起） ===== */
      '.dshIe_floatWindow{position:absolute;z-index:40;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 24px 72px rgba(0,0,0,.4),0 2px 10px rgba(0,0,0,.24);pointer-events:auto;outline:none}',
      '.dshIe_floatWindow:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
      '.dshIe_floatMaximized{left:12px;top:12px;right:12px;bottom:12px;width:auto;height:auto}',
      '.dshIe_floatTitle{display:flex;flex:none;align-items:center;gap:8px;height:38px;padding:0 6px 0 12px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:grab;user-select:none;touch-action:none}',
      '.dshIe_floatDragging .dshIe_floatTitle{cursor:grabbing}',
      '.dshIe_floatTitleIcon{display:inline-flex;flex:none;align-items:center;color:var(--dsw-alias-brand-primary)}',
      '.dshIe_floatTitleText{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;line-height:20px}',
      '.dshIe_floatTitleActions{display:flex;flex:none;align-items:center;gap:2px}',
      '.dshIe_floatIconButton{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.dshIe_floatIconButton:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dshIe_floatIconButton:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dshIe_floatBody{display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;overflow:hidden}',
      '.dshIe_floatResize{position:absolute;right:0;bottom:0;z-index:2;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;color:var(--dsw-alias-label-secondary);cursor:nwse-resize;opacity:.7;touch-action:none}',
      '.dshIe_floatResize:hover{opacity:1}',
      '.dshIe_floatResizing .dshIe_floatBody{pointer-events:none}',

      /* ===== 只读图片预览 ===== */
      '.dshIe_previewMask{position:fixed;inset:0;z-index:2147483200;display:flex;align-items:center;justify-content:center;padding:36px 28px 48px;background:rgba(3,8,14,.8);backdrop-filter:blur(2px)}',
      '.dshIe_previewImage{display:block;max-width:min(100%,1600px);max-height:calc(100vh - 96px);object-fit:contain;border-radius:10px;background:#000;box-shadow:0 24px 80px rgba(0,0,0,.6)}',
      '.dshIe_previewClose{position:absolute;top:16px;right:20px;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;cursor:pointer}',
      '.dshIe_previewClose:hover{background:rgba(255,255,255,.22)}',
      '.dshIe_previewClose:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dshIe_previewCaption{position:absolute;left:24px;right:24px;bottom:14px;color:#dbe7f3;font-size:12px;line-height:18px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}',

      /* ===== 窄屏 ===== */
      '@media (max-width: 720px){.dshIe_header{padding:10px 12px;gap:10px}.dshIe_headerActions{gap:6px}.dshIe_button{height:30px;padding:0 9px;font-size:12px}.dshIe_toolbar{padding:8px 12px;gap:7px 10px}.dshIe_stage{padding:10px 12px}.dshIe_footer{padding:6px 12px 8px}.dshIe_range{width:84px}}',
    ].join('\n');

    /** class 名对照表：组件里引用它，避免满屏字符串拼写漂移。 */
    const classes = {
      root: 'dshIe_root',
      header: 'dshIe_header',
      headerCompact: 'dshIe_headerCompact',
      heading: 'dshIe_heading',
      headingIcon: 'dshIe_headingIcon',
      titleBlock: 'dshIe_titleBlock',
      title: 'dshIe_title',
      subtitle: 'dshIe_subtitle',
      headerActions: 'dshIe_headerActions',
      button: 'dshIe_button',
      buttonPrimary: 'dshIe_buttonPrimary',
      iconButton: 'dshIe_iconButton',
      iconButtonSelected: 'dshIe_iconButtonSelected',
      iconButtonDanger: 'dshIe_iconButtonDanger',
      toolbar: 'dshIe_toolbar',
      group: 'dshIe_group',
      groupLabel: 'dshIe_groupLabel',
      sep: 'dshIe_sep',
      segmented: 'dshIe_segmented',
      segment: 'dshIe_segment',
      segmentSelected: 'dshIe_segmentSelected',
      swatches: 'dshIe_swatches',
      swatch: 'dshIe_swatch',
      swatchSelected: 'dshIe_swatchSelected',
      colorInput: 'dshIe_colorInput',
      range: 'dshIe_range',
      rangeValue: 'dshIe_rangeValue',
      status: 'dshIe_status',
      statusIcon: 'dshIe_statusIcon',
      statusSuccess: 'dshIe_statusSuccess',
      statusError: 'dshIe_statusError',
      statusInfo: 'dshIe_statusInfo',
      stage: 'dshIe_stage',
      canvasWrap: 'dshIe_canvasWrap',
      canvasWrapEraser: 'dshIe_canvasWrapEraser',
      canvas: 'dshIe_canvas',
      canvasDraw: 'dshIe_canvasDraw',
      emptyHint: 'dshIe_emptyHint',
      emptyHintHidden: 'dshIe_emptyHintHidden',
      emptyArt: 'dshIe_emptyArt',
      emptyTitle: 'dshIe_emptyTitle',
      emptyDesc: 'dshIe_emptyDesc',
      emptyHintText: 'dshIe_emptyHintText',
      footer: 'dshIe_footer',
      footerHint: 'dshIe_footerHint',
      size: 'dshIe_size',
      dropActive: 'dshIe_dropActive',
      floatWindow: 'dshIe_floatWindow',
      floatMaximized: 'dshIe_floatMaximized',
      floatTitle: 'dshIe_floatTitle',
      floatDragging: 'dshIe_floatDragging',
      floatTitleIcon: 'dshIe_floatTitleIcon',
      floatTitleText: 'dshIe_floatTitleText',
      floatTitleActions: 'dshIe_floatTitleActions',
      floatIconButton: 'dshIe_floatIconButton',
      floatBody: 'dshIe_floatBody',
      floatResize: 'dshIe_floatResize',
      floatResizing: 'dshIe_floatResizing',
      previewMask: 'dshIe_previewMask',
      previewImage: 'dshIe_previewImage',
      previewClose: 'dshIe_previewClose',
      previewCaption: 'dshIe_previewCaption',
    };

    return { CSS, classes };
  },
});
