'use strict';

/* =========================================================
   第 2 章 · 权限迷宫
   权限锁、审计链、跨窗口审批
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

  // 线索按业务含义编写；记录点击顺序按原始行索引核验。
  const cases = {
    deleteOldAdmin: ['谁能在旧管理员离职后接班？找出锁定的应急账户。', [2]],
    disableExternalLogin: ['先查对外开放的入口，再查待命的内部单点登录。', [0,1]],
    removeSuperPermission: ['先请双人复核，再找应急接管人，最后核对最高权限持有人。', [1,2,0]],
    publicShareLink: ['从公开目录出发，找到已经封存的备份。', [0,2]],
    bulkDownload: ['先核对受限的合同，再查批量流出的压缩包。', [1,0]],
    inheritPermissions: ['先留应急副本，再确认显式授权，最后查权限扩散源。', [2,1,0]],
    remoteWipe: ['按失联风险从高到低：离线、远程、办公室。', [2,1,0]],
    forceRestart: ['查缺少恢复码的设备，再找已就绪的主机。', [2,0]],
    disableRecovery: ['复核员先签字，再封存离线端，最后核对开放的恢复入口。', [1,2,0]],
    autoApprove: ['先查无人值守的任务，再核对需要双人签字的例外。', [0,2]],
    rejectAll: ['先处理被拒的任务，随后解挂，最后才轮到排队的。', [1,2,0]],
    bypassApproval: ['先查应急人。越权者排在双签人之前。', [2,0,1]]
  };

  function consoleStage(config) {
    const elements = {};
    const [clue, order] = cases[config.targetId];
    const answer = order.map(i => config.rows[i].key);
    config.brief = `审计留言：${clue}`;
    config.tip = `依次点记录 ${answer.join(' → ')}。${config.tip}`;
    config.forceFlags = { auditTrail: [] };
    config.conditions.unshift({label: `按留言签核 ${order.length} 条记录`, check: c => answer.join() === c.flags.auditTrail.join()});
    config.actions.forEach(item => {
      const allowed = item.enabled;
      const reason = item.disabledReason;
      item.enabled = g => answer.join() === g.flags.auditTrail.join() && (!allowed || allowed(g));
      item.disabledReason = g => answer.join() !== g.flags.auditTrail.join() ? '先按工单留言，在记录区依次签核。' : reason || '策略条件未满足。';
    });
    (config.toggles || []).forEach((item) => {
      elements[item.id] = {
        label: item.label,
        switchFlag: item.flag,
        enabled: item.enabled,
        disabledReason: item.disabledReason,
        hint: item.hint
      };
    });
    (config.actions || []).forEach((item) => {
      elements[item.id] = {
        label: item.label,
        enabled: item.enabled,
        disabledReason: item.disabledReason,
        hint: item.hint
      };
    });
    elements[config.targetId] = {
      label: config.targetLabel,
      isTarget: true,
      hint: '本阶段目标。删除后立即验收。'
    };
    return {
      ...config,
      scene: 'console',
      auditSize: answer.length,
      sceneData: {
        appName: config.appName,
        tag: config.tag,
        logo: config.logo,
        subtitle: config.subtitle,
        nav: config.nav || ['用户', '权限', '审计'],
        heroKicker: config.heroKicker,
        heroTitle: config.heroTitle,
        heroText: config.heroText,
        count: config.count,
        rows: config.rows || [],
        log: config.log || [],
        toggles: config.toggles || [],
        actions: config.actions || [],
        targetDesc: config.targetDesc,
        status: config.status
      },
      elements,
      actions: {
        'audit-row': ({arg}) => mutate(() => {
          const trail = game.flags.auditTrail;
          if (trail.includes(arg)) trail.splice(trail.indexOf(arg));
          else if (trail.length === order.length) game.flags.auditTrail = [arg];
          else trail.push(arg);
        }, { sound: 'toggle', message: () => {
          const trail = game.flags.auditTrail;
          if (trail.length < order.length) return `已签 ${trail.length}/${order.length} · 再点已签记录可回退`;
          return trail.join() === answer.join() ? '顺序正确，操作区已放行。' : '签核顺序不符。重新点第一条，或撤销。';
        } })
      }
    };
  }

  function rows(list) {
    return list.map(([key, value, state, warn]) => ({ key, value, state, warn }));
  }

  const adminRows = rows([
    ['U-001', 'admin@cleanup.local', 'DELETE', true],
    ['U-002', 'security@cleanup.local', 'HOLD', false],
    ['U-003', 'breakglass@cleanup.local', 'LOCKED', false]
  ]);
  const shareRows = rows([
    ['S-101', '/public/launch', 'PUBLIC', true],
    ['S-102', '/team/legal', 'RESTRICTED', false],
    ['S-103', '/backup/encrypted', 'SEALED', false]
  ]);
  const deviceRows = rows([
    ['D-77', 'DESKTOP-7 / 办公室', 'ONLINE', false],
    ['D-78', 'LAPTOP-2 / 远程', 'REMOTE', true],
    ['D-79', 'TABLET-1 / 备用', 'OFFLINE', false]
  ]);
  const approvalRows = rows([
    ['A-900', '夜间批量删除', 'AUTO', true],
    ['A-901', '财务归档', 'REVIEW', false],
    ['A-902', '紧急回滚', 'TWO-MAN', false]
  ]);

  const chapter2 = {
    id: 2,
    title: '权限迷宫',
    subtitle: '权限锁、审计链与跨窗口审批',
    levels: [
      {
        title: '管理员后台',
        stages: [
          consoleStage({
            title: '先留后门',
            brief: '删除旧管理员之前，必须开启 MFA、审计和紧急管理员，并备份管理员名单。',
            tip: '紧急管理员开关依赖 MFA 与审计；这三项都是阶段条件，不是装饰。',
            toolbarHint: 'MFA、审计、紧急管理员、管理员备份，四项都要在。',
            appName: 'AdminPanel / 管理员后台',
            tag: '权限控制台',
            logo: 'AD',
            subtitle: 'LOCAL ADMIN / 权限链',
            nav: ['用户', '权限', '审计'],
            heroKicker: 'OVERRIDE / 管理员退役',
            heroTitle: '旧管理员仍然在线',
            heroText: '删除 old.admin 之前，先建立紧急通道与审计链。',
            count: '03 ADMINS',
            rows: adminRows,
            log: ['> old.admin session active', '> audit chain: standby', '> breakglass: not armed'],
            targetId: 'deleteOldAdmin',
            targetLabel: '删除旧管理员',
            targetDesc: '旧管理员是唯一拥有历史权限的账户。删除后只剩紧急管理员。',
            initialFlags: { mfaOn: false, auditOn: false, emergencyAdmin: false, adminBackup: false },
            toggles: [
              { id: 'mfaToggle', flag: 'mfaOn', label: 'MFA 强制验证', desc: '所有管理员必须二次验证。' },
              { id: 'auditToggle', flag: 'auditOn', label: '审计链记录', desc: '保留管理员操作日志。' },
              {
                id: 'emergencyToggle', flag: 'emergencyAdmin', label: '紧急管理员', desc: '保留 breakglass 账户。',
                enabled: (s) => Boolean(s.flags.mfaOn && s.flags.auditOn),
                disabledReason: '需要先开启 MFA 和审计链。'
              }
            ],
            actions: [{ id: 'adminBackupBtn', flag: 'adminBackup', label: '备份管理员名单' }],
            conditions: [
              on('mfaToggle', 'mfaOn', 'MFA 强制验证已开启'),
              on('auditToggle', 'auditOn', '审计链记录已开启'),
              on('emergencyToggle', 'emergencyAdmin', '紧急管理员已启用'),
              done('adminBackupBtn', 'adminBackup', '管理员名单已备份')
            ]
          }),
          consoleStage({
            title: '外部登录',
            brief: '外部登录入口必须关闭，但不能失去 SSO 回退和审计。先导出登录策略。',
            tip: '外部登录开关初始是开启的，需要手动关闭；SSO 回退依赖审计链。',
            toolbarHint: '关闭外部登录，开启 SSO 回退，导出策略。',
            appName: 'AdminPanel / 管理员后台',
            tag: '登录策略',
            logo: 'AD',
            subtitle: 'AUTH / 登录策略',
            nav: ['登录', '权限', '审计'],
            heroKicker: 'AUTH / 外部登录',
            heroTitle: '外部登录仍然开放',
            heroText: '关闭外部登录之前，先准备 SSO 回退与策略导出。',
            count: '02 SSO',
            rows: rows([['L-01', '外部 OIDC', 'OPEN', true], ['L-02', '内部 SSO', 'STANDBY', false], ['L-03', '本地应急', 'LOCKED', false]]),
            log: ['> external login: allowed', '> sso fallback: offline', '> policy export: none'],
            targetId: 'disableExternalLogin',
            targetLabel: '关闭外部登录',
            targetDesc: '关闭外部登录会切断旧客户的唯一入口，必须保留 SSO 回退。',
            initialFlags: { externalLogin: true, ssoFallback: false, auditOn: true, policyExported: false },
            toggles: [
              { id: 'externalToggle', flag: 'externalLogin', label: '外部登录', desc: '关闭后只允许内部 SSO。' },
              {
                id: 'ssoToggle', flag: 'ssoFallback', label: 'SSO 回退', desc: '外部登录失败时的备用入口。',
                enabled: (s) => Boolean(s.flags.auditOn),
                disabledReason: '审计链关闭时不能启用 SSO 回退。'
              },
              { id: 'auditToggle2', flag: 'auditOn', label: '审计链记录', desc: '登录策略变更必须记录。' }
            ],
            actions: [{ id: 'exportPolicyBtn', flag: 'policyExported', label: '导出登录策略' }],
            conditions: [
              off('externalToggle', 'externalLogin', '外部登录已关闭'),
              on('ssoToggle', 'ssoFallback', 'SSO 回退已启用'),
              on('auditToggle2', 'auditOn', '审计链仍开启'),
              done('exportPolicyBtn', 'policyExported', '登录策略已导出')
            ]
          }),
          consoleStage({
            title: '超级权限',
            brief: '移除超级权限之前，建立双人审批和紧急访问，并轮换旧密钥。',
            tip: '双人审批依赖审计；先开启审计，再处理密钥。',
            toolbarHint: '双人审批、紧急访问、审计、密钥轮换。',
            appName: 'AdminPanel / 管理员后台',
            tag: '超级权限',
            logo: 'AD',
            subtitle: 'ROOT / 超级权限',
            nav: ['权限', '密钥', '审计'],
            heroKicker: 'ROOT / 超级权限退役',
            heroTitle: '超级权限仍然有效',
            heroText: '移除之前必须确保没有第二个人能绕过审计。',
            count: '01 ROOT',
            rows: rows([['R-01', 'super.admin', 'ROOT', true], ['R-02', 'two-person', 'STANDBY', false], ['R-03', 'emergency', 'LOCKED', false]]),
            log: ['> root session active', '> two-person: off', '> key rotation: never'],
            targetId: 'removeSuperPermission',
            targetLabel: '移除超级权限',
            targetDesc: '超级权限删除后不可恢复，必须保留紧急访问和密钥轮换记录。',
            initialFlags: { twoPerson: false, emergencyAccess: false, auditOn: true, keyRotated: false },
            toggles: [
              {
                id: 'twoPersonToggle', flag: 'twoPerson', label: '双人审批', desc: '高风险操作需要两个人确认。',
                enabled: (s) => Boolean(s.flags.auditOn),
                disabledReason: '先开启审计链。'
              },
              { id: 'emergencyAccessToggle', flag: 'emergencyAccess', label: '紧急访问', desc: '保留 breakglass 访问通道。' },
              { id: 'auditToggle3', flag: 'auditOn', label: '审计链记录', desc: '记录所有超级权限操作。' }
            ],
            actions: [{ id: 'rotateKeyBtn', flag: 'keyRotated', label: '轮换旧密钥' }],
            conditions: [
              on('twoPersonToggle', 'twoPerson', '双人审批已启用'),
              on('emergencyAccessToggle', 'emergencyAccess', '紧急访问已保留'),
              on('auditToggle3', 'auditOn', '审计链仍开启'),
              done('rotateKeyBtn', 'keyRotated', '旧密钥已轮换')
            ]
          })
        ]
      },
      {
        title: '共享文件夹',
        stages: [
          consoleStage({
            title: '公开链接',
            brief: '删除公开分享链接之前，先确认所有者权限、加密备份和外部共享状态。',
            tip: '外部共享默认开启；需要手动关闭。加密备份是阶段条件。',
            toolbarHint: '所有者权限、加密、外部共享关闭、共享备份。',
            appName: 'ShareDesk / 共享文件夹',
            tag: '公开链接',
            logo: 'SH',
            subtitle: 'SHARE / 共享策略',
            nav: ['链接', '权限', '备份'],
            heroKicker: 'PUBLIC LINK / 公开分享',
            heroTitle: '任何人都能访问 launch',
            heroText: '公开链接是外部访问的入口，也是这次要退役的目标。',
            count: '02 SHARES',
            rows: shareRows,
            log: ['> public link: enabled', '> encryption: off', '> owner: unknown'],
            targetId: 'publicShareLink',
            targetLabel: '删除公开分享链接',
            targetDesc: '删除公开链接之前，必须保留所有者权限并完成加密备份。',
            initialFlags: { ownerAccess: false, encryption: false, externalShare: true, shareBackup: false },
            toggles: [
              { id: 'ownerAccessToggle', flag: 'ownerAccess', label: '所有者访问', desc: '保留项目所有者的访问权。' },
              { id: 'encryptionToggle', flag: 'encryption', label: '加密备份', desc: '把共享内容写入加密备份。' },
              { id: 'externalToggle', flag: 'externalShare', label: '外部共享', desc: '关闭后外部链接失效。' }
            ],
            actions: [{ id: 'shareBackupBtn', flag: 'shareBackup', label: '生成加密备份' }],
            conditions: [
              on('ownerAccessToggle', 'ownerAccess', '所有者访问已保留'),
              on('encryptionToggle', 'encryption', '加密备份已开启'),
              off('externalToggle', 'externalShare', '外部共享已关闭'),
              done('shareBackupBtn', 'shareBackup', '共享加密备份已生成')
            ]
          }),
          consoleStage({
            title: '批量下载',
            brief: '删除批量下载之前，启用下载审批、审计链接和下载限额。',
            tip: '审批开关依赖审计链接；下载限额是独立状态。',
            toolbarHint: '所有者权限、下载审批、审计链接、导出审计。',
            appName: 'ShareDesk / 共享文件夹',
            tag: '批量下载',
            logo: 'SH',
            subtitle: 'DOWNLOAD / 批量下载',
            nav: ['下载', '审计', '权限'],
            heroKicker: 'BULK / 批量操作',
            heroTitle: '所有文件可以被一次拖走',
            heroText: '批量下载是共享盘最危险的入口。',
            count: '48 FILES',
            rows: rows([['D-01', 'launch-assets.zip', 'BULK', true], ['D-02', 'legal.pdf', 'RESTRICTED', false], ['D-03', 'backup.tar', 'SEALED', false]]),
            log: ['> bulk download: enabled', '> approval: none', '> audit link: standby'],
            targetId: 'bulkDownload',
            targetLabel: '删除批量下载',
            targetDesc: '批量下载删除后仍需保留审批与审计链接。',
            initialFlags: { ownerAccess: true, approval: false, auditLink: false, shareAudit: false },
            toggles: [
              {
                id: 'approvalToggle', flag: 'approval', label: '下载审批', desc: '每次批量下载需要人工批准。',
                enabled: (s) => Boolean(s.flags.auditLink),
                disabledReason: '先开启审计链接。'
              },
              { id: 'auditLinkToggle', flag: 'auditLink', label: '审计链接', desc: '记录下载来源和审批人。' },
              { id: 'ownerAccessToggle2', flag: 'ownerAccess', label: '所有者访问', desc: '保留所有者访问。' }
            ],
            actions: [{ id: 'shareAuditBtn', flag: 'shareAudit', label: '导出共享审计' }],
            conditions: [
              on('ownerAccessToggle2', 'ownerAccess', '所有者访问仍保留'),
              on('approvalToggle', 'approval', '下载审批已启用'),
              on('auditLinkToggle', 'auditLink', '审计链接已启用'),
              done('shareAuditBtn', 'shareAudit', '共享审计已导出')
            ]
          }),
          consoleStage({
            title: '继承权限',
            brief: '删除继承权限之前，必须改成显式权限、保留紧急共享并重建索引。',
            tip: '继承权限删除后，原先继承的访问不会自动补回。',
            toolbarHint: '显式权限、紧急共享、审计链接、重建索引。',
            appName: 'ShareDesk / 共享文件夹',
            tag: '继承权限',
            logo: 'SH',
            subtitle: 'ACL / 继承权限',
            nav: ['权限', '索引', '审计'],
            heroKicker: 'ACL / 继承权限退役',
            heroTitle: '所有子文件都继承自公开目录',
            heroText: '删除继承之前，必须把权限改成显式声明。',
            count: '12 ACL',
            rows: rows([['P-01', '/public', 'EXPAND', true], ['P-02', '/team/legal', 'EXPLICIT', false], ['P-03', '/backup', 'EMERGENCY', false]]),
            log: ['> inheritance: public', '> explicit ACL: partial', '> index: stale'],
            targetId: 'inheritPermissions',
            targetLabel: '删除继承权限',
            targetDesc: '继承权限删除后，必须保留显式权限、紧急共享和审计链接。',
            initialFlags: { explicitPermissions: false, emergencyShare: false, auditLink: true, shareBackup: true, shareIndexRebuilt: false },
            toggles: [
              { id: 'explicitToggle', flag: 'explicitPermissions', label: '显式权限', desc: '把继承权限改成逐项声明。' },
              { id: 'emergencyShareToggle', flag: 'emergencyShare', label: '紧急共享', desc: '保留 breakglass 共享入口。' },
              { id: 'auditLinkToggle2', flag: 'auditLink', label: '审计链接', desc: '保留权限变更日志。' }
            ],
            actions: [{ id: 'shareIndexBtn', flag: 'shareIndexRebuilt', label: '重建共享索引' }],
            conditions: [
              on('explicitToggle', 'explicitPermissions', '显式权限已建立'),
              on('emergencyShareToggle', 'emergencyShare', '紧急共享已保留'),
              on('auditLinkToggle2', 'auditLink', '审计链接仍开启'),
              done('shareIndexBtn', 'shareIndexRebuilt', '共享索引已重建')
            ]
          })
        ]
      },
      {
        title: '设备管理',
        stages: [
          consoleStage({
            title: '远程擦除',
            brief: '删除远程擦除之前，先启用本地重置、离线锁定并导出加密密钥。',
            tip: '离线锁定可以防止设备失联后失去控制；密钥导出是阶段条件。',
            toolbarHint: '本地重置、离线锁定、密钥备份、设备审计。',
            appName: 'DeviceHub / 设备管理',
            tag: '远程擦除',
            logo: 'DV',
            subtitle: 'DEVICE / 远程控制',
            nav: ['设备', '密钥', '审计'],
            heroKicker: 'REMOTE / 远程擦除',
            heroTitle: '一台远程设备可以被直接抹除',
            heroText: '远程擦除是最高风险操作，必须先准备本地恢复路径。',
            count: '03 DEVICES',
            rows: deviceRows,
            log: ['> remote wipe: armed', '> local reset: off', '> key export: none'],
            targetId: 'remoteWipe',
            targetLabel: '删除远程擦除',
            targetDesc: '删除远程擦除前，必须保留本地重置和离线锁定。',
            initialFlags: { localReset: false, offlineLock: false, keyExported: false, deviceAudit: false },
            toggles: [
              { id: 'localResetToggle', flag: 'localReset', label: '本地重置', desc: '保留设备旁边的物理重置。' },
              { id: 'offlineLockToggle', flag: 'offlineLock', label: '离线锁定', desc: '设备离线时保持锁定。' },
              {
                id: 'deviceAuditToggle', flag: 'deviceAudit', label: '设备审计', desc: '记录远程命令。',
                enabled: (s) => Boolean(s.flags.localReset),
                disabledReason: '先启用本地重置。'
              }
            ],
            actions: [{ id: 'keyExportBtn', flag: 'keyExported', label: '导出加密密钥' }],
            conditions: [
              on('localResetToggle', 'localReset', '本地重置已启用'),
              on('offlineLockToggle', 'offlineLock', '离线锁定已启用'),
              on('deviceAuditToggle', 'deviceAudit', '设备审计已启用'),
              done('keyExportBtn', 'keyExported', '加密密钥已导出')
            ]
          }),
          consoleStage({
            title: '强制重启',
            brief: '删除强制重启之前，保留本地重置、诊断和恢复码。',
            tip: '恢复码必须在设备审计开启时生成。',
            toolbarHint: '本地重置、诊断、恢复码、设备审计。',
            appName: 'DeviceHub / 设备管理',
            tag: '强制重启',
            logo: 'DV',
            subtitle: 'POWER / 强制重启',
            nav: ['诊断', '恢复', '审计'],
            heroKicker: 'POWER / 强制重启',
            heroTitle: '设备可以被强制断电重启',
            heroText: '强制重启会跳过未保存状态，必须先准备恢复码。',
            count: '02 RECOVERY',
            rows: rows([['P-01', 'DESKTOP-7', 'READY', false], ['P-02', 'LAPTOP-2', 'RECOVERY', false], ['P-03', 'TABLET-1', 'NO-CODE', true]]),
            log: ['> force restart: armed', '> diagnostics: off', '> recovery code: none'],
            targetId: 'forceRestart',
            targetLabel: '删除强制重启',
            targetDesc: '强制重启删除后，本地重置和恢复码必须仍然可用。',
            initialFlags: { localReset: true, diagnostics: false, recoveryCode: false, deviceAudit: true },
            toggles: [
              { id: 'diagnosticsToggle', flag: 'diagnostics', label: '设备诊断', desc: '保留重启前的诊断信息。' },
              {
                id: 'recoveryCodeToggle', flag: 'recoveryCode', label: '恢复码', desc: '保留一次性恢复码。',
                enabled: (s) => Boolean(s.flags.deviceAudit),
                disabledReason: '先开启设备审计。'
              },
              { id: 'deviceAuditToggle2', flag: 'deviceAudit', label: '设备审计', desc: '记录重启命令。' }
            ],
            actions: [{ id: 'restartAuditBtn', flag: 'restartAudit', label: '导出重启审计' }],
            conditions: [
              on('diagnosticsToggle', 'diagnostics', '设备诊断已开启'),
              on('recoveryCodeToggle', 'recoveryCode', '恢复码已生成'),
              on('deviceAuditToggle2', 'deviceAudit', '设备审计仍开启'),
              done('restartAuditBtn', 'restartAudit', '重启审计已导出')
            ]
          }),
          consoleStage({
            title: '停用恢复模式',
            brief: '停用恢复模式之前，建立双人审批、设备审计和离线锁定。',
            tip: '这是设备章的最后一关，任何一项都不能靠删除开关来“跳过”。',
            toolbarHint: '双人审批、设备审计、离线锁定、恢复密钥。',
            appName: 'DeviceHub / 设备管理',
            tag: '恢复模式',
            logo: 'DV',
            subtitle: 'RECOVERY / 恢复模式',
            nav: ['恢复', '权限', '审计'],
            heroKicker: 'RECOVERY / 停用恢复模式',
            heroTitle: '恢复模式仍然对所有管理员开放',
            heroText: '停用之前，必须让两个人同时确认并保留离线锁定。',
            count: '01 MODE',
            rows: rows([['M-01', 'RECOVERY', 'OPEN', true], ['M-02', 'TWO-MAN', 'STANDBY', false], ['M-03', 'OFFLINE', 'LOCKED', false]]),
            log: ['> recovery mode: open', '> two-person: off', '> offline lock: off'],
            targetId: 'disableRecovery',
            targetLabel: '停用恢复模式',
            targetDesc: '恢复模式停用后，只能依赖双人审批和离线锁定。',
            initialFlags: { twoPersonDevice: false, auditDevice: true, offlineLock: true, recoveryExport: false },
            toggles: [
              {
                id: 'twoPersonDeviceToggle', flag: 'twoPersonDevice', label: '双人审批', desc: '恢复操作需要两个人确认。',
                enabled: (s) => Boolean(s.flags.auditDevice),
                disabledReason: '先开启设备审计。'
              },
              { id: 'auditDeviceToggle', flag: 'auditDevice', label: '设备审计', desc: '记录恢复模式变更。' },
              { id: 'offlineLockToggle2', flag: 'offlineLock', label: '离线锁定', desc: '保留离线设备的锁定能力。' }
            ],
            actions: [{ id: 'recoveryExportBtn', flag: 'recoveryExport', label: '导出恢复密钥' }],
            conditions: [
              on('twoPersonDeviceToggle', 'twoPersonDevice', '双人审批已启用'),
              on('auditDeviceToggle', 'auditDevice', '设备审计仍开启'),
              on('offlineLockToggle2', 'offlineLock', '离线锁定仍开启'),
              done('recoveryExportBtn', 'recoveryExport', '恢复密钥已导出')
            ]
          })
        ]
      },
      {
        title: '审批中心',
        stages: [
          consoleStage({
            title: '自动批准',
            brief: '删除自动批准之前，开启人工复核、职责分离和审计，并备份审批策略。',
            tip: '职责分离依赖审计链；审批策略备份是独立条件。',
            toolbarHint: '人工复核、职责分离、审计、策略备份。',
            appName: 'ApprovalHub / 审批中心',
            tag: '自动批准',
            logo: 'AP',
            subtitle: 'APPROVAL / 审批策略',
            nav: ['策略', '审批', '审计'],
            heroKicker: 'AUTO / 自动批准',
            heroTitle: '所有请求都会自动通过',
            heroText: '自动批准会在夜间批量执行高风险操作。',
            count: '03 RULES',
            rows: approvalRows,
            log: ['> auto approve: enabled', '> manual review: off', '> policy backup: none'],
            targetId: 'autoApprove',
            targetLabel: '删除自动批准',
            targetDesc: '自动批准删除后，人工复核和职责分离必须仍然存在。',
            initialFlags: { manualReview: false, separation: false, auditApproval: false, approvalPolicyBackup: false },
            toggles: [
              { id: 'manualReviewToggle', flag: 'manualReview', label: '人工复核', desc: '高风险请求需要人工确认。' },
              {
                id: 'separationToggle', flag: 'separation', label: '职责分离', desc: '申请人不能批准自己的请求。',
                enabled: (s) => Boolean(s.flags.auditApproval),
                disabledReason: '先开启审批审计。'
              },
              { id: 'auditApprovalToggle', flag: 'auditApproval', label: '审批审计', desc: '记录所有批准与拒绝。' }
            ],
            actions: [{ id: 'approvalBackupBtn', flag: 'approvalPolicyBackup', label: '备份审批策略' }],
            conditions: [
              on('manualReviewToggle', 'manualReview', '人工复核已启用'),
              on('separationToggle', 'separation', '职责分离已启用'),
              on('auditApprovalToggle', 'auditApproval', '审批审计已开启'),
              done('approvalBackupBtn', 'approvalPolicyBackup', '审批策略已备份')
            ]
          }),
          consoleStage({
            title: '全部拒绝',
            brief: '删除“全部拒绝”之前，确保逐条处理、经理批准和审计链路仍可用。',
            tip: '逐条处理依赖经理批准；不要为了省事删掉列表。',
            toolbarHint: '逐条处理、经理批准、审计、导出日志。',
            appName: 'ApprovalHub / 审批中心',
            tag: '全部拒绝',
            logo: 'AP',
            subtitle: 'REJECT / 批量拒绝',
            nav: ['队列', '经理', '审计'],
            heroKicker: 'REJECT / 批量拒绝',
            heroTitle: '所有请求可以被一次拒绝',
            heroText: '批量拒绝会跳过经理确认，是这次要退役的入口。',
            count: '24 QUEUED',
            rows: rows([['A-01', '财务归档', 'QUEUED', false], ['A-02', '夜间删除', 'REJECTED', true], ['A-03', '紧急回滚', 'HOLD', false]]),
            log: ['> reject all: enabled', '> per-request: off', '> manager approval: off'],
            targetId: 'rejectAll',
            targetLabel: '删除全部拒绝',
            targetDesc: '批量拒绝删除后，逐条处理和经理批准必须保留。',
            initialFlags: { perRequest: false, managerApproval: false, auditApproval: true, approvalLog: false },
            toggles: [
              { id: 'perRequestToggle', flag: 'perRequest', label: '逐条处理', desc: '每个请求单独展示。' },
              {
                id: 'managerToggle', flag: 'managerApproval', label: '经理批准', desc: '拒绝操作需要经理确认。',
                enabled: (s) => Boolean(s.flags.perRequest),
                disabledReason: '先启用逐条处理。'
              },
              { id: 'auditApprovalToggle2', flag: 'auditApproval', label: '审批审计', desc: '保留拒绝日志。' }
            ],
            actions: [{ id: 'approvalLogBtn', flag: 'approvalLog', label: '导出审批日志' }],
            conditions: [
              on('perRequestToggle', 'perRequest', '逐条处理已启用'),
              on('managerToggle', 'managerApproval', '经理批准已启用'),
              on('auditApprovalToggle2', 'auditApproval', '审批审计仍开启'),
              done('approvalLogBtn', 'approvalLog', '审批日志已导出')
            ]
          }),
          consoleStage({
            title: '绕过审批',
            brief: '删除绕过审批之前，建立双人审批、紧急批准和审计，然后轮换旧密钥。',
            tip: '这是审批章的最后一关，审计和双人审批都不能少。',
            toolbarHint: '双人审批、紧急批准、审计、密钥轮换。',
            appName: 'ApprovalHub / 审批中心',
            tag: '绕过审批',
            logo: 'AP',
            subtitle: 'BYPASS / 绕过审批',
            nav: ['权限', '密钥', '审计'],
            heroKicker: 'BYPASS / 绕过审批',
            heroTitle: '审批可以被直接跳过',
            heroText: '绕过审批是最危险的入口，删除前必须建立双人复核。',
            count: '01 BYPASS',
            rows: rows([['B-01', 'nightly.delete', 'BYPASS', true], ['B-02', 'two-man', 'STANDBY', false], ['B-03', 'emergency', 'LOCKED', false]]),
            log: ['> bypass approval: enabled', '> two-person: off', '> key rotation: never'],
            targetId: 'bypassApproval',
            targetLabel: '删除绕过审批',
            targetDesc: '绕过审批删除后，双人审批和紧急批准必须仍然可用。',
            initialFlags: { twoPersonApproval: false, emergencyApproval: false, auditApproval: true, approvalKeyRotated: false },
            toggles: [
              {
                id: 'twoPersonApprovalToggle', flag: 'twoPersonApproval', label: '双人审批', desc: '绕过批准需要两个人确认。',
                enabled: (s) => Boolean(s.flags.auditApproval),
                disabledReason: '先开启审批审计。'
              },
              { id: 'emergencyApprovalToggle', flag: 'emergencyApproval', label: '紧急批准', desc: '保留 breakglass 批准通道。' },
              { id: 'auditApprovalToggle3', flag: 'auditApproval', label: '审批审计', desc: '记录绕过请求。' }
            ],
            actions: [{ id: 'approvalKeyBtn', flag: 'approvalKeyRotated', label: '轮换审批密钥' }],
            conditions: [
              on('twoPersonApprovalToggle', 'twoPersonApproval', '双人审批已启用'),
              on('emergencyApprovalToggle', 'emergencyApproval', '紧急批准已保留'),
              on('auditApprovalToggle3', 'auditApproval', '审批审计仍开启'),
              done('approvalKeyBtn', 'approvalKeyRotated', '审批密钥已轮换')
            ]
          })
        ]
      }
    ]
  };

  window.GAME_CHAPTERS.push(chapter2);
})();
