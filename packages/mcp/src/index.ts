#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  analyzePinSwapOpportunities,
  applyTuningPlanToSnapshot,
  auditDdrPcb,
  compareAuditReports,
  detectRecommendedDdrStandard,
  extractDdrTopologies,
  formatEcoChecklistMarkdown,
  formatPinSwapMarkdown,
  generateEcoChecklist,
  generateHtmlReport,
  listDdrRuleProfiles,
  parsePackageDelayTable,
  planDdrTuning,
  solveJlcImpedanceWidth,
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
  loadSnapshotFromFile,
  type JlcProcessTier,
} from '@jlc-ddr-tuner/bridge';

const standardEnum = z.enum([
  'AUTO',
  'DDR3-1333',
  'DDR3-1600',
  'DDR4-2400',
  'DDR4-3200',
  'LPDDR4-3200',
  'LPDDR4X-4266',
  'DDR5-4800',
]);

function resolveMcpStandard(standard: string, snapshot: PcbSnapshot): DdrStandard {
  if (standard === 'AUTO') {
    return detectRecommendedDdrStandard(snapshot).standard;
  }
  return standard as DdrStandard;
}

async function loadTargetSnapshot(params: {
  projectPath?: string;
  snapshotPath?: string;
  sessionId?: string;
}): Promise<{ snapshot: PcbSnapshot; isLive: boolean }> {
  if (params.snapshotPath) {
    return { snapshot: loadSnapshotFromFile(params.snapshotPath), isLive: false };
  }
  if (params.sessionId) {
    const res = await extractLivePcbSnapshot({ sessionId: params.sessionId });
    return { snapshot: res.snapshot, isLive: true };
  }
  if (params.projectPath) {
    const res = await extractLivePcbSnapshot({ projectPath: params.projectPath, headless: true });
    return { snapshot: res.snapshot, isLive: true };
  }
  throw new Error('Provide one of projectPath (.eprj3), sessionId, or snapshotPath (.json).');
}

const server = new McpServer({
  name: 'jlc-ddr-tuner',
  version: '1.2.0',
});

