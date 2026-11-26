/** 界面样式片段：reader；组合顺序由 styles/index.js 固定。 */
import { DEFAULT_NOTE_COLOR } from './tokens.js';

const readerStyles = `
/* ── 右侧便签抽屉（查看 / 编辑） ── */
.SN_noteDrawerLayer{position:absolute;inset:0;z-index:30;pointer-events:none;display:flex;justify-content:flex-end}
.SN_panel[data-zen='true'] .SN_noteDrawer{width:100%;min-width:0;max-width:none;border-left:.5px solid var(--dsw-alias-border-l1);box-shadow:none;animation:none}
.SN_panel[data-zen='true'] .SN_noteDrawerHandle{display:none}
.SN_noteDrawer{--sn-note-bg:var(--sn-card-bg,${DEFAULT_NOTE_COLOR});--sn-tag-ink:var(--sn-card-bg-dark,#2C2721);pointer-events:auto;position:relative;width:34%;min-width:min(340px,100%);max-width:min(620px,100%);height:100%;display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-layer-1,#fff);border-left:.5px solid var(--dsw-alias-border-l1);box-shadow:-10px 0 30px rgba(0,0,0,.12);animation:SN_slideIn .18s ease}
/* 两条拖拽线共享热区、线宽和主题色，仅方向不同。 */
.SN_noteDrawerHandle,.SN_noteDrawerCommentsHandle{--sn-resize-hit:10px;--sn-resize-line:2px;--sn-resize-edge:calc((var(--sn-resize-hit) - var(--sn-resize-line)) / 2);position:absolute;touch-action:none}
.SN_noteDrawerHandle{left:calc(var(--sn-resize-hit) / -2);top:0;bottom:0;width:var(--sn-resize-hit);cursor:col-resize;z-index:3}
.SN_noteDrawerCommentsHandle{left:0;right:0;top:calc(var(--sn-resize-hit) / -2);height:var(--sn-resize-hit);cursor:row-resize;z-index:4}
.SN_noteDrawerHandle::after,.SN_noteDrawerCommentsHandle::after{content:'';position:absolute;background:transparent;transition:background .12s ease;pointer-events:none}
.SN_noteDrawerHandle::after{inset:0 auto 0 var(--sn-resize-edge);width:var(--sn-resize-line)}
.SN_noteDrawerCommentsHandle::after{inset:var(--sn-resize-edge) 0 auto;height:var(--sn-resize-line)}
.SN_noteDrawerHandle:is(:hover,[data-resizing='true'])::after,.SN_noteDrawerCommentsHandle:not([data-disabled='true']):is(:hover,[data-resizing='true'])::after{background:var(--sn-accent)}
.SN_noteDrawerCommentsHandle[data-disabled='true']{pointer-events:none}
.SN_panel[data-resizing='true'],.SN_panel[data-resizing='true'] *{user-select:none!important;cursor:col-resize!important}
.SN_noteDrawerHead{flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 18px 12px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.SN_noteDrawerHeadMain{min-width:0;flex:1;display:flex;flex-direction:column;gap:5px}
.SN_noteDrawerTitle{margin:0;font-family:var(--sn-serif);font-size:18px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary);word-break:break-word}
/* 标题随内容增高；旧 WebView 用同格内的隐形文字撑高，无需测量或监听宽度。 */
.SN_titleEditorFit{display:grid;grid-template-columns:minmax(0,1fr)}
.SN_titleEditor,.SN_titleEditorFit::before{grid-area:1/1;min-height:24px;border:0;border-bottom:1px solid transparent;padding:2px 0;margin:0;font:inherit;font-family:var(--sn-serif);font-size:18px;font-weight:600;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}
.SN_titleEditor{display:block;align-self:stretch;width:100%;min-width:0;border-bottom-color:var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);outline:none;resize:none;overflow:hidden;field-sizing:content}
@supports not (field-sizing:content){
  .SN_titleEditorFit::before{content:attr(data-title);visibility:hidden;pointer-events:none}
}
.SN_noteDrawerTitleHint{margin:0;font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.SN_noteDrawerMeta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}
.SN_noteDrawerTag{flex:none;max-width:100%}
.SN_noteDrawerBody{flex:1;min-height:0;overflow-y:auto;padding:18px 18px 40px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-scrollbar-bg-l2,rgba(0,0,0,.18)) transparent}
.SN_noteDrawerBody::-webkit-scrollbar{width:8px}
.SN_noteDrawerBody::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2,rgba(0,0,0,.16));border-radius:4px}
.SN_noteViewHint{margin:8px 0;font-size:12.5px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.SN_noteViewError{display:flex;align-items:center;gap:12px;margin-bottom:14px;font-size:12.5px;color:var(--dsw-alias-state-error-primary)}
.SN_noteViewEmpty{margin:0 0 14px;font-size:13px;color:var(--dsw-alias-label-tertiary)}
.SN_noteViewSection{margin:0;font-family:var(--sn-serif);font-size:14px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary)}
.SN_noteEditContent{flex:1;min-height:0;display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:thin}
.SN_noteEditor{flex:1;min-height:144px;width:100%;padding:16px 18px;border:0;resize:none;outline:none;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;line-height:1.7;tab-size:2}
.SN_noteEditor:disabled{opacity:.7;cursor:wait}
.SN_noteEditBar{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;border-top:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2,#f2f0ec)}
.SN_noteEditHints{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.SN_noteEditActions{flex-shrink:0}
.SN_noteEditHint{font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}
.SN_noteEditActions{display:flex;align-items:center;gap:8px;flex:none}
.SN_blockP{margin:0 0 14px;font-size:13.5px;line-height:1.85;color:var(--dsw-alias-label-primary);color:color-mix(in srgb,var(--dsw-alias-label-primary) 80%,transparent);white-space:pre-wrap;word-break:break-word}
.SN_blockP:last-child{margin-bottom:0}
.SN_blockH{margin:22px 0 10px;font-family:var(--sn-serif);font-size:17px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary);word-break:break-word}
.SN_blockH:first-child{margin-top:0}
.SN_blockLi{position:relative;margin:0 0 8px;padding-left:16px;font-size:13.5px;line-height:1.8;color:var(--dsw-alias-label-primary);color:color-mix(in srgb,var(--dsw-alias-label-primary) 80%,transparent);word-break:break-word}
.SN_blockLi::before{content:'';position:absolute;left:4px;top:.74em;width:4px;height:4px;border-radius:50%;background:var(--dsw-alias-label-tertiary)}
.SN_blockOrdered{display:flex;align-items:baseline;gap:8px;padding-left:0}
.SN_blockOrdered::before{display:none}
.SN_listNumber{flex:none;min-width:18px;text-align:right;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.SN_listText{flex:1;min-width:0}
.SN_blockTask{display:flex;align-items:flex-start;gap:8px;padding-left:0}
.SN_blockTask::before{display:none}
.SN_taskCheck{flex:none;width:22px;height:22px;margin:1px 0 0 -4px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:transparent;cursor:grab;touch-action:none}
.SN_taskCheckIcon{width:14px;height:14px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary,#1f1f1f) 68%,transparent);border-radius:50%;display:grid;place-items:center;font-size:9px;line-height:1;pointer-events:none}
.SN_taskCheck[data-checked='true']>.SN_taskCheckIcon{background:var(--sn-accent);border-color:var(--sn-accent);color:#fff}
.SN_taskText{min-width:0;flex:1;word-break:break-word}
.SN_blockQuote{margin:0 0 14px;padding:2px 0 2px 14px;border-left:2px solid var(--dsw-alias-border-l3);font-size:13px;line-height:1.8;color:var(--dsw-alias-label-primary);color:color-mix(in srgb,var(--dsw-alias-label-primary) 80%,transparent);white-space:pre-wrap;word-break:break-word}
.SN_blockCode{margin:0 0 14px;padding:10px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#f2f0ec);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow:auto}
.SN_blockHr{margin:20px 0;border:0;border-top:1px solid var(--dsw-alias-border-l2)}
.SN_noteImage{display:block;max-width:100%;max-height:480px;object-fit:contain;margin:8px auto 16px;border-radius:6px}
.SN_imageLoading,.SN_imageMissing{padding:12px;border:1px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);text-align:center;font-size:12px}
.SN_taskCheck[draggable='true']:active{cursor:grabbing}
.SN_taskGrip{position:absolute;inset-inline-start:-22px;top:0;width:24px;height:2em;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;line-height:1;opacity:0;cursor:grab;transition:opacity .12s ease;touch-action:none}
.SN_taskGrip[data-list-bullet]{width:35px;text-align:start;padding-inline-start:3px}
.SN_blockLi:has(>.SN_taskGrip[data-list-bullet])::before{z-index:1;pointer-events:none}
.SN_blockLi:hover>.SN_taskGrip,.SN_taskGrip:focus-visible{opacity:.6}
.SN_noteDrawerBody [data-list-dragging='true']{--sn-list-drag-shade:rgb(0 0 0 / .10);background-image:linear-gradient(var(--sn-list-drag-shade),var(--sn-list-drag-shade));border-radius:4px}
body[data-ds-dark-theme] .SN_noteDrawerBody [data-list-dragging='true']{--sn-list-drag-shade:rgb(0 0 0 / .32)}
.SN_noteImage[data-list-dragging='true']{filter:brightness(.9)}
.SN_blockLi[data-list-drag-source='true']>.SN_taskGrip{opacity:1;cursor:grabbing}
.SN_taskGrip:active{cursor:grabbing;opacity:1}
.SN_taskGrip:disabled{cursor:wait}
[data-task-drop='before']{box-shadow:0 -2px 0 var(--sn-accent)}
[data-task-drop='after']{box-shadow:0 2px 0 var(--sn-accent)}
.SN_taskCheck:disabled{cursor:wait;opacity:.5}
.SN_noteEditBar .SN_primaryBtn{background:var(--dsw-alias-brand-primary,#2f6feb);color:var(--dsw-alias-label-primary-foreground,#fff)}
.SN_commentCard{border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#faf9f7);padding:12px 14px}
.SN_commentCardHead{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.SN_commentCardLabel{font-weight:500;color:var(--dsw-alias-label-primary)}
.SN_commentCardTime{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.SN_commentCardBody{margin-top:7px;font-size:13px;line-height:1.78;color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word}

`;

export { readerStyles };
