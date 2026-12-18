# DDR 布线工程整改清单 (ECO) — LPDDR4X_4266_DualCh_6Layer_Benchmark

- **目标协议**: `LPDDR4X-4266` | **当前评分**: `0/100`
- **问题分布**: P0 阻断 `0` 项 · P1 时序 `22` 项 · P2 优化 `8` 项（其中 `22` 项可一键自动写回）

| 编号 | 级别 | 网络 | 层 | 坐标 (mil) | 补偿量 | 整改措施 | 自动写回 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ECO-P1-01 | **P1** | LPDDR4X_CHA_CLK_C | L1 | - | +46.9 mil (+7.16 ps) | 可一键自动写回：对较短线 LPDDR4X_CHA_CLK_C 自动插入 45° 倒角蛇形补偿 +46.9 mil (+7.16 ps)。 | ✅ 支持 |
| ECO-P1-02 | **P1** | LPDDR4X_CHA_DQS0_C | L1 | - | +46.9 mil (+7.16 ps) | 可一键自动写回：对较短线 LPDDR4X_CHA_DQS0_C 自动插入 45° 倒角蛇形补偿 +46.9 mil (+7.16 ps)。 | ✅ 支持 |
| ECO-P1-03 | **P1** | LPDDR4X_CHB_CLK_C | L16 | - | +47.2 mil (+8.1 ps) | 可一键自动写回：对较短线 LPDDR4X_CHB_CLK_C 自动插入 45° 倒角蛇形补偿 +47.2 mil (+8.1 ps)。 | ✅ 支持 |
| ECO-P1-04 | **P1** | LPDDR4X_CHB_DQS0_C | L16 | - | +57.2 mil (+9.81 ps) | 可一键自动写回：对较短线 LPDDR4X_CHB_DQS0_C 自动插入 45° 倒角蛇形补偿 +57.2 mil (+9.81 ps)。 | ✅ 支持 |
| ECO-P1-05 | **P1** | LPDDR4X_CHA_DQ0 | L1 | - | +333.8 mil (+50.94 ps) | 可一键自动写回：在 LPDDR4X_CHA_DQ0 上自动补绕 +333.8 mil (+50.94 ps)。 | ✅ 支持 |
| ECO-P1-06 | **P1** | LPDDR4X_CHA_DQ1 | L1 | - | +228.3 mil (+34.84 ps) | 可一键自动写回：在 LPDDR4X_CHA_DQ1 上自动补绕 +228.3 mil (+34.84 ps)。 | ✅ 支持 |
| ECO-P1-07 | **P1** | LPDDR4X_CHA_DQ2 | L1 | - | +400 mil (+61.04 ps) | 可一键自动写回：在 LPDDR4X_CHA_DQ2 上自动补绕 +400 mil (+61.04 ps)。 | ✅ 支持 |
| ECO-P1-08 | **P1** | LPDDR4X_CHA_DQ3 | L1 | - | +149 mil (+22.73 ps) | 可一键自动写回：在 LPDDR4X_CHA_DQ3 上自动补绕 +149 mil (+22.73 ps)。 | ✅ 支持 |
| ECO-P1-09 | **P1** | LPDDR4X_CHA_DMI0 | L1 | - | +274.5 mil (+41.89 ps) | 可一键自动写回：在 LPDDR4X_CHA_DMI0 上自动补绕 +274.5 mil (+41.89 ps)。 | ✅ 支持 |
| ECO-P1-10 | **P1** | LPDDR4X_CHB_DQ0 | L16 | - | +279.7 mil (+47.98 ps) | 可一键自动写回：在 LPDDR4X_CHB_DQ0 上自动补绕 +279.7 mil (+47.98 ps)。 | ✅ 支持 |
| ECO-P1-11 | **P1** | LPDDR4X_CHB_DQ1 | L1 | - | +545.9 mil (+83.3 ps) | 可一键自动写回：在 LPDDR4X_CHB_DQ1 上自动补绕 +545.9 mil (+83.3 ps)。 | ✅ 支持 |
| ECO-P1-12 | **P1** | LPDDR4X_CHB_DQ2 | L16 | - | +343 mil (+58.84 ps) | 可一键自动写回：在 LPDDR4X_CHB_DQ2 上自动补绕 +343 mil (+58.84 ps)。 | ✅ 支持 |
| ECO-P1-13 | **P1** | LPDDR4X_CHB_DQ3 | L16 | - | +224.7 mil (+38.55 ps) | 可一键自动写回：在 LPDDR4X_CHB_DQ3 上自动补绕 +224.7 mil (+38.55 ps)。 | ✅ 支持 |
| ECO-P1-14 | **P1** | LPDDR4X_CHB_DMI0 | L16 | - | +288 mil (+49.41 ps) | 可一键自动写回：在 LPDDR4X_CHB_DMI0 上自动补绕 +288 mil (+49.41 ps)。 | ✅ 支持 |
| ECO-P1-15 | **P1** | LPDDR4X_CHA_CA0 | L1 | - | +281.4 mil (+42.94 ps) | 可一键自动写回：在 LPDDR4X_CHA_CA0 上自动补绕 +281.4 mil (+42.94 ps)。 | ✅ 支持 |
| ECO-P1-16 | **P1** | LPDDR4X_CHA_CA1 | L1 | - | +373.9 mil (+57.05 ps) | 可一键自动写回：在 LPDDR4X_CHA_CA1 上自动补绕 +373.9 mil (+57.05 ps)。 | ✅ 支持 |
| ECO-P1-17 | **P1** | LPDDR4X_CHA_CA2 | L1 | - | +212.1 mil (+32.37 ps) | 可一键自动写回：在 LPDDR4X_CHA_CA2 上自动补绕 +212.1 mil (+32.37 ps)。 | ✅ 支持 |
| ECO-P1-18 | **P1** | LPDDR4X_CHA_CS0 | L1 | - | +327.7 mil (+50 ps) | 可一键自动写回：在 LPDDR4X_CHA_CS0 上自动补绕 +327.7 mil (+50 ps)。 | ✅ 支持 |
| ECO-P1-19 | **P1** | LPDDR4X_CHB_CA0 | L16 | - | +249.7 mil (+42.83 ps) | 可一键自动写回：在 LPDDR4X_CHB_CA0 上自动补绕 +249.7 mil (+42.83 ps)。 | ✅ 支持 |
| ECO-P1-20 | **P1** | LPDDR4X_CHB_CA1 | L16 | - | +348 mil (+59.7 ps) | 可一键自动写回：在 LPDDR4X_CHB_CA1 上自动补绕 +348 mil (+59.7 ps)。 | ✅ 支持 |
| ECO-P1-21 | **P1** | LPDDR4X_CHB_CA2 | L16 | - | +206.3 mil (+35.4 ps) | 可一键自动写回：在 LPDDR4X_CHB_CA2 上自动补绕 +206.3 mil (+35.4 ps)。 | ✅ 支持 |
| ECO-P1-22 | **P1** | LPDDR4X_CHB_CS0 | L16 | - | +304.6 mil (+52.26 ps) | 可一键自动写回：在 LPDDR4X_CHB_CS0 上自动补绕 +304.6 mil (+52.26 ps)。 | ✅ 支持 |
| ECO-P2-23 | **P2** | LPDDR4X_CHB_CA0 | - | - | - | 网络 LPDDR4X_CHB_CA0 在层 16 线宽 5.2 mil 估算特征阻抗为 39.79 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-24 | **P2** | LPDDR4X_CHB_CA1 | - | - | - | 网络 LPDDR4X_CHB_CA1 在层 16 线宽 5.2 mil 估算特征阻抗为 39.77 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-25 | **P2** | LPDDR4X_CHB_CA2 | - | - | - | 网络 LPDDR4X_CHB_CA2 在层 16 线宽 5.2 mil 估算特征阻抗为 39.8 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-26 | **P2** | LPDDR4X_CHB_CLK_C | - | - | - | 网络 LPDDR4X_CHB_CLK_C 在层 16 线宽 5.2 mil 估算特征阻抗为 39.62 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-27 | **P2** | LPDDR4X_CHB_CLK_T | - | - | - | 网络 LPDDR4X_CHB_CLK_T 在层 16 线宽 5.1 mil 估算特征阻抗为 39.86 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-28 | **P2** | LPDDR4X_CHB_CS0 | - | - | - | 网络 LPDDR4X_CHB_CS0 在层 16 线宽 5.2 mil 估算特征阻抗为 39.78 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-29 | **P2** | LPDDR4X_CHB_DMI0 | - | - | - | 网络 LPDDR4X_CHB_DMI0 在层 16 线宽 5.2 mil 估算特征阻抗为 39.73 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |
| ECO-P2-30 | **P2** | LPDDR4X_CHB_DQ0 | - | - | - | 网络 LPDDR4X_CHB_DQ0 在层 16 线宽 5.2 mil 估算特征阻抗为 39.74 Ω（目标 50 ±8% Ω），建议依据当前叠层微调线宽。 | 手工 |