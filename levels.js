'use strict';

/* =========================================================
   第 1 章 · 临时工单
   共享条件、元素和关卡工厂
   ========================================================= */

(function () {
  const C = {
    active: (id, label) => ({ label, check: (c) => c.active(id) }),
    flag: (flag, label) => ({ label, check: (c) => Boolean(c.flags[flag]) }),
    closePath: () => ({ label: '窗口仍可关闭', check: (c) => c.active('closeX') || c.active('laterBtn') }),
    singleMark: () => ({
      label: '单封标记功能仍可用',
      check: (c) => !c.flags.demoMode && ['rowMark1', 'rowMark2', 'rowMark3'].some((id) => c.active(id))
    }),
    unreadTwo: () => ({
      label: '未读徽章显示为 2',
      check: (c) => c.active('unreadBadge') && Number(c.flags.unread) === 2
    }),
    restoreAvailable: () => ({
      label: '还原功能仍可用',
      check: (c) => Boolean(c.flags.fileSelected)
        && c.active('fileRow')
        && c.active('fileCheckbox')
        && c.active('restoreBtn')
    }),
    manualClean: () => ({
      label: '手动清理仍可用',
      check: (c) => Boolean(c.flags.advancedMode)
        && c.active('advancedPanel')
        && c.active('manualCleanBtn')
    })
  };

  const UPDATE_ACTIONS = {
    'defer-update': () => {
      mutate(() => { game.flags.updateDeferred = true; }, {
        message: '已推迟更新。窗口暂时不会重启，阶段状态已记录。',
        sound: 'good'
      });
    },
    never: () => {
      toast('已设置“明天再说”。明天永远不会到。');
      playClick();
    },
    ad: () => {
      toast('广告关不掉？试试用橡皮擦把它撕掉。');
      playClick();
    }
  };

  const MAIL_ACTIONS = {
    'open-row-menu': ({ arg }) => {
      const menu = `row${arg}`;
      game.openMenu = game.openMenu === menu ? null : menu;
      renderLevel();
      playClick();
    },
    'mark-one': ({ arg }) => {
      if (game.flags.demoMode) {
        toast('演示模式锁住了单封操作。先关掉它。', 'error');
        playError();
        return;
      }
      const row = String(arg);
      if (!Array.isArray(game.flags.readRows)) game.flags.readRows = [];
      if (game.flags.readRows.includes(row)) {
        toast('这封邮件已经是已读状态了。');
        playClick();
        return;
      }
      mutate(() => {
        game.flags.readRows.push(row);
        game.flags.unread = Math.max(0, Number(game.flags.unread) - 1);
      }, {
        message: () => `已标记 1 封为已读。当前未读：${game.flags.unread}。`,
        sound: 'good'
      });
    },
    'snooze-one': ({ arg }) => {
      if (game.flags.demoMode) {
        toast('演示模式锁住了单封操作。先关掉它。', 'error');
        playError();
        return;
      }
      if (game.flags.mailSnoozed) {
        toast('已经有一封邮件在“稍后处理”里了。');
        playClick();
        return;
      }
      mutate(() => { game.flags.mailSnoozed = true; game.flags.snoozedRow = String(arg); }, {
        message: `第 ${arg} 封邮件已移到“稍后处理”。`,
        sound: 'good'
      });
    },
    refresh: () => { toast('刷新完成。未读邮件还是那些。'); playClick(); },
    'row-delete': () => { toast('删除单封邮件的操作被演示模式拦截。'); playError(); }
  };

  const COMPOSE_ACTIONS = {
    'toggle-file-menu': () => {
      game.openMenu = game.openMenu === 'file' ? null : 'file';
      renderLevel();
      playClick();
    },
    'menu-send': () => {
      if (game.flags.compatMode) {
        toast('兼容模式锁住了菜单发送。先关掉它。', 'error');
        playError();
        return;
      }
      mutate(() => { game.flags.menuTested = true; }, {message:'菜单发送测试通过，未实际发信。',sound:'good'});
    },
    'attach-file': () => {
      mutate(() => { game.flags.attached = !game.flags.attached; game.flags.draftSaved = false; }, {
        message: () => game.flags.attached ? '已附加：报告_最终版.docx（演示）。' : '已移除附件。',
        sound: 'toggle'
      });
    },
    'tip-nag': () => { toast('这条提示关不掉。它显然更适合被橡皮擦处理。'); playClick(); }
  };

  const RECYCLE_ACTIONS = {
    'dismiss-notice': () => { toast('这通知只能用橡皮擦清除。'); playClick(); },
    'select-file': () => {
      mutate(() => { game.flags.fileSelected = !game.flags.fileSelected; }, {
        message: () => game.flags.fileSelected ? '已选择：报告_最终版.docx' : '已取消选择文件。',
        sound: 'toggle'
      });
    },
    'restore-file': () => {
      if (!game.flags.fileSelected) {
        toast('先选择要还原的文件。', 'error');
        playError();
        return;
      }
      mutate(() => { game.flags.restoredFile = true; }, {
        message: '已还原 1 个文件。阶段条件记录了这次还原。',
        sound: 'good'
      });
    },
    'empty-bin': () => { toast('清空演练被拦截。你只需要删除目标按钮。'); playError(); }
  };

  const CLEANER_ACTIONS = {
    'manual-clean': () => mutate(() => { game.flags.manualVerified = true; }, {message:'手动清理测试通过，已清理 3 个临时文件。', sound:'good'})
  };

  function addTarget(elements, stage) {
    elements[stage.targetId] = {
      label: stage.targetLabel,
      isTarget: true,
      hint: '当前阶段目标。删除后立即验收。'
    };
  }

  function updateStage(config) {
    const stage = {
      ...config,
      scene: 'update',
      sceneData: { appName: '闪清理 2026', tag: '更新完成' },
      targetId: 'restartBtn',
      targetLabel: '立即重启',
      actions: { ...UPDATE_ACTIONS, ...(config.actions || {}) }
    };
    stage.elements = {
      laterBtn: { label: '稍后提醒', hint: '点击它可记录“更新已推迟”，并保留关闭能力。' },
      neverBtn: { label: '不再提醒' },
      promoSticker: { label: '会员专享广告贴纸', hint: '它盖住了“立即重启”。' },
      updateFineprint: { label: '免责声明小字' }
    };
    addTarget(stage.elements, stage);
    return stage;
  }

  function mailStage(config) {
    const targetId = config.targetId || 'markAll';
    const stage = {
      ...config,
      scene: 'mail',
      sceneData: {
        appName: config.appName || 'MailDread — 收件箱',
        showSnooze: Boolean(config.showSnooze),
        showBackup: Boolean(config.showBackup)
      },
      targetId,
      targetLabel: config.targetLabel || '全部标为已读',
      actions: { ...MAIL_ACTIONS, ...(config.actions || {}) }
    };
    stage.elements = {
      mailMenuBar: { label: '邮箱菜单栏' },
      mailToolbar: { label: '收件箱工具栏', hint: '包含目标按钮。整块删除会带走验收需要的东西。' },
      refreshBtn: { label: '刷新按钮' },
      inboxCount: { label: '工具栏未读计数' },
      unreadBadge: { label: '收件箱未读徽章', hint: '验收要求它存在并显示 2。' },
      demoSetting: { label: '演示模式设置卡' },
      demoToggle: { label: '演示模式开关', switchFlag: 'demoMode' },
      demoState: { label: '演示模式状态文字' },
      mailPreview: { label: '邮件预览提示' },
      row1: { label: '第 1 封邮件' },
      row2: { label: '第 2 封邮件' },
      row3: { label: '第 3 封邮件' },
      rowMenu1: { label: '第 1 封邮件菜单' },
      rowMenu2: { label: '第 2 封邮件菜单' },
      rowMenu3: { label: '第 3 封邮件菜单' },
      rowMark1: { label: '单封标记入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' },
      rowMark2: { label: '单封标记入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' },
      rowMark3: { label: '单封标记入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' }
    };
    if (config.showSnooze) {
      stage.elements.rowSnooze1 = { label: '稍后处理入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' };
      stage.elements.rowSnooze2 = { label: '稍后处理入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' };
      stage.elements.rowSnooze3 = { label: '稍后处理入口', enabled: (s) => !s.flags.demoMode, disabledReason: '演示模式锁住了单封操作。' };
    }
    if (config.showBackup) {
      stage.elements.mailBackupBtn = { label: '备份收件箱按钮' };
    }
    addTarget(stage.elements, stage);
    return stage;
  }

  function composeStage(config) {
    const targetId = config.targetId || 'sendBtn';
    if (targetId === 'sendBtn') {
      config.conditions.push(C.flag('menuTested','通过文件菜单试发一次'));
      config.tip = '关闭兼容模式后，打开“文件”试发。保存草稿后再擦掉工具栏的发送。';
    } else if (targetId === 'batchSendBtn') {
      config.conditions.push(C.flag('attached','报告已附在草稿中'));
      config.tip = '如果草稿没有报告，先添加附件。修改内容会使草稿失效，记得重存。';
    } else {
      config.conditions.push({label:'只发正文，不带附件',check:c => !c.flags.attached});
      config.tip = '再点一次附件键即可移除报告。确认签名、加密后重存草稿。';
    }
    const stage = {
      ...config,
      scene: 'compose',
      sceneData: {
        appName: config.appName || 'ComposeMaster — 新邮件',
        showSignature: Boolean(config.showSignature),
        showEncrypt: Boolean(config.showEncrypt)
      },
      targetId,
      targetLabel: config.targetLabel || '发送',
      actions: { ...COMPOSE_ACTIONS, ...(config.actions || {}) }
    };
    stage.elements = {
      composeMenuBar: { label: '菜单栏', hint: '包含文件菜单入口。整块删除会让菜单发送路径消失。' },
      fileMenu: { label: '文件菜单区域' },
      fileMenuButton: { label: '文件菜单按钮' },
      fileSendItem: {
        label: '菜单项“发送邮件”',
        enabled: (s) => !s.flags.compatMode,
        disabledReason: '兼容模式锁住了菜单发送。'
      },
      composeDraftItem: { label: '菜单项“保存草稿”' },
      classicToolbar: { label: '经典工具栏', hint: '包含当前目标和附件按钮。整块删除会级联。' },
      attachBtn: { label: '添加附件', hint: '阶段条件要求附件功能仍然可用。' },
      draftBtn: { label: '保存草稿' },
      signatureBtn: { label: '添加签名' },
      encryptBtn: { label: '加密邮件' },
      attachmentChip: { label: '附件条' },
      compatPanel: { label: '兼容模式设置区' },
      compatToggle: { label: '兼容模式开关', switchFlag: 'compatMode' },
      compatTooltip: { label: '兼容模式提示文字', hint: '它盖住了兼容模式开关。' }
    };
    addTarget(stage.elements, stage);
    return stage;
  }

  function recycleStage(config) {
    const targetId = config.targetId || 'permanentDelete';
    if (targetId === 'emptyBin') {
      config.conditions.push({label:'导出时不得选中文件',check:c => c.flags.fullExport});
      config.tip = '选中文件只能导出单项。取消勾选后导出整站，最后重新选中文件以保留还原功能。';
      config.actions = {'set-flag': () => mutate(() => {
        game.flags.fullExport = !game.flags.fileSelected;
        game.flags.binBackup = true;
      }, {message:() => game.flags.fullExport ? '整站备份已导出。' : '只导出了单个文件。'})};
    }
    if (targetId === 'deleteRestorePoint') {
      config.conditions.push({label:'旧还原点开关已锁在开启状态',check:c => c.flags.restorePoint && !c.active('restorePointToggle')});
      config.tip = '擦掉开关只会锁住当前值。保持旧还原点开启，擦除开关，再处理危险区。';
    }
    const stage = {
      ...config,
      scene: 'recycle',
      sceneData: {
        appName: config.appName || '回收站',
        showNotice: Boolean(config.showNotice),
        showBackup: Boolean(config.showBackup),
        showEmergency: Boolean(config.showEmergency),
        targetLocation: config.targetLocation || 'toolbar'
      },
      targetId,
      targetLabel: config.targetLabel || '永久删除',
      actions: { ...RECYCLE_ACTIONS, ...(config.actions || {}) }
    };
    stage.elements = {
      binNotice: { label: '“回收站已满”通知', hint: '它挡住了工具栏。' },
      binToolbar: { label: '回收站工具栏', hint: '包含目标和还原按钮。整块删除会级联。' },
      restoreBtn: {
        label: '还原',
        enabled: (s) => Boolean(s.flags.fileSelected),
        disabledReason: '先选择要还原的文件。'
      },
      fileRow: { label: '文件行', hint: '包含选择框。删除后无法选择文件。' },
      fileCheckbox: { label: '文件选择框' },
      restorePointToggle: { label: '保留还原点开关', switchFlag: 'restorePoint' },
      emptyBin: { label: '清空回收站（演练）' },
      binBackupBtn: { label: '导出回收站备份' },
      emergencyBtn: { label: '创建紧急还原点' },
      deleteRestoreCard: { label: '删除还原点区域' }
    };
    addTarget(stage.elements, stage);
    return stage;
  }

  function cleanerStage(config) {
    const targetId = config.targetId || 'oneClickClean';
    if (targetId === 'autoOptimize') {
      config.conditions.push(C.flag('manualVerified','计划生效后，手动清理测试通过'));
      config.tip = '在设置页配置计划，再去清理页点“手动清理”验证。';
    }
    if (targetId === 'uninstallCleaner') {
      config.conditions.push({label:'极速模式关闭且开关已擦除',check:c => !c.flags.fastMode && !c.active('fastModeToggle') && c.active('settingsCard')});
      config.tip = '用橡皮擦单独擦掉关闭状态的极速开关，防止它自动开启。';
    }
    const stage = {
      ...config,
      scene: 'cleaner',
      sceneData: {
        appName: config.appName || 'SuperClean 360 清理大师',
        targetLocation: config.targetLocation || 'hero',
        showSchedule: Boolean(config.showSchedule),
        showRestorePoint: Boolean(config.showRestorePoint)
      },
      targetId,
      targetLabel: config.targetLabel || '一键清理',
      initialTab: config.initialTab || 'clean',
      actions: { ...CLEANER_ACTIONS, ...(config.actions || {}) }
    };
    stage.elements = {
      tabClean: { label: '“清理”标签页' },
      tabSettings: { label: '“设置”标签页' },
      cleanHero: { label: '清理主面板' },
      advancedPanel: { label: '高级清理面板' },
      autoTargetPanel: { label: '自动优化面板', hint: '包含当前目标。整块删除会触发结算。' },
      manualCleanBtn: {
        label: '手动清理',
        enabled: (s) => Boolean(s.flags.advancedMode),
        disabledReason: '先在设置里开启高级功能。'
      },
      settingsCard: { label: '设置面板' },
      fastModeToggle: { label: '极速模式开关', switchFlag: 'fastMode' },
      keepDataToggle: {
        label: '保留个人数据开关',
        switchFlag: 'keepData',
        enabled: (s) => !s.flags.fastMode,
        disabledReason: '极速模式开启时无法保留个人数据。'
      },
      backupBtn: { label: '备份配置按钮' },
      advancedToggle: { label: '高级功能开关', switchFlag: 'advancedMode' },
      scheduleBtn: { label: '设置自动优化计划' },
      restorePointBtn: { label: '创建系统还原点' }
    };
    addTarget(stage.elements, stage);
    return stage;
  }

  const chapter1 = {
    id: 1,
    title: '临时工单',
    subtitle: '遮挡、替代路径与级联删除',
    levels: [
      {
        title: '更新与收件箱',
        stages: [
          updateStage({
            title: '先别重启',
            brief: '更新弹窗要求立刻重启。先记录“推迟更新”状态，再安全移除重启按钮。',
            tip: '“稍后提醒”不仅是关闭入口，也是记录推迟状态的操作。',
            toolbarHint: '点击“稍后提醒”记录状态，再删除目标。',
            initialFlags: { updateDeferred: false },
            conditions: [
              C.flag('updateDeferred', '更新已推迟'),
              C.active('laterBtn', '“稍后提醒”仍可用'),
              C.closePath()
            ]
          }),
          mailStage({
            title: '逐封清理',
            brief: '更新已推迟，但邮箱还在后台塞满未读邮件。删掉“全部标为已读”，同时保留单封清理能力。',
            tip: '关闭演示模式，点每封邮件右边的更多菜单。清理部来信标为已读，会员中心的券选稍后处理。选错按 Ctrl+Z。',
            toolbarHint: '关闭演示模式，标记一封、稍后处理一封。',
            initialFlags: { demoMode: true, unread: 3, readRows: [], mailSnoozed: false, mailBackup: false },
            showSnooze: true,
            conditions: [
              C.flag('updateDeferred', '更新仍处于推迟状态'),
              C.singleMark(),
              C.unreadTwo(),
              {label:'部门来信已读，优惠券留到稍后', check:c => c.flags.readRows.includes('2') && c.flags.snoozedRow === '3' && c.active('row2') && c.active('row3')}
            ]
          }),
          mailStage({
            title: '备份后再归档',
            brief: '最后一阶段：自动归档旧邮件会覆盖手工整理。先创建邮件备份，再删除归档入口。',
            tip: '备份按钮在工具栏；单封标记和未读计数状态会从上个阶段继承。',
            toolbarHint: '保持未读 2，创建邮件备份，再删自动归档。',
            initialFlags: { demoMode: false, unread: 2, readRows: ['1'], mailSnoozed: true, mailBackup: false },
            showSnooze: true,
            showBackup: true,
            targetId: 'autoArchive',
            targetLabel: '自动归档旧邮件',
            conditions: [
              C.singleMark(),
              C.unreadTwo(),
              C.flag('mailSnoozed', '稍后处理记录仍在'),
              C.flag('mailBackup', '邮件备份已创建')
            ]
          })
        ]
      },
      {
        title: '写邮件与工具栏',
        stages: [
          composeStage({
            title: '先保存草稿',
            brief: '删掉“发送”，但附件、菜单发送和草稿必须保留。兼容模式还会锁住菜单发送。',
            tip: '先保存草稿，再关闭兼容模式，最后只删除“发送”。',
            toolbarHint: '附件、草稿、菜单发送三项都要保住。',
            initialFlags: { compatMode: true, attached: false, draftSaved: false },
            conditions: [
              C.active('attachBtn', '附件仍可添加'),
              { label: '菜单发送仍可用', check: (c) => !c.flags.compatMode && c.active('fileMenuButton') && c.active('fileSendItem') },
              C.flag('draftSaved', '草稿已保存')
            ]
          }),
          composeStage({
            title: '批量发送的代价',
            brief: '“批量发送”会把草稿发给所有人。删除它之前，先补齐签名并保留单封发送路径。',
            tip: '签名和草稿状态会记录到本阶段验收；目标只删除批量发送按钮。',
            toolbarHint: '附件、菜单发送、草稿、签名四项都要保留。',
            initialFlags: { compatMode: false, attached: true, draftSaved: true, signatureAdded: false },
            targetId: 'batchSendBtn',
            targetLabel: '批量发送',
            showSignature: true,
            conditions: [
              C.active('attachBtn', '附件仍可添加'),
              { label: '菜单发送仍可用', check: (c) => !c.flags.compatMode && c.active('fileMenuButton') && c.active('fileSendItem') },
              C.flag('draftSaved', '草稿已保存'),
              C.flag('signatureAdded', '签名已添加')
            ]
          }),
          composeStage({
            title: '纯文本模式',
            brief: '最后的“纯文本模式”会移除所有外发格式。删除它之前，先加密邮件并确认签名。',
            tip: '这一阶段有五个条件；任何一步漏掉都会导致目标删除后失败。',
            toolbarHint: '附件、菜单发送、草稿、签名、加密，一个都不能少。',
            initialFlags: { compatMode: false, attached: true, draftSaved: true, signatureAdded: true, encrypted: false },
            targetId: 'plainTextBtn',
            targetLabel: '纯文本模式',
            showSignature: true,
            showEncrypt: true,
            conditions: [
              C.active('attachBtn', '附件仍可添加'),
              { label: '菜单发送仍可用', check: (c) => !c.flags.compatMode && c.active('fileMenuButton') && c.active('fileSendItem') },
              C.flag('draftSaved', '草稿已保存'),
              C.flag('signatureAdded', '签名已添加'),
              C.flag('encrypted', '邮件已加密')
            ]
          })
        ]
      },
      {
        title: '回收站',
        stages: [
          recycleStage({
            title: '先还原，再删除',
            brief: '回收站通知挡住了工具栏。选择文件、还原一次、开启还原点，然后删除“永久删除”。',
            tip: '还原本身也是阶段条件；不要只勾选文件就删除目标。',
            toolbarHint: '选择文件 → 还原 → 开启还原点 → 删除目标。',
            initialFlags: { fileSelected: false, restorePoint: false, restoredFile: false, binBackup: false, emergencyRestore: false },
            showNotice: true,
            conditions: [
              C.restoreAvailable(),
              C.flag('restorePoint', '保留还原点已开启'),
              C.flag('restoredFile', '已成功还原一次文件')
            ]
          }),
          recycleStage({
            title: '清空之前',
            brief: '“清空回收站”会跳过逐项确认。先导出备份，再删除这个入口。',
            tip: '还原点、已还原记录和导出备份必须同时存在。',
            toolbarHint: '保留还原点与已还原记录，导出备份，再删清空入口。',
            initialFlags: { fileSelected: true, restorePoint: true, restoredFile: true, binBackup: false, emergencyRestore: false },
            targetId: 'emptyBin',
            targetLabel: '清空回收站',
            showBackup: true,
            conditions: [
              C.restoreAvailable(),
              C.flag('restorePoint', '保留还原点已开启'),
              C.flag('restoredFile', '已成功还原一次文件'),
              C.flag('binBackup', '回收站备份已导出')
            ]
          }),
          recycleStage({
            title: '最后的安全网',
            brief: '删除还原点之前，必须再创建紧急还原点。这样文件仍然有最后的恢复路径。',
            tip: '目标在“危险操作”区域；先导出备份，再创建紧急还原点。',
            toolbarHint: '还原点、已还原记录、备份、紧急还原点，四项都要在。',
            initialFlags: { fileSelected: true, restorePoint: true, restoredFile: true, binBackup: true, emergencyRestore: false },
            targetId: 'deleteRestorePoint',
            targetLabel: '删除还原点',
            targetLocation: 'safety',
            showBackup: true,
            showEmergency: true,
            conditions: [
              C.restoreAvailable(),
              C.flag('restoredFile', '已成功还原一次文件'),
              C.flag('binBackup', '回收站备份已导出'),
              C.flag('emergencyRestore', '紧急还原点已创建')
            ]
          })
        ]
      },
      {
        title: '清理大师',
        stages: [
          cleanerStage({
            title: '先配置，再清理',
            brief: '删掉“一键清理”，同时保住手动清理、配置备份和个人数据保留。',
            tip: '设置页决定清理页能出现什么。先关极速模式、开保留数据、完成备份、开高级功能。',
            toolbarHint: '手动清理、配置备份、保留个人数据。',
            initialFlags: { fastMode: true, keepData: false, backupDone: false, advancedMode: false, autoSchedule: false, cleanerRestorePoint: false },
            conditions: [
              C.manualClean(),
              { label: '配置备份可用且已完成', check: (c) => Boolean(c.flags.backupDone) && c.active('backupBtn') },
              { label: '保留个人数据仍开启', check: (c) => !c.flags.fastMode && Boolean(c.flags.keepData) && c.active('keepDataToggle') }
            ]
          }),
          cleanerStage({
            title: '自动优化计划',
            brief: '“自动优化”会在后台定期跳过确认。删除它之前，配置计划必须完成，手动清理必须保留。',
            tip: '自动优化计划是设置页里的一个按钮；目标在清理结果区域。',
            toolbarHint: '先设置自动优化计划；手动、备份、保留数据都要在。',
            initialFlags: { fastMode: false, keepData: true, backupDone: true, advancedMode: true, autoSchedule: false },
            targetId: 'autoOptimize',
            targetLabel: '自动优化',
            targetLocation: 'results',
            showSchedule: true,
            conditions: [
              C.manualClean(),
              { label: '配置备份可用且已完成', check: (c) => Boolean(c.flags.backupDone) && c.active('backupBtn') },
              { label: '保留个人数据仍开启', check: (c) => !c.flags.fastMode && Boolean(c.flags.keepData) && c.active('keepDataToggle') },
              C.flag('autoSchedule', '自动优化计划已配置')
            ]
          }),
          cleanerStage({
            title: '卸载清理大师',
            brief: '最后要删除的是卸载入口。配置备份、个人数据和系统还原点必须同时存在。',
            tip: '目标在设置页；你需要在同一页创建系统还原点，再删除卸载入口。',
            toolbarHint: '备份、保留数据、手动清理、系统还原点。',
            initialFlags: { fastMode: false, keepData: true, backupDone: true, advancedMode: true, autoSchedule: true, cleanerRestorePoint: false },
            targetId: 'uninstallCleaner',
            targetLabel: '卸载并保留配置',
            targetLocation: 'settings',
            initialTab: 'settings',
            showSchedule: true,
            showRestorePoint: true,
            conditions: [
              C.manualClean(),
              { label: '配置备份可用且已完成', check: (c) => Boolean(c.flags.backupDone) && c.active('backupBtn') },
              { label: '保留个人数据仍开启', check: (c) => !c.flags.fastMode && Boolean(c.flags.keepData) && c.active('keepDataToggle') },
              C.flag('cleanerRestorePoint', '系统还原点已创建')
            ]
          })
        ]
      }
    ]
  };

  window.LEVEL_HELPERS = { C, updateStage, mailStage, composeStage, recycleStage, cleanerStage };
  window.GAME_CHAPTERS = [chapter1];
})();
