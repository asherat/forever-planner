import test from "node:test";
import assert from "node:assert/strict";
import { wowClient } from "./helpers/wow.mjs";
import { parseAddonSave } from "../web/src/addon.ts";

const COMPANION = "addons/ForeverPlanner/ForeverPlanner.lua";
const HELM_LINK = "|cnIQ2:|Hitem:100::::::::44:1484::1::1:28:5245:::::|h[Hawk Helm]|h|r";

async function playedCharacter(savedLua) {
  const wow = await wowClient();
  await wow.run([
    "player.links[1] = \"" + HELM_LINK.replace(/"/g, "\\\"") + "\"",
    "player.icons[1] = 133071",
    "player.completedQuests = { 2, 25 }",
    "player.factions = { { factionID = 76, reaction = 6, currentStanding = 11645 }, { factionID = 469, isHeader = true } }",
    "player.questLog = { { questID = 624 }, { questID = 0, isHeader = true } }",
    "player.completeQuests[624] = true"
  ].join("; "));
  if (savedLua) {
    await wow.run(savedLua);
  }
  await wow.load(COMPANION);
  return wow;
}

async function savedCharacter(wow) {
  return wow.get("ForeverPlannerDB").characters["Testa-Hero"];
}

test("the companion addon listens for every event it saves on", async () => {
  const wow = await playedCharacter();
  for (const event of ["PLAYER_LOGIN", "PLAYER_ENTERING_WORLD", "PLAYER_EQUIPMENT_CHANGED", "PLAYER_MONEY", "PLAYER_LEVEL_UP", "TRAIT_CONFIG_UPDATED", "SKILL_LINES_CHANGED", "TRADE_SKILL_LIST_UPDATE", "QUEST_LOG_UPDATE", "UPDATE_FACTION", "QUEST_TURNED_IN"]) {
    assert.equal(await wow.run("return isListening(\"" + event + "\")"), true, event);
  }
  wow.close();
});

test("a login saves the character, and five seconds after the loading screen everything else", async () => {
  const wow = await playedCharacter();
  await wow.run("fireEvent(\"PLAYER_LOGIN\")");
  let saved = await savedCharacter(wow);
  assert.equal(saved.character.name, "Testa");
  assert.equal(saved.character.guid, "Player-6942-005DF8DC");
  assert.deepEqual(saved.completedQuestIds, [2, 25]);
  assert.equal(saved.level, undefined);
  await wow.run("fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  saved = await savedCharacter(wow);
  assert.equal(saved.level, 44);
  assert.equal(saved.money, 123456);
  assert.equal(saved.gameRules.pvp, true);
  assert.equal(saved.gameRules.hardcore, false);
  assert.equal(saved.equipment.HEAD, HELM_LINK);
  assert.equal(saved.equipmentIcons.HEAD, 133071);
  assert.deepEqual(saved.reputations[76], { reaction: 6, standing: 11645 });
  assert.equal(saved.reputations[469], undefined);
  assert.deepEqual(saved.questLog, [{ questId: 624, complete: true }]);
  assert.equal(saved.talents, undefined);
  wow.close();
});

test("a read that fails or comes back empty keeps what was saved before", async () => {
  const wow = await playedCharacter("ForeverPlannerDB = { dataVersion = 1, characters = { [\"Testa-Hero\"] = { completedQuestIds = { 2, 25 }, talents = { activeGroup = 1 } } } }");
  await wow.run("player.completedQuests = {}; fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  const saved = await savedCharacter(wow);
  assert.deepEqual(saved.completedQuestIds, [2, 25]);
  assert.deepEqual(saved.talents, { activeGroup: 1 });
  wow.close();
});

test("turned-in quests, money and level ups are saved as they happen", async () => {
  const wow = await playedCharacter();
  await wow.run("fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"QUEST_TURNED_IN\", 77); fireEvent(\"QUEST_TURNED_IN\", 77)");
  await wow.run("player.money = 99; fireEvent(\"PLAYER_MONEY\"); fireEvent(\"PLAYER_LEVEL_UP\", 45)");
  const saved = await savedCharacter(wow);
  assert.deepEqual(saved.completedQuestIds, [2, 25, 77]);
  assert.equal(saved.money, 99);
  assert.equal(saved.level, 45);
  wow.close();
});

test("the planner reads what the addon saves", async () => {
  const wow = await playedCharacter();
  await wow.run("fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  const text = await wow.run("return savedVariablesText(\"ForeverPlannerDB\")");
  const characters = parseAddonSave(text);
  assert.equal(characters.length, 1);
  assert.equal(characters[0].displayName, "Testa Hero");
  assert.equal(characters[0].record.level, 44);
  assert.deepEqual(Object.values(characters[0].record.completedQuestIds), [2, 25]);
  assert.equal(characters[0].record.equipment.HEAD, HELM_LINK);
  wow.close();
});
