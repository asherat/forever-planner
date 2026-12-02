import type { InventoryCharacter, Supply } from "../crafting-plan.ts";
import { isRemovedName, professionOf, savedBarteringRank, selectedCharacter, state } from "../state.ts";
import type { PriceScope } from "../types.ts";
import { crafting } from "./crafting-settings.ts";

const ENCHANTING = "Enchanting";

export function scopeKey(ruleset: string, faction: string): string {
  return ruleset + "|" + faction;
}

export function availableScopes(): PriceScope[] {
  const scopes = new Map<string, PriceScope>();
  const known = state.inventory;
  if (known !== null) {
    for (const name of Object.keys(known.characters)) {
      const character = known.characters[name];
      scopes.set(scopeKey(character.ruleset, character.faction), { ruleset: character.ruleset, faction: character.faction });
    }
  }
  for (const character of state.settings.characters) {
    const snapshot = state.snapshots[character.slug];
    if (snapshot && snapshot.ruleset && snapshot.faction) {
      scopes.set(scopeKey(snapshot.ruleset, snapshot.faction), { ruleset: snapshot.ruleset, faction: snapshot.faction });
    }
  }
  return Array.from(scopes.values());
}

export function currentPriceScope(): PriceScope {
  const scopes = availableScopes();
  for (const scope of scopes) {
    if (scopeKey(scope.ruleset, scope.faction) === crafting.list.scope) {
      return scope;
    }
  }
  const character = selectedCharacter();
  if (character !== null && state.snapshots[character.slug]) {
    const snapshot = state.snapshots[character.slug];
    return { ruleset: snapshot.ruleset, faction: snapshot.faction as string };
  }
  if (scopes.length > 0) {
    return scopes[0];
  }
  return { ruleset: "", faction: "" };
}

export function ownFactionLetter(): string {
  if (currentPriceScope().faction === "Alliance") {
    return "A";
  }
  return "H";
}

export function isInScope(ruleset: string, faction: string): boolean {
  const scope = currentPriceScope();
  return ruleset === scope.ruleset && faction === scope.faction;
}

export function includedInventoryCharacters(): InventoryCharacter[] {
  const characters: InventoryCharacter[] = [];
  const known = state.inventory;
  if (known === null || !crafting.list.useInventory) {
    return characters;
  }
  for (const name of Object.keys(known.characters)) {
    const character = known.characters[name];
    if (crafting.list.excludedCharacters.indexOf(name) === -1 && !isRemovedName(name) && isInScope(character.ruleset, character.faction)) {
      characters.push(character);
    }
  }
  return characters;
}

function isEnchanterInScope(slug: string): boolean {
  const snapshot = state.snapshots[slug];
  return Boolean(snapshot) && isInScope(snapshot.ruleset, snapshot.faction as string) && professionOf(snapshot, ENCHANTING) !== null;
}

function hasEnchantingInBags(character: InventoryCharacter): boolean {
  return (character.professions || []).some(function isEnchanting(profession) {
    return profession.name === ENCHANTING;
  });
}

function hasEnchanterInScope(): boolean {
  const slugs = state.settings.characters.map(function slugOf(character) {
    return character.slug;
  });
  return slugs.some(isEnchanterInScope) || includedInventoryCharacters().some(hasEnchantingInBags);
}

export function currentSupply(): Supply {
  return { tsm: state.tsm, questie: state.questie, factionLetter: ownFactionLetter(), barteringRank: savedBarteringRank(), stock: includedInventoryCharacters(), disenchant: state.disenchant, hasEnchanter: hasEnchanterInScope() };
}
