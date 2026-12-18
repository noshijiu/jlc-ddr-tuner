#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzePinSwapOpportunities,
  applyTuningPlanToSnapshot,
  auditDdrPcb,
  compareAuditReports,
  detectRecommendedDdrStandard,
  extractDdrTopologies,
  formatEcoChecklistCsv,
  formatEcoChecklistMarkdown,
  formatPinSwapMarkdown,
  generateEcoChecklist,
  generateHtmlReport,
  listDdrRuleProfiles,
  listJlcStackups,
  parsePackageDelayTable,
  planDdrTuning,
  solveJlcImpedanceWidth,
  type DdrRuleProfile,
  type DdrStandard,
  type JlcStackupId,
  type PcbSnapshot,
} from '@jlc-ddr-tuner/core';
import {
  applyTuningPlanToLivePcb,
  calibrateJlcDrcRules,
  detectEdaClient,
  EdaCliDriver,
  extractLivePcbSnapshot,
  generateLiveBenchmarkProject,
  getAllBenchmarkSpecs,
  loadSnapshotFromFile,
  saveSnapshotToFile,
  type JlcProcessTier,
} from '@jlc-ddr-tuner/bridge';

interface ParsedArgs {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] ?? 'help';
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 1; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      if (eq !== -1) {
        flags[tok.slice(2, eq)] = tok.slice(eq + 1);
      } else {
        const key = tok.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(tok);
    }
  }
  return { command, positional, flags };
}

function printHelp(): void {
  console.log(`
jlc-ddr-tuner (嘉立创EDA DDR 布线调优助手 CLI) v1.1.0

用法:
  ddr-tuner doctor
      检测本地嘉立创EDA专业版 (lceda-pro / easyeda-pro) 安装、桥接与运行模式

  ddr-tuner profiles
      列出内置 DDR3 / DDR4 / LPDDR4 / LPDDR4X / DDR5 规范规则模板

  ddr-tuner impedance [--stackup JLC06161H-3313] [--z0 50] [--zdiff 100] [--spacing 5]
      嘉立创标准 4/6/8 层叠层（7628 / 3313）单端与差分阻抗推荐线宽速算

  ddr-tuner audit <project.eprj3 | snapshot.json> [--standard auto|DDR3-1600|DDR4-2400|LPDDR4X-4266|DDR5-4800] [--rules rules.json] [--pin-delays delays.csv|json] [--session <id>] [--json out.json] [--html out.html]
      执行全维度 DDR 合规核查（飞行时间 + Vivado/CSV 芯片封装 Pin Delay、差分/字节组/CA 偏斜、Fly-by/T 型拓扑、3W/4W 串扰、跨分割与端接）

  ddr-tuner eco <project.eprj3 | snapshot.json> [--standard auto] [--pin-delays delays.csv|json] [--session <id>] [--md eco.md] [--csv eco.csv]
      生成按 P0/P1/P2 优先级排序的工程师可落地 ECO 整改清单（含坐标、精确补绕 mil/ps 与可自动修复标记）

  ddr-tuner pin-swap <project.eprj3 | snapshot.json> [--session <id>] [--md swaps.md] [--json swaps.json]
      基于 JEDEC 同字节组 DQ 合法互换规则，自动检测飞线交叉并生成消除交叉、减少换层过孔的 Pin-Swap 建议

  ddr-tuner batch-audit <directory> [--min-score 80] [--md report.md] [--json report.json]
      递归扫描目录下所有 PCB 快照（*.snapshot.json），生成团队级多板 DDR 质量门禁汇总矩阵

  ddr-tuner tune <project.eprj3 | snapshot.json> [--standard auto] [--nets DQ0,DQ1,...] [--rules rules.json] [--pin-delays delays.csv|json] [--session <id>] [--apply] [--no-sync-rules] [--html report.html] [--json out.json]
      生成无 DRC 冲突的 45° 倒角蛇形绕线方案（支持 --nets 选择性调优）；添加 --apply 事务性写回嘉立创EDA 并执行 DRC 复核与前后闭环对比

  ddr-tuner ci-check <project.eprj3 | snapshot.json> [--standard auto] [--rules rules.json] [--pin-delays delays.csv|json] [--min-score 80]
      CI/CD 质量门禁检查（通过返回退出码 0，失败返回 1）

  ddr-tuner calibrate-drc <project.eprj3> [--tier 4layer-hdi|6layer-hdi|8layer-hdi] [--session <id>]
      一键将 KiCad/Altium 导入的多层板原生 DRC 规则（过孔孔径/焊盘、线宽、安全间距）校准至嘉立创多层高密工艺，消除默认 2 层板规则误报

  ddr-tuner benchmark-gen [--out benchmarks]
      通过嘉立创EDA专业版 CLI 自动生成 3 套真实多叠层 DDR 基准测试板 (.eprj3) 与快照
`);
}

