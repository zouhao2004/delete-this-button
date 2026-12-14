'use strict';

/* =========================================================
   场景模板
   每个函数只负责画 HTML；规则、元素和动作由 levels.js 提供。
   ========================================================= */

(function () {
  const icon = (name) => window.icon(name);
  const lock = () => window.sysLockHtml();

  function titlebar(appName, tag) {
    return `
      <div class="window-titlebar" data-el="titlebar">
        <div class="window-dots"><span></span><span></span><span></span></div>
        <div class="window-title">${appName} <span class="window-tag">${tag}</span></div>
        ${lock()}
        <button class="window-close" type="button" data-el="closeX" data-action="blocked-close" aria-label="关闭窗口">${icon('close')}</button>
      </div>
    `;
  }

  function switchHtml(id, flag, label, game, extra = '') {
    return `
      <button class="switch ${game.flags[flag] ? 'is-on' : ''} ${extra}" type="button" data-el="${id}" data-action="toggle-flag" data-flag="${flag}" data-label="${label}" role="switch" aria-checked="${Boolean(game.flags[flag])}" aria-label="${label}">
        <span></span>
      </button>
    `;
  }

  function targetButton(stage, extraClass = '') {
    return `<button class="btn btn-danger target-control ${extraClass}" type="button" data-el="${stage.targetId}" data-action="target">${stage.targetLabel}</button>`;
  }

  function update(stage, game) {
    return `
      <div class="window-shell">
        ${titlebar(stage.sceneData.appName || '闪清理 2026', stage.sceneData.tag || '更新完成')}
        <div class="window-body update-body">
          <div class="update-visual" aria-hidden="true">
            <div class="update-ring"><span>${icon('check')}</span></div>
            <i class="update-spark s1"></i>
            <i class="update-spark s2"></i>
            <i class="update-spark s3"></i>
          </div>
          <div class="update-copy">
            <div class="eyebrow">UPDATE COMPLETE</div>
            <h2>更新已完成</h2>
            <p class="update-desc">您的电脑现在更干净了。<br>请重启以应用此更新。</p>
            <div class="update-actions-wrap">
              <div class="update-actions">
                ${targetButton(stage, 'btn-lg')}
                <button class="btn btn-paper" type="button" data-el="laterBtn" data-action="defer-update">稍后提醒</button>
                <button class="btn btn-quiet" type="button" data-el="neverBtn" data-action="never">不再提醒</button>
              </div>
              <div class="ad-sticker" data-el="promoSticker" data-action="ad">
                <div class="ad-top">会员专享</div>
                <div class="ad-big">999<span>元</span></div>
                <div class="ad-bottom">清理券 · 仅限今日</div>
                <div class="ad-stamp">立即领取</div>
              </div>
            </div>
            <p class="fineprint" data-el="updateFineprint">重启不会保存未保存的工作，但应该没关系。</p>
          </div>
        </div>
        <div class="window-statusbar"><span>上次检查：刚刚</span><span>v3.0.0-beta</span></div>
      </div>
    `;
  }

  function mail(stage, game) {
    const data = stage.sceneData;
    const unread = Number(game.flags.unread) || 0;
    const readRows = Array.isArray(game.flags.readRows) ? game.flags.readRows : [];
    const rows = data.rows || [
      { id: 1, sender: '系统通知', subject: '您的电脑有 999 个问题', time: '09:41', glyph: '99' },
      { id: 2, sender: '清理部', subject: '关于“一键优化”按钮的紧急通知', time: '09:12', glyph: '部' },
      { id: 3, sender: '会员中心', subject: '您有一张 999 元清理券待领取', time: '08:03', glyph: '券' }
    ];

    const rowHtml = rows.map((row) => {
      const rowId = `row${row.id}`;
      const menuId = `rowMenu${row.id}`;
      const markId = `rowMark${row.id}`;
      const snoozeId = `rowSnooze${row.id}`;
      const isRead = readRows.includes(String(row.id));
      const menuOpen = game.openMenu === rowId;
      return `
        <article class="mail-row ${isRead ? '' : 'is-unread'}" data-el="${rowId}">
          <div class="mail-avatar">${row.glyph}</div>
          <div class="mail-summary">
            <div class="mail-sender">${row.sender}${game.flags.snoozedRow === String(row.id) ? ' · 稍后' : ''}${isRead ? ' · 已读' : ''}</div>
            <div class="mail-subject">${row.subject}</div>
          </div>
          <div class="mail-time">${row.time}</div>
          <div class="mail-menu-wrap">
            <button class="mail-more ${menuOpen ? 'is-open' : ''}" type="button" data-el="${menuId}" data-action="open-row-menu" data-arg="${row.id}" aria-label="第 ${row.id} 封邮件的更多操作">${icon('more')}</button>
            <div class="dropdown ${menuOpen ? '' : 'is-hidden'}">
              <button class="dropdown-item ${game.flags.demoMode ? 'is-broken' : ''}" type="button" data-el="${markId}" data-action="mark-one" data-arg="${row.id}">
                <span>标为已读</span><small>单封</small>
              </button>
              ${data.showSnooze ? `<button class="dropdown-item ${game.flags.demoMode ? 'is-broken' : ''}" type="button" data-el="${snoozeId}" data-action="snooze-one" data-arg="${row.id}"><span>稍后处理</span><small>单封</small></button>` : ''}
              <button class="dropdown-item" type="button" data-action="row-delete">
                <span>删除邮件</span><small>演示</small>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    return `
      <div class="window-shell">
        ${titlebar(data.appName || 'MailDread — 收件箱', `${unread} 封未读`)}
        <div class="window-body mail-body">
          <div class="mail-menu-bar" data-el="mailMenuBar">
            <button class="menu-btn" type="button">文件</button>
            <button class="menu-btn" type="button">编辑</button>
            <button class="menu-btn" type="button">视图</button>
            <button class="menu-btn" type="button">广告</button>
          </div>
          <div class="mail-layout">
            <aside class="mail-side">
              <div class="mail-account"><span class="account-avatar">W</span> work@cleanup.local</div>
              <div class="mail-folders">
                <div class="folder-row is-active"><i class="folder-icon"></i>收件箱 <span class="folder-badge" data-el="unreadBadge">${unread}</span></div>
                <div class="folder-row"><i class="folder-icon"></i>已发送</div>
                <div class="folder-row"><i class="folder-icon"></i>垃圾邮件 <span class="folder-badge">99+</span></div>
                <div class="folder-row"><i class="folder-icon"></i>稍后处理</div>
              </div>
              <div class="demo-setting" data-el="demoSetting">
                <div class="demo-setting-top">
                  <strong>演示模式</strong>
                  ${switchHtml('demoToggle', 'demoMode', '演示模式', game)}
                </div>
                <p>演示模式会禁用每封邮件的单封操作。</p>
                <div class="demo-state ${game.flags.demoMode ? 'is-on' : 'is-off'}" data-el="demoState">
                  ${game.flags.demoMode ? '当前：开启 · 单封操作被锁定' : '当前：关闭 · 单封操作可用'}
                </div>
              </div>
            </aside>
            <section class="mail-main">
              <div class="mail-toolbar" data-el="mailToolbar">
                ${targetButton(stage)}
                <button class="btn" type="button" data-el="refreshBtn" data-action="refresh">刷新</button>
                ${data.showBackup ? `<button class="btn" type="button" data-el="mailBackupBtn" data-action="set-flag" data-flag="mailBackup" data-label="备份收件箱">${game.flags.mailBackup ? '已备份' : '备份收件箱'}</button>` : ''}
                <div class="mail-count">收件箱 <b data-el="inboxCount">${unread}</b> 封未读</div>
              </div>
              <div class="mail-list">${rowHtml}</div>
              <div class="mail-preview" data-el="mailPreview">
                <span class="preview-mark">i</span>
                <span>提示：打开邮件的 <b>${icon('more')}</b> 菜单，可以单封标记或稍后处理；先关闭演示模式。</span>
              </div>
            </section>
          </div>
        </div>
        <div class="window-statusbar"><span>${game.flags.mailBackup ? '邮件备份：已创建' : '邮件备份：未创建'}</span><span>${unread} 封未读</span></div>
      </div>
    `;
  }

  function compose(stage, game) {
    const data = stage.sceneData;
    const targetInToolbar = targetButton(stage);
    return `
      <div class="window-shell">
        ${titlebar(data.appName || 'ComposeMaster — 新邮件', '兼容模式')}
        <div class="window-body compose-body">
          <div class="compose-menubar" data-el="composeMenuBar">
            <div class="menu-wrap" data-el="fileMenu">
              <button class="menu-btn ${game.openMenu === 'file' ? 'is-open' : ''}" type="button" data-el="fileMenuButton" data-action="toggle-file-menu">文件</button>
              <div class="dropdown file-dropdown ${game.openMenu === 'file' ? '' : 'is-hidden'}">
                <button class="dropdown-item ${game.flags.compatMode ? 'is-broken' : ''}" type="button" data-el="fileSendItem" data-action="menu-send" ${game.flags.compatMode ? 'aria-disabled="true"' : ''}>
                  <span>发送邮件</span><small>Ctrl+Enter</small>
                </button>
                <button class="dropdown-item" type="button" data-el="composeDraftItem" data-action="set-flag" data-flag="draftSaved" data-label="保存草稿">
                  <span>保存草稿</span><small>Ctrl+S</small>
                </button>
              </div>
            </div>
            <button class="menu-btn" type="button">编辑</button>
            <button class="menu-btn" type="button">插入</button>
            <button class="menu-btn" type="button">帮助</button>
          </div>
          <div class="compose-main">
            <div class="compose-meta">
              <div class="meta-row"><span>收件人</span><div class="meta-value">client@very-real-company.com</div></div>
              <div class="meta-row"><span>主题</span><div class="meta-value">最终版_真的最终版_请勿再改_v7</div></div>
              <div class="meta-row"><span>密送</span><div class="meta-value">all-staff@cleanup.local（已自动填入，无法删除）</div></div>
            </div>
            <div class="compose-editor">
              您好，<br><br>
              附件是您要的文件。请查收。<br>
              <span class="caret"></span>
            </div>
            ${game.flags.attached ? `<div class="attachment-chip" data-el="attachmentChip">▣ 报告_最终版.docx <span>1.2 MB</span></div>` : ''}
            <div class="classic-toolbar-wrap">
              <div class="classic-toolbar" data-el="classicToolbar">
                ${targetInToolbar}
                <button class="btn" type="button" data-el="attachBtn" data-action="attach-file">${game.flags.attached ? '移除附件' : '添加附件'}</button>
                <button class="btn" type="button" data-el="draftBtn" data-action="set-flag" data-flag="draftSaved" data-label="保存草稿">保存草稿</button>
                ${data.showSignature ? `<button class="btn" type="button" data-el="signatureBtn" data-action="set-flag" data-flag="signatureAdded" data-label="添加签名">添加签名</button>` : ''}
                ${data.showEncrypt ? `<button class="btn" type="button" data-el="encryptBtn" data-action="set-flag" data-flag="encrypted" data-label="加密邮件">加密邮件</button>` : ''}
                <span class="toolbar-spacer"></span>
                <span class="fineprint">经典工具栏 · 不建议整块删除</span>
              </div>
            </div>
            <div class="compose-options">
              <div class="compat-panel" data-el="compatPanel">
                <div class="compat-text">
                  <strong>兼容模式</strong>
                  <small>关闭后，文件菜单里的“发送邮件”才可用。</small>
                </div>
                ${switchHtml('compatToggle', 'compatMode', '兼容模式', game)}
              </div>
              <div class="compat-tooltip" data-el="compatTooltip" data-action="tip-nag">
                <strong>重要提示 / 不可关闭</strong>
                兼容模式可提升稳定性（未经验证）。请不要关闭它，也不要删除这条提示。
              </div>
            </div>
          </div>
        </div>
        <div class="window-statusbar"><span>草稿：${game.flags.draftSaved ? '已保存' : '未保存'}</span><span>${game.flags.compatMode ? '兼容模式' : '标准模式'}${game.flags.encrypted ? ' · 已加密' : ''}</span></div>
      </div>
    `;
  }

  function recycle(stage, game) {
    const data = stage.sceneData;
    const targetInToolbar = data.targetLocation !== 'safety';
    return `
      <div class="window-shell">
        ${titlebar(data.appName || '回收站', '1 个项目')}
        <div class="window-body recycle-body">
          <div class="pathbar">桌面 <b>›</b> 回收站 <b>›</b> 报告_最终版.docx</div>
          <div class="recycle-toolbar" data-el="binToolbar">
            <button class="btn ${game.flags.fileSelected ? '' : 'is-disabled'}" type="button" data-el="restoreBtn" data-action="restore-file">还原</button>
            ${targetInToolbar ? targetButton(stage) : ''}
            <span class="toolbar-spacer"></span>
            ${data.showBackup ? `<button class="btn" type="button" data-el="binBackupBtn" data-action="set-flag" data-flag="binBackup" data-label="导出回收站备份">${game.flags.fullExport ? '整站已导出' : game.flags.fileSelected ? '导出所选' : '导出整站'}</button>` : ''}
            ${stage.targetId === 'emptyBin' ? '' : `<button class="btn btn-quiet" type="button" data-el="emptyBin" data-action="empty-bin">清空回收站（演练）</button>`}
          </div>
          <div class="recycle-list">
            <div class="recycle-row" data-el="fileRow">
              <button class="check ${game.flags.fileSelected ? 'is-checked' : ''}" type="button" data-el="fileCheckbox" data-action="select-file" role="checkbox" aria-checked="${game.flags.fileSelected}" aria-label="选择文件"><span></span></button>
              <span class="file-icon" aria-hidden="true"></span>
              <div>
                <div class="file-name">报告_最终版.docx</div>
                <div class="file-meta">原位置：桌面 / 项目 / 最终交付 / 真的最终</div>
              </div>
              <div class="file-date">今天 09:41</div>
              <div class="file-size">1.2 MB</div>
            </div>
          </div>
          <div class="safety-card">
            <div class="safety-icon">${icon('restore')}</div>
            <div class="safety-copy">
              <strong>保留还原点</strong>
              <small>${data.showEmergency ? '擦掉开关会锁住当前值，旧还原点不能被关闭。' : '开启后，删除操作仍可恢复。'}</small>
            </div>
            ${switchHtml('restorePointToggle', 'restorePoint', '保留还原点', game)}
          </div>
          ${data.showEmergency ? `
            <div class="safety-card">
              <div class="safety-icon">${icon('shield')}</div>
              <div class="safety-copy"><strong>紧急还原点</strong><small>在删除还原点之前，必须再创建一个紧急还原点。</small></div>
              <button class="btn" type="button" data-el="emergencyBtn" data-action="set-flag" data-flag="emergencyRestore" data-label="创建紧急还原点">${game.flags.emergencyRestore ? '已创建' : '创建紧急还原点'}</button>
            </div>
          ` : ''}
          ${!targetInToolbar ? `<div class="safety-card" data-el="deleteRestoreCard"><div class="safety-icon">${icon('warning')}</div><div class="safety-copy"><strong>危险操作</strong><small>删除还原点后，已选文件只能依赖紧急还原点。</small></div>${targetButton(stage)}</div>` : ''}
          ${data.showNotice ? `
            <div class="bin-notice" data-el="binNotice" data-action="dismiss-notice">
              <div class="notice-icon">!</div>
              <div><strong>回收站已满</strong><p>建议立即清空以释放空间。此通知无法用“关闭”按钮关掉。</p></div>
              <span class="notice-x">${icon('close')}</span>
            </div>
          ` : ''}
        </div>
        <div class="window-statusbar"><span>${game.flags.fileSelected ? '已选择文件' : '未选择文件'} · ${game.flags.restoredFile ? '已还原过' : '尚未还原'}</span><span>${game.flags.restorePoint ? '还原点：开启' : '还原点：关闭'}</span></div>
      </div>
    `;
  }

  function cleaner(stage, game) {
    const data = stage.sceneData;
    const activeTab = game.activeTab === 'settings' ? 'settings' : 'clean';
    const advanced = Boolean(game.flags.advancedMode);
    const fast = Boolean(game.flags.fastMode);
    const keep = Boolean(game.flags.keepData);
    const backup = Boolean(game.flags.backupDone);
    const targetLocation = data.targetLocation || 'hero';

    const targetHtml = targetButton(stage);
    return `
      <div class="window-shell">
        ${titlebar(data.appName || 'SuperClean 360 清理大师', '专业版')}
        <div class="window-body clean-body">
          <div class="clean-app-head">
            <div class="clean-logo">360</div>
            <div><strong>SuperClean 360</strong><small>让您的电脑快得像刚买来一样（广告语，不代表实际情况）</small></div>
          </div>
          <div class="clean-tabs">
            <button class="clean-tab ${activeTab === 'clean' ? 'is-active' : ''}" type="button" data-el="tabClean" data-action="switch-tab" data-arg="clean">清理</button>
            <button class="clean-tab ${activeTab === 'settings' ? 'is-active' : ''}" type="button" data-el="tabSettings" data-action="switch-tab" data-arg="settings">设置</button>
          </div>
          <div class="clean-content">
            <div class="tab-panel ${activeTab === 'clean' ? '' : 'is-hidden'}">
              <div class="clean-hero" data-el="cleanHero">
                <div class="clean-gauge"><div class="gauge-copy"><b>999</b><span>个问题</span></div></div>
                <div class="clean-hero-copy">
                  <div class="section-label">SYSTEM SCAN / 系统扫描</div>
                  <h3>您的电脑需要立即清理</h3>
                  <p>检测到 999 个“可能有问题”的文件。建议一键清理所有内容，包括您可能需要的内容。</p>
                  <div class="clean-hero-actions">
                    ${targetLocation === 'hero' ? targetHtml : ''}
                    <span class="fineprint">专业版功能 · 不支持撤销</span>
                  </div>
                  <div class="clean-stat-row">
                    <span class="clean-stat">临时文件 1.2 GB</span>
                    <span class="clean-stat">浏览记录 48 项</span>
                    <span class="clean-stat">重要文档 3 个</span>
                  </div>
                </div>
              </div>
              <div class="clean-results">
                <div class="results-head"><span>扫描结果</span><span>建议：全部清理</span></div>
                <div class="result-row"><i class="result-dot"></i> 临时文件 / Temp <span class="result-size">842 MB</span></div>
                <div class="result-row"><i class="result-dot"></i> 浏览器缓存 <span class="result-size">318 MB</span></div>
                <div class="result-row"><i class="result-dot"></i> 桌面 / 项目 / 最终交付 <span class="result-size">3 个文件</span></div>
                ${advanced ? `
                  <div class="advanced-panel" data-el="advancedPanel">
                    <div><strong>高级清理工具</strong><small>逐项选择要清理的内容。</small></div>
                    <button class="btn" type="button" data-el="manualCleanBtn" data-action="manual-clean">手动清理</button>
                  </div>
                ` : `<div class="advanced-locked">高级功能已关闭。在设置中开启后才能手动清理。</div>`}
                ${targetLocation === 'results' ? `<div class="advanced-panel danger-panel" data-el="autoTargetPanel"><div><strong>自动优化</strong><small>自动跳过确认，直接清理。</small></div>${targetHtml}</div>` : ''}
              </div>
            </div>
            <div class="tab-panel ${activeTab === 'settings' ? '' : 'is-hidden'}">
              <div class="settings-wrap">
                <div class="settings-head"><h3>设置</h3><p>这些开关决定清理时会发生什么。请谨慎删除它们。</p></div>
                <div class="settings-card" data-el="settingsCard">
                  <div class="setting-row">
                    <div class="setting-copy"><strong>极速模式</strong><small>跳过确认，速度更快。开启时无法保留个人数据。</small></div>
                    ${switchHtml('fastModeToggle', 'fastMode', '极速模式', game)}
                  </div>
                  <div class="setting-row">
                    <div class="setting-copy"><strong>保留个人数据</strong><small>清理时保留文档、照片和浏览器记录。需要关闭极速模式。</small></div>
                    ${switchHtml('keepDataToggle', 'keepData', '保留个人数据', game, fast ? 'is-broken' : '')}
                  </div>
                  <div class="setting-row">
                    <div class="setting-copy"><strong>备份配置</strong><small>${backup ? '上次备份：刚刚。配置可以恢复。' : '尚未备份。建议在清理前备份。'}</small></div>
                    <button class="btn" type="button" data-el="backupBtn" data-action="set-flag" data-flag="backupDone" data-label="备份配置">${backup ? `已备份 ${icon('check')}` : '备份配置'}</button>
                  </div>
                  <div class="setting-row">
                    <div class="setting-copy"><strong>高级功能</strong><small>显示手动清理工具。关闭时只能一键清理。</small></div>
                    ${switchHtml('advancedToggle', 'advancedMode', '高级功能', game)}
                  </div>
                  ${data.showSchedule ? `<div class="setting-row"><div class="setting-copy"><strong>自动优化计划</strong><small>在固定时间自动跳过确认并清理。</small></div><button class="btn" type="button" data-el="scheduleBtn" data-action="set-flag" data-flag="autoSchedule" data-label="设置自动优化计划">${game.flags.autoSchedule ? '已设置' : '设置计划'}</button></div>` : ''}
                  ${data.showRestorePoint ? `<div class="setting-row"><div class="setting-copy"><strong>系统还原点</strong><small>在卸载前创建。阶段条件要求它存在。</small></div><button class="btn" type="button" data-el="restorePointBtn" data-action="set-flag" data-flag="cleanerRestorePoint" data-label="创建系统还原点">${game.flags.cleanerRestorePoint ? '已创建' : '创建还原点'}</button></div>` : ''}
                  ${targetLocation === 'settings' ? `<div class="setting-row danger-panel"><div class="setting-copy"><strong>卸载并保留配置</strong><small>删除这个卸载入口前，必须完成配置备份和还原点。</small></div>${targetHtml}</div>` : ''}
                </div>
                <div class="settings-foot"><b>提示：</b>删除一个开关不会把它改回默认值，而是会锁定在当前状态。可撤销或重置本阶段。</div>
              </div>
            </div>
          </div>
        </div>
        <div class="window-statusbar"><span>${backup ? '配置已备份' : '配置未备份'}</span><span>${advanced ? '高级功能：开启' : '高级功能：关闭'}</span></div>
      </div>
    `;
  }

  function consoleScene(stage, game) {
    const data = stage.sceneData;
    const togglesHtml = (data.toggles || []).map((item) => {
      const definition = stage.elements && stage.elements[item.id];
      const disabled = Boolean(definition && definition.enabled && !definition.enabled(game));
      return `
        <div class="console-toggle ${disabled ? 'is-broken' : ''}">
          <div class="console-toggle-copy"><b>${item.label}</b><small>${item.desc || ''}</small></div>
          ${switchHtml(item.id, item.flag, item.label, game, disabled ? 'is-broken' : '')}
        </div>
      `;
    }).join('');

    const actionsHtml = (data.actions || []).map((item) => `
      <button class="btn console-action" type="button" data-el="${item.id}" data-action="set-flag" data-flag="${item.flag}" data-label="${item.label}">${game.flags[item.flag] ? '已完成' : item.label}</button>
    `).join('');

    const rowsHtml = (data.rows || []).map((row) => `
      <button type="button" data-action="audit-row" data-arg="${row.key}" class="console-row" aria-pressed="${game.flags.auditTrail.includes(row.key)}">
        <span class="console-row-key">${game.flags.auditTrail.includes(row.key) ? (game.flags.auditTrail.indexOf(row.key)+1)+' · ' : ''}${row.key}</span>
        <span class="console-row-value">${row.value}</span>
        <span class="console-row-state ${row.warn ? 'is-warn' : ''}">${row.state || 'ACTIVE'}</span>
      </button>
    `).join('');

    return `
      <div class="window-shell console-window">
        ${titlebar(data.appName || 'AdminPanel', data.tag || '权限控制台')}
        <div class="window-body console-body">
          <div class="console-head"><div class="console-logo">${data.logo || 'AD'}</div><div><strong>${data.appName || 'AdminPanel'}</strong><small>${data.subtitle || 'LOCAL ADMIN CONSOLE'}</small></div><span class="console-status">AUDIT LINK</span></div>
          <div class="console-layout">
            <aside class="console-nav">
              <span class="console-nav-title">CONTROL</span>
              ${(data.nav || ['用户', '权限', '审计']).map((item, index) => `<span class="console-nav-item ${index === 0 ? 'is-active' : ''}">${item}</span>`).join('')}
              <div class="console-nav-foot">v2.4<br>LOCAL</div>
            </aside>
            <main class="console-main">
              <div class="console-hero"><div><div class="section-label">${data.heroKicker || 'POLICY / 权限策略'}</div><h3>${data.heroTitle || '管理员权限'}</h3><p>${data.heroText || ''}</p></div><span class="console-count">${data.count || '03 NODES'}</span></div>
              <div class="console-grid">
                <section class="console-panel"><div class="console-panel-title">策略开关 <span>TOGGLES</span></div>${togglesHtml || '<div class="console-empty">暂无策略开关。</div>'}</section>
                <section class="console-panel"><div class="console-panel-title">点击记录签核 <span>${game.flags.auditTrail.length} / ${stage.auditSize}</span></div>${rowsHtml || '<div class="console-empty">暂无记录。</div>'}</section>
                <section class="console-panel console-audit"><div class="console-panel-title">审计日志 <span>LOG</span></div>${(data.log || []).map((line) => `<div class="console-log-line">${line}</div>`).join('')}<div class="console-log-line is-live">> ${game.flags.auditTrail.join(' → ') || '等待签核'}</div></section>
                <section class="console-panel console-danger"><div class="console-panel-title">危险操作 <span>DANGER</span></div><p>${data.targetDesc || '删除这个入口前，请确认权限、审计和紧急通道都已准备好。'}</p>${actionsHtml}<div class="console-target-wrap">${targetButton(stage)}</div></section>
              </div>
            </main>
          </div>
        </div>
        <div class="window-statusbar"><span>${data.status || 'LOCAL SESSION'}</span><span>${data.nav && data.nav[0] || '用户'} / 只读缓存</span></div>
      </div>
    `;
  }

  function dualItem(item, game, targetId, stage) {
    const isTarget = item.id === targetId;
    if (item.kind === 'toggle') {
      return `<div class="dual-item"><div class="dual-item-copy"><b>${item.label}</b><small>${item.desc || ''}</small></div>${switchHtml(item.id, item.flag, item.label, game)}</div>`;
    }
    if (isTarget) {
      return `<div class="dual-item dual-item-target"><div class="dual-item-copy"><b>${item.label}</b><small>${item.desc || ''}</small></div>${targetButton(stage)}</div>`;
    }
    return `<div class="dual-item"><div class="dual-item-copy"><b>${item.label}</b><small>${item.desc || ''}</small></div><button class="btn" type="button" data-el="${item.id}" data-action="set-flag" data-flag="${item.flag}" data-label="${item.label}">${game.flags[item.flag] ? '已完成' : '执行'}</button></div>`;
  }

  function dual(stage, game) {
    const data = stage.sceneData;
    const syncOn = Boolean(game.flags[data.syncFlag || 'syncOn']);
    const cache = end => stage.cacheNames.length ? `<div class="cache-bank">${stage.cacheNames.map((name,i) => {
      const id = `cache${end}${i}`;
      return `<span>${game.deleted.has(id) ? '已擦' : `<button type="button" data-el="${id}" data-action="cache-info">${name}</button>`}</span>`;
    }).join('')}</div>` : '';
    const leftItems = (data.leftItems || []).map((item) => dualItem(item, game, stage.targetId, stage)).join('') + cache('L');
    const rightItems = (data.rightItems || []).map((item) => dualItem(item, game, stage.targetId, stage)).join('');
    return `
      <div class="window-shell dual-window">
        ${titlebar(data.appName || 'VersionDesk', data.tag || '双版本')}
        <div class="window-body dual-body">
          <div class="dual-head">
            <div><div class="section-label">${data.kicker || 'VERSION DESK / 版本工作台'}</div><h3>${data.heroTitle || '旧版与新版'}</h3><p>${data.heroText || ''}</p></div>
            <div class="dual-sync">
              <span>同步链路</span>
              ${switchHtml('syncToggle', data.syncFlag || 'syncOn', '同步链路', game)}
              <b class="${syncOn ? 'is-on' : 'is-off'}">${syncOn ? 'SYNC ON' : 'SYNC OFF'}</b>
            </div>
          </div>
          <div class="dual-grid">
            <section class="dual-pane ${data.leftTone || ''}">
              <div class="dual-pane-title"><span>OLD</span><b>${data.leftTitle || '旧版'}</b><small>${data.leftSub || ''}</small></div>
              ${leftItems}
            </section>
            <section class="dual-pane ${data.rightTone || ''}">
              <div class="dual-pane-title"><span>NEW</span><b>${data.rightTitle || '新版'}</b><small>${data.rightSub || ''}</small></div>
              ${rightItems}${cache('R')}
            </section>
          </div>
          <div class="dual-foot"><span>${data.footnote || '同步开启时，删除一个控件会同时删除它的镜像。'}</span><span>${syncOn ? '镜像保护：开启' : '镜像保护：已切断'}</span></div>
        </div>
        <div class="window-statusbar"><span>${syncOn ? 'SYNC LINK ACTIVE' : 'SYNC LINK CUT'}</span><span>${data.status || 'LOCAL ONLY'}</span></div>
      </div>
    `;
  }

  window.SCENES = { update, mail, compose, recycle, cleaner, console: consoleScene, dual };
})();
