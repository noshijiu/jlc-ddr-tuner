# ⚡ 嘉立创EDA DDR 布线调优助手 (`jlc-ddr-tuner`)

[![CI](https://github.com/noshijiu/jlc-ddr-tuner/actions/workflows/ci.yml/badge.svg)](https://github.com/noshijiu/jlc-ddr-tuner/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![JLCEDA Pro](https://img.shields.io/badge/JLCEDA%20Pro-v4.1.70%2B%20Verified%204.1.128-0ea5e9.svg)
![Protocol](https://img.shields.io/badge/DDR-DDR3%20%2F%20DDR4%20%2F%20LPDDR4X%20%2F%20DDR5-22c55e.svg)

> **嘉立创 AI 驱动硬件开发工具生态热身赛 — 工具生态赛道参赛作品**
>
> 参赛话题：#嘉立创EDA AI生态热身赛
>
> 面向 **DDR3 / DDR4 / LPDDR4 / LPDDR4X / DDR5 高速源同步总线** 的生产级全栈布线调优工作台（`v1.2.0`）：一套零依赖物理与几何核心引擎（`@jlc-ddr-tuner/core`）同时驱动 **CLI 命令行与多板 CI 门禁**、**10 工具 AI Agent MCP Server**、**嘉立创EDA专业版 5 标签页原生工作台插件 (`.eext` v1.2.0)** 以及 **零依赖交互式 SVG+HTML v2.0 闭环报告**（支持滚轮缩放/拖拽、按层开关、ECO 整改清单与 DQ Pin-Swap 建议）。

---

## 实机闭环视觉效果（基于 `lceda-pro 4.1.128` 真实 `.eprj3` 工程）

### 1. 6 层 DDR4-2400 混层（顶层微带线 + 内层带状线）飞行时间自动补偿
![DDR4-2400 6层混层优化前后对比](docs/assets/ddr4-6layer-before-after.svg)

### 2. 4 层 DDR3-1600 Fly-by 双颗粒 SI 缺陷定位（跨分割 + 3W 串扰 + VTT）与无碰撞绕线
![DDR3-1600 Fly-by SI诊断与避障绕线](docs/assets/ddr3-flyby-si-showcase.svg)

### 3. 五套实机 `.eprj3` 基准板（DDR3–DDR5）时序偏斜收敛统计
![实测时序偏斜收敛对比](docs/assets/skew-convergence-chart.svg)

---

## 核心解决的工程痛点

DDR3 / DDR4 接口频率高、时序窗口极窄，传统人工拉蛇形线或仅按几何长度（mil/mm）等长的脚本存在四大痛点：
1. **混层速度失配 & 芯片封装延时**：外层微带线（~0.15 ps/mil）与内层带状线（~0.174 ps/mil）+ 过孔 Z 轴延时 + SoC 封装 Pin Delay 叠加后，仅做几何等长仍会导致 20–50 ps 隐藏偏斜。
2. **多维度 SI 隐患难排查**：Fly-by Write-Leveling 窗口、T 型双臂不对称、3W/4W 平行串扰、参考平面跨分割回流中断、末端 VTT 端接缺失/过远分散在多个检查环节。
3. **手工绕线易撞 DRC、返工成本高**：密集 DDR 通道内蛇形线稍有不慎便触发安全间距违规，且修改难以原子回滚。
4. **工具生态割裂**：EDA 界面操作、CI 自动化门禁与大模型 Agent 往往各自为战。

---

## 全栈交付形态与架构

| 模块 | 包名 / 产物 | 核心能力 |
| :--- | :--- | :--- |
| **物理与算法核心** | `@jlc-ddr-tuner/core` | Hammerstad-Jensen 微带线 / Cohn 偏心带状线阻抗与飞行时间模型、嘉立创 4/6/8 层（`7628/3313`）阻抗线宽反算器、Vivado/CSV 芯片封装 Pin Delay 解析、DDR3/DDR4/LPDDR4/LPDDR4X/DDR5（含双通道 `CHA/CHB` 与 DDR5 `SUBA/SUBB` 独立时钟/Write-Leveling）自动识别、5 维 SI 核查、同字节组 DQ Pin-Swap 顾问、差分局部相位补偿 + 按 `targetNets` 勾选避障蛇形求解、P0/P1/P2 ECO 引擎与交互式 HTML v2.0 报告 |
| **嘉立创EDA 桥接层** | `@jlc-ddr-tuner/bridge` | 自动检测 `lceda-pro` / `easyeda-pro` CLI，全量提取叠层/导线/圆弧/过孔/焊盘/覆铜/禁布区/DRC，`beginCommandGroup / commitCommandGroup / rollbackCommandGroup` 原子事务写回 + 覆铜重建 + 5 套基准工程生成 |
| **命令行 & CI 工具** | `@jlc-ddr-tuner/cli` (`ddr-tuner`) | `doctor`、`profiles`、`impedance`、`calibrate-drc`、`audit`、`eco`、`pin-swap`、`batch-audit`、`tune (--nets --apply)`、`ci-check`、`benchmark-gen`，支持 `--standard auto`、Vivado `.csv` `--pin-delays` 与 `--rules` 自定义覆盖 |
| **MCP Server** | `@jlc-ddr-tuner/mcp` (`ddr-tuner-mcp`) | 标准 `stdio` MCP 服务，暴露 **10 个工具**（含 `ddr_calibrate_drc`、`ddr_generate_eco`、`ddr_calc_impedance`、`ddr_suggest_pin_swaps`）供 Claude Code / Cursor / Antigravity / QwenCode 等 AI Agent 直接调用 |
| **原生 EDA 扩展插件** | [`releases/jlc-ddr-tuner.eext`](releases/jlc-ddr-tuner.eext) | 嘉立创EDA专业版 **v1.2.0 五标签页工程师工作台**：**总览 & ECO（CSV/Markdown 导出 + 坐标跳转）**、**长度/时序明细与按组勾选绕线**、**Vivado/CSV 封装延时导入**、**嘉立创 4/6/8 层阻抗速算**、**DQ Pin-Swap 顾问 & 自定义规则本地持久化** |

详细算法原理与公式见 [`docs/architecture.md`](docs/architecture.md)，演示脚本见 [`docs/demo-guide.md`](docs/demo-guide.md)。

---

## 实机闭环验证成绩（嘉立创EDA专业版 `lceda-pro 4.1.128`）

以下数据均在本地真实 **嘉立创EDA专业版 `4.1.128`** 中，对真实生成的 `.eprj3` 多层板执行「提取 → 核查 → 原子蛇形写回 + 规则同步 + 覆铜重建 → 保存 → 冷重开 `ddr-tuner ci-check` 与原生 `PCB_Drc.check` 校验」全链路实测所得：

| 基准工程 (`.eprj3`) | DDR 规范 / 叠层 / 拓扑 | 综合评分 (前→后) | 字节组最大偏斜 (DQ-DQS) | 差分对内偏斜 (P/N) | ADDR/CMD-CLK 偏斜 | 最小综合时序裕量 | 写回蛇形线段 & 规则同步 | 冷重开原生 DRC / CI 门禁 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`ddr3-flyby-dual-dram`** | DDR3-1600 · 4L · **Fly-by** | **0 → 64** (+64)* | 49.28 → 24.58 ps* | **12.32 → 0.12 ps** | **53.13 → 0.11 ps** | -29.28 → -4.58 ps* | 15段→488段 (+4006.9 mil)<br>2差分对 + 2等长组 | 缺陷演示板* |
| **`ddr4-p2p-x16-6layer`** | DDR4-2400 · 6L · **P2P 混层** | **0 → 90** (+90) | **46.08 → 0.12 ps** | **12.36 → 0.07 ps** | **41.71 → 0.02 ps** | **-31.08 → +4.93 ps** | 15段→472段 (+3219.0 mil)<br>3差分对 + 3等长组 | **0 违规 / CI-PASS** |
| **`ddr3-tbranch-dual-dram`** | DDR3-1333 · 4L · **T-Branch** | **55 → 100** (+45) | **42.35 → 0.03 ps** | **30.72 → 0.17 ps** | **22.98 → 0.10 ps** | **-65.09 → +9.83 ps** | 9段→333段 (+2704.4 mil)<br>1差分对 + 2等长组 | **0 违规 / CI-PASS** |
| **`lpddr4x-dualch-6layer`** | **LPDDR4X-4266** · 6L · **双通道** + RK3588 CSV 封装延时 | **0 → 100** (+100) | **83.30 → 1.50 ps** | **9.81 → 0.36 ps** | **59.70 → 3.06 ps** | **-78.30 → +1.64 ps** | 22段→1,146段 (+6016.9 mil)<br>2差分对 + 4等长组 (`CHA`/`CHB`) | **0 违规 / CI-PASS (100分)** |
| **`ddr5-subch-8layer`** | **DDR5-4800** · 8L · **双子通道** (`SUBA/SUBB`, `CA0..13`) | **0 → 100** (+100) | **33.02 → 0.12 ps** | **10.60 → 0.00 ps** | **33.01 → 0.01 ps** | **-28.02 → +2.00 ps** | 21段→649段 (+3499.5 mil)<br>4差分对 + 4等长组 (`SUBA`/`SUBB`) | **0 违规 / CI-PASS (100分)** |

> \* **注**：`ddr3-flyby-dual-dram` 刻意植入了 1 处 L2 GND 参考平面跨分割槽（`DDR3_A1`）、1 对紧耦合 3W 串扰通道（`DDR3_DQ6 ↔ DQ7`）以及 1 路缺失末端 VTT 端接（`DDR3_WE_N`），用以验证 SI 风险检出能力与障碍物安全避让：调优器在零碰撞约束下主动避让极窄的 `DQ7` 串扰通道，同时将其余 15 条网络全部收敛至 `< 0.15 ps`。

每个基准目录均保留：
- `project/*.eprj3`：优化前原始工程（可直接在嘉立创EDA专业版打开）
- `project-tuned/*.eprj3`：经实机事务写回后的调优工程（含 45° 倒角蛇形绕线与原生规则组）
- `report-closed-loop.html`：零依赖交互式前后对比可视化报告（内置双视图 PCB SVG 与偏斜瀑布图）
- `closed-loop.json`：完整结构化闭环审计与调优数据

---

## 真实第三方开源 DDR3/DDR4 主板实测验证（5 套跨平台开源硬件）

为检验算法在真实量产级高密 BGA 主板上的鲁棒性，我们直接从 GitHub 拉取了 **5 套不同芯片平台、叠层与协议的真实开源硬件工程**（4 套经嘉立创EDA专业版 `SYS_FileManager.importProjectByProjectFile` 直导 `.eprj3` 实机闭环，1 套 67.6 MB 数据中心级 DDR4 RDIMM 做全网名压测）：

| 开源主板来源 | 主控 / 叠层 / 图元规模 | 内存网络识别 | 实机闭环 / 压测表现 |
| :--- | :--- | :---: | :--- |
| [**`pinguz97/Zynq-SoM`**](https://github.com/pinguz97/Zynq-SoM) | Xilinx Zynq-7020 · **8 层 DDR3L**<br>7,260 走线 / 941 过孔 / 1,770 焊盘 | **49 / 49 (100%)**<br>含 24 路串联电阻 XNET | **实机写回 + 冷重开复检**：经 `calibrate-drc` 校准 8 层工艺后，写入 **640 段 45° 倒角蛇形线**（15/18 网，+1,591.2 mil）与 3 组等长组；**评分 `35 → 46`**，**原生 DRC `0 → 0`**，**0 断线**，**Diff Skew `3.50 → 0.43 ps` (-87.7%)**，**Byte Skew `18.26 → 14.66 ps`（PASS）** |
| [**`Stanlazy/7z010_ddr`**](https://github.com/Stanlazy/7z010_ddr) | Xilinx Zynq-7010 · **4 层 DDR3**<br>2,035 走线 / 164 过孔 / 628 焊盘 | **49 / 49 (100%)**<br>含 `nRAS/nCAS/nWE/nCS` | **实机写回 + 冷重开复检**：沿线多窗口滑动避障写入 **422 段蛇形线**（19 段直线，+1,278.9 mil）+ `1 差分对 / 3 等长组`；**原生 DRC `28 → 28`（+0 新增违规！）**，**0 断线**，**Diff Skew `4.20 → 2.52 ps` (-40%)**，**Byte Skew `31.86 → 25.15 ps`** |
| [**`JulianVolodia/voltastream0-kicad`**](https://github.com/JulianVolodia/voltastream0-kicad) | NXP i.MX6ULL · **4 层 DDR3**<br>5,199 走线 / 424 过孔 / 779 焊盘 | **54 / 54 (100%)**<br>含 `DRAM_SDQS/SDCLK/DATA` | **实机写回 + 冷重开复检**：校准 4 层工艺后写入 **198 段蛇形线**（15 段直线，+839.4 mil）；**间距/物理原生 DRC `1 → 1`（+0 新增间距违规）**，**0 断线**，**Diff Skew `4.71 → 1.38 ps` (-70.7%)** |
| [**`intergalaktik/ulx4m`**](https://github.com/intergalaktik/ulx4m) | Lattice ECP5 FPGA<br>8,462 走线 / 700 过孔 / 1,177 焊盘 | **39 / 39 (100%)**<br>0 误报（过滤 49 路高速时钟） | **实机直导 + `calibrate-drc` 压测**：一条命令将导入原生 DRC 从 **`6,217 → 91` (-98.5%)**，精准隔离 HDMI / PCIe / SerDes / RGMII 时钟 |
| [**`antmicro/rdimm-ddr4-tester`**](https://github.com/antmicro/rdimm-ddr4-tester) | Google/Antmicro Kintex-7 · **DDR4 RDIMM**<br>67.6 MB · 919 条网络 | **72 DQ/CB + 36 DQS + 4 CLK**<br>含 ECC / `A10\AP` / `PARITY` | 全网名压测验证 JEDEC DDR4 复用引脚（`A10\AP`、`A12\~{BC}`、`CKE1\NC`、`ODT1\NC`）、ECC 校验位 `CB0..7`（Byte Lane 8）及上下文裸 `A0..A17` 自动提升 |

通过上述 5 套真实主板实战打磨，核心引擎、桥接层、MCP 与插件已原生具备以下生产级特性：
- **跨厂商/层次化/DDR4 RDIMM 网络识别**：自动剥离 `/Sheet/` 层次前缀、归一化 KiCad 上划线 `~{RAS}` 与 DDR4 复用后缀（`\AP`/`\~{BC}`/`\NC`）、识别 `nRAS/nCS`、NXP `DRAM_SDQS*/DATA*`、Xilinx `DDR_CK_E`、ECC `CB0..7` 与上下文裸 `A0..A17`，并依 JEDEC 规范排除异步 `RESET#` 与非 DDR 高速时钟。
- **串联端接电阻 XNET 自动跨接**：自动探测 2-pin 串联阻尼电阻（如 `U2 → DDR_A0 → R53 → DDR_A0_T → U1`），合并全链路飞行时间并在不破坏网络名的前提下支持任意半段蛇形绕线。
- **精确共线碎段链融合 & 多窗口滑动避障**：将 KiCad/AD 导入的 `< 35 mil` 严格共线短碎段融合为整段直线，配合沿线多窗口滑动偏移与紧凑节距搜索，在高密 BGA 区域实现零偏移、零碰撞绕线。
- **8 层嘉立创 `JLC08161H-3313` 叠层模型 & 区域规则精准区分**：补齐 4L/6L/8L 嘉立创标准非对称叠层模型；精准区分 `EPCB_PrimitiveRegionRuleType.NO_WIRES(5)` 与 `NO_POURS(7)`/`NO_INNER_ELECTRICAL_LAYERS(8)`。
- **差分对原子抬升回滚 & BGA 引出段零误杀**：差分对单侧受阻时自动回滚抬升、退化为纯对内去偏斜，绝不恶化差分 Skew；原始 BGA 逃逸直线段免受既有间距误拒。
- **共线相邻线段无缝融合 & 按层精准覆铜重建**：写回时自动合并同网络同层同宽的共线相邻线段，彻底规避嘉立创EDA底层共线合并丢段；按板框有无智能切换全板/按层覆铜重建，确保冷重开 100% 不断线、不误伤外层铜皮。
- **三端一致的一键嘉立创多层板 DRC 工艺校准**：CLI (`ddr-tuner calibrate-drc`)、MCP (`ddr_calibrate_drc`) 与原生 `.eext` 面板同步支持一键校准 4/6/8 层 HDI 过孔/线宽/间距规则。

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

# 只读全维度合规核查（支持导入 SoC 封装 Pin Delay 与自定义约束规则）
npm run ddr-tuner -- audit <project.eprj3> \
  --standard DDR4-2400 \
  --pin-delays examples/rk3568-pin-delays.json \
  --rules examples/custom-ddr4-rules.json \
  --html report.html

# Dry-Run 仿真调优（不修改原工程）
npm run ddr-tuner -- tune <project.eprj3> --standard DDR3-1600 --html preview.html

# 事务性写回嘉立创EDA专业版 + 同步原生差分对/等长组 + 覆铜重建 + 原生 DRC 闭环校验
npm run ddr-tuner -- tune <project.eprj3> --standard DDR3-1600 --apply --html closed-loop.html

# CI/CD 质量门禁（评分达标且原生 DRC = 0 返回退出码 0）
npm run ddr-tuner -- ci-check <project.eprj3> --standard DDR3-1333 --min-score 95

# 一键将 KiCad/Altium 导入的多层板校准至嘉立创 4/6/8 层高密工艺规则（消除默认粗规则误报）
npm run ddr-tuner -- calibrate-drc <project.eprj3> --tier 8layer-hdi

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
提供的 6 个标准 MCP 工具：`ddr_detect_eda`、`ddr_list_profiles`、`ddr_audit_pcb`（支持 `packageDelaysPs`）、`ddr_plan_tuning`、`ddr_apply_tuning`、`ddr_generate_report`。

### 4. 安装嘉立创EDA专业版原生扩展 (`.eext`)
1. 直接使用已预打包的 [`releases/jlc-ddr-tuner.eext`](releases/jlc-ddr-tuner.eext)（或执行 `npm run pack:ext` 重新生成 `packages/extension/dist/jlc-ddr-tuner.eext`）；
2. 在嘉立创EDA专业版点击 **扩展 → 扩展管理器 → 导入扩展**，选择该 `.eext` 文件；
3. 打开任意 PCB 文档，点击顶部菜单 **DDR 调优助手 → 打开 DDR 布线调优面板**，即可在画布内完成扫描、网络高亮、跨分割坐标定位、一键写回与一键撤销。

---

## 目录结构

```text
jlc-ddr-tuner/
├── .github/workflows/ci.yml # GitHub Actions 自动化构建、单测、打包与离线门禁 CI
├── packages/
│   ├── core/                # 零依赖 DDR 物理建模、拓扑提取、5维核查、45°蛇形求解器与 HTML 报告
│   ├── bridge/              # 嘉立创EDA Pro CLI 桥接器、实时图元提取、命令组原子写回与基准板生成器
│   ├── cli/                 # ddr-tuner 命令行工具与 CI 门禁
│   ├── mcp/                 # AI Agent MCP Server (stdio)
│   └── extension/           # 嘉立创EDA专业版原生扩展源码与 .eext 打包脚本
├── examples/                # SoC 封装 Pin Delay 示例与自定义 DDR4 约束模板
├── releases/                # 预打包嘉立创EDA专业版扩展产物 (.eext)
├── benchmarks/              # 3 套真实多叠层 .eprj3 基准板（含优化前后工程与 HTML 闭环报告）
├── scripts/                 # 报告与 README 矢量图生成脚本
└── docs/                    # 系统架构说明、演示脚本与 SVG 可视化对比素材
```

## License
MIT © 2026 noshijiu
