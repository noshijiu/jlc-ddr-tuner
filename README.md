# ⚡ 嘉立创EDA DDR 布线调优助手 (`jlc-ddr-tuner`)

> **嘉立创 AI 驱动硬件开发工具生态热身赛 — 工具生态赛道参赛作品**
>
> 面向 **DDR3 / DDR4 高速源同步总线** 的全栈布线调优工具链：一套零依赖物理与几何核心引擎（`@jlc-ddr-tuner/core`）同时驱动 **CLI 命令行与 CI 门禁**、**AI Agent MCP Server**、**嘉立创EDA专业版原生扩展插件 (`.eext`)** 以及 **零依赖交互式 SVG+HTML 闭环分析报告**。

---

## 核心解决的工程痛点

DDR3 / DDR4 接口频率高、时序窗口极窄，传统人工拉蛇形线或仅按几何长度（mil/mm）等长的脚本存在四大痛点：
1. **混层速度失配**：外层微带线（~0.15 ps/mil）与内层带状线（~0.174 ps/mil）+ 过孔 Z 轴延时不同，几何等长仍会导致 20–40 ps 隐藏时序偏斜。
2. **多维度 SI 隐患难排查**：Fly-by Write-Leveling 窗口、T 型双臂不对称、3W/4W 平行串扰、参考平面跨分割回流中断、末端 VTT 端接缺失/过远分散在多个检查环节。
3. **手工绕线易撞 DRC、返工成本高**：密集 DDR 通道内蛇形线稍有不慎便触发安全间距违规，且修改难以原子回滚。
4. **工具生态割裂**：EDA 界面操作、CI 自动化门禁与大模型 Agent 往往各自为战。

---

## 全栈交付形态与架构

| 模块 | 包名 / 产物 | 核心能力 |
| :--- | :--- | :--- |
| **物理与算法核心** | `@jlc-ddr-tuner/core` | Hammerstad-Jensen 微带线 / Cohn 偏心带状线阻抗与飞行时间模型、过孔 Z 轴延时与 Stub 谐振、DDR3/DDR4 拓扑自动提取（Fly-by / T-Branch / P2P）、5 维 SI/时序核查、动态 2D 障碍物地图 + 45° 倒角自适应蛇形求解器、零依赖交互式 HTML+SVG 报告 |
| **嘉立创EDA 桥接层** | `@jlc-ddr-tuner/bridge` | 自动检测 `lceda-pro` / `easyeda-pro` CLI，全量提取叠层/导线/圆弧/过孔/焊盘/覆铜/禁布区/DRC，`beginCommandGroup / commitCommandGroup / rollbackCommandGroup` 原子事务写回与自动生成真实 `.eprj3` 基准板 |
| **命令行 & CI 工具** | `@jlc-ddr-tuner/cli` (`ddr-tuner`) | `doctor`、`profiles`、`audit`、`tune (--apply)`、`ci-check`、`benchmark-gen` |
| **MCP Server** | `@jlc-ddr-tuner/mcp` (`ddr-tuner-mcp`) | 标准 `stdio` MCP 服务，暴露 6 个工具供 Claude Code / Cursor / Antigravity / QwenCode 等 AI Agent 直接调用 |
| **原生 EDA 扩展插件** | `packages/extension/dist/jlc-ddr-tuner.eext` | 嘉立创EDA专业版内嵌侧边栏面板：一键扫描、点击网络画布高亮、点击跨分割/串扰坐标一键跳转、原子蛇形绕线写回、一键撤销与导出 HTML 报告 |

详细算法原理与公式见 [`docs/architecture.md`](docs/architecture.md)，演示脚本见 [`docs/demo-guide.md`](docs/demo-guide.md)。

---

## 实机闭环验证成绩（嘉立创EDA专业版 `lceda-pro 4.1.128`）

以下数据均在本地真实 **嘉立创EDA专业版 `4.1.128`** 中，对真实生成的 `.eprj3` 多层板执行「提取 → 核查 → 命令组原子蛇形写回 + 原生差分对/等长组同步 → 保存 → 原生 `PCB_Drc.check` 校验 → 重新提取复核」全链路实测所得：

| 基准工程 (`.eprj3`) | DDR 规范 / 叠层 / 拓扑 | 综合评分 (前→后) | 字节组最大偏斜 (DQ-DQS) | 差分对内偏斜 (P/N) | ADDR/CMD-CLK 偏斜 | 最小综合时序裕量 | 写回蛇形线段 & 规则同步 | 写回后原生 DRC |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`ddr3-flyby-dual-dram`** | DDR3-1600 · 4L · **Fly-by** | **0 → 74** (+74)* | 46.20 → 24.64 ps* | **18.48 → 0.21 ps** | **50.82 → 0.12 ps** | -26.20 → -4.64 ps* | 15段→496段 (+4076.5 mil)<br>2差分对 + 2等长组 | **0 违规 (PASS)** |
| **`ddr4-p2p-x16-6layer`** | DDR4-2400 · 6L · **P2P 混层** | **0 → 90** (+90) | **46.08 → 0.12 ps** | **12.36 → 0.07 ps** | **41.71 → 0.02 ps** | **-31.08 → +4.93 ps** | 15段→472段 (+3219.0 mil)<br>3差分对 + 3等长组 | **0 违规 (PASS)** |
| **`ddr3-tbranch-dual-dram`** | DDR3-1333 · 4L · **T-Branch** | **35 → 100** (+65) | **42.35 → 0.03 ps** | **29.18 → 0.17 ps** | **59.17 → 13.61 ps** | **-34.28 → +9.83 ps** | 10段→288段 (+2591.6 mil)<br>1差分对 + 2等长组 | **0 违规 (PASS)** |

