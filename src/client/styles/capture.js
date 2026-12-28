/** 界面样式片段：capture；组合顺序由 styles/index.js 固定。 */
import { INK_BODY, INK_COMMENT, INK_MUTED, INK_TITLE, SANS, SERIF } from './tokens.js';

const captureStyles = `
/* 浮岛不占墙的滚动空间；底部留白跟随正文展开后的实际高度。 */
.SN_wallWrap[data-capture='true'] .SN_wall{padding-bottom:calc(var(--sn-capture-height,92px) + 36px + var(--sn-reveal-extra,0px))}
.SN_wallWrap[data-capture='true'] .SN_center{padding-bottom:calc(var(--sn-capture-height,92px) + 40px)}
.SN_captureDock{position:absolute;z-index:31;max-height:100%;container:sn-capture / inline-size;left:0;right:0;bottom:0;padding:22px clamp(12px,3vw,36px) 24px;pointer-events:none;--sn-capture-surface:rgba(255,255,255,.57);--sn-capture-line:rgba(90,80,75,.12)}
.SN_captureDock::before{content:'';position:absolute;inset:-48px 0 0;background:linear-gradient(to top,#fff 0%,rgba(255,255,255,.94) 26%,rgba(255,255,255,.72) 52%,rgba(255,255,255,0) 100%);pointer-events:none}
.SN_captureDock[data-card-dragging='true']::before{inset:-190px 0 0;background:linear-gradient(to top,#fff 0%,rgba(255,255,255,.97) 28%,rgba(255,255,255,.78) 66%,rgba(255,255,255,0) 100%)}
.SN_capture{--sn-capture-button:38px;--sn-capture-gap:12px;--sn-capture-footer-end:calc(var(--sn-capture-button) + var(--sn-capture-gap));box-sizing:border-box;max-height:var(--sn-capture-max-height,100%);position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:minmax(0,1fr) auto;align-items:end;column-gap:var(--sn-capture-gap);row-gap:2px;max-width:860px;margin:0 auto;padding:10px 12px 10px 14px;border:1px solid rgba(255,255,255,.85);border-radius:34px;background:var(--sn-capture-surface);box-shadow:0 6px 28px rgba(55,42,30,.07),0 1px 3px rgba(55,42,30,.04),inset 0 0 0 .5px rgba(80,70,60,.07);backdrop-filter:blur(24px) saturate(140%);-webkit-backdrop-filter:blur(24px) saturate(140%);pointer-events:auto;transition:border-color .2s,box-shadow .2s}
.SN_capture:focus-within,.SN_capture[data-dragging='true']{border-color:var(--sn-field-focus-border);box-shadow:0 8px 32px rgba(55,42,30,.08),0 0 0 1px rgba(139,92,246,.28),0 0 0 4px rgba(139,92,246,.04)}
.SN_capture[data-body='true']{border-radius:26px}
.SN_captureAttach{display:flex;align-items:center;gap:8px;min-width:0;max-width:min(460px,60cqw);position:relative;grid-area:1/1}
.SN_captureModes{display:flex;align-items:center;gap:4px}
.SN_captureAdd,.SN_captureSend{flex:none;width:var(--sn-capture-button);height:var(--sn-capture-button);display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:50%;cursor:pointer;transition:background .15s,color .15s,opacity .15s}
.SN_captureAdd{background:rgba(100,90,80,.045);color:var(--dsw-alias-label-secondary,#8a8177)}
.SN_captureAdd:hover:not(:disabled){background:rgba(139,92,246,.09);color:var(--sn-accent)}
.SN_captureMergeMode[aria-pressed='true']{background:color-mix(in srgb,var(--sn-accent) 12%,transparent);color:var(--sn-accent)}
.SN_captureSend{grid-area:1/3;background:var(--sn-accent);color:white}
.SN_captureSend:disabled{background:rgba(100,90,80,.08);color:var(--dsw-alias-label-tertiary,#b8b1a9);cursor:default}
.SN_captureAdd:disabled{opacity:.4;cursor:default}
.SN_capture:is([data-empty='true'],[data-inline-hint]){grid-template-columns:auto minmax(0,1fr) auto auto;grid-template-rows:minmax(0,1fr)}
.SN_capture:is([data-empty='true'],[data-inline-hint]) > :is(.SN_captureAttach,.SN_captureSend){align-self:center}
.SN_capture:is([data-empty='true'],[data-inline-hint]) > .SN_captureSend{grid-area:1/4}
.SN_captureFields{grid-area:1/2;align-self:stretch;min-width:0;min-height:0;display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:thin;padding:7px 0}
/* 放不下同行提示时，提示独占不收缩的底行。 */
.SN_captureFooter{grid-area:2/1/3/-1;margin-inline:var(--sn-capture-footer-end);min-width:0;min-height:16px;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:2px 8px}
.SN_capture:is([data-empty='true'],[data-inline-hint]) > .SN_captureFooter{grid-area:1/3;align-self:center;margin-inline:0;flex-wrap:nowrap}
.SN_capture:is([data-empty='true'],[data-inline-hint]) .SN_captureWorkspace{max-width:min(20cqw,140px)}
.SN_captureWarning{min-width:0;overflow-wrap:anywhere;font-size:10px;line-height:16px;color:var(--sn-accent);text-align:right}
@container sn-capture (max-width:350px){
  .SN_captureAdd:not(.SN_captureMergeMode),.SN_captureAttach[data-images='false']:not([data-can-merge]){display:none}
  .SN_capture{column-gap:0;--sn-capture-footer-end:calc(var(--sn-capture-button) + 8px)}
  .SN_captureFields,.SN_capture:is([data-empty='true'],[data-inline-hint]) > .SN_captureFooter{margin-inline-end:8px}
  .SN_captureFooter{margin-inline-start:0}
  .SN_captureAttach[data-images='true']{margin-inline-end:6px}
  .SN_captureAttach[data-can-merge]{margin-inline-end:6px}
}
.SN_captureTitleRow,.SN_captureBody{flex:none;min-width:0}
.SN_captureTitleRow:only-child{margin-block:auto}
.SN_captureTitle{display:block;width:100%;min-width:0;max-width:100%;height:24px;resize:none;overflow:hidden;overflow-wrap:anywhere;padding:0;border:0;background:transparent;font:inherit;font-size:15px;line-height:24px;letter-spacing:.015em;color:var(--dsw-alias-label-primary,#2b2620);box-shadow:none}
.SN_capture[data-empty='true'] .SN_captureTitle{white-space:nowrap;text-overflow:ellipsis}
.SN_captureTitle::placeholder{color:var(--dsw-alias-label-tertiary,#a39b92);opacity:.8}
.SN_captureHint{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;flex:none;text-align:right;font-size:10px;color:var(--dsw-alias-label-tertiary,#a39b92);opacity:.6;white-space:nowrap;user-select:none}
.SN_captureWorkspace{max-width:100%;color:var(--sn-accent);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.SN_captureHint kbd{font:inherit;font-size:9px;border:.5px solid currentColor;border-radius:4px;padding:0 4px;line-height:16px}
.SN_captureBody{display:block;resize:none;width:100%;height:68px;overflow:hidden;margin:10px 0 0;padding:10px 0 0;border:0;border-top:1px solid var(--sn-capture-line);background:transparent;box-shadow:none;font:inherit;font-size:12.5px;line-height:1.75;color:var(--dsw-alias-label-secondary,#8a8177);color:color-mix(in srgb,var(--dsw-alias-label-primary,#2b2620) 62%,transparent)}
@supports (field-sizing:content){
  .SN_captureTitle,.SN_captureBody{field-sizing:content;height:auto}
  .SN_captureTitle{min-height:24px}
  .SN_captureBody{min-height:68px}
}
.SN_captureBody::placeholder{color:inherit;opacity:.55}
.SN_captureSubmitHint{display:block;text-align:right;font-size:10px;line-height:16px;color:var(--dsw-alias-label-tertiary,#a39b92);opacity:.6;user-select:none}
.SN_captureStack{display:flex;align-items:center;min-width:0;padding:3px;overflow-x:auto;scrollbar-width:none}
.SN_captureStack::-webkit-scrollbar{display:none}
.SN_captureThumb{position:relative;flex:none;width:40px;height:40px;margin-left:-27px;border-radius:10px;border:2px solid rgba(255,255,255,.94);background:#eee;transition:margin .22s ease,transform .22s ease;isolation:isolate}
.SN_captureThumb:first-child{margin-left:0}
.SN_captureAttach:is(:hover,:has(:focus-visible)) .SN_captureThumb{margin-left:6px}
.SN_captureAttach:is(:hover,:has(:focus-visible)) .SN_captureThumb:first-child{margin-left:0}
.SN_captureThumb img{display:block;width:100%;height:100%;object-fit:cover;border-radius:8px}
.SN_captureThumb:focus-visible{outline:2px solid var(--sn-accent);outline-offset:1px}
.SN_captureRemove{position:absolute;z-index:1;top:-4px;right:-4px;width:17px;height:17px;border:1px solid var(--sn-capture-line);border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-secondary,#777);opacity:0;cursor:pointer}
.SN_captureAttach:is(:hover,:has(:focus-visible)) .SN_captureRemove,.SN_captureRemove:focus-visible{opacity:1}
.SN_capturePreview{position:absolute;bottom:calc(100% + 18px);left:0;max-width:min(260px,65vw);width:max-content;max-height:220px;padding:6px;border:1px solid var(--sn-capture-line);border-radius:16px;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:0 10px 34px rgba(35,25,15,.15);pointer-events:none;animation:SN_toastIn .14s ease}
.SN_capturePreview img{display:block;max-width:min(246px,60vw);max-height:204px;width:auto;height:auto;object-fit:contain;border-radius:10px}
.SN_imageSettingToggle{display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer}
.SN_imageSettingToggle input{accent-color:var(--sn-accent)}
.SN_imageSettingNumbers{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.SN_captureStatus{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.SN_panel[data-zen='true'] .SN_captureDock:not([data-card-dragging='true'],[data-zen-composer='true']){display:none}
.SN_captureDock[data-card-dragging='true'] .SN_capture{visibility:hidden;pointer-events:none}
.SN_captureDock[data-card-dragging='true'] .SN_capture *{pointer-events:none}
.SN_captureDock::after{content:'';position:absolute;inset:-64px 0 0;opacity:0;background:linear-gradient(to top,color-mix(in srgb,var(--sn-drop-color,#e45b64) 28%,transparent),transparent);pointer-events:none;transition:opacity .22s ease}
.SN_captureDock[data-drop='archive']{--sn-drop-color:#37856b}
.SN_captureDock[data-drop='deepseek']{--sn-drop-color:#5477bb}
.SN_captureDock[data-drop='delete']{--sn-drop-color:#c94f55}
.SN_captureDock[data-drop='archive']::after,.SN_captureDock[data-drop='deepseek']::after,.SN_captureDock[data-drop='delete']::after{opacity:1}
.SN_dropActions{position:absolute;z-index:2;left:clamp(12px,3vw,36px);right:clamp(12px,3vw,36px);bottom:24px;max-width:860px;margin:0 auto;pointer-events:auto}
.SN_dropHint{text-align:center;margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary,#6f6861);font-weight:500;text-shadow:0 1px 4px rgba(255,255,255,.95)}
.SN_dropRow{--sn-drop-radius:22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--sn-capture-line);border-radius:var(--sn-drop-radius);background:var(--sn-capture-surface);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);overflow:visible;box-shadow:0 6px 28px rgba(55,42,30,.07)}
.SN_dropItem{position:relative;min-width:0;min-height:70px;padding:12px 8px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;color:var(--dsw-alias-label-secondary,#7e756c);transition:background .2s,color .2s;user-select:none}
/* 只裁圆角高亮背景，不裁从归档格上方伸出的目录菜单。 */
.SN_dropItem:first-child{border-radius:calc(var(--sn-drop-radius) - 1px) 0 0 calc(var(--sn-drop-radius) - 1px)}
.SN_dropItem:last-child{border-radius:0 calc(var(--sn-drop-radius) - 1px) calc(var(--sn-drop-radius) - 1px) 0}
.SN_dropItem+.SN_dropItem::before{content:'';position:absolute;left:0;top:22%;bottom:22%;width:1px;background:var(--sn-capture-line)}
.SN_dropItem[aria-disabled='true']{opacity:.45}
.SN_dropItem[data-active='true'][data-action='archive']{color:#286c55;background:rgba(55,133,107,.14)}
.SN_dropItem[data-active='true'][data-action='deepseek']{background:rgba(84,119,187,.14)}
.SN_dropItem[data-active='true'][data-action='delete']{color:#b93d45;background:rgba(201,79,85,.14)}
.SN_dropLabel{display:flex;flex-direction:column;gap:3px;font-size:13px;line-height:1.3}
.SN_dragLayer{--sn-serif:${SERIF};--sn-sans:${SANS};--sn-ink-title:${INK_TITLE};--sn-ink-body:${INK_BODY};--sn-ink-comment:${INK_COMMENT};--sn-ink-muted:${INK_MUTED};--sn-accent:#8B5CF6;position:fixed;left:0;top:0;z-index:10000;transform-origin:top left;will-change:transform;contain:layout style;font-family:var(--sn-sans);font-size:13px;line-height:1.5;pointer-events:none}
.SN_dragLayer::before{content:'';position:absolute;inset:0;border-radius:4px;box-shadow:0 8px 18px rgba(30,25,20,.22),0 2px 5px rgba(30,25,20,.12)}
.SN_dragStackSheet{position:absolute;inset:1px 2px;z-index:0;border-radius:5px;background:var(--sn-stack-paper);box-shadow:0 2px 7px rgba(30,25,20,.24),0 0 0 1px color-mix(in srgb,var(--sn-accent) 52%,transparent);transform:translate(-6px,2px) rotate(-12deg)}
.SN_dragStackSheet[data-depth='2']{transform:translate(6px,3px) rotate(11deg)}
.SN_dragStackSheet[data-depth='3']{transform:translate(-1px,6px) rotate(-4deg)}
body[data-ds-dark-theme] .SN_dragStackSheet,body[data-ds-dark-theme] .SN_dragLayer[data-multiple='true'] .SN_dragZenGlyph{background:var(--sn-stack-paper-dark)}
.SN_dragLayer[data-zen='true']{width:24px!important;height:24px!important}
.SN_dragLayer[data-zen='true']::before{inset:-2px;border-radius:6px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 3px 9px rgba(30,25,20,.2),0 0 0 .5px rgba(70,55,30,.18)}
.SN_dragLayer[data-zen='true'] .SN_dragStackSheet{inset:0;border-radius:5px;transform:translate(-5px,1px) rotate(-19deg)}
.SN_dragLayer[data-zen='true'] .SN_dragStackSheet[data-depth='2']{transform:translate(5px,2px) rotate(16deg)}
.SN_dragLayer[data-zen='true'] .SN_dragStackSheet[data-depth='3']{transform:translate(0,5px) rotate(-7deg)}
.SN_dragLayer[data-multiple='true'] .SN_dragZenGlyph{border-radius:5px;background:var(--sn-stack-paper);box-shadow:0 1px 4px rgba(30,25,20,.26)}
.SN_dragZenGlyph{position:relative;z-index:1;width:24px;height:24px;display:grid;place-items:center;color:var(--sn-ink-title)}
.SN_dragLayer *{pointer-events:none!important}
.SN_dragPreview{position:absolute;left:0;top:0;z-index:1;transform-origin:top left;pointer-events:none}
.SN_dragPreview .SN_card{height:100%;cursor:default;transform:none;transition:none}
.SN_dragFollow{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100% + 8px);z-index:2;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:7px;width:max-content;max-width:var(--sn-drag-hint-width,270px);padding:8px 12px;border-radius:7px;background:#514c47;color:#fff;box-shadow:0 4px 18px rgba(0,0,0,.2);font-size:12px;font-weight:600;line-height:1.3;pointer-events:none;white-space:nowrap}
.SN_dragFollow span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.SN_dragFollow svg{display:block;flex:none}
.SN_dragFollow.SN_dragTargetHint{position:fixed;bottom:auto;z-index:10001;transform:translate(-50%,-100%);font-family:${SANS}}
.SN_dragFollow[data-action='archive']{background:#286c55}
.SN_dragFollow[data-action='deepseek']{background:#5477bb}
.SN_dragFollow[data-action='delete']{background:#b93d45}
.SN_dragFollow[data-action='workspace']{background:var(--sn-accent,#8B5CF6)}
.SN_backTop{position:absolute;z-index:2;top:-22px;left:50%;transform:translateX(-50%);width:32px;height:32px;border:1px solid var(--sn-capture-line);border-radius:50%;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#7e756c);box-shadow:0 3px 14px rgba(55,42,30,.08);display:grid;place-items:center;pointer-events:auto;cursor:pointer}
.SN_backTop:hover{color:var(--sn-accent);border-color:var(--sn-accent)}
body[data-ds-dark-theme] .SN_captureDock{--sn-capture-surface:rgba(43,40,47,.54);--sn-capture-line:rgba(255,255,255,.12)}
body[data-ds-dark-theme] .SN_captureDock::before{background:linear-gradient(to top,var(--dsw-alias-bg-base,#18181b) 0%,color-mix(in srgb,var(--dsw-alias-bg-base,#18181b) 94%,transparent) 26%,color-mix(in srgb,var(--dsw-alias-bg-base,#18181b) 72%,transparent) 52%,transparent 100%)}
body[data-ds-dark-theme] .SN_capture{border-color:rgba(255,255,255,.12);box-shadow:0 8px 32px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.045)}
body[data-ds-dark-theme] .SN_capture:focus-within,body[data-ds-dark-theme] .SN_capture[data-dragging='true']{border-color:var(--sn-field-focus-border);box-shadow:0 8px 32px rgba(0,0,0,.18),0 0 0 1px rgba(167,139,250,.35),0 0 0 4px rgba(167,139,250,.05)}
body[data-ds-dark-theme] .SN_captureAdd,body[data-ds-dark-theme] .SN_captureSend:disabled{background:rgba(255,255,255,.07)}
body[data-ds-dark-theme] .SN_captureThumb{border-color:#3c3941;background:#35323b}
@container sn-capture (max-width:500px){.SN_capture{padding-left:10px}.SN_captureTitle{font-size:14px}}
/* Images move above the text when the inline composer would wrap or crowd the title. */
.SN_capture[data-images-row='true']{grid-template-columns:var(--sn-capture-button) minmax(0,1fr) var(--sn-capture-button);grid-template-rows:auto minmax(0,1fr) auto;align-items:center;row-gap:5px}
.SN_capture[data-images-row='true']>.SN_captureAttach{grid-area:1/1/2/-1;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:var(--sn-capture-gap);width:100%;max-width:none;margin-inline-end:0}
.SN_capture[data-images-row='true'] .SN_captureModes{grid-area:1/1;position:relative}
.SN_capture[data-images-row='true'] .SN_captureAdd{display:inline-flex}
.SN_capture[data-images-row='true'] .SN_captureModes::after{content:'';position:absolute;top:9px;bottom:9px;inset-inline-start:calc(100% + var(--sn-capture-gap)/2);width:1px;border-radius:1px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#8a8177) 23%,transparent);pointer-events:none}
.SN_capture[data-images-row='true'] .SN_captureStack{grid-area:1/2}
.SN_capture[data-images-row='true'][data-body='false'] .SN_captureStack{justify-self:start;max-width:100%}
/* 标题态复用叠放与展开动画；打开正文后才让独立附件行使用网格。 */
.SN_capture[data-images-row='true'][data-body='true'] .SN_captureStack{display:grid;grid-template-columns:repeat(auto-fill,50px);grid-auto-rows:44px;align-content:start;align-items:start;gap:6px 0;box-sizing:border-box;max-height:clamp(102px,25vh,132px);overflow:auto;scrollbar-width:thin;scrollbar-gutter:stable}
.SN_capture[data-images-row='true'][data-body='true'] .SN_captureStack::-webkit-scrollbar{display:block}
.SN_capture[data-images-row='true'][data-body='true'] .SN_captureThumb{margin:0}
.SN_capture[data-images-row='true']>.SN_captureFields{grid-area:2/1/3/3;min-width:0}
.SN_capture[data-images-row='true']>.SN_captureSend{grid-area:2/3;align-self:end}
.SN_capture[data-images-row='true']>.SN_captureFooter,.SN_capture:is([data-empty='true'],[data-inline-hint])[data-images-row='true']>.SN_captureFooter{grid-area:3/1/4/-1;align-self:center;margin-inline:0 var(--sn-capture-footer-end);flex-wrap:wrap}
.SN_dropItem[aria-disabled='true']{opacity:.38;cursor:not-allowed}
.SN_dragCount{position:absolute;z-index:2;right:-9px;bottom:-7px;box-sizing:border-box;min-width:19px;padding:1px 5px;text-align:center;border:1px solid rgba(255,255,255,.8);border-radius:999px;background:#6D3AD6;color:#fff;font-size:11px;font-weight:700;line-height:15px}
[data-dsh-memo-drop]{outline:2px solid var(--sn-accent,#8672bb);outline-offset:-2px;border-radius:5px}
`;

export { captureStyles };