server.tool(
  'ddr_detect_eda',
  'Detect installed JLCEDA Pro / EasyEDA Pro CLI, bridge connection, run mode, and active sessions.',
  {},
  async () => {
    const client = await detectEdaClient();
    const driver = new EdaCliDriver(client);
    const sessions = client.connected ? await driver.listSessions().catch(() => []) : [];
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ client, sessions }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_list_profiles',
  'List built-in JEDEC DDR3/DDR4 routing constraint presets (timing skew, impedance, 3W/4W crosstalk, VTT limits).',
  {},
  async () => {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(listDdrRuleProfiles(), null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_audit_pcb',
  'Audit a JLCEDA Pro DDR PCB (.eprj3, active sessionId, or .json snapshot) for Time-of-Flight, intra-byte/diff/CA skew, Fly-by/T-branch topology, 3W/4W crosstalk, reference plane split crossings, and VTT/impedance compliance. Supports DDR3/DDR4/LPDDR4/LPDDR4X/DDR5 and AUTO standard detection.',
  {
    projectPath: z.string().optional().describe('Absolute path to .eprj3 or .epro project'),
    sessionId: z.string().optional().describe('Active JLCEDA Pro CLI session ID'),
    snapshotPath: z.string().optional().describe('Path to extracted PCB snapshot .json'),
    standard: standardEnum.default('AUTO').describe('Target DDR speed grade (or AUTO to detect from board)'),
    packageDelaysPs: z
      .record(z.number())
      .optional()
      .describe('Optional IC package pin delay overrides in ps (keyed by "U1.A1" or net name)'),
    packageDelaysCsv: z
      .string()
      .optional()
      .describe('Optional raw Vivado CSV or generic CSV/TSV package pin-delay table text'),
  },
  async ({ projectPath, sessionId, snapshotPath, standard, packageDelaysPs, packageDelaysCsv }) => {
    const { snapshot: rawSnap } = await loadTargetSnapshot({ projectPath, sessionId, snapshotPath });
    const parsedCsv = packageDelaysCsv ? parsePackageDelayTable(packageDelaysCsv).delaysPs : {};
    const mergedDelays = { ...(rawSnap.packageDelaysPs ?? {}), ...parsedCsv, ...(packageDelaysPs ?? {}) };
    const snapshot =
      Object.keys(mergedDelays).length > 0 ? { ...rawSnap, packageDelaysPs: mergedDelays } : rawSnap;
    const resolvedStd = resolveMcpStandard(standard, snapshot);
    const report = auditDdrPcb(snapshot, { standard: resolvedStd });
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(report, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_plan_tuning',
  'Generate a collision-free 45-degree chamfered serpentine tuning plan (optionally filtered to specific targetNets) and simulated before/after timing margin comparison (dry-run, does not modify the PCB).',
  {
    projectPath: z.string().optional(),
    sessionId: z.string().optional(),
    snapshotPath: z.string().optional(),
    standard: standardEnum.default('AUTO'),
    targetNets: z.array(z.string()).optional().describe('Optional whitelist of net names to tune selectively'),
  },
  async ({ projectPath, sessionId, snapshotPath, standard, targetNets }) => {
    const { snapshot } = await loadTargetSnapshot({ projectPath, sessionId, snapshotPath });
    const resolvedStd = resolveMcpStandard(standard, snapshot);
    const before = auditDdrPcb(snapshot, { standard: resolvedStd });
    const plan = planDdrTuning(snapshot, { standard: resolvedStd, targetNets });
    const simulated = applyTuningPlanToSnapshot(snapshot, plan);
    const after = auditDdrPcb(simulated, { standard: resolvedStd });
    const comparison = compareAuditReports(before, after);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              planSummary: plan.summary,
              actions: plan.actions.map((a) => ({
                net: a.net,
                reason: a.reason,
                currentDelayPs: a.currentDelayPs,
                targetDelayPs: a.targetDelayPs,
                achievedAddedDelayPs: a.achievedAddedDelayPs,
                residualErrorPs: a.residualErrorPs,
                status: a.status,
                replacementsCount: a.replacements.length,
              })),
              edaRuleSync: plan.edaRuleSync,
              comparisonSummary: {
                beforeScore: before.score,
                afterScore: after.score,
                scoreDelta: comparison.scoreDelta,
                worstIntraByteSkewBeforePs: before.summary.worstIntraByteSkewPs,
                worstIntraByteSkewAfterPs: after.summary.worstIntraByteSkewPs,
                worstDiffSkewBeforePs: before.summary.worstDiffSkewPs,
                worstDiffSkewAfterPs: after.summary.worstDiffSkewPs,
                worstAddrCmdSkewBeforePs: before.summary.worstAddrCmdSkewPs,
                worstAddrCmdSkewAfterPs: after.summary.worstAddrCmdSkewPs,
                minTimingMarginBeforePs: before.summary.minTimingMarginPs,
                minTimingMarginAfterPs: after.summary.minTimingMarginPs,
              },
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  'ddr_apply_tuning',
  'Transactionally apply collision-free serpentine meanders (optionally filtered to targetNets) and native Equal-Length/Differential-Pair rules to a live JLCEDA Pro PCB, save, run native DRC verification, and return real before/after closed-loop metrics.',
  {
    projectPath: z.string().optional(),
    sessionId: z.string().optional(),
    standard: standardEnum.default('AUTO'),
    targetNets: z.array(z.string()).optional().describe('Optional whitelist of net names to tune selectively'),
    syncRules: z.boolean().default(true).describe('Also create native Differential Pairs and Equal-Length Net Groups in JLCEDA Pro'),
  },
  async ({ projectPath, sessionId, standard, targetNets, syncRules }) => {
    if (!projectPath && !sessionId) {
      throw new Error('Either projectPath or sessionId is required for live writeback.');
    }
    const { snapshot: beforeSnap } = await loadTargetSnapshot({ projectPath, sessionId });
    const resolvedStd = resolveMcpStandard(standard, beforeSnap);
    const beforeAudit = auditDdrPcb(beforeSnap, { standard: resolvedStd });
    const plan = planDdrTuning(beforeSnap, { standard: resolvedStd, targetNets });

    const wb = await applyTuningPlanToLivePcb({
      plan,
      projectPath,
      sessionId,
      syncRules,
      saveDoc: true,
      verifyDrc: true,
      reExtractAfter: true,
    });

    const afterSnap = wb.afterSnapshot ?? applyTuningPlanToSnapshot(beforeSnap, plan);
    const afterAudit = auditDdrPcb(afterSnap, { standard: resolvedStd });
    const comparison = compareAuditReports(beforeAudit, afterAudit);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              writeback: {
                appliedTracksDeleted: wb.appliedTracksDeleted,
                appliedSegmentsCreated: wb.appliedSegmentsCreated,
                diffPairsCreated: wb.diffPairsCreated,
                equalLengthGroupsCreated: wb.equalLengthGroupsCreated,
                saved: wb.saved,
                postDrcPassed: wb.postDrcPassed,
                postDrcViolationCount: wb.postDrcViolations.length,
              },
              beforeScore: beforeAudit.score,
              afterScore: afterAudit.score,
              scoreDelta: comparison.scoreDelta,
              worstIntraByteSkewPs: [
                beforeAudit.summary.worstIntraByteSkewPs,
                afterAudit.summary.worstIntraByteSkewPs,
              ],
              worstDiffSkewPs: [
                beforeAudit.summary.worstDiffSkewPs,
                afterAudit.summary.worstDiffSkewPs,
              ],
              worstAddrCmdSkewPs: [
                beforeAudit.summary.worstAddrCmdSkewPs,
                afterAudit.summary.worstAddrCmdSkewPs,
              ],
              minTimingMarginPs: [
                beforeAudit.summary.minTimingMarginPs,
                afterAudit.summary.minTimingMarginPs,
              ],
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  'ddr_generate_report',
  'Generate a self-contained interactive HTML+SVG DDR routing audit and before/after tuning comparison report.',
  {
    projectPath: z.string().optional(),
    sessionId: z.string().optional(),
    snapshotPath: z.string().optional(),
    standard: standardEnum.default('AUTO'),
    includeSimulatedTuning: z.boolean().default(true),
    outputHtmlPath: z.string().describe('Destination path for the generated .html report'),
  },
  async ({ projectPath, sessionId, snapshotPath, standard, includeSimulatedTuning, outputHtmlPath }) => {
    const { snapshot } = await loadTargetSnapshot({ projectPath, sessionId, snapshotPath });
    const resolvedStd = resolveMcpStandard(standard, snapshot);
    const beforeAudit = auditDdrPcb(snapshot, { standard: resolvedStd });

    let html: string;
    if (includeSimulatedTuning) {
      const plan = planDdrTuning(snapshot, { standard: resolvedStd });
      const afterSnapshot = applyTuningPlanToSnapshot(snapshot, plan);
      const afterAudit = auditDdrPcb(afterSnapshot, { standard: resolvedStd });
      const comparison = compareAuditReports(beforeAudit, afterAudit);
      html = generateHtmlReport({
        beforeSnapshot: snapshot,
        afterSnapshot,
        beforeAudit,
        afterAudit,
        tuningPlan: plan,
        comparison,
      });
    } else {
      html = generateHtmlReport({ beforeSnapshot: snapshot, beforeAudit });
    }

    const absOut = path.resolve(outputHtmlPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, html, 'utf8');

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ ok: true, outputHtmlPath: absOut, bytes: Buffer.byteLength(html, 'utf8') }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_calibrate_drc',
  'Calibrate a JLCEDA Pro PCB native DRC rule configuration (via drill/outer pad, min track width, safe spacing matrix, and hole clearance) to JLCPCB 4/6/8-layer HDI manufacturing specs to eliminate coarse 2-layer import false positives.',
  {
    projectPath: z.string().optional().describe('Absolute path to .eprj3 or .epro project'),
    sessionId: z.string().optional().describe('Active JLCEDA Pro CLI session ID'),
    tier: z.enum(['4layer-hdi', '6layer-hdi', '8layer-hdi']).default('6layer-hdi').describe('Target JLCPCB multilayer HDI capability tier'),
    saveDoc: z.boolean().default(true).describe('Save PCB document after overwriting DRC rules'),
  },
  async ({ projectPath, sessionId, tier, saveDoc }) => {
    const result = await calibrateJlcDrcRules({
      projectPath,
      sessionId,
      tier: tier as JlcProcessTier,
      saveDoc,
    });
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_generate_eco',
  'Generate a prioritized (P0/P1/P2) actionable Engineering Change Order (ECO) checklist with exact coordinates, exact mil/ps length compensation targets, auto-fixable flags, and ready-to-paste Markdown.',
  {
    projectPath: z.string().optional(),
    sessionId: z.string().optional(),
    snapshotPath: z.string().optional(),
    standard: standardEnum.default('AUTO'),
  },
  async ({ projectPath, sessionId, snapshotPath, standard }) => {
    const { snapshot } = await loadTargetSnapshot({ projectPath, sessionId, snapshotPath });
    const resolvedStd = resolveMcpStandard(standard, snapshot);
    const audit = auditDdrPcb(snapshot, { standard: resolvedStd });
    const plan = planDdrTuning(snapshot, { standard: resolvedStd });
    const eco = generateEcoChecklist(audit, plan);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ eco, markdown: formatEcoChecklistMarkdown(eco) }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_calc_impedance',
  'Calculate recommended single-ended (Z0) and edge-coupled differential (Zdiff) trace widths and propagation speeds for standard JLCPCB 4/6/8-layer impedance-controlled stackups (7628 / 3313).',
  {
    stackupId: z
      .enum(['JLC04161H-7628', 'JLC04161H-3313', 'JLC06161H-3313', 'JLC08161H-3313'])
      .default('JLC06161H-3313')
      .describe('Standard JLCPCB impedance-controlled stackup ID'),
    targetZ0Ohm: z.number().default(50).describe('Target single-ended impedance in ohms (e.g. 50 for DDR3/LPDDR4X, 40 for DDR4/DDR5)'),
    targetZdiffOhm: z.number().default(100).describe('Target differential impedance in ohms (e.g. 100 or 80)'),
    preferredDiffSpacingMil: z.number().default(5.0).describe('Preferred edge-to-edge differential pair spacing in mil'),
  },
  async ({ stackupId, targetZ0Ohm, targetZdiffOhm, preferredDiffSpacingMil }) => {
    const solution = solveJlcImpedanceWidth(
      stackupId as JlcStackupId,
      targetZ0Ohm,
      targetZdiffOhm,
      preferredDiffSpacingMil,
    );
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(solution, null, 2),
        },
      ],
    };
  },
);

server.tool(
  'ddr_suggest_pin_swaps',
  'Analyze JEDEC-legal intra-byte DQ pin-swap opportunities (excluding DQS/DM/DMI) to untangle crossing flightlines, reduce layer-change vias, and shorten DDR routing.',
  {
    projectPath: z.string().optional(),
    sessionId: z.string().optional(),
    snapshotPath: z.string().optional(),
  },
  async ({ projectPath, sessionId, snapshotPath }) => {
    const { snapshot } = await loadTargetSnapshot({ projectPath, sessionId, snapshotPath });
    const topo = extractDdrTopologies(snapshot);
    const swapReport = analyzePinSwapOpportunities(snapshot, topo.netAnalyses);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ swapReport, markdown: formatPinSwapMarkdown(swapReport) }, null, 2),
        },
      ],
    };
  },
);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[ddr-tuner-mcp fatal]', err);
  process.exit(1);
});