> \* **注**：`ddr3-flyby-dual-dram` 刻意植入了 1 处 L2 GND 参考平面跨分割槽（`DDR3_A1`）、1 对紧耦合 3W 串扰通道（`DDR3_DQ6 ↔ DQ7`）以及 1 路缺失末端 VTT 端接（`DDR3_WE_N`），用以验证 SI 风险检出能力与障碍物安全避让：调优器在零碰撞约束下主动避让极窄的 `DQ7` 串扰通道（避免制造短路 DRC），同时将其余 15 条网络全部收敛至 `< 0.25 ps`，写回后原生 DRC 严格清零。

每个基准目录均保留：
- `project/*.eprj3`：优化前原始工程（可直接在嘉立创EDA专业版打开）
- `project-tuned/*.eprj3`：经实机事务写回后的调优工程（含 45° 倒角蛇形绕线与原生规则组）
- `report-closed-loop.html`：零依赖交互式前后对比可视化报告（内置双视图 PCB SVG 与偏斜瀑布图）
- `closed-loop.json`：完整结构化闭环审计与调优数据

---

## 快速开始

### 1. 安装与构建
```bash
npm install
npm run build
npm run test
npm run pack:ext
```

### 2. CLI 命令行使用
```bash
# 检测嘉立创EDA专业版客户端与桥接状态
npm run ddr-tuner -- doctor

# 查看内置 DDR3/DDR4 规范预设
npm run ddr-tuner -- profiles

# 只读全维度合规核查 + 输出交互式 HTML 报告
npm run ddr-tuner -- audit <project.eprj3> --standard DDR4-2400 --html report.html

# Dry-Run 仿真调优（不修改原工程）
npm run ddr-tuner -- tune <project.eprj3> --standard DDR3-1600 --html preview.html

# 事务性写回嘉立创EDA专业版 + 同步原生差分对/等长组 + 执行原生 DRC 闭环校验
npm run ddr-tuner -- tune <project.eprj3> --standard DDR3-1600 --apply --html closed-loop.html

# CI/CD 质量门禁（评分达标且原生 DRC = 0 返回退出码 0）
npm run ddr-tuner -- ci-check <project.eprj3> --standard DDR3-1333 --min-score 85

# 一键生成全部 3 套真实多叠层 DDR 基准测试板 (.eprj3)
npm run ddr-tuner -- benchmark-gen --out benchmarks
```

### 3. MCP Server 配置（接入 AI Agent）
在 Claude Code / Cursor / Antigravity / QwenCode 的 MCP 配置中添加：
```json
{
  "mcpServers": {
    "jlc-ddr-tuner": {
      "command": "node",
      "args": ["<repo-abs-path>/packages/mcp/dist/index.js"]
    }
  }
}
```
提供的 6 个标准 MCP 工具：
- `ddr_detect_eda`：探测嘉立创EDA客户端与活跃会话
- `ddr_list_profiles`：查询 DDR3/DDR4 规范模板
- `ddr_audit_pcb`：执行 5 维 DDR 时序与 SI 核查
- `ddr_plan_tuning`：非破坏式蛇形绕线方案与仿真对比
- `ddr_apply_tuning`：原子事务写回 + 原生 DRC 闭环验证
- `ddr_generate_report`：生成交互式 HTML+SVG 闭环报告

### 4. 安装嘉立创EDA专业版原生扩展 (`.eext`)
1. 直接使用已预打包的 [`releases/jlc-ddr-tuner.eext`](releases/jlc-ddr-tuner.eext)（或执行 `npm run pack:ext` 重新生成 `packages/extension/dist/jlc-ddr-tuner.eext`）；
2. 在嘉立创EDA专业版点击 **扩展 → 扩展管理器 → 导入扩展**，选择该 `.eext` 文件；
3. 打开任意 PCB 文档，点击顶部菜单 **DDR 调优助手 → 打开 DDR 布线调优面板**，即可在画布内完成扫描、网络高亮、跨分割坐标定位、一键写回与一键撤销。

---

## 目录结构

```text
jlc-ddr-tuner/
├── packages/
│   ├── core/          # 零依赖 DDR 物理建模、拓扑提取、5维核查、45°蛇形求解器与 HTML 报告
│   ├── bridge/        # 嘉立创EDA Pro CLI 桥接器、实时图元提取、命令组原子写回与基准板生成器
│   ├── cli/           # ddr-tuner 命令行工具与 CI 门禁
│   ├── mcp/           # AI Agent MCP Server (stdio)
│   └── extension/     # 嘉立创EDA专业版原生扩展源码、打包脚本与 .eext 产物
├── benchmarks/        # 3 套真实多叠层 .eprj3 基准板（含优化前后工程与 HTML 闭环报告）
└── docs/              # 系统架构说明与参赛演示脚本
```

## License
MIT