async function resolveSnapshot(
  target: string | undefined,
  sessionId: string | undefined,
): Promise<{ snapshot: PcbSnapshot; isLiveProject: boolean; projectPath?: string }> {
  if (sessionId) {
    const res = await extractLivePcbSnapshot({ sessionId });
    return { snapshot: res.snapshot, isLiveProject: true };
  }
  if (!target) {
    throw new Error('请指定工程路径 (.eprj3 / .epro)、快照路径 (.json)，或传入 --session <id>');
  }
  if (target.toLowerCase().endsWith('.json')) {
    return { snapshot: loadSnapshotFromFile(target), isLiveProject: false };
  }
  const abs = path.resolve(target);
  const res = await extractLivePcbSnapshot({ projectPath: abs, headless: true });
  return { snapshot: res.snapshot, isLiveProject: true, projectPath: abs };
}

function printAuditSummary(rep: ReturnType<typeof auditDdrPcb>): void {
  console.log(`\n══════════════════════════════════════════════════════════════`);
  console.log(` 工程: ${rep.projectName} | 标准: ${rep.standard} | 拓扑: ${rep.detectedTopology.toUpperCase()}`);
  console.log(` 综合评分: ${rep.score}/100 (${rep.status.toUpperCase()})`);
  console.log(`──────────────────────────────────────────────────────────────`);
  console.log(` DDR 网络数: ${rep.summary.totalDdrNets} | 字节组: ${rep.summary.byteLaneCount} | 差分对: ${rep.summary.diffPairCount}`);
  console.log(` 最大字节组偏斜 (DQ-DQS): ${rep.summary.worstIntraByteSkewPs} ps`);
  console.log(` 最大差分对偏斜 (P/N):    ${rep.summary.worstDiffSkewPs} ps`);
  console.log(` 最大 ADDR/CMD-CLK 偏斜:  ${rep.summary.worstAddrCmdSkewPs} ps`);
  console.log(` 最小综合时序裕量:        ${rep.summary.minTimingMarginPs} ps`);
  console.log(` 违规统计: 时序失败=${rep.summary.timingFailCount}, 跨分割=${rep.summary.referencePlaneViolationCount}, 串扰=${rep.summary.crosstalkViolationCount}, 端接/阻抗=${rep.summary.terminationFindingCount}, 原生DRC=${rep.summary.nativeDrcViolationCount}`);
  console.log(`══════════════════════════════════════════════════════════════\n`);
}

