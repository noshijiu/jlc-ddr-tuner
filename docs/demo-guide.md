# 参赛演示与操作指南 (Demo Script)

## 1. 环境前置条件
- 已安装 **嘉立创EDA专业版客户端 v4.1.70+**（本工程在 `lceda-pro 4.1.128` 实测通过）
- Node.js >= 20

## 2. 推荐演示流程（3 分钟全闭环）

### 第一幕：CLI 环境自检与多维核查（30 秒）
```bash
# 1. 检测本地嘉立创EDA专业版 CLI 与 Bridge 状态
npm run ddr-tuner -- doctor

# 2. 查看内置 DDR3/DDR4 规范规则模板
npm run ddr-tuner -- profiles

# 3. 对 DDR3 Fly-by 基准板执行只读全维度核查
npm run ddr-tuner -- audit benchmarks/ddr3-flyby-dual-dram/ddr3-flyby-dual-dram.eprj3 --standard DDR3-1600
```
**展示亮点**：自动识别 4 层物理叠层微带线传播速度、Fly-by 双颗粒拓扑、DQS/CLK 差分偏斜、字节组偏斜、L2 GND 参考平面跨分割槽坐标、DQ6/DQ7 3W 串扰热点与 WE_N 缺少 VTT 端接。

### 第二幕：一键原子事务调优写回 + 原生 DRC 清零（60 秒）
```bash
npm run ddr-tuner -- tune benchmarks/ddr3-flyby-dual-dram/ddr3-flyby-dual-dram.eprj3 \
  --standard DDR3-1600 \
  --apply \
  --html benchmarks/ddr3-flyby-dual-dram/report-closed-loop.html
```
**展示亮点**：
- 通过 `beginCommandGroup` 原子写回 45° 倒角无碰撞蛇形绕线；
- 自动在嘉立创EDA设计规则中创建 `DDR_DQS0` / `DDR_CLK0` 差分对及 `DDR_BYTE_LANE_0` / `DDR_ADDR_CMD_CTRL` 等长组；
- 写回后立即调用原生 `PCB_Drc.checkDetailed()` 验证 **0 DRC 违规**；
- 在浏览器打开 `report-closed-loop.html`，切换“优化前 / 优化后 PCB SVG 视图”并展示时序偏斜瀑布图从超限红条全面收敛至绿色安全窗内。

### 第三幕：6 层 DDR4-2400 跨层飞行时间补偿 & T 型分支平衡（45 秒）
- 展示 `ddr4-p2p-x16-6layer` 报告：指出 `DDR4_DQ9`（顶层微带线）与 `DDR4_DQS1`（内层 L16 带状线 + 过孔）几何等长却存在 ~35 ps 传播延时差，工具基于真实物理叠层速度自动完成飞行时间补偿。
- 展示 `ddr3-tbranch-dual-dram` 报告：自动识别 T 型分叉拓扑并定点在较短分支臂生成蛇形绕线，使两颗颗粒到达时间误差收敛至 `< 5 ps`。

### 第四幕：嘉立创EDA 原生插件 (`.eext`) 与 AI Agent MCP 生态集成（45 秒）
1. **原生插件**：在嘉立创EDA专业版打开 `扩展 -> 扩展管理器 -> 导入扩展`，选择 `packages/extension/dist/jlc-ddr-tuner.eext`，在 PCB 界面点击顶部 `DDR 调优助手 -> 打开 DDR 布线调优面板`，演示画布高亮、跨分割坐标跳转、一键写回与一键撤销。
2. **MCP Server**：展示 `packages/mcp/dist/index.js` 在 Claude Code / Cursor / Antigravity 中的 stdio 配置，AI Agent 通过自然语言即可调用 `ddr_audit_pcb` → `ddr_plan_tuning` → `ddr_apply_tuning` → `ddr_generate_report`。
