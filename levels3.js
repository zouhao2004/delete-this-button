'use strict';

/* =========================================================
   第 3 章 · 版本灾难
   双版本、镜像删除、同步链路
   ========================================================= */

(function () {
  const { C } = window.LEVEL_HELPERS;

  const on = (id, flag, label) => ({
    label,
    check: (c) => c.active(id) && Boolean(c.flags[flag])
  });
  const off = (id, flag, label) => ({
    label,
    check: (c) => c.active(id) && !c.flags[flag]
  });
  const done = (id, flag, label) => ({
    label,
    check: (c) => c.active(id) && Boolean(c.flags[flag])
  });

  function dualStage(config) {
    const syncFlag = config.syncFlag || 'syncOn';
    const elements = {};
    const allItems = [...(config.leftItems || []), ...(config.rightItems || [])];
    allItems.forEach((item) => {
      if (item.id === config.targetId) {
        elements[item.id] = { label: item.label, isTarget: true, hint: '当前阶段目标。删除后立即验收。' };
      } else if (item.kind === 'toggle') {
        elements[item.id] = { label: item.label, switchFlag: item.flag, enabled: item.enabled, disabledReason: item.disabledReason };
      } else {
        elements[item.id] = { label: item.label, enabled: item.enabled, disabledReason: item.disabledReason };
      }
    });
    elements.syncToggle = { label: '同步链路开关', switchFlag: syncFlag, hint: '同步开启时，删除会同步删除镜像控件。' };

    const mirrors = {};
    (config.mirrorPairs || []).forEach(([left, right]) => {
      mirrors[left] = right;
      mirrors[right] = left;
    });

    // 每组缓存的两个端点共享一条镜像。双端必须同一笔擦除，单端要保住另一侧。
    const routes = {
      oldUpdateBtn: [], forceUpgradeBtn: ['LR'], rollbackEntryBtn: ['R','LR'],
      autoOverwriteBtn: ['L'], keepCloudBtn: ['LR','R'], disconnectSyncBtn: ['L','R','LR'],
      syncAllBtn: ['R','L'], deleteMirrorBtn: ['LR','L','R'], repairMirrorBtn: ['R','LR','L'],
      restartNowBtn: ['LR','R'], updateAllBtn: ['L','LR','R'], factoryResetBtn: ['R','LR','L','LR']
    };
    const route = routes[config.targetId];
    const names = ['缓存','索引','补丁','快照'];
    const directions = {L:'仅左',R:'仅右',LR:'双端同擦'};
    const ordered = route.length >= 3;
    const rules = route.map((side,i) => `${names[i]}·${directions[side]}`);
    route.forEach((side,i) => {
      for (const end of ['L','R']) {
        const id = `cache${end}${i}`;
        mirrors[id] = `cache${end === 'L' ? 'R' : 'L'}${i}`;
        elements[id] = {label:`${names[i]}（${end === 'L' ? '左' : '右'}端）`,hint:'同步开：双端同擦。同步关：只擦本端。'};
      }
    });
    if (route.length) {
      config.brief = `${ordered ? '严格按顺序' : '顺序不限'}：${rules.join(' → ')}。单删须保留另一端。`;
      config.tip = route.map((side,i) => `${side === 'LR' ? '开同步擦任一侧' : '关同步擦'+directions[side].slice(1)+'侧'}${names[i]}`).join('，')+'。最后断开同步，保住目标的镜像。';
      config.conditions.unshift({label:'缓存清理符合留言',check:c => {
        const cuts = c.flags.cacheCuts;
        return cuts.length === route.length && route.every((side,i) => ordered ? cuts[i] === i+side : cuts.includes(i+side));
      }});
    }
    config.conditions.push({label:'同步已断开，镜像安全',check:c => !c.flags[syncFlag]});
    return {
      ...config,
      cacheNames: names.slice(0,route.length),
      validCuts: cuts => cuts.every((cut,i) => ordered ? cut === i+route[i] : cut === cut[0]+route[Number(cut[0])]) && new Set(cuts.map(cut => cut[0])).size === cuts.length,
      scene: 'dual',
      sceneData: {
        appName: config.appName,
        tag: config.tag,
        kicker: config.kicker,
        heroTitle: config.heroTitle,
        heroText: config.heroText,
        leftTitle: config.leftTitle,
        leftSub: config.leftSub,
        rightTitle: config.rightTitle,
        rightSub: config.rightSub,
        leftItems: config.leftItems || [],
        rightItems: config.rightItems || [],
        syncFlag,
        footnote: config.footnote,
        status: config.status
      },
      elements,
      mirrors,
      syncFlag,
      forceFlags: Object.assign({}, config.forceFlags || {}, { [syncFlag]: true, cacheCuts: [] }),
      actions: {}
    };
  }

  const chapter3 = {
    id: 3,
    title: '版本灾难',
    subtitle: '双版本、镜像删除与同步链路',
    levels: [
      {
        title: '旧版客户端',
        stages: [
          dualStage({
            title: '先切断镜像',
            brief: '旧版更新按钮和新版更新通道是镜像。同步开启时，删掉旧版也会删掉新版。',
            tip: '先关闭同步链路，再准备迁移包和许可，最后删除旧版更新。',
            toolbarHint: '同步关闭、迁移包、双版本许可、新版更新通道。',
            appName: 'VersionDesk / 旧版客户端',
            tag: '双版本',
            kicker: 'VERSION / 3.2 → 4.0',
            heroTitle: '旧版仍然可以强制更新',
            heroText: '旧版更新按钮与新版更新通道互为镜像。注意同步链路。',
            leftTitle: '旧版 3.2',
            leftSub: 'LEGACY / 旧版客户端',
            rightTitle: '新版 4.0',
            rightSub: 'CURRENT / 新版客户端',
            footnote: '同步开启时，删除左侧控件会同时删除右侧镜像。',
            leftItems: [
              { id: 'oldUpdateBtn', kind: 'target', label: '旧版更新按钮', desc: '强制旧版客户端升级。' },
              { id: 'oldLicenseToggle', kind: 'toggle', flag: 'oldLicense', label: '旧版许可', desc: '保留旧版授权记录。' }
            ],
            rightItems: [
              { id: 'newUpdateBtn', kind: 'toggle', flag: 'newChannel', label: '新版更新通道', desc: '与旧版更新按钮互为镜像。' },
              { id: 'newMigrationBtn', kind: 'button', flag: 'migrationPrepared', label: '导出迁移包', desc: '准备旧版数据迁移。' },
              { id: 'newLicenseToggle', kind: 'toggle', flag: 'newLicense', label: '新版许可', desc: '保留新版授权。' }
            ],
            mirrorPairs: [['oldUpdateBtn', 'newUpdateBtn']],
            targetId: 'oldUpdateBtn',
            targetLabel: '旧版更新按钮',
            initialFlags: { syncOn: true, oldLicense: false, newChannel: true, migrationPrepared: false, newLicense: false },
            conditions: [
              C.active('newUpdateBtn', '新版更新通道仍在'),
              C.flag('migrationPrepared', '迁移包已导出'),
              C.flag('newLicense', '新版许可已保留'),
              C.flag('oldLicense', '旧版许可已保留')
            ]
          }),
          dualStage({
            title: '强制升级',
            brief: '强制升级按钮也有一条镜像通道。先备份旧版、准备回滚，再删除强制升级。',
            tip: '同步开启时，删除强制升级会连新版强制通道一起消失。',
            toolbarHint: '新版通道、迁移备份、回滚包、新版许可。',
            appName: 'VersionDesk / 旧版客户端',
            tag: '强制升级',
            kicker: 'FORCE / 强制升级',
            heroTitle: '强制升级会跳过旧版确认',
            heroText: '强制升级是这次退役的目标，但新版必须保留可用通道。',
            leftTitle: '旧版 3.2',
            leftSub: 'LEGACY / 强制升级',
            rightTitle: '新版 4.0',
            rightSub: 'CURRENT / 回滚准备',
            footnote: '同步链路仍然开启。删除前请检查镜像。',
            leftItems: [
              { id: 'forceUpgradeBtn', kind: 'target', label: '强制升级按钮', desc: '跳过确认，直接升级所有客户端。' },
              { id: 'oldBackupBtn', kind: 'button', flag: 'oldBackup', label: '备份旧版配置', desc: '导出旧版设置。' },
              { id: 'oldLicenseToggle2', kind: 'toggle', flag: 'oldLicense', label: '旧版许可', desc: '保留旧版授权。' }
            ],
            rightItems: [
              { id: 'newForceBtn', kind: 'toggle', flag: 'newForce', label: '新版强制通道', desc: '与旧版强制升级互为镜像。' },
              { id: 'rollbackBtn', kind: 'button', flag: 'rollbackReady', label: '准备回滚包', desc: '保留回滚能力。' },
              { id: 'newLicenseToggle2', kind: 'toggle', flag: 'newLicense', label: '新版许可', desc: '保留新版授权。' }
            ],
            mirrorPairs: [['forceUpgradeBtn', 'newForceBtn']],
            targetId: 'forceUpgradeBtn',
            targetLabel: '强制升级按钮',
            initialFlags: { syncOn: true, oldBackup: false, oldLicense: true, newForce: true, rollbackReady: false, newLicense: true },
            conditions: [
              C.active('newForceBtn', '新版强制通道仍在'),
              C.flag('oldBackup', '旧版配置已备份'),
              C.flag('rollbackReady', '回滚包已准备'),
              C.flag('newLicense', '新版许可仍保留')
            ]
          }),
          dualStage({
            title: '版本回滚',
            brief: '最后要删除回滚入口。先备份、切断同步，并确认当前版本许可仍然有效。',
            tip: '回滚入口也有镜像；删除时同步链路必须关闭。',
            toolbarHint: '新版回滚通道、配置备份、当前版本许可、同步关闭。',
            appName: 'VersionDesk / 旧版客户端',
            tag: '版本回滚',
            kicker: 'ROLLBACK / 版本回滚',
            heroTitle: '回滚入口仍然开放',
            heroText: '回滚入口会让旧版重新覆盖新版。删除前先确保当前版本可恢复。',
            leftTitle: '旧版 3.2',
            leftSub: 'LEGACY / 回滚入口',
            rightTitle: '新版 4.0',
            rightSub: 'CURRENT / 当前版本',
            footnote: '回滚操作会回写旧版数据。',
            leftItems: [
              { id: 'rollbackEntryBtn', kind: 'target', label: '回滚到旧版', desc: '用旧版覆盖当前版本。' },
              { id: 'oldBackupBtn2', kind: 'button', flag: 'oldBackup', label: '备份当前配置', desc: '保留当前配置。' },
              { id: 'oldLicenseToggle3', kind: 'toggle', flag: 'oldLicense', label: '旧版许可', desc: '保留旧版授权。' }
            ],
            rightItems: [
              { id: 'newRollbackBtn', kind: 'toggle', flag: 'newRollback', label: '新版回滚通道', desc: '与回滚入口互为镜像。' },
              { id: 'currentLicenseToggle', kind: 'toggle', flag: 'newLicense', label: '当前版本许可', desc: '保留当前版本授权。' },
              { id: 'migrationBtn2', kind: 'button', flag: 'migrationPrepared', label: '重建迁移包', desc: '保留迁移路径。' }
            ],
            mirrorPairs: [['rollbackEntryBtn', 'newRollbackBtn']],
            targetId: 'rollbackEntryBtn',
            targetLabel: '回滚到旧版',
            initialFlags: { syncOn: true, oldBackup: false, oldLicense: true, newRollback: true, newLicense: true, migrationPrepared: false },
            conditions: [
              C.active('newRollbackBtn', '新版回滚通道仍在'),
              C.flag('oldBackup', '当前配置已备份'),
              C.flag('newLicense', '当前版本许可已保留'),
              C.flag('migrationPrepared', '迁移路径仍可用')
            ]
          })
        ]
      },
      {
        title: '云同步冲突',
        stages: [
          dualStage({
            title: '自动覆盖',
            brief: '云端自动覆盖会把本地文件全部替换掉。先保留本地副本、云端备份，再删除覆盖按钮。',
            tip: '自动覆盖和本地副本互为镜像；同步开启时删除会同时清掉本地副本。',
            toolbarHint: '本地副本、云端备份、同步关闭、冲突日志。',
            appName: 'CloudSync / 云同步',
            tag: '自动覆盖',
            kicker: 'CLOUD / 自动覆盖',
            heroTitle: '云端版本会自动覆盖本地',
            heroText: '本地和云端已经分叉，自动覆盖会丢掉其中一边。',
            leftTitle: '本地',
            leftSub: 'LOCAL / 未同步',
            rightTitle: '云端',
            rightSub: 'REMOTE / 已分叉',
            footnote: '覆盖之前必须保留可恢复副本。',
            leftItems: [
              { id: 'localCopyBtn', kind: 'button', flag: 'localCopy', label: '保留本地副本', desc: '复制当前本地文件。' },
              { id: 'localBackupToggle', kind: 'toggle', flag: 'localBackup', label: '本地备份', desc: '保留本地快照。' }
            ],
            rightItems: [
              { id: 'autoOverwriteBtn', kind: 'target', label: '自动覆盖本地', desc: '用云端版本覆盖本地。' },
              { id: 'cloudBackupBtn', kind: 'button', flag: 'cloudBackup', label: '导出云端备份', desc: '保留云端快照。' },
              { id: 'conflictLogToggle', kind: 'toggle', flag: 'conflictLog', label: '冲突日志', desc: '保留冲突记录。' }
            ],
            mirrorPairs: [['autoOverwriteBtn', 'localCopyBtn']],
            targetId: 'autoOverwriteBtn',
            targetLabel: '自动覆盖本地',
            initialFlags: { syncOn: true, localCopy: false, localBackup: false, cloudBackup: false, conflictLog: false },
            conditions: [
              C.active('localCopyBtn', '本地副本仍在'),
              C.flag('cloudBackup', '云端备份已导出'),
              C.flag('conflictLog', '冲突日志已保留'),
              C.flag('localBackup', '本地备份已保留')
            ]
          }),
          dualStage({
            title: '只保留云端',
            brief: '“只保留云端”会清空本地数据。先保留本地副本和冲突日志，再删除这个入口。',
            tip: '本地副本是镜像；同步开启时删除云端入口会连带删除本地副本。',
            toolbarHint: '本地副本、冲突日志、同步关闭、云端备份。',
            appName: 'CloudSync / 云同步',
            tag: '只保留云端',
            kicker: 'REMOTE / 只保留云端',
            heroTitle: '本地文件会被清空',
            heroText: '云端优先策略会删除本地未同步文件。',
            leftTitle: '本地',
            leftSub: 'LOCAL / 待清理',
            rightTitle: '云端',
            rightSub: 'REMOTE / 主版本',
            footnote: '删除云端入口前，本地副本必须保留。',
            leftItems: [
              { id: 'localCopyBtn2', kind: 'button', flag: 'localCopy', label: '保留本地副本', desc: '复制本地文件。' },
              { id: 'localBackupToggle2', kind: 'toggle', flag: 'localBackup', label: '本地备份', desc: '保留本地快照。' }
            ],
            rightItems: [
              { id: 'keepCloudBtn', kind: 'target', label: '只保留云端', desc: '清空本地，只保留云端。' },
              { id: 'cloudBackupBtn2', kind: 'button', flag: 'cloudBackup', label: '导出云端备份', desc: '保留云端快照。' },
              { id: 'conflictLogToggle2', kind: 'toggle', flag: 'conflictLog', label: '冲突日志', desc: '保留冲突记录。' }
            ],
            mirrorPairs: [['keepCloudBtn', 'localCopyBtn2']],
            targetId: 'keepCloudBtn',
            targetLabel: '只保留云端',
            initialFlags: { syncOn: true, localCopy: true, localBackup: true, cloudBackup: false, conflictLog: true },
            conditions: [
              C.active('localCopyBtn2', '本地副本仍在'),
              C.flag('cloudBackup', '云端备份已导出'),
              C.flag('conflictLog', '冲突日志仍保留'),
              C.flag('localBackup', '本地备份仍保留')
            ]
          }),
          dualStage({
            title: '断开同步',
            brief: '最后一个目标是断开同步。先保留本地副本、云端备份和合并日志。',
            tip: '断开同步入口可能被镜像保护；先切掉同步链路再删除。',
            toolbarHint: '本地副本、云端备份、合并日志、同步关闭。',
            appName: 'CloudSync / 云同步',
            tag: '断开同步',
            kicker: 'SYNC / 断开同步',
            heroTitle: '同步链路可以被永久切断',
            heroText: '断开同步前必须保留合并日志和两边副本。',
            leftTitle: '本地',
            leftSub: 'LOCAL / 合并日志',
            rightTitle: '云端',
            rightSub: 'REMOTE / 备份',
            footnote: '断开同步是双向的，不能只保留一个版本。',
            leftItems: [
              { id: 'localCopyBtn3', kind: 'button', flag: 'localCopy', label: '保留本地副本', desc: '复制本地文件。' },
              { id: 'mergeLogBtn', kind: 'button', flag: 'mergeLog', label: '导出合并日志', desc: '保留两边变更记录。' }
            ],
            rightItems: [
              { id: 'disconnectSyncBtn', kind: 'target', label: '断开同步', desc: '永久切断本地与云端。' },
              { id: 'cloudBackupBtn3', kind: 'button', flag: 'cloudBackup', label: '导出云端备份', desc: '保留云端快照。' },
              { id: 'cloudCopyToggle', kind: 'toggle', flag: 'cloudCopy', label: '云端副本', desc: '保留云端可读副本。' }
            ],
            mirrorPairs: [['disconnectSyncBtn', 'localCopyBtn3']],
            targetId: 'disconnectSyncBtn',
            targetLabel: '断开同步',
            initialFlags: { syncOn: true, localCopy: true, mergeLog: false, cloudBackup: true, cloudCopy: true },
            conditions: [
              C.active('localCopyBtn3', '本地副本仍在'),
              C.flag('cloudBackup', '云端备份已导出'),
              C.flag('mergeLog', '合并日志已导出'),
              C.flag('cloudCopy', '云端副本仍可用')
            ]
          })
        ]
      },
      {
        title: '镜像桌面',
        stages: [
          dualStage({
            title: '同步所有设置',
            brief: '“同步所有设置”会把旧配置覆盖到镜像。先确认真实来源、保留本地配置，再删除同步入口。',
            tip: '同步入口和本地配置互为镜像；同步开启时删除会一起消失。',
            toolbarHint: '真实来源、本地配置文件、镜像链路、同步关闭。',
            appName: 'MirrorDesk / 镜像桌面',
            tag: '同步所有设置',
            kicker: 'MIRROR / 同步所有设置',
            heroTitle: '所有设置会被镜像覆盖',
            heroText: '镜像桌面会复制窗口、布局和快捷键。',
            leftTitle: '主桌面',
            leftSub: 'SOURCE / 主配置',
            rightTitle: '镜像桌面',
            rightSub: 'MIRROR / 从配置',
            footnote: '镜像覆盖之前，真实来源必须明确。',
            leftItems: [
              { id: 'syncAllBtn', kind: 'target', label: '同步所有设置', desc: '把主配置覆盖到镜像。' },
              { id: 'sourceTruthBtn', kind: 'button', flag: 'sourceOfTruth', label: '标记真实来源', desc: '确认主配置是唯一来源。' },
              { id: 'localProfileToggle', kind: 'toggle', flag: 'localProfile', label: '本地配置文件', desc: '保留主配置。' }
            ],
            rightItems: [
              { id: 'mirrorLinkToggle', kind: 'toggle', flag: 'mirrorLink', label: '镜像链路', desc: '与同步入口互为镜像。' },
              { id: 'mirrorBackupBtn', kind: 'button', flag: 'mirrorBackup', label: '备份镜像', desc: '保留镜像快照。' },
              { id: 'mirrorLayoutToggle', kind: 'toggle', flag: 'mirrorLayout', label: '镜像布局', desc: '保留镜像桌面布局。' }
            ],
            mirrorPairs: [['syncAllBtn', 'mirrorLinkToggle']],
            targetId: 'syncAllBtn',
            targetLabel: '同步所有设置',
            initialFlags: { syncOn: true, sourceOfTruth: false, localProfile: false, mirrorLink: true, mirrorBackup: false, mirrorLayout: true },
            conditions: [
              C.active('mirrorLinkToggle', '镜像链路仍在'),
              C.flag('sourceOfTruth', '真实来源已标记'),
              C.flag('localProfile', '本地配置文件已保留'),
              C.flag('mirrorBackup', '镜像备份已完成')
            ]
          }),
          dualStage({
            title: '删除镜像',
            brief: '删除镜像桌面之前，主配置、备份和镜像链路必须都保留。',
            tip: '镜像删除入口在镜像侧，主配置文件不能丢。',
            toolbarHint: '主配置、镜像备份、镜像链路、本地配置。',
            appName: 'MirrorDesk / 镜像桌面',
            tag: '删除镜像',
            kicker: 'MIRROR / 删除镜像',
            heroTitle: '镜像桌面可以被删除',
            heroText: '删除镜像不会影响主桌面，但会丢失镜像布局。',
            leftTitle: '主桌面',
            leftSub: 'SOURCE / 主配置',
            rightTitle: '镜像桌面',
            rightSub: 'MIRROR / 待删除',
            footnote: '删除镜像之前，主配置必须有可恢复副本。',
            leftItems: [
              { id: 'sourceTruthBtn2', kind: 'button', flag: 'sourceOfTruth', label: '确认真实来源', desc: '确认主配置。' },
              { id: 'localProfileToggle2', kind: 'toggle', flag: 'localProfile', label: '本地配置文件', desc: '保留主配置。' }
            ],
            rightItems: [
              { id: 'deleteMirrorBtn', kind: 'target', label: '删除镜像桌面', desc: '删除镜像布局与快捷方式。' },
              { id: 'mirrorBackupBtn2', kind: 'button', flag: 'mirrorBackup', label: '备份镜像', desc: '保留镜像快照。' },
              { id: 'mirrorLinkToggle2', kind: 'toggle', flag: 'mirrorLink', label: '镜像链路', desc: '保留镜像引用。' }
            ],
            mirrorPairs: [['deleteMirrorBtn', 'localProfileToggle2']],
            targetId: 'deleteMirrorBtn',
            targetLabel: '删除镜像桌面',
            initialFlags: { syncOn: true, sourceOfTruth: true, localProfile: false, mirrorBackup: false, mirrorLink: true },
            conditions: [
              C.active('localProfileToggle2', '本地配置文件仍在'),
              C.flag('sourceOfTruth', '真实来源已确认'),
              C.flag('mirrorBackup', '镜像备份已完成'),
              C.flag('mirrorLink', '镜像链路仍保留')
            ]
          }),
          dualStage({
            title: '修复镜像',
            brief: '最后删除修复镜像入口。先标记来源、备份、切断同步，再动手。',
            tip: '修复入口和来源标记互为镜像；同步开启时删除会一起消失。',
            toolbarHint: '真实来源、镜像备份、同步关闭、镜像布局。',
            appName: 'MirrorDesk / 镜像桌面',
            tag: '修复镜像',
            kicker: 'MIRROR / 修复镜像',
            heroTitle: '修复镜像会重建同步链路',
            heroText: '修复入口会重新启用镜像覆盖，是最后要退役的入口。',
            leftTitle: '主桌面',
            leftSub: 'SOURCE / 主配置',
            rightTitle: '镜像桌面',
            rightSub: 'MIRROR / 修复入口',
            footnote: '修复镜像之前，真实来源和备份必须存在。',
            leftItems: [
              { id: 'sourceTruthBtn3', kind: 'button', flag: 'sourceOfTruth', label: '标记真实来源', desc: '确认主配置。' },
              { id: 'localProfileToggle3', kind: 'toggle', flag: 'localProfile', label: '本地配置文件', desc: '保留主配置。' }
            ],
            rightItems: [
              { id: 'repairMirrorBtn', kind: 'target', label: '修复镜像链路', desc: '重建镜像同步。' },
              { id: 'mirrorBackupBtn3', kind: 'button', flag: 'mirrorBackup', label: '备份镜像', desc: '保留镜像快照。' },
              { id: 'mirrorLayoutToggle2', kind: 'toggle', flag: 'mirrorLayout', label: '镜像布局', desc: '保留镜像布局。' }
            ],
            mirrorPairs: [['repairMirrorBtn', 'localProfileToggle3']],
            targetId: 'repairMirrorBtn',
            targetLabel: '修复镜像链路',
            initialFlags: { syncOn: true, sourceOfTruth: true, localProfile: false, mirrorBackup: true, mirrorLayout: true },
            conditions: [
              C.active('localProfileToggle3', '本地配置文件仍在'),
              C.flag('sourceOfTruth', '真实来源已标记'),
              C.flag('mirrorBackup', '镜像备份仍存在'),
              C.flag('mirrorLayout', '镜像布局仍保留')
            ]
          })
        ]
      },
      {
        title: '系统更新',
        stages: [
          dualStage({
            title: '立即重启',
            brief: '系统更新要求立刻重启。先创建备份、保留紧急访问，并记录推迟状态。',
            tip: '重启入口和当前系统会话互为镜像；同步开启时删除会让会话一起消失。',
            toolbarHint: '系统备份、紧急访问、更新推迟、当前会话。',
            appName: 'SystemUpdate / 系统更新',
            tag: '立即重启',
            kicker: 'SYSTEM / 立即重启',
            heroTitle: '系统需要重新启动',
            heroText: '立即重启会中断所有正在运行的清理工单。',
            leftTitle: '当前系统',
            leftSub: 'RUNNING / 当前会话',
            rightTitle: '更新程序',
            rightSub: 'UPDATE / 待安装',
            footnote: '重启之前，更新状态与备份必须保留。',
            leftItems: [
              { id: 'restartNowBtn', kind: 'target', label: '立即重启', desc: '马上重启系统。' },
              { id: 'systemBackupBtn', kind: 'button', flag: 'systemBackup', label: '创建系统备份', desc: '保存当前系统配置。' },
              { id: 'emergencyAccessToggle', kind: 'toggle', flag: 'systemEmergency', label: '紧急访问', desc: '保留系统恢复入口。' }
            ],
            rightItems: [
              { id: 'sessionMirrorToggle', kind: 'toggle', flag: 'sessionMirror', label: '当前会话镜像', desc: '与重启入口互为镜像。' },
              { id: 'deferUpdateBtn', kind: 'button', flag: 'systemDeferred', label: '推迟更新', desc: '记录推迟状态。' },
              { id: 'updateLogToggle', kind: 'toggle', flag: 'updateLog', label: '更新日志', desc: '保留更新记录。' }
            ],
            mirrorPairs: [['restartNowBtn', 'sessionMirrorToggle']],
            targetId: 'restartNowBtn',
            targetLabel: '立即重启',
            initialFlags: { syncOn: true, systemBackup: false, systemEmergency: false, sessionMirror: true, systemDeferred: false, updateLog: true },
            conditions: [
              C.active('sessionMirrorToggle', '当前会话镜像仍在'),
              C.flag('systemBackup', '系统备份已创建'),
              C.flag('systemEmergency', '紧急访问已保留'),
              C.flag('systemDeferred', '更新推迟已记录')
            ]
          }),
          dualStage({
            title: '全部更新',
            brief: '“全部更新”会跳过逐个确认。先手动选择更新项、保留许可和回滚包。',
            tip: '全部更新入口与手动更新通道互为镜像；不要直接删。',
            toolbarHint: '手动更新、许可、回滚包、更新日志。',
            appName: 'SystemUpdate / 系统更新',
            tag: '全部更新',
            kicker: 'SYSTEM / 全部更新',
            heroTitle: '所有组件会被一次更新',
            heroText: '全部更新会跳过兼容性检查和回滚准备。',
            leftTitle: '当前系统',
            leftSub: 'RUNNING / 更新控制',
            rightTitle: '更新程序',
            rightSub: 'UPDATE / 全部组件',
            footnote: '全部更新之前，手动更新和回滚必须可用。',
            leftItems: [
              { id: 'updateAllBtn', kind: 'target', label: '全部更新', desc: '跳过确认，更新所有组件。' },
              { id: 'manualUpdateBtn', kind: 'button', flag: 'manualUpdate', label: '手动选择更新', desc: '逐项选择组件。' },
              { id: 'systemLicenseToggle', kind: 'toggle', flag: 'systemLicense', label: '系统许可', desc: '保留系统授权。' }
            ],
            rightItems: [
              { id: 'updateMirrorToggle', kind: 'toggle', flag: 'updateMirror', label: '更新通道镜像', desc: '与全部更新互为镜像。' },
              { id: 'rollbackPackageBtn', kind: 'button', flag: 'systemRollback', label: '准备回滚包', desc: '保留回滚路径。' },
              { id: 'updateLogToggle2', kind: 'toggle', flag: 'updateLog', label: '更新日志', desc: '保留更新记录。' }
            ],
            mirrorPairs: [['updateAllBtn', 'updateMirrorToggle']],
            targetId: 'updateAllBtn',
            targetLabel: '全部更新',
            initialFlags: { syncOn: true, manualUpdate: false, systemLicense: true, updateMirror: true, systemRollback: false, updateLog: true },
            conditions: [
              C.active('updateMirrorToggle', '更新通道镜像仍在'),
              C.flag('manualUpdate', '手动更新路径已准备'),
              C.flag('systemLicense', '系统许可仍有效'),
              C.flag('systemRollback', '回滚包已准备')
            ]
          }),
          dualStage({
            title: '恢复出厂设置',
            brief: '最终目标：删除恢复出厂入口。系统备份、同步关闭、紧急访问和管理员权限必须全部保留。',
            tip: '最终阶段有四个条件，且恢复入口有镜像。先切断同步，再准备所有安全网。',
            toolbarHint: '系统备份、同步关闭、紧急访问、管理员权限。',
            appName: 'SystemUpdate / 系统更新',
            tag: '恢复出厂设置',
            kicker: 'FINAL / 恢复出厂',
            heroTitle: '恢复出厂会清空一切',
            heroText: '这是最终目标。删除它，同时保住系统最后的恢复能力。',
            leftTitle: '当前系统',
            leftSub: 'RUNNING / 管理权限',
            rightTitle: '恢复程序',
            rightSub: 'RESET / 出厂设置',
            footnote: '最终目标只能删一次。所有安全网必须先就位。',
            leftItems: [
              { id: 'factoryResetBtn', kind: 'target', label: '恢复出厂设置', desc: '清空系统和个人数据。' },
              { id: 'systemBackupBtn2', kind: 'button', flag: 'systemBackup', label: '创建最终备份', desc: '保存系统配置。' },
              { id: 'finalAdminToggle', kind: 'toggle', flag: 'finalAdmin', label: '管理员权限', desc: '保留管理员恢复入口。' }
            ],
            rightItems: [
              { id: 'resetMirrorToggle', kind: 'toggle', flag: 'resetMirror', label: '恢复镜像', desc: '与恢复出厂入口互为镜像。' },
              { id: 'finalEmergencyToggle', kind: 'toggle', flag: 'systemEmergency', label: '紧急访问', desc: '保留系统恢复入口。' },
              { id: 'finalLogToggle', kind: 'toggle', flag: 'updateLog', label: '更新日志', desc: '保留最终更新记录。' }
            ],
            mirrorPairs: [['factoryResetBtn', 'resetMirrorToggle']],
            targetId: 'factoryResetBtn',
            targetLabel: '恢复出厂设置',
            initialFlags: { syncOn: true, systemBackup: true, finalAdmin: false, resetMirror: true, systemEmergency: true, updateLog: true },
            conditions: [
              C.active('resetMirrorToggle', '恢复镜像仍在'),
              C.flag('systemBackup', '系统备份仍存在'),
              C.flag('systemEmergency', '紧急访问仍保留'),
              C.flag('finalAdmin', '管理员权限已保留')
            ]
          })
        ]
      }
    ]
  };

  window.GAME_CHAPTERS.push(chapter3);
})();
