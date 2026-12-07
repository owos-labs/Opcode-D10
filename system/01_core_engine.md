# Opcode://D10 [01] 核心规则引擎

## 常驻速查
- **检定**：`1D10+属性+技能+有效专精+修正>=DC`（等于成功；后文 `+专精` 均含 `+floor(专精/2)`）。
- **DC**：简单10｜普通15｜困难20｜极难25｜近乎不可能30｜承压+2｜未受训+5（仅需受训专业项）。
- **极值**：自然10=大成功（加掷1D10累加，再10直成；仅简易生命槽爆头×2伤）。自然1且未过DC=大失败。
- **先攻**：`(ref>=8?2D10:1D10)+ref+wil+修正`（高→低；`ref=10`不再加第3颗）。轮长3.3s（炮战6.6s）。
- **队列**：1动(常有)耗3先攻(0罚)｜2动共9(-3全动)｜3动共18(-6)｜4动共30(-9)。
- **按需加载**：裁定技能/伤势/战斗/武器/护甲/负重/扩展前，**必先 `read_world_entry(id)` 读 02–10**，禁估数。

---

## 基础与衍生属性
- **6 项基础属性**：`ref`(反射)、`int`(智力)、`wil`(毅力)、`chr`(魅力)、`bod`(体质)、`luk`(幸运)。
- **移动速度 `MOV`**：`bod + ref`（米/冲刺轮；免费移动动作 `0.5×MOV`，整轮冲刺 `1.0×MOV`，全力奔跑 `1.5×MOV`）。
- **感知距离 `SENS`**：`SENS = (ref + wil) × 2`（米）
  - 听觉 `A = SENS`｜视觉 `V = SENS × 10`｜**被动感知(第六感) `S = SENS × 0.5`**。
- **受击点数 `HP`**：`ceil(wil × 0.5 + bod × 2 + 6)`（晕眩计量槽上限等于总 HP）。
- **幸运资源池 `LUK`**：上限 = `luk`，章节结束恢复上限；可消耗 `1` 点 `LUK` 重掷关键检定；进行**幸运豁免**时使用**当前剩余 LUK** 加值。
- **最大负重 `WGT`**：`20 + 10 × bod`（kg，开启进阶负重时生效）。

## 豁免公式速查
- **感知豁免（被动/SLLS）**：`1D10 + wil + perception`
- **反伏击豁免（主动侦察）**：`1D10 + int + recon` vs `max(15, 伏击方准备出目)`
- **反射/敏捷豁免**：`1D10 + ref + athletics`
- **强韧豁免**：`1D10 + bod + fortitude`
- **晕眩豁免**：`1D10 + wil + fortitude` vs `10 + 当前晕眩点数`（躯干摧毁特例固定 **DC 15**）
- **死亡豁免**：`1D10 + bod + fortitude` vs `10 + 全身累计已受总伤害`
- **幸运豁免**：`1D10 + 当前剩余luk`

## 权威掷骰键名（`request_player_roll`）
`stat_or_skill` 支持单键或 `属性+技能` 组合（如 `wil+perception`、`int+recon`、`ref+marksmanship`、`ref+athletics`、`bod+fortitude`、`wil+fortitude`、`bod+brawling`）：
- **属性键**：`ref`、`int`、`wil`、`chr`、`bod`、`luk`
- **22 项技能键**：`perception`、`survival`、`knowledge`、`medical`、`composure`、`social`、`seduction`、`disguise`、`concealment`、`operate`、`library`、`recon`、`fabrication`、`marksmanship`、`athletics`、`acrobat`、`fortitude`、`martial`、`archery`、`swim`、`brawling`、`lifting`

## 默认机制与可选开关
- **默认甲弹结算**：`Pen >= 有效AR` 全额造伤（AR 不减伤）；`Pen < 有效AR` 造成 `1/4` 伤害骰 + 固定修正（最低 `1`），且不触发部位摧毁/分离。
- **默认掩体结算（1.6）**：命中受掩体遮挡部位时 `有效AR = 目标AR + 掩体AR`，每 1 点伤害扣 `1 SSP`。
- **可选开关（默认关，按团启用）**：① 1.5 过穿减骰与战术掩体分段穿甲（见 05）；② 软击杀 / 简易生命槽 / 宽容 HP（见 03）；③ 进阶负重（见 07）；④ 重火力/炮战/载具扩展（出现时读 08–10）。
