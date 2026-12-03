/** DSH 对话入口与「保存到便签」弹窗；按钮跟随宿主图标操作条，弹窗覆盖插件面板。 */
const dshCaptureStyles = `
.SN_dshEntryBtn,.SN_dshHeaderBtn{display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);cursor:pointer;transition:background .12s ease,color .12s ease}
.SN_dshEntryBtn{width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border-radius:var(--dsw-radius-sm,7px)}
.SN_dshHeaderBtn{width:28px;height:28px;border-radius:var(--dsw-radius-sm,7px)}
.SN_dshEntryBtn:hover:not(:disabled),.SN_dshHeaderBtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-secondary,#555)}
.SN_dshEntryBtn:disabled,.SN_dshHeaderBtn:disabled{opacity:.55;cursor:default}
.SN_dshEntryBtn svg,.SN_dshHeaderBtn svg{pointer-events:none}
.SN_captureScrim{position:absolute;inset:0;z-index:70;display:grid;place-items:center;padding:24px;background:rgba(20,16,10,.28);animation:SN_fadeIn .14s ease}
.SN_captureDialog{width:min(372px,100%);max-height:calc(100% - 24px);overflow:auto;display:flex;flex-direction:column;gap:8px;padding:18px 20px 16px;border:.5px solid var(--dsw-alias-border-l2,rgba(80,62,36,.18));border-radius:14px;background:var(--dsw-alias-bg-layer-1,#faf9f7);color:var(--dsw-alias-label-primary,#2b2620);box-shadow:0 22px 60px rgba(0,0,0,.3)}
.SN_captureTitle{margin:0;font-family:var(--sn-serif);font-size:16px;font-weight:600;line-height:1.4}
.SN_captureHint{margin:0;color:var(--dsw-alias-label-secondary,#817970);font-size:12px}
.SN_captureMeta{margin:2px 0 0;color:var(--sn-accent);font-size:11px;letter-spacing:.02em}
.SN_captureNoteTitle{margin:0 0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500}
.SN_captureWorkspaces{display:flex;flex-direction:column;gap:2px;max-height:220px;overflow:auto;padding:4px;border:.5px solid var(--dsw-alias-border-l1,rgba(80,62,36,.12));border-radius:9px;background:var(--dsw-alias-bg-base,#fff)}
.SN_captureWorkspace{display:flex;align-items:center;gap:8px;min-height:30px;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:12px}
.SN_captureWorkspace:hover{background:var(--dsw-alias-bg-layer-2,#f4f1ed)}
.SN_captureWorkspace[data-active='true']{color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 9%,transparent)}
.SN_captureWorkspace input{accent-color:var(--sn-accent);margin:0}
.SN_captureError{margin:2px 0;color:#b76363;font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.SN_captureFoot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px}
.SN_captureFoot .SN_textBtn{margin-right:auto}
`;

export { dshCaptureStyles };
