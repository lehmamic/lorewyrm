const abilityKeys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

function modifier(score) {
  return Math.floor((score - 10) / 2);
}

function proficiencyBonus(level) {
  return 2 + Math.floor((level - 1) / 4);
}

function requireEntry(id) {
  const entry = host.entries.get(id);
  if (!entry) {
    throw new Error(`Unknown entry ${id}`);
  }
  return entry;
}

function abilities(character) {
  const result = {};
  for (const key of abilityKeys) {
    const score = character.abilities[key];
    result[key] = { score, modifier: modifier(score) };
  }
  return result;
}

function hitPoints(character, classEntry, conModifier) {
  let total = Math.max(1, classEntry.hitDie + conModifier);
  for (let level = 2; level <= character.level; level++) {
    total += Math.max(1, classEntry.hitDie / 2 + 1 + conModifier);
  }
  return total;
}

function armorClass(character, dexModifier) {
  let armorClass = 10 + dexModifier;
  if (character.armorId) {
    const armor = requireEntry(character.armorId);
    if (armor.category === 'light') {
      armorClass = armor.baseArmorClass + dexModifier;
    } else if (armor.category === 'medium') {
      armorClass = armor.baseArmorClass + Math.min(dexModifier, 2);
    } else {
      armorClass = armor.baseArmorClass;
    }
  }
  if (character.shieldId) {
    armorClass += requireEntry(character.shieldId).armorClassBonus;
  }
  return armorClass;
}

function d20(advantage) {
  if (advantage === 'advantage') {
    return host.dice.roll('2d20kh1').total;
  }
  if (advantage === 'disadvantage') {
    return host.dice.roll('2d20kl1').total;
  }
  return host.dice.roll('1d20').total;
}

function attack(request) {
  const character = request.character;
  const natural = d20(request.advantage);
  const total =
    natural +
    modifier(character.abilities[request.ability]) +
    (request.proficient ? proficiencyBonus(character.level) : 0) +
    (request.bonus || 0);
  if (natural === 20) {
    return { kind: 'attack', total, natural, success: true, critical: true };
  }
  if (natural === 1) {
    return { kind: 'attack', total, natural, success: false, critical: true };
  }
  return { kind: 'attack', total, natural, success: total >= request.targetArmorClass, critical: false };
}

function save(request) {
  const character = request.character;
  const classEntry = requireEntry(character.classId);
  const natural = d20(request.advantage);
  const proficient = classEntry.savingThrows.includes(request.ability);
  const total =
    natural + modifier(character.abilities[request.ability]) + (proficient ? proficiencyBonus(character.level) : 0);
  return { kind: 'save', total, natural, success: total >= request.difficultyClass, critical: false };
}

definePlugin({
  deriveStats(character) {
    const classEntry = requireEntry(character.classId);
    const derived = abilities(character);
    return {
      abilities: derived,
      proficiencyBonus: proficiencyBonus(character.level),
      hitPoints: hitPoints(character, classEntry, derived.con.modifier),
      armorClass: armorClass(character, derived.dex.modifier),
    };
  },
  resolveRoll(request) {
    if (request.kind === 'attack') {
      return attack(request);
    }
    if (request.kind === 'save') {
      return save(request);
    }
    throw new Error(`Unknown roll kind ${request.kind}`);
  },
});
