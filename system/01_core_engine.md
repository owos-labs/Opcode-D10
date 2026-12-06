# Opcode:// D10 — 核心规则引擎

## 核心检定与速查（常驻摘要）
- **标准检定**：`1D10 + 关键属性 + 技能 + 专精 + floor(专精/2) + 修正 >= DC`（等于即成功）。
- **难度阶梯（DC）**：简单 `10`｜普通 `15`｜困难 `20`｜非常困难 `25`｜几乎不可能 `30`；承受压力 `+2`；未受训 `+5`。
- **大成功 / 大失败**：骰面 `10` = 大成功（可重骰再加或触发暴击）；骰面 `1` 且未过 DC = 大失败（触发失手/卡壳/反击）。
- **先攻（主动性）**：`1D10 + REF + WIL + 修正`；**`REF >= 8` 时改掷 `2D10`**（`REF=10` 不累加）。战斗轮 `3.3s`（炮战 `6.6s`）。
- **动作队列**：1动（默认）消耗 `3` 先攻（`0` 罚）｜2动共 `9`（`-3`）｜3动共 `18`（`-6`）｜4动共 `30`（`-9`）。
- **按需加载指令**：裁定技能专精、部位伤势/晕眩/死亡豁免、远程/压制、武器/霰弹/爆炸/近战、护甲/掩体/定位、负重、重火力/炮战或载具前，**务必先用 `read_world_entry(id=...)` 按需读取对应 `02`–`10` 系统模块**，禁止凭记忆猜测数值。

---

## 衍生属性公式（Schema v2 规范）
- **六大基础属性**：`REF`（反射）、`INT`（智力）、`WIL`（毅力）、`CHR`（魅力）、`BOD`（体质）、`LUK`（幸运）。
- **移动速度 `MOV`**：`BOD + REF`（米/冲刺轮；常规移动动作 `0.5×MOV`，全力冲刺 `1.5×MOV`）。
- **感知距离 `SENS`**：`SENS = (REF + WIL) × 2`（米）
  - 听觉 `A = SENS`｜视觉 `V = SENS × 10`｜嗅觉 `S = SENS × 0.5`（均为整数）。
- **受击点数 `HP`**：`ceil((WIL × 0.5 + BOD × 2) + 6)`（晕眩槽上限同总 `HP`）。
- **最大负重 `WGT`**：`20 + 10 × BOD`（kg，可选负重规则用）。

## 核心豁免公式速查
- **感知豁免（被动 / SLLS）**：`1D10 + WIL + perception`（专注/洞察）
- **反伏击豁免（主动侦察）**：`1D10 + INT + recon`（侦察）vs `max(15, 伏击方准备检定)`
- **反射 / 敏捷豁免**：`1D10 + REF + athletics`（运动）
- **强韧豁免**：`1D10 + BOD + fortitude`（强韧）
- **晕眩豁免**：`1D10 + WIL + fortitude` vs `10 + 当前晕眩点数`（躯干摧毁特例：固定 **DC 15**）
- **死亡豁免**：`1D10 + BOD + fortitude` vs `10 + 已受伤害`
- **幸运豁免**：`1D10 + LUK`

## 权威掷骰 `stat_or_skill` 传参规范（Schema v2）
调用 `request_player_roll` 时，后端自动解析 `stats.stats[key]`、`stats.skills.base[key]`（含 `mod` 与运行时 `status.*.mod`）及 **`stat+skill` 组合表达式**（且自动兼容旧版 v1 key 别名）：
- **属性键**：`ref`、`int`、`wil`、`chr`、`bod`、`luk`
- **推荐组合写法**：`wil+perception`、`int+recon`、`ref+marksmanship`、`ref+athletics`、`bod+fortitude`、`wil+fortitude`、`bod+brawling`
- **22 项规范技能键（v2）**：`perception`、`survival`、`knowledge`、`medical`、`composure`、`social`、`seduction`、`disguise`、`concealment`、`operate`、`library`、`recon`、`fabrication`、`marksmanship`、`athletics`、`acrobat`、`fortitude`、`martial`、`archery`、`swim`、`brawling`、`lifting`

## 可选规则开关（遵循跑团设定，默认关闭）
1. **掩体/穿甲细节开关**：默认走 `1.6` 简化加算（目标 AR + 掩体 AR，1 伤害 = 1 SSP）；若本团开启 `1.5` 战术穿甲，则先算掩体穿透与 SSP 减骰，再算目标非穿/过穿。
2. **软击杀 / 简易生命槽 / 宽容血量**：详见 `03` 健康模块。
3. **进阶负重**：详见 `07` 负重模块。
4. **重火力、炮战与载具**：仅在战场出现重武器、炮兵或载具时按需加载 `08`–`10` 模块。
