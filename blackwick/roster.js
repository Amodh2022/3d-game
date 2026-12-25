export const FOES = [
  { name: 'Reed', line: 'Sweeps the bamboo path. Fights whoever interrupts.', weapon: 'fists', skill: 0.1, agg: 0.3, hp: 78, power: 0.72, arena: 'bamboo', look: { topknot: 1, sash: 2 } },
  { name: 'Sister Ash', line: 'Reaps snow, wheat and debts.', weapon: 'sickles', skill: 0.27, agg: 0.62, hp: 86, power: 0.8, haste: 1.02, size: 0.96, arena: 'temple', look: { hood: 1, sash: 3, bulk: 0.86, skirt: 1 } },
  { name: 'The Ferryman', line: 'Has never once been hurried.', weapon: 'staff', skill: 0.42, agg: 0.45, hp: 98, power: 0.9, size: 1.04, arena: 'harbour', look: { hat: 1, sash: 2, skirt: 1 } },
  { name: 'Captain Vane', line: 'Draws first. Apologises later.', weapon: 'sword', skill: 0.55, agg: 0.62, hp: 104, power: 0.95, arena: 'gate', look: { topknot: 1, pads: 1, cape: 1 } },
  { name: 'Old Clapper', line: 'Rang the great bell until it broke.', weapon: 'hammer', skill: 0.6, agg: 0.5, hp: 122, power: 0.78, size: 1.18, arena: 'forge', look: { horns: 1, bulk: 1.38, pads: 1, sash: 1 } },
  { name: 'The Snuffer', line: 'Every candle ends with him.', weapon: 'sword', skill: 0.78, agg: 0.8, hp: 145, power: 1.1, haste: 1.05, size: 1.1, meterGain: 1.8, arena: 'eclipse', look: { crown: 1, cape: 1, pads: 1, bulk: 1.1, skirt: 1 } },
];
export const BOONS = [
  { id: 'hp', name: 'Thicker wick', text: '+18 health', apply: s => { s.hp += 18; } },
  { id: 'power', name: 'Heavy hands', text: '+12% damage', apply: s => { s.power += 0.12; } },
  { id: 'meter', name: 'Deep shadow', text: 'Shadow strike charges 40% faster', apply: s => { s.meterGain += 0.4; } },
  { id: 'leech', name: 'Candle thief', text: 'Heal 8% of damage you deal', apply: s => { s.leech += 0.08; } },
  { id: 'haste', name: 'Light feet', text: '6% faster moves and steps', apply: s => { s.haste += 0.06; } },
  { id: 'parry', name: 'Still water', text: 'Wider parry timing', apply: s => { s.parry += 4; } },
];
