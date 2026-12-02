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
  for (const event of ["PLAYER_LOGIN", "PLAYER_ENTERING_WORLD", "PLAYER_EQUIPMENT_CHANGED", "PLAYER_MONEY", "PLAYER_LEVEL_UP", "TRAIT_CONFIG_UPDATED", "SKILL_LINES_CHANGED", "TRADE_SKILL_LIST_UPDATE", "QUEST_LOG_UPDATE", "UPDATE_FACTION", "QUEST_TURNED_IN", "TRADE_SKILL_CLOSE", "BAG_UPDATE_DELAYED", "BANKFRAME_OPENED", "BANKFRAME_CLOSED", "PLAYERBANKSLOTS_CHANGED", "MAIL_SHOW", "MAIL_INBOX_UPDATE", "MAIL_CLOSED"]) {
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

function savedField(wow, path) {
  return wow.run("local saved = ForeverPlannerDB.characters[\"Testa-Hero\"]; return " + path);
}

test("a character's first save says so once in chat, and a character saved before says nothing", async () => {
  const wow = await playedCharacter();
  await wow.run("fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  assert.deepEqual(wow.printed(), ["|cff33ff99Forever Planner|r saved Testa Hero. /reload or log out, then press Refresh on the website."]);
  await wow.run("fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  assert.equal(wow.printed().length, 1);
  wow.close();
  const known = await playedCharacter("ForeverPlannerDB = { dataVersion = 1, characters = { [\"Testa-Hero\"] = {} } }");
  await known.run("fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)");
  assert.deepEqual(known.printed(), []);
  known.close();
});

test("bags are saved after the loading screen and when they change; the bank and the mailbox only while they're open", async () => {
  const wow = await playedCharacter();
  await wow.run([
    "player.containerSlots[0] = 16",
    "player.containers[0] = { [1] = { itemID = 2589, stackCount = 20 }, [3] = { itemID = 2589, stackCount = 5 } }",
    "player.containerSlots[-1] = 28",
    "player.containers[-1] = { [1] = { itemID = 2592, stackCount = 7 } }",
    "player.containerSlots[5] = 10",
    "player.containers[5] = { [2] = { itemID = 2592, stackCount = 3 } }",
    "player.inbox = { { { itemID = 4306, count = 12 } } }",
    "fireEvent(\"PLAYER_LOGIN\"); fireEvent(\"PLAYER_ENTERING_WORLD\"); advanceTime(5)"
  ].join("; "));
  assert.equal(await savedField(wow, "saved.bags[2589]"), 25);
  assert.equal(await savedField(wow, "saved.bank == nil"), true);
  await wow.run("player.containers[0][3] = nil; fireEvent(\"BAG_UPDATE_DELAYED\")");
  assert.equal(await savedField(wow, "saved.bags[2589]"), 20);
  await wow.run("fireEvent(\"BANKFRAME_OPENED\")");
  assert.equal(await savedField(wow, "saved.bank[2592]"), 10);
  await wow.run("fireEvent(\"BANKFRAME_CLOSED\"); player.containers[-1] = {}; fireEvent(\"BAG_UPDATE_DELAYED\")");
  assert.equal(await savedField(wow, "saved.bank[2592]"), 10);
  await wow.run("fireEvent(\"MAIL_INBOX_UPDATE\")");
  assert.equal(await savedField(wow, "saved.mail == nil"), true);
  await wow.run("fireEvent(\"MAIL_SHOW\"); fireEvent(\"MAIL_INBOX_UPDATE\")");
  assert.equal(await savedField(wow, "saved.mail[4306]"), 12);
  await wow.run("player.inbox = {}; fireEvent(\"MAIL_INBOX_UPDATE\")");
  assert.equal(await savedField(wow, "next(saved.mail) == nil"), true);
  wow.close();
});

const LEATHERWORKING_WINDOW = [
  "player.openProfession = { professionName = \"Lederverarbeitung\", professionID = 165, skillLevel = 170, maxSkillLevel = 225 }",
  "player.recipes = { { recipeID = 1, learned = true, skillLineAbilityID = 2149 }, { recipeID = 2, learned = false, skillLineAbilityID = 2152 } }",
  "fireEvent(\"PLAYER_LOGIN\")"
].join("; ");

test("recipes are read when a profession window opens and when it closes, not after every craft", async () => {
  const wow = await playedCharacter();
  await wow.run(LEATHERWORKING_WINDOW + "; fireEvent(\"TRADE_SKILL_LIST_UPDATE\"); fireEvent(\"TRADE_SKILL_LIST_UPDATE\"); fireEvent(\"TRADE_SKILL_LIST_UPDATE\")");
  assert.equal(await wow.run("return recipeScans"), 1);
  assert.equal(await savedField(wow, "saved.professions[1].skillLineId"), 165);
  assert.equal(await savedField(wow, "#saved.professions[1].recipeIds"), 1);
  await wow.run("player.recipes[2].learned = true; fireEvent(\"TRADE_SKILL_CLOSE\")");
  assert.equal(await wow.run("return recipeScans"), 2);
  assert.equal(await savedField(wow, "#saved.professions[1].recipeIds"), 2);
  await wow.run("fireEvent(\"TRADE_SKILL_LIST_UPDATE\")");
  assert.equal(await wow.run("return recipeScans"), 3);
  wow.close();
});

test("a game without the closing event reads the recipes on every update, as before", async () => {
  const wow = await playedCharacter("unknownEvents.TRADE_SKILL_CLOSE = true");
  await wow.run(LEATHERWORKING_WINDOW + "; fireEvent(\"TRADE_SKILL_LIST_UPDATE\"); fireEvent(\"TRADE_SKILL_LIST_UPDATE\")");
  assert.equal(await wow.run("return recipeScans"), 2);
  assert.equal(await wow.run("return ForeverPlannerDB.rejectedEvents.TRADE_SKILL_CLOSE ~= nil"), true);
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
