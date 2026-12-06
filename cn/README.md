# Opcode:// D10

Chinese rules synced to Occurrence `lore_entries` (`title ILIKE '%Opcode%'`).

Run from repo root:

```bash
# 同步 12 篇人类可读中文规则（并设为 type = 'rule'，不触碰世界观背景 lore）
node scripts/sync-cn-to-occurrence.mjs --set-rule-type

# 幂等同步 10 篇中文 LLM 系统规则模块（type = 'system', entry_visibility = 'hidden'）
node scripts/sync-system-to-occurrence.mjs
```

- [1.1 Opcode:// D10 简述和角色](1.1%20简述和角色.md)
- [1.1.1 Opcode:// D10：负重](1.1.1%20负重.md)
- [1.2 Opcode:// D10：技能](1.2%20技能.md)
- [1.3 Opcode://D10：生命系统与健康](1.3%20生命系统与健康.md)
- [1.4 Opcode:// D10: 建卡指南 By Mira](1.4%20建卡指南%20By%20Mira.md)
- [1.5 Opcode:// D10：武器和改装](1.5%20武器和改装.md)
- [1.6 Opcode:// D10：护甲和掩体](1.6%20护甲和掩体.md)
- [1.7 Opcode:// D10：战斗轮](1.7%20战斗轮.md)
- [Opcode:// D10：扩展规则：载具战斗和进阶载具操作](extensions/扩展规则：载具战斗和进阶载具操作.md)
- [Opcode:// D10：扩展规则：重火力和火炮](extensions/扩展规则：重火力和火炮.md)
- [Opcode://D10： 扩展规则：异能](extensions/扩展规则：异能.md)
- [(WIP) 扩展规则：网络战和渗透（现代）](extensions/扩展规则：网络战和渗透（现代）.md)
