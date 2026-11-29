local SAMPLE_SIZE = 25
local NAMES_LIMIT = 400
local TALENTS_PER_TREE_LIMIT = 60
local LEGACY_SPELL_RANGE_FIRST = 1225000
local LEGACY_SPELL_RANGE_LAST = 1226000
local EQUIPMENT_SLOTS_LAST = 19
local CHECKED_QUEST_ID = 793
local CHECKED_FACTION_ID = 76

local CHECKED_FUNCTIONS = {
  "C_QuestLog.GetNumQuestLogEntries",
  "C_QuestLog.GetInfo",
  "C_QuestLog.GetAllCompletedQuestIDs",
  "C_QuestLog.IsQuestFlaggedCompleted",
  "C_Reputation.GetNumFactions",
  "C_Reputation.GetFactionDataByIndex",
  "C_Reputation.GetFactionDataByID",
  "GetProfessions",
  "GetProfessionInfo",
  "C_TradeSkillUI.GetBaseProfessionInfo",
  "C_TradeSkillUI.GetAllRecipeIDs",
  "C_TradeSkillUI.GetRecipeInfo",
  "C_TradeSkillUI.GetRecipeSchematic",
  "C_Spell.GetSpellName",
  "IsPlayerSpell",
  "C_SpecializationInfo.GetSpecialization",
  "C_SpecializationInfo.GetSpecializationInfo",
  "C_SpecializationInfo.GetNumSpecializationsForClassID",
  "C_SpecializationInfo.GetTalentInfo",
  "C_SpecializationInfo.GetActiveSpecGroup",
  "GetTalentInfo",
  "GetTalentTabInfo",
  "C_ClassTalents.GetActiveConfigID",
  "C_Traits.GetConfigInfo",
  "TooltipDataProcessor.AddTooltipPostCall",
  "C_TooltipInfo.GetItemByID",
  "C_Item.GetItemInfo",
  "GetInventoryItemID",
  "GetQuestID",
  "GetQuestItemLink",
  "GetLootSlotLink",
  "C_NamePlate.GetNamePlateForUnit",
  "C_Map.GetBestMapForUnit",
  "GetNormalizedRealmName",
  "GetCurrentRegionName",
  "C_PvP.IsWarModeDesired",
  "C_GameRules.GetActiveGameMode",
  "GetZonePVPInfo",
  "UnitIsPVP"
}

local results = { rejectedEvents = {}, loadedAt = time(), probeVersion = "0.2.0" }
local frame = CreateFrame("Frame")

local function plain(value)
  if type(value) == "function" or type(value) == "userdata" then
    return type(value)
  end
  return value
end

local function flat(source)
  if type(source) ~= "table" then
    return plain(source)
  end
  local copy = {}
  for name, value in pairs(source) do
    if type(value) == "table" then
      copy[name] = "table"
    else
      copy[name] = plain(value)
    end
  end
  return copy
end

local function packed(...)
  local values = { n = select("#", ...) }
  for index = 1, values.n do
    values[index] = flat((select(index, ...)))
  end
  return values
end

local function record(name, check)
  local succeeded, outcome = pcall(check)
  if succeeded then
    results[name] = outcome
  else
    results[name] = { error = tostring(outcome) }
  end
end