async function main(): Promise<void> {
  const { command, positional, flags } = parseArgs(process.argv.slice(2));

  if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  if (command === 'doctor') {
    const info = await detectEdaClient();
    console.log(JSON.stringify(info, null, 2));
    return;
  }

  if (command === 'profiles') {
    const profiles = listDdrRuleProfiles();
    for (const p of profiles) {
      console.log(
        `- ${p.id.padEnd(13)} | ${p.name} | Diff <= ${p.maxDiffIntraPairSkewPs}ps | Byte <= ±${p.maxIntraByteSkewPs}ps | CA <= ±${p.maxAddrCmdToClkSkewPs}ps | Z0=${p.singleEndedImpedanceOhm}Ω / Zdiff=${p.diffImpedanceOhm}Ω`,
      );
    }
    return;
  }

  if (command === 'impedance') {
    const stackupId = (typeof flags.stackup === 'string' ? flags.stackup : 'JLC06161H-3313') as JlcStackupId;
    const z0 = typeof flags.z0 === 'string' ? Number(flags.z0) : 50;
    const zdiff = typeof flags.zdiff === 'string' ? Number(flags.zdiff) : 100;
    const spacing = typeof flags.spacing === 'string' ? Number(flags.spacing) : 5.0;
    if (flags.list) {
      for (const s of listJlcStackups()) {
        console.log(`- ${s.id.padEnd(16)} | ${s.name} | 最小线宽/距 ${s.minTraceSpaceMil}mil | 过孔 ${s.minViaHolePadMm}`);
      }
      return;
    }
    const sol = solveJlcImpedanceWidth(stackupId, z0, zdiff, spacing);
    console.log(`\n══════════════════════════════════════════════════════════════`);
    console.log(` ${sol.stackup.name} (${sol.stackup.id})`);
    console.log(` 工艺能力: 最小线宽/距 ${sol.stackup.minTraceSpaceMil} mil | 最小过孔 ${sol.stackup.minViaHolePadMm}`);
    console.log(`──────────────────────────────────────────────────────────────`);
    for (const r of sol.recommendations) {
      console.log(` [${r.layerName}] (${r.structure}, 参考 ${r.referenceLayers})`);
      console.log(
        `   单端 ${z0}Ω: 推荐线宽 ${r.singleEnded.widthMil} mil (${r.singleEnded.widthMm} mm) → 实算 ${r.singleEnded.actualZ0Ohm} Ω | 延时 ${r.singleEnded.delayPsPerMil} ps/mil`,
      );
      console.log(
        `   差分 ${zdiff}Ω: 推荐线宽/间距 ${r.differential.widthMil} / ${r.differential.spacingMil} mil (${r.differential.widthMm}/${r.differential.spacingMm} mm) → 实算 ${r.differential.actualZdiffOhm} Ω`,
      );
    }
    console.log(`══════════════════════════════════════════════════════════════\n`);
    return;
  }

  if (command === 'benchmark-gen') {
    const outDir = typeof flags.out === 'string' ? flags.out : 'benchmarks';
    const driver = await EdaCliDriver.create();
    const specs = getAllBenchmarkSpecs();
    const results = [];
    for (const spec of specs) {
      console.log(`[benchmark-gen] 正在生成 ${spec.id} (${spec.standard}, ${spec.copperLayers}层)...`);
      const res = await generateLiveBenchmarkProject(spec, outDir, driver);
      console.log(`  ✓ 工程: ${res.eprj3Path}`);
      console.log(`  ✓ 快照: ${res.snapshotPath}`);
      results.push({ id: spec.id, standard: spec.standard, ...res });
    }
    console.log(JSON.stringify({ ok: true, benchmarks: results }, null, 2));
    return;
  }

  const rawStandard = typeof flags.standard === 'string' ? flags.standard : 'auto';
  const sessionId = typeof flags.session === 'string' ? flags.session : undefined;
  const profileOverrides: Partial<DdrRuleProfile> | undefined =
    typeof flags.rules === 'string'
      ? (JSON.parse(fs.readFileSync(path.resolve(flags.rules), 'utf8')) as Partial<DdrRuleProfile>)
      : undefined;
  const pinDelaysOverride: Record<string, number> | undefined =
    typeof flags['pin-delays'] === 'string'
      ? parsePackageDelayTable(fs.readFileSync(path.resolve(flags['pin-delays']), 'utf8'), {
          defaultDesignator: typeof flags['default-designator'] === 'string' ? flags['default-designator'] : undefined,
        }).delaysPs
      : undefined;
  const targetNets: string[] | undefined =
    typeof flags.nets === 'string'
      ? flags.nets
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

  const resolveStandardForSnap = (snap: PcbSnapshot): DdrStandard => {
    if (rawStandard.toLowerCase() === 'auto') {
      const det = detectRecommendedDdrStandard(snap);
      console.log(`[AUTO] 自动识别协议: ${det.standard} (${det.reason})`);
      return det.standard;
    }
    return rawStandard as DdrStandard;
  };

  const mergePinDelays = (snap: PcbSnapshot): PcbSnapshot =>
    pinDelaysOverride
      ? { ...snap, packageDelaysPs: { ...(snap.packageDelaysPs ?? {}), ...pinDelaysOverride } }
      : snap;

  if (command === 'pin-swap') {
    const resolved = await resolveSnapshot(positional[0], sessionId);
    const snapshot = mergePinDelays(resolved.snapshot);
    const topo = extractDdrTopologies(snapshot);
    const swapRep = analyzePinSwapOpportunities(snapshot, topo.netAnalyses);
    const md = formatPinSwapMarkdown(swapRep);
    console.log(md);
    if (typeof flags.md === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.md)), { recursive: true });
      fs.writeFileSync(flags.md, md, 'utf8');
      console.log(`✓ Pin-Swap Markdown 已写入: ${flags.md}`);
    }
    if (typeof flags.json === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.json)), { recursive: true });
      fs.writeFileSync(flags.json, JSON.stringify(swapRep, null, 2), 'utf8');
      console.log(`✓ Pin-Swap JSON 已写入: ${flags.json}`);
    }
    return;
  }

  if (command === 'batch-audit') {
    const rootDir = path.resolve(positional[0] ?? '.');
    const minScore = typeof flags['min-score'] === 'string' ? Number(flags['min-score']) : 80;
    const foundFiles: string[] = [];
    const walk = (dir: string) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'dist') continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full);
        else if (ent.isFile() && ent.name.endsWith('.snapshot.json')) foundFiles.push(full);
      }
    };
    walk(rootDir);
    foundFiles.sort();
    const rows: Array<{
      file: string;
      project: string;
      standard: DdrStandard;
      score: number;
      byteSkewPs: number;
      diffSkewPs: number;
      caSkewPs: number;
      drc: number;
      swaps: number;
      pass: boolean;
    }> = [];
    for (const file of foundFiles) {
      const snap = loadSnapshotFromFile(file);
      const std = rawStandard.toLowerCase() === 'auto' ? detectRecommendedDdrStandard(snap).standard : (rawStandard as DdrStandard);
      const rep = auditDdrPcb(snap, { standard: std, profileOverrides });
      const swapRep = analyzePinSwapOpportunities(snap, rep.netAnalyses);
      rows.push({
        file: path.relative(rootDir, file).replace(/\\/g, '/'),
        project: rep.projectName,
        standard: std,
        score: rep.score,
        byteSkewPs: rep.summary.worstIntraByteSkewPs,
        diffSkewPs: rep.summary.worstDiffSkewPs,
        caSkewPs: rep.summary.worstAddrCmdSkewPs,
        drc: rep.summary.nativeDrcViolationCount,
        swaps: swapRep.totalSwapsSuggested,
        pass: rep.score >= minScore && rep.summary.nativeDrcViolationCount === 0,
      });
    }
    const mdLines = [
      `# 多板 DDR 批量审计汇总 (${rows.length} 套工程)`,
      '',
      '| 工程快照 | 识别协议 | 评分 | 字节组偏斜 | 差分偏斜 | CA 偏斜 | 原生 DRC | 可优化 Pin-Swap | 状态 |',
      '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |',
      ...rows.map(
        (r) =>
          `| \`${r.file}\` | ${r.standard} | **${r.score}** | ${r.byteSkewPs} ps | ${r.diffSkewPs} ps | ${r.caSkewPs} ps | ${r.drc} | ${r.swaps} | ${r.pass ? '✅ PASS' : '⚠ CHECK'} |`,
      ),
    ];
    const md = mdLines.join('\n');
    console.log(md);
    if (typeof flags.md === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.md)), { recursive: true });
      fs.writeFileSync(flags.md, md, 'utf8');
    }
    if (typeof flags.json === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.json)), { recursive: true });
      fs.writeFileSync(flags.json, JSON.stringify({ minScore, total: rows.length, rows }, null, 2), 'utf8');
    }
    return;
  }

  if (command === 'audit' || command === 'ci-check' || command === 'eco') {
    const resolved = await resolveSnapshot(positional[0], sessionId);
    const snapshot = mergePinDelays(resolved.snapshot);
    const standard = resolveStandardForSnap(snapshot);
    const report = auditDdrPcb(snapshot, { standard, profileOverrides });
    printAuditSummary(report);

    if (command === 'eco') {
      const plan = planDdrTuning(snapshot, { standard, profileOverrides, targetNets });
      const eco = generateEcoChecklist(report, plan);
      const md = formatEcoChecklistMarkdown(eco);
      console.log(md);
      if (typeof flags.md === 'string') {
        fs.mkdirSync(path.dirname(path.resolve(flags.md)), { recursive: true });
        fs.writeFileSync(flags.md, md, 'utf8');
        console.log(`✓ ECO Markdown 已写入: ${flags.md}`);
      }
      if (typeof flags.csv === 'string') {
        fs.mkdirSync(path.dirname(path.resolve(flags.csv)), { recursive: true });
        fs.writeFileSync(flags.csv, '\uFEFF' + formatEcoChecklistCsv(eco), 'utf8');
        console.log(`✓ ECO CSV 已写入: ${flags.csv}`);
      }
      return;
    }

    if (typeof flags.json === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.json)), { recursive: true });
      fs.writeFileSync(flags.json, JSON.stringify(report, null, 2), 'utf8');
      console.log(`✓ JSON 报告已写入: ${flags.json}`);
    }
    if (typeof flags.html === 'string') {
      fs.mkdirSync(path.dirname(path.resolve(flags.html)), { recursive: true });
      const html = generateHtmlReport({ beforeSnapshot: snapshot, beforeAudit: report });
      fs.writeFileSync(flags.html, html, 'utf8');
      console.log(`✓ HTML 可视化报告已写入: ${flags.html}`);
    }

    if (command === 'ci-check') {
      const minScore = typeof flags['min-score'] === 'string' ? Number(flags['min-score']) : 80;
      if (report.score < minScore || report.summary.nativeDrcViolationCount > 0) {
        console.error(
          `[CI-FAIL] 综合评分 ${report.score} < ${minScore} 或存在原生 DRC 违规 (${report.summary.nativeDrcViolationCount})`,
        );
        process.exit(1);
      }
      console.log(`[CI-PASS] 评分 ${report.score} >= ${minScore}，DRC 违规为 0`);
    }
    return;
  }

  if (command === 'tune') {
    const apply = Boolean(flags.apply);
    const syncRules = !Boolean(flags['no-sync-rules']);
    const target = positional[0];
    const isJsonTarget = Boolean(target && target.toLowerCase().endsWith('.json'));

    let snapshot: PcbSnapshot;
    let driver: EdaCliDriver | undefined;
    let activeSessionId: string | undefined = sessionId;
    let ownedSession = false;

    if (isJsonTarget && !sessionId) {
      snapshot = loadSnapshotFromFile(target!);
    } else {
      driver = await EdaCliDriver.create();
      if (!activeSessionId) {
        if (!target) {
          throw new Error('请指定工程路径 (.eprj3 / .epro)、快照路径 (.json)，或传入 --session <id>');
        }
        const opened = await driver.openSession(path.resolve(target), true);
        activeSessionId = opened.sessionId;
        ownedSession = true;
      }
      const ext = await extractLivePcbSnapshot({ driver, sessionId: activeSessionId });
      snapshot = ext.snapshot;
    }

    try {
      snapshot = mergePinDelays(snapshot);
      const standard = resolveStandardForSnap(snapshot);
      const beforeAudit = auditDdrPcb(snapshot, { standard, profileOverrides });
      console.log('--- 优化前核查 ---');
      printAuditSummary(beforeAudit);

      const plan = planDdrTuning(snapshot, { standard, profileOverrides, targetNets });
      console.log(
        `调优方案已生成: 目标网络 ${plan.summary.totalNetsTargeted} 条 (完全对齐 ${plan.summary.fullyTunedNets}, 部分 ${plan.summary.partiallyTunedNets}, 受阻 ${plan.summary.blockedNets}), 替换直线 ${plan.summary.totalTracksReplaced} 段, 新增蛇形线段 ${plan.summary.totalSegmentsAdded} 段, 新增总长 ${plan.summary.totalAddedLengthMil} mil`,
      );

      let afterSnapshot: PcbSnapshot;
      let writebackMeta: unknown = undefined;

      if (apply && activeSessionId && driver) {
        console.log('正在以原子命令组事务性写回嘉立创EDA专业版并执行原生 DRC 复核...');
        const wb = await applyTuningPlanToLivePcb({
          plan,
          driver,
          sessionId: activeSessionId,
          syncRules,
          saveDoc: true,
          verifyDrc: true,
          reExtractAfter: true,
        });
        writebackMeta = {
          appliedTracksDeleted: wb.appliedTracksDeleted,
          appliedSegmentsCreated: wb.appliedSegmentsCreated,
          diffPairsCreated: wb.diffPairsCreated,
          equalLengthGroupsCreated: wb.equalLengthGroupsCreated,
          saved: wb.saved,
          postDrcPassed: wb.postDrcPassed,
          postDrcViolationCount: wb.postDrcViolations.length,
        };
        console.log('✓ 实时写回完成:', JSON.stringify(writebackMeta));
        afterSnapshot = wb.afterSnapshot ?? applyTuningPlanToSnapshot(snapshot, plan);
      } else {
        afterSnapshot = applyTuningPlanToSnapshot(snapshot, plan);
        if (apply && isJsonTarget && target) {
          const outSnap = target.replace(/\.json$/i, '.tuned.json');
          saveSnapshotToFile(outSnap, afterSnapshot);
          console.log(`✓ 已将调优后快照写入: ${outSnap}`);
        } else {
          console.log('(Dry-Run 仿真模式；传入 --apply 可直接写回嘉立创EDA专业版工程)');
        }
      }

      const afterAudit = auditDdrPcb(mergePinDelays(afterSnapshot), { standard, profileOverrides });
      const comparison = compareAuditReports(beforeAudit, afterAudit);

      console.log('--- 优化后闭环核查 ---');
      printAuditSummary(afterAudit);
      console.log(
        `闭环提升: 评分 ${beforeAudit.score} → ${afterAudit.score} (${comparison.scoreDelta >= 0 ? '+' : ''}${comparison.scoreDelta}), 字节组最大偏斜 ${beforeAudit.summary.worstIntraByteSkewPs} → ${afterAudit.summary.worstIntraByteSkewPs} ps, 差分对最大偏斜 ${beforeAudit.summary.worstDiffSkewPs} → ${afterAudit.summary.worstDiffSkewPs} ps, ADDR/CMD 偏斜 ${beforeAudit.summary.worstAddrCmdSkewPs} → ${afterAudit.summary.worstAddrCmdSkewPs} ps, 最小裕量 ${beforeAudit.summary.minTimingMarginPs} → ${afterAudit.summary.minTimingMarginPs} ps`,
      );

      if (typeof flags.json === 'string') {
        fs.mkdirSync(path.dirname(path.resolve(flags.json)), { recursive: true });
        fs.writeFileSync(
          flags.json,
          JSON.stringify({ plan, comparison, writeback: writebackMeta }, null, 2),
          'utf8',
        );
        console.log(`✓ 闭环对比 JSON 已写入: ${flags.json}`);
      }
      if (typeof flags.html === 'string') {
        fs.mkdirSync(path.dirname(path.resolve(flags.html)), { recursive: true });
        const html = generateHtmlReport({
          beforeSnapshot: snapshot,
          afterSnapshot,
          beforeAudit,
          afterAudit,
          tuningPlan: plan,
          comparison,
        });
        fs.writeFileSync(flags.html, html, 'utf8');
        console.log(`✓ 交互式 HTML 闭环报告已写入: ${flags.html}`);
      }
    } finally {
      if (ownedSession && driver && activeSessionId) {
        await driver.closeSession(activeSessionId).catch(() => {});
      }
    }
    return;
  }

  if (command === 'calibrate-drc') {
    const target = positional[0];
    const sessionId = typeof flags.session === 'string' ? flags.session : undefined;
    const tier = (typeof flags.tier === 'string' ? flags.tier : '6layer-hdi') as JlcProcessTier;
    const res = await calibrateJlcDrcRules({
      projectPath: target,
      sessionId,
      tier,
      headless: flags.visible ? false : true,
    });
    console.log(
      `✓ 嘉立创 ${res.tier} 工艺 DRC 规则校准完成: 原生 DRC 违规 ${res.beforeDrcCount} → ${res.afterDrcCount} (saved=${res.saved})`,
    );
    console.log('  生效下限 (mm):', JSON.stringify(res.appliedLimitsMm));
    return;
  }

  throw new Error(`未知命令: ${command}。运行 ddr-tuner --help 查看用法。`);
}

main().catch((err) => {
  console.error('[ddr-tuner ERROR]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
