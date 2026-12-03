/** DSH 对话入口与「保存到便签」弹窗；按钮跟随宿主图标操作条，弹窗覆盖插件面板。 */
const dshCaptureStyles = `
.SN_dshEntryBtn{display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);cursor:pointer;transition:background .12s ease,color .12s ease}
.SN_dshEntryBtn{width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border-radius:var(--dsw-radius-sm,7px)}
.SN_dshEntryBtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-secondary,#555)}
.SN_dshEntryBtn:disabled{opacity:.55;cursor:default}
.SN_dshEntryBtn svg{pointer-events:none}
/* 会话更多菜单：第一条保存项后面需要一条分隔线，DSH 只能把线画在下一条菜单项之前。
   这条空项只承担 separatorBefore，下面的规则把它的按钮藏掉，只留下分割线。 */
[role="menu"] div:has(> button[role="menuitem"]:disabled > span:last-child:empty) > button[role="menuitem"]{display:none}
.SN_captureScrim{position:absolute;inset:0;z-index:70;display:grid;place-items:center;padding:24px;background:rgba(20,16,10,.28);animation:SN_fadeIn .14s ease}
.SN_captureDialog{box-sizing:border-box;width:min(420px,100%);text-align:left;max-height:calc(100% - 24px);overflow:auto;display:flex;flex-direction:column;gap:14px;padding:20px 22px 18px;border:.5px solid var(--dsw-alias-border-l2,rgba(80,62,36,.18));border-radius:14px;background:var(--dsw-alias-bg-layer-1,#faf9f7);color:var(--dsw-alias-label-primary,#2b2620);box-shadow:0 22px 60px rgba(0,0,0,.3)}
.SN_captureHead{display:flex;flex-direction:column;gap:6px;min-width:0;text-align:left}
.SN_dshCaptureTitle{margin:0;font-family:var(--sn-serif);font-size:16px;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.SN_dshCaptureHint{margin:0;color:var(--dsw-alias-label-secondary,#817970);font-size:12px;line-height:1.55;text-align:left}
.SN_dshCapturePreview{display:flex;flex-direction:column;gap:4px;min-width:0;text-align:left;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l1,rgba(80,62,36,.12));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#f5f2ee)}
.SN_captureKind{align-self:flex-start;color:var(--sn-accent);font-size:11px;font-weight:600;line-height:1.4;letter-spacing:.02em}
.SN_captureNoteTitle{margin:0;font-size:13px;font-weight:600;line-height:1.5;white-space:normal;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary,#2b2620)}
.SN_captureWorkspaces{display:flex;flex-direction:column;gap:2px;max-height:220px;overflow:auto;text-align:left;padding:4px;border:.5px solid var(--dsw-alias-border-l1,rgba(80,62,36,.12));border-radius:10px;background:var(--dsw-alias-bg-base,#fff)}
.SN_captureWorkspace{display:flex;align-items:center;gap:10px;min-height:32px;padding:5px 10px;border-radius:7px;cursor:pointer;font-size:12.5px;line-height:1.4}
.SN_captureWorkspace:hover{background:var(--dsw-alias-bg-layer-2,#f4f1ed)}
.SN_captureWorkspace[data-active='true']{color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 9%,transparent)}
.SN_captureWorkspace input{flex:none;accent-color:var(--sn-accent);margin:0}
.SN_captureWorkspaceLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.SN_captureError{margin:0;color:#b76363;font-size:12px;line-height:1.55;text-align:left;overflow-wrap:anywhere}
.SN_captureDialog > .SN_textBtn{align-self:flex-start}
.SN_captureFoot{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:8px;margin-top:2px}
.SN_captureFoot button{min-width:0;min-height:36px;height:auto;white-space:normal}
.SN_captureFoot .SN_primaryBtn{background:var(--sn-accent,#8B5CF6);color:#fff;font-weight:600}
body[data-ds-dark-theme] .SN_captureFoot .SN_primaryBtn{color:#21182e}
.SN_captureFoot .SN_primaryBtn:hover:not(:disabled){background:color-mix(in srgb,var(--sn-accent,#8B5CF6) 90%,black)}
`;

export { dshCaptureStyles };