local function firstOf(list, size)
  local sample = {}
  for index = 1, math.min(#list, size) do
    sample[index] = list[index]
  end
  return sample
end

local function resolved(path)
  local current = _G
  for part in string.gmatch(path, "[^%.]+") do
    if type(current) ~= "table" then
      return nil
    end
    current = current[part]
  end
  return current
end

local function called(path, ...)
  local target = resolved(path)
  if type(target) ~= "function" then
    return "missing"
  end
  return packed(pcall(target, ...))
end

local function keysMatching(source, pattern)
  if type(source) ~= "table" then
    return "missing"
  end
  local names = {}
  for name in pairs(source) do
    if type(name) == "string" and string.find(name, pattern) then
      names[#names + 1] = name
    end
  end
  table.sort(names)
  return firstOf(names, NAMES_LIMIT)
end

local function client()
  return { build = packed(GetBuildInfo()), locale = GetLocale() }
end

local function character()
  local firstName, surname = UnitName("player")
  return {
    name = firstName,
    surname = surname or false,
    level = UnitLevel("player"),
    class = packed(UnitClass("player")),
    race = packed(UnitRace("player")),
    sex = UnitSex("player"),
    faction = packed(UnitFactionGroup("player")),
    guid = UnitGUID("player"),
    money = GetMoney()
  }
end

local function ruleset()
  return {
    realmName = called("GetRealmName"),
    normalizedRealmName = called("GetNormalizedRealmName"),
    region = called("GetCurrentRegion"),
    regionName = called("GetCurrentRegionName"),
    warModeDesired = called("C_PvP.IsWarModeDesired"),
    warModeActive = called("C_PvP.IsWarModeActive"),
    gameMode = called("C_GameRules.GetActiveGameMode"),
    zonePvp = called("GetZonePVPInfo"),
    playerIsPvp = called("UnitIsPVP", "player"),
    foreverGlobals = keysMatching(_G, "Forever"),
    rulesetGlobals = keysMatching(_G, "[Rr]uleset"),
    realmGlobals = keysMatching(_G, "Realm"),
    gameRuleEnum = keysMatching(resolved("Enum.GameRule"), ""),
    ruleEnums = keysMatching(Enum, "[Rr]ule"),
    foreverEnums = keysMatching(Enum, "Forever")
  }
end

local function gear()
  local slots = {}
  for slot = 1, EQUIPMENT_SLOTS_LAST do
    slots[slot] = { id = GetInventoryItemID("player", slot) or false, link = GetInventoryItemLink("player", slot) or false }
  end
  return slots
end

local function specialization()
  return {
    active = called("C_SpecializationInfo.GetSpecialization"),
    activeGroup = called("C_SpecializationInfo.GetActiveSpecGroup"),
    globalActive = called("GetSpecialization"),
    globalCount = called("GetNumSpecializations"),
    globalFirst = called("GetSpecializationInfo", 1),
    classicTab = called("GetTalentTabInfo", 1),
    classicTalent = called("GetTalentInfo", 1, 1)
  }
end

local function talentsOfTree(tree)
  local ranks = {}
  local pointsSpent = 0
  local first = false
  for talentIndex = 1, TALENTS_PER_TREE_LIMIT do
    local info = C_SpecializationInfo.GetTalentInfo({ specializationIndex = tree, talentIndex = talentIndex, target = "player" })
    if info == nil then
      break
    end
    if not first then
      first = flat(info)
    end
    ranks[talentIndex] = info.rank or false
    pointsSpent = pointsSpent + (info.rank or 0)
  end
  return { pointsSpent = pointsSpent, ranks = ranks, firstTalent = first }
end

local function talentTrees()
  local _, _, classId = UnitClass("player")
  local count = C_SpecializationInfo.GetNumSpecializationsForClassID(classId)
  local trees = {}
  for tree = 1, count do
    trees[tree] = { info = packed(C_SpecializationInfo.GetSpecializationInfo(tree)), talents = talentsOfTree(tree) }
  end
  return { count = count, trees = trees }
end

local function traitConfig()
  local configId = C_ClassTalents.GetActiveConfigID()
  if not configId then
    return { configId = false }
  end
  local info = C_Traits.GetConfigInfo(configId)
  local treeIds = false
  if info and info.treeIDs then
    treeIds = firstOf(info.treeIDs, SAMPLE_SIZE)
  end
  return { configId = configId, config = flat(info), treeIds = treeIds }
end

local function completedQuests()
  local ids = C_QuestLog.GetAllCompletedQuestIDs()
  return {
    count = #ids,
    sample = firstOf(ids, SAMPLE_SIZE),
    brokenAlliancesDone = C_QuestLog.IsQuestFlaggedCompleted(CHECKED_QUEST_ID)
  }
end

local function questLog()
  local count = C_QuestLog.GetNumQuestLogEntries()
  local entries = {}
  for index = 1, count do
    entries[index] = flat(C_QuestLog.GetInfo(index))
  end
  return { count = count, entries = entries }
end

local function reputations()
  local factions = {}
  for index = 1, C_Reputation.GetNumFactions() do
    factions[index] = flat(C_Reputation.GetFactionDataByIndex(index))
  end
  return { rows = factions, orgrimmar = flat(C_Reputation.GetFactionDataByID(CHECKED_FACTION_ID)) }
end

local function professions()
  local indices = packed(GetProfessions())
  local lines = {}
  for slot = 1, indices.n do
    if indices[slot] then
      lines[slot] = packed(GetProfessionInfo(indices[slot]))
    else
      lines[slot] = false
    end
  end
  return { indices = indices, lines = lines }
end

local function legacySpells()
  local known = {}
  for spellId = LEGACY_SPELL_RANGE_FIRST, LEGACY_SPELL_RANGE_LAST do
    if IsPlayerSpell(spellId) then
      known[#known + 1] = { id = spellId, name = C_Spell.GetSpellName(spellId) or false }
    end
  end
  return known
end

local function availability()
  local present = {}
  for _, path in ipairs(CHECKED_FUNCTIONS) do
    present[path] = resolved(path) ~= nil
  end
  return present
end

local function namespaces()
  return {
    all = keysMatching(_G, "^C_"),
    specializationInfo = keysMatching(resolved("C_SpecializationInfo"), ""),
    classTalents = keysMatching(resolved("C_ClassTalents"), ""),
    traits = keysMatching(resolved("C_Traits"), ""),
    gameRules = keysMatching(resolved("C_GameRules"), ""),
    pvp = keysMatching(resolved("C_PvP"), ""),
    talentGlobals = keysMatching(_G, "Talent")
  }
end

local function tradeSkillWindow()
  local recipeIds = C_TradeSkillUI.GetAllRecipeIDs()
  local learned = {}
  local firstLearned = false
  for _, recipeId in ipairs(recipeIds) do
    local info = C_TradeSkillUI.GetRecipeInfo(recipeId)
    if info and info.learned then
      learned[#learned + 1] = tostring(recipeId) .. ":" .. tostring(info.relativeDifficulty)
      if not firstLearned then
        firstLearned = flat(info)
      end
    end
  end
  return {
    profession = flat(C_TradeSkillUI.GetBaseProfessionInfo()),
    recipeCount = #recipeIds,
    learned = learned,
    firstLearned = firstLearned,
    listLink = called("C_TradeSkillUI.GetTradeSkillListLink")
  }
end

local function questItemLinks(kind, count)
  local links = {}
  for index = 1, count do
    links[index] = GetQuestItemLink(kind, index) or false
  end
  return links
end

local function questDialog()
  return {
    questId = GetQuestID(),
    title = GetTitleText(),
    choices = questItemLinks("choice", GetNumQuestChoices()),
    rewards = questItemLinks("reward", GetNumQuestRewards())
  }
end

local function lootWindow()
  local links = {}
  for slot = 1, GetNumLootItems() do
    links[slot] = GetLootSlotLink(slot) or false
  end
  return links
end

local function recordNamePlate(unit)
  local function namePlateSeen()
    return { unit = unit, guid = UnitGUID(unit), name = UnitName(unit) }
  end
  record("namePlate", namePlateSeen)
end

local function rememberSkillMessage(message)
  results.skillMessages = results.skillMessages or {}
  if #results.skillMessages < SAMPLE_SIZE then
    results.skillMessages[#results.skillMessages + 1] = message
  end
end

local function onItemTooltip(tooltip, data)
  if results.itemTooltip ~= nil then
    return
  end
  local function itemTooltipSeen()
    return { data = flat(data), tooltip = tooltip:GetName() or false }
  end
  record("itemTooltip", itemTooltipSeen)
end

local function onUnitTooltip(tooltip, data)
  if results.unitTooltip ~= nil then
    return
  end
  local function unitTooltipSeen()
    return { data = flat(data), tooltip = tooltip:GetName() or false }
  end
  record("unitTooltip", unitTooltipSeen)
end

local function hookTooltips()
  TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, onItemTooltip)
  TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Unit, onUnitTooltip)
  return true
end

local function snapshot(suffix)
  record("gear" .. suffix, gear)
  record("talentTrees" .. suffix, talentTrees)
  record("completedQuests" .. suffix, completedQuests)
  record("questLog" .. suffix, questLog)
  record("reputations" .. suffix, reputations)
  record("professions" .. suffix, professions)
  record("legacySpells" .. suffix, legacySpells)
end

local function snapshotAtLogin()
  record("client", client)
  record("character", character)
  record("ruleset", ruleset)
  record("specialization", specialization)
  record("traitConfig", traitConfig)
  record("availability", availability)
  record("namespaces", namespaces)
  snapshot("AtLogin")
end

local function onEvent(_, event, ...)
  if event == "PLAYER_LOGIN" then
    ForeverPlannerProbeDB = results
    snapshotAtLogin()
    print("|cff33ff99Forever Planner probe 0.2.0:|r data collected. Open a profession window, talk to a quest giver, hover an item and a creature, loot something, then log out so it gets saved.")
  elseif event == "TRADE_SKILL_SHOW" or event == "TRADE_SKILL_LIST_UPDATE" then
    record("tradeSkillWindow", tradeSkillWindow)
  elseif event == "CHAT_MSG_SKILL" then
    rememberSkillMessage(...)
  elseif event == "QUEST_DETAIL" then
    record("questOffered", questDialog)
  elseif event == "QUEST_COMPLETE" then
    record("questTurnIn", questDialog)
  elseif event == "LOOT_OPENED" then
    record("lootWindow", lootWindow)
  elseif event == "NAME_PLATE_UNIT_ADDED" then
    if results.namePlate == nil then
      recordNamePlate(...)
    end
  elseif event == "PLAYER_LOGOUT" then
    snapshot("AtLogout")
    results.savedAt = time()
    ForeverPlannerProbeDB = results
  end
end

local function listenTo(event)
  local succeeded, problem = pcall(frame.RegisterEvent, frame, event)
  if not succeeded then
    results.rejectedEvents[event] = tostring(problem)
  end
end

frame:SetScript("OnEvent", onEvent)
for _, event in ipairs({ "PLAYER_LOGOUT", "PLAYER_LOGIN", "TRADE_SKILL_SHOW", "TRADE_SKILL_LIST_UPDATE", "CHAT_MSG_SKILL", "QUEST_DETAIL", "QUEST_COMPLETE", "LOOT_OPENED", "NAME_PLATE_UNIT_ADDED" }) do
  listenTo(event)
end
record("tooltipHooks", hookTooltips)
