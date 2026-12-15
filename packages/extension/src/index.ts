/* eslint-disable @typescript-eslint/no-explicit-any */
declare const eda: any;

const PANEL_ID = 'jlc_ddr_tuner_panel_v1';

export function activate(): void {
  // Extension initialized inside JLCEDA Pro host
}

export async function openPanel(): Promise<void> {
  const opened = await eda.sys_IFrame.openIFrame(
    '/iframe/panel.html',
    520,
    760,
    PANEL_ID,
    {
      title: 'DDR 布线调优助手 (DDR3/DDR4)',
    },
  );
  if (!opened) {
    try {
      await eda.sys_IFrame.showIFrame(PANEL_ID);
    } catch {
      eda.sys_ToastMessage?.showMessage?.('DDR 调优面板已打开', 2);
    }
  }
}

export async function quickAudit(): Promise<void> {
  await openPanel();
}
