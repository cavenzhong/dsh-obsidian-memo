/** One-row capsule in the wall and inline with the Zen actions. */
const searchStyles = `
/* Keep the search dock out of the wall layout and let the gradient pass clicks through. */
.SN_wallSearchDock{
  --sn-search-gutter:22px;
  --sn-search-surface:var(--dsw-alias-bg-base,var(--dsw-alias-bg-layer-1,#fff));
  position:absolute;top:0;inset-inline:0;z-index:26;
  padding:10px var(--sn-search-gutter) 18px;
  isolation:isolate;pointer-events:none;
}
.SN_workspacePanes[data-split='true'] .SN_wallSearchDock{--sn-search-gutter:clamp(4px,5%,22px)}
.SN_wallSearchDock::before{
  content:'';position:absolute;inset:0;z-index:-1;
  background:linear-gradient(to bottom,var(--sn-search-surface) calc(100% - 10px),transparent);
}
.SN_wallSearchDock>.SN_searchBar{pointer-events:auto;background:var(--dsw-alias-bg-layer-1,var(--sn-search-surface))}
.SN_searchBar,.SN_searchInline{--sn-search-clear-gray:color-mix(in srgb,var(--dsw-alias-label-secondary,#767676) 84%,#fff);display:flex;align-items:center;min-width:0}
.SN_searchBar{flex:none;gap:8px;height:34px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));border-radius:999px;background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-secondary,#707070)}
.SN_searchBar:focus-within{border-color:var(--sn-field-focus-border);box-shadow:0 0 0 .5px var(--sn-field-focus-border)}
.SN_searchBar>svg{flex:none;pointer-events:none}
.SN_searchInput{appearance:none;-webkit-appearance:none;flex:1;width:0;min-width:0;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-primary,inherit);font:inherit}
.SN_searchInput::placeholder{color:var(--dsw-alias-label-tertiary,#767676)}
.SN_searchInput::-webkit-search-cancel-button{display:none}
.SN_searchClear{flex:none;display:grid;place-items:center;width:17px;height:17px;padding:0;border:0;border-radius:50%;color:var(--dsw-alias-bg-base,#fff);background:var(--sn-search-clear-gray);cursor:pointer}
.SN_searchClear:hover{background:var(--sn-accent)}
.SN_searchCount{flex:none;max-width:100%;padding:0;border:0;background:transparent;text-align:start;white-space:normal;overflow-wrap:anywhere;cursor:pointer;-webkit-app-region:no-drag;app-region:no-drag}
.SN_searchCount:hover{color:var(--sn-accent)}
.SN_titleRow:has(.SN_searchCount){flex-wrap:wrap;row-gap:2px;overflow:visible}
.SN_zenToolbar{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:2px;padding:4px clamp(4px,4%,12px) 10px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base,var(--dsw-alias-bg-layer-1,#fff))}
.SN_zenToolbar:has(.SN_searchInline){border-bottom-color:transparent}
.SN_zenToolbar:has(.SN_searchInline)::after{
  content:'';
  position:absolute;
  top:100%;
  inset-inline:0;
  height:10px;
  pointer-events:none;
  background:linear-gradient(to bottom,var(--dsw-alias-bg-base,var(--dsw-alias-bg-layer-1,#fff)),transparent);
}
.SN_zenToolbar .SN_iconBtn{flex:none;width:24px;height:26px;border-radius:6px}
.SN_zenSearch{display:flex;align-items:center;min-width:0;border-radius:6px}
.SN_zenSearch[data-open='true']{flex:1;background:rgba(0,0,0,.035)}
body[data-ds-dark-theme] .SN_zenSearch[data-open='true']{background:rgba(255,255,255,.055)}
.SN_zenSearch[data-open='true']>.SN_searchToggle:hover:not(:disabled){background:transparent}
.SN_zenSearch:has(.SN_searchInput:focus)>.SN_searchToggle{color:var(--sn-accent)}
.SN_searchInline{flex:1;gap:2px;padding-inline-end:4px}
.SN_searchInline .SN_searchClear{width:20px;height:24px;border-radius:4px;color:var(--sn-search-clear-gray);background:transparent}
.SN_searchInline .SN_searchClear:hover{color:var(--sn-accent)}
.SN_zenEmpty>.SN_textBtn{display:block;margin:6px auto 0}
`;

export { searchStyles };
