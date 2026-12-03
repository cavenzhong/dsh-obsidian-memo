/** 界面样式片段：settings；组合顺序由 styles/index.js 固定。 */


const settingsStyles = `
.SN_modelChoices{display:grid;gap:8px;margin-top:12px;--sn-model-accent:var(--sn-accent,#8B5CF6)}
.SN_modelCatalog{display:grid;gap:3px;max-height:220px;overflow-y:auto;padding:3px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:10px}
.SN_modelChoice{display:flex;align-items:center;gap:10px;min-width:0;padding:8px 11px;border:1px solid transparent;border-radius:7px;cursor:pointer}
.SN_modelChoices > .SN_modelChoice{border-color:var(--dsw-alias-border-l2,#ddd);border-radius:10px}
.SN_modelChoices .SN_modelChoice[data-active='true']{border-color:color-mix(in srgb,var(--sn-model-accent) 45%,transparent);background:color-mix(in srgb,var(--sn-model-accent) 9%,transparent)}
.SN_modelChoice:focus-within{outline:2px solid var(--sn-model-accent);outline-offset:-2px}
.SN_modelChoice input{flex:none;margin:0;accent-color:var(--sn-model-accent)}
.SN_modelChoiceText{min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.SN_modelChoiceText strong{font-size:12px;font-weight:600}.SN_modelChoiceText small{font-size:11px;color:var(--dsw-alias-label-secondary)}

/* ── 应用内目录浏览器 ── */
.SN_scrim{position:absolute;inset:0;z-index:50;border:0;padding:0;background:rgba(20,16,10,.24);animation:SN_fadeIn .16s ease}
.SN_scrim[data-wall-preview='true']{background:rgba(20,16,10,.08)}
.SN_drawer{position:absolute;top:0;right:0;bottom:0;z-index:51;width:min(420px,92%);display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-layer-1,#faf9f7);border-left:.5px solid var(--dsw-alias-border-l1);box-shadow:-12px 0 40px rgba(0,0,0,.18);animation:SN_slideIn .2s ease}
.SN_drawerHead{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px 12px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.SN_drawerTitle{margin:0;font-family:var(--sn-serif);font-size:17px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary)}
.SN_drawerBody{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:20px;padding:16px 20px 24px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-scrollbar-bg-l2,rgba(0,0,0,.18)) transparent}
.SN_drawerBody::-webkit-scrollbar{width:8px}
.SN_drawerBody::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2,rgba(0,0,0,.16));border-radius:4px}
.SN_drawerFoot{flex:none;display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2,#f2f0ec)}
.SN_settingsSection{min-width:0;border-top:.5px solid var(--dsw-alias-border-l2)}
.SN_settingsSection:first-child{border-top:0}
.SN_settingsSummary{display:flex;align-items:center;gap:7px;min-height:38px;padding:4px 10px 4px 0;cursor:pointer;list-style:none;color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:600;text-align:start}
.SN_settingsSummary::-webkit-details-marker{display:none}
.SN_settingsSummary::after,.SN_languageSelect::after{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);pointer-events:none;color:var(--dsw-alias-label-tertiary,#888)}
.SN_settingsSummary::after{flex:none;margin-inline-start:auto;transform:rotate(-45deg)}
.SN_settingsSection[open]>.SN_settingsSummary::after{transform:rotate(45deg)}
.SN_settingsSummary:focus-visible{outline:2px solid var(--sn-accent);outline-offset:-2px;border-radius:4px}
.SN_settingsSectionBody{display:flex;flex-direction:column;gap:9px;padding:2px 0 14px;min-width:0}
.SN_dshLink>.SN_settingsSectionBody{padding-inline-start:12px;border-inline-start:2px solid var(--dsw-alias-border-l2);gap:0}
.SN_dshLink .SN_settingsSection .SN_settingsSummary{min-height:32px;font-weight:500}
.SN_languageSelect{position:relative}.SN_languageSelect .SN_select{appearance:none;padding-inline-end:36px}
.SN_languageSelect::after{position:absolute;inset-inline-end:14px;top:calc(50% - 5px)}
.SN_drawerSectionTitle{margin:0;font-size:12.5px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary)}
.SN_drawerSectionHint{margin:0;font-size:11px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}
.SN_field{display:flex;flex-direction:column;gap:6px;min-width:0}
.SN_panel [hidden]{display:none!important}
.SN_settingsTabs{display:flex;gap:4px;padding:8px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1);flex:none}
.SN_settingsTab{flex:1;border:0;border-radius:7px;padding:8px 4px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;cursor:pointer}
.SN_settingsBeta{position:absolute;inset-block-start:-5px;inset-inline-end:3px;padding:1px 4px;border-radius:5px;background:color-mix(in srgb,var(--sn-accent) 14%,transparent);color:var(--sn-accent);font:600 8px/1.1 system-ui,sans-serif;letter-spacing:.02em}
.SN_settingsTab[aria-selected='true']{background:color-mix(in srgb,var(--sn-accent) 10%,transparent);color:var(--sn-accent);font-weight:600}
.SN_settingsPage{display:flex;flex-direction:column;gap:2px}
.SN_archiveSettings{padding-top:0;border-top:0}
.SN_archiveModes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.SN_archiveMode{display:flex;align-items:center;gap:7px;min-width:0;min-height:36px;padding:7px 9px;border:.5px solid var(--dsw-alias-border-l3);border-radius:7px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.35;cursor:pointer}
.SN_archiveMode[data-active='true']{border-color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 7%,var(--dsw-alias-bg-base,#fff));color:var(--dsw-alias-label-primary)}
.SN_archiveMode input{flex:none;margin:0;accent-color:var(--sn-accent)}
.SN_archiveMode span{min-width:0;overflow-wrap:anywhere}
.SN_engineChoices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.SN_engineChoice{display:grid;gap:3px;min-width:0;min-height:50px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font:600 12px/1.35 system-ui,sans-serif;text-align:left;cursor:pointer}
.SN_engineChoice small{font-size:10px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.SN_engineChoice[aria-pressed='true']{border-color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 10%,var(--dsw-alias-bg-base,#fff))}
.SN_engineChoice:hover:not(:disabled){border-color:var(--sn-accent)}
.SN_engineChoice:focus-visible{outline:2px solid var(--sn-accent);outline-offset:2px}
.SN_engineChoice:disabled{opacity:.55;cursor:default}
.SN_engineWarning{display:grid;gap:3px;padding:8px 10px;border:1px solid color-mix(in srgb,#c38b3f 68%,transparent);border-inline-start-width:3px;border-radius:8px;background:color-mix(in srgb,#c38b3f 13%,transparent);color:var(--dsw-alias-label-primary);font-size:11px;line-height:1.5}
.SN_engineWarning p{margin:0;color:var(--dsw-alias-label-secondary)}
.SN_vaultSetupIntro{display:grid;gap:4px;padding:9px 11px;border-inline-start:2px solid var(--sn-accent);border-radius:7px;background:color-mix(in srgb,var(--sn-accent) 7%,transparent)}
.SN_vaultSettings,.SN_vaultDiagnostics{display:grid;gap:7px;min-width:0}
.SN_pathHeading,.SN_vaultActions{display:flex;align-items:center;flex-wrap:wrap;gap:6px 9px}
.SN_vaultBadge{align-self:flex-start;width:fit-content;max-width:100%;display:inline-flex;align-items:center;padding:2px 7px;border:1px solid var(--dsw-alias-border-l3);border-radius:999px;color:var(--dsw-alias-label-secondary);font:600 10px/1.35 system-ui,sans-serif}
.SN_vaultBadge[data-tone='ready']{border-color:color-mix(in srgb,#4a996f 64%,transparent);background:color-mix(in srgb,#4a996f 19%,transparent);color:var(--dsw-alias-label-primary)}
.SN_vaultBadge[data-tone='warning']{border-color:color-mix(in srgb,#c38b3f 70%,transparent);background:color-mix(in srgb,#c38b3f 18%,transparent);color:var(--dsw-alias-label-primary)}
.SN_vaultLink{font-size:11px;color:var(--sn-accent);text-underline-offset:2px}
.SN_vaultLocation{display:flex;flex-wrap:wrap;gap:4px}
.SN_vaultConflictPath,.SN_vaultLocation code{color:var(--dsw-alias-label-secondary);font-size:10.5px;overflow-wrap:anywhere}
.SN_vaultHelp{margin:0;padding:7px 9px;border-radius:7px;background:color-mix(in srgb,var(--sn-accent) 9%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5}
.SN_vaultSteps{display:grid;gap:3px;list-style:decimal;padding-inline-start:25px}
.SN_folderPicker{position:relative;min-width:0;width:100%}
.SN_folderTrigger{width:100%;height:36px;display:flex;align-items:center;justify-content:space-between;gap:12px;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;padding:0 10px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer}
.SN_folderTrigger>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.SN_folderTrigger:disabled{opacity:.5;cursor:default}
.SN_folderMenu{position:absolute;top:calc(100% + 5px);left:0;right:0;z-index:55;display:flex;flex-direction:column;gap:4px;padding:7px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 8px 28px rgba(0,0,0,.15);max-height:340px;overflow:auto}
.SN_folderMenu[data-up='true']{top:auto;bottom:calc(100% + 5px)}
.SN_folderOptions{max-height:180px;overflow:auto;flex-shrink:0}
.SN_folderOption{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:32px;border:0;border-radius:6px;padding:7px 9px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;overflow-wrap:anywhere}
.SN_folderOption:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
.SN_folderOption small{flex:none;color:var(--dsw-alias-label-tertiary);font-size:10px}
.SN_folderCreate{display:flex;gap:6px}
.SN_folderCreateSection{display:flex;flex-direction:column;gap:7px;padding:3px 4px 8px}
.SN_folderCreated{margin-top:6px;overflow-wrap:anywhere}
.SN_emojiTabs{display:flex;gap:6px;min-width:0;align-items:center}
.SN_emojiTabScroll{display:flex;gap:6px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin;padding:2px}
.SN_emojiTab{flex:none;width:42px;height:38px;border:.5px solid transparent;border-radius:9px;background:transparent;font-size:21px;cursor:pointer}
.SN_emojiTab[aria-selected='true']{border-color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 9%,transparent)}
.SN_emojiAdd{width:32px;font-size:20px;color:var(--dsw-alias-label-tertiary);border:1px dashed var(--dsw-alias-border-l3)}
.SN_configPath{font-size:11px;line-height:1.6;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary)}
.SN_configActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.SN_configActions>.SN_ghostBtn{flex:none;width:88px;padding:0 10px;text-align:center}
.SN_configActions>select{appearance:none;-webkit-appearance:none;background-image:none}
.SN_about{display:grid;gap:12px;padding:18px;border:1px solid var(--dsw-alias-border-l3);border-radius:14px;background:color-mix(in srgb,var(--sn-accent) 5%,var(--dsw-alias-bg-base,Canvas));color:var(--dsw-alias-label-primary)}
.SN_aboutHeading,.SN_aboutFooter{display:flex;align-items:center;flex-wrap:wrap;gap:6px 9px}
.SN_aboutHeading svg{flex:none}.SN_aboutHeading h3{margin:0;font:600 20px/1.2 Georgia,serif;letter-spacing:-.025em}
.SN_aboutVersion{padding:2px 6px;border:1px solid var(--dsw-alias-border-l3);border-radius:20px;font:600 10px/1.4 system-ui,sans-serif}
.SN_aboutIntro{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.65}
.SN_aboutFooter{justify-content:space-between;border-top:1px solid var(--dsw-alias-border-l3);padding-top:10px;color:var(--dsw-alias-label-secondary);font-size:11px}
.SN_about a{color:inherit;text-underline-offset:3px}.SN_about a:hover{color:var(--sn-accent)}
.SN_configEditor{display:flex;flex-direction:column;gap:10px;padding-top:4px}
.SN_configPathRow{display:flex;align-items:center;gap:6px;min-width:0}
.SN_configPathRow>.SN_textInput{flex:1;width:0}
.SN_settingsError{margin:0;color:var(--dsw-alias-state-error-primary,#be3434);font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.SN_trashConfirm{display:flex;flex-direction:column;gap:10px;padding:10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px}
.SN_cardWidthSlider{width:100%;margin:0;accent-color:var(--sn-accent)}
.SN_panel .SN_cardWidthSlider:focus-visible{outline:2px solid var(--sn-accent);outline-offset:2px;border-radius:6px}
.SN_cardWidthScale{display:grid;grid-template-columns:1fr 2fr 2fr 1fr;padding-inline:8px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.35}
.SN_cardWidthScale>span{display:flex;flex-direction:column;align-items:center;gap:5px;text-align:center}
.SN_cardWidthScale>span:first-child{align-items:flex-start;text-align:start}
.SN_cardWidthScale>span:last-child{align-items:flex-end;text-align:end}
.SN_cardWidthScale>span::before{content:'';width:1px;height:5px;background:var(--dsw-alias-label-secondary,#817970);opacity:.34}
.SN_fieldLabel{font-size:11.5px;font-weight:500;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.SN_pathActions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.SN_fieldHint{margin:0;font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-tertiary);word-break:break-all}
.SN_textInput,.SN_select,.SN_textArea{width:100%;min-width:0;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none;transition:border-color .12s ease}
.SN_textInput,.SN_select{height:34px;padding:0 10px}
.SN_select{padding-right:6px}
.SN_textArea{min-height:62px;padding:8px 10px;line-height:1.6;resize:vertical}
.SN_textInput:focus,.SN_select:focus,.SN_textArea:focus{border-color:var(--dsw-alias-brand-primary)}
.SN_textInput:disabled,.SN_select:disabled,.SN_textArea:disabled{opacity:.6;cursor:not-allowed}
.SN_removeBtn{flex:none;width:26px;height:26px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font-size:13px;line-height:1;display:inline-flex;align-items:center;justify-content:center;padding:0}
.SN_removeBtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-state-error-primary)}
.SN_addBtn{width:100%;height:32px;border:1px dashed var(--dsw-alias-border-l3);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.SN_addBtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary)}
.SN_targetList{display:flex;flex-direction:column;gap:8px}
.SN_targetRow{display:flex;align-items:center;gap:4px;padding:0;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff)}
.SN_targetRow>.SN_folderPicker{flex:1;width:auto}
.SN_targetRow .SN_folderTrigger{border:0;background:transparent}
.SN_targetRow>.SN_removeBtn{margin-right:6px}
.SN_targetPath{font-size:10.5px;line-height:1.45;color:var(--dsw-alias-label-tertiary);word-break:break-all}
.SN_emojiGroup{display:flex;flex-direction:column;gap:8px;padding:10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-2,#f2f0ec)}
.SN_emojiTop{display:flex;align-items:center;gap:8px;min-width:0}
.SN_emojiInput{width:54px;flex:none;height:34px;padding:0 6px;text-align:center;font-size:16px;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);outline:none}
.SN_emojiInput:focus{border-color:var(--dsw-alias-brand-primary)}
.SN_emojiMain{display:flex;flex-direction:column;gap:8px;min-width:0}
.SN_labelInput{height:34px;flex:1;min-width:0;padding:0 10px;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}
.SN_labelInput:focus{border-color:var(--dsw-alias-brand-primary)}
/* 0.13.8 设置：emoji / 名称 / callout 样式同一行；样式按钮点开 13 项菜单，当前项打勾。 */
.SN_styleWrap{position:relative;flex:none}
.SN_styleBtn{display:inline-flex;align-items:center;height:34px;max-width:108px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-secondary);font:inherit;font-size:10.5px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;overflow:hidden;transition:border-color .12s ease,color .12s ease}
.SN_styleBtn:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.SN_styleBtn:disabled{opacity:.6;cursor:not-allowed}
.SN_styleText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.SN_styleMenu{position:absolute;top:calc(100% + 4px);right:0;z-index:22;width:188px;max-height:264px;overflow-y:auto;display:flex;flex-direction:column;gap:1px;padding:5px;border-radius:10px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 14px 36px rgba(0,0,0,.18);animation:SN_toastIn .12s ease;scrollbar-width:thin}
.SN_styleItem{display:flex;align-items:center;gap:6px;width:100%;border:0;border-radius:7px;background:transparent;padding:6px 8px;font:inherit;font-size:11.5px;line-height:1.4;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;white-space:nowrap}
.SN_styleItem:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
.SN_styleItem[data-active='true']{color:var(--dsw-alias-brand-primary);font-weight:600}
.SN_styleCheck{flex:none;width:12px;font-size:11px;line-height:1}
/* 0.13 AI 预算行：每枚 emoji / 开档共用一个小控件，尽量不占视觉。 */
.SN_aiBudgetRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.SN_aiBudgetLabel{flex:none;font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary);margin-right:1px}
.SN_aiBudgetRow .SN_select{width:auto;flex:none;height:27px;padding:0 6px;font-size:11.5px;border-radius:7px}
.SN_aiTokens{width:86px;flex:none;height:27px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l3);border-radius:7px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;outline:none}
.SN_aiTokens:focus{border-color:var(--dsw-alias-brand-primary)}
.SN_aiUnit{flex:none;font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}

.SN_titleMode{display:flex;flex-direction:column;gap:10px;padding-top:0;border-top:0}
.SN_titleModeGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
/* 0.16.8：三张「大选择卡」用插画 + 标题 + 小注，和普通按钮/输入框明显区分。 */
.SN_titleModeCard{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;padding:10px 7px 9px;border:.5px solid var(--dsw-alias-border-l3);border-radius:12px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-secondary);font:inherit;text-align:center;cursor:pointer;transition:border-color .12s ease,background .12s ease,transform .12s ease,box-shadow .12s ease}
.SN_titleModeCard:hover:not(:disabled){border-color:color-mix(in srgb,var(--sn-accent) 55%,var(--dsw-alias-border-l3));transform:translateY(-1px)}
.SN_titleModeCard[aria-checked='true']{border-color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 8%,var(--dsw-alias-bg-base,#fff));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sn-accent) 48%,transparent)}
.SN_titleModeCard:disabled{opacity:.55;cursor:default;transform:none}
.SN_titleModeCard:focus-visible{outline:2px solid var(--sn-accent);outline-offset:2px}
.SN_titleModeArt{display:flex;align-items:center;justify-content:center;width:100%;height:56px;border-radius:8px;background:linear-gradient(180deg,color-mix(in srgb,var(--sn-accent) 7%,transparent),transparent)}
.SN_titleModeCard[aria-checked='true'] .SN_titleModeArt{background:linear-gradient(180deg,color-mix(in srgb,var(--sn-accent) 14%,transparent),transparent)}
.SN_titleModeName{font-size:12px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary);word-break:keep-all}
.SN_titleModeNote{font-size:9.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary);word-break:break-word}
.SN_titleModeCheck{position:absolute;top:6px;right:7px;width:15px;height:15px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:var(--sn-accent);color:#fff;font-size:9px;line-height:1;font-weight:700}
.SN_titleModeFilenameHint{margin:0;font-size:10.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.SN_titleModeFile{display:flex;flex-direction:column;gap:8px}
.SN_titleModeTokens{display:flex;flex-wrap:wrap;gap:5px}
.SN_titleModeToken{height:24px;padding:0 8px;border:.5px dashed var(--dsw-alias-border-l3);border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10.5px;line-height:1;cursor:pointer}
.SN_titleModeToken:hover:not(:disabled){border-color:var(--sn-accent);color:var(--sn-accent);background:color-mix(in srgb,var(--sn-accent) 7%,transparent)}
.SN_titleModeToken:disabled{opacity:.55;cursor:default}
.SN_titleModePreview{margin:0;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
.SN_titleModeFileHint{margin:0;font-size:10px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}

.SN_dialogLayer{position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(20,16,10,.28);animation:SN_fadeIn .16s ease}
.SN_dialog{width:min(440px,100%);display:flex;flex-direction:column;gap:14px;padding:20px 22px 18px;border:.5px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 18px 60px rgba(0,0,0,.28);animation:SN_toastIn .18s ease}
.SN_dialogTitle{margin:0;font-family:var(--sn-serif);font-size:18px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary)}
.SN_dialogText{margin:0;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-secondary)}
.SN_dialogActions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:2px}

/* 提示词被改过时，恢复动作紧贴编辑器，避免误以为是另一项设置。 */
.SN_promptRestore{align-self:flex-start;margin-top:-4px;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font-size:11px;padding:2px 0;cursor:pointer}.SN_promptRestore:disabled{opacity:.55;cursor:not-allowed}

`;

export { settingsStyles };
