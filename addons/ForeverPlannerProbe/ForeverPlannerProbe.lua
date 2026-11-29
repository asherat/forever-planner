local SAMPLE_SIZE = 25
local LEGACY_SPELL_RANGE_FIRST = 1225400
local LEGACY_SPELL_RANGE_LAST = 1225520
local EQUIPMENT_SLOTS_LAST = 19
local CHECKED_QUEST_ID = 793

local results = { rejectedEvents = {}, loadedAt = time() }
local frame = CreateFrame("Frame")

local function packed(...)
  local values = { n = select("#", ...) }
  for index = 1, values.n do
    local value = select(index, ...)
    if type(value) == "table" or type(value) == "function" or type(value) == "userdata" then
      values[index] = type(value)
    else
      values[index] = value
    end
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

local function missing(functionName)
  return { missing = functionName }
end

local function firstOf(list, size)
  local sample = {}
  for index = 1, math.min(#list, size) do
    sample[index] = list[index]
  end
  return sample
end

local function client()
  return { build = packed(GetBuildInfo()), locale = GetLocale() }
end

local function character()
  return {
    name = UnitName("player"),
    level = UnitLevel("player"),
    class = packed(UnitClass("player")),
    race = packed(UnitRace("player")),
    faction = packed(UnitFactionGroup("player")),
    realm = GetRealmName(),
    guid = UnitGUID("player"),
    money = GetMoney()
  }
end

local function gear()
  local slots = {}
  for slot = 1, EQUIPMENT_SLOTS_LAST do
    slots[slot] = GetInventoryItemLink("player", slot) or false
  end
  return slots
end

local function talents()
  if not GetNumTalentTabs then
    return missing("GetNumTalentTabs")
  end
  local tabs = {}
  for tab = 1, GetNumTalentTabs() do
    tabs[tab] = packed(GetTalentTabInfo(tab))
  end
  return tabs
end

local function completedQuestIds()
  if C_QuestLog and C_QuestLog.GetAllCompletedQuestIDs then
    return C_QuestLog.GetAllCompletedQuestIDs(), "C_QuestLog.GetAllCompletedQuestIDs"
  end
  if GetQuestsCompleted then
    local completed = GetQuestsCompleted()
    local ids = {}
    for questId in pairs(completed) do
      ids[#ids + 1] = questId
    end
    table.sort(ids)
    return ids, "GetQuestsCompleted"
  end
  return nil, nil
end

local function completedQuests()
  local ids, source = completedQuestIds()
  if ids == nil then
    return missing("GetQuestsCompleted and C_QuestLog.GetAllCompletedQuestIDs")
  end
  local flagged = "missing"
  if C_QuestLog and C_QuestLog.IsQuestFlaggedCompleted then
    flagged = C_QuestLog.IsQuestFlaggedCompleted(CHECKED_QUEST_ID)
  end
  return { source = source, count = #ids, sample = firstOf(ids, SAMPLE_SIZE), brokenAlliancesDone = flagged }
end

local function questLog()
  if not GetNumQuestLogEntries then
    return missing("GetNumQuestLogEntries")
  end
  local entries = {}
  local count = GetNumQuestLogEntries()
  for index = 1, count do
    entries[index] = packed(GetQuestLogTitle(index))
  end
  local info = "missing"
  if C_QuestLog and C_QuestLog.GetInfo and count > 0 then
    info = packed(C_QuestLog.GetInfo(1))
  end
  return { count = count, titles = entries, firstInfo = info }
end

local function reputations()
  if not GetNumFactions then
    return missing("GetNumFactions")
  end
  local factions = {}
  for index = 1, GetNumFactions() do
    factions[index] = packed(GetFactionInfo(index))
  end
  return factions
end

local function skills()
  if not GetNumSkillLines then
    return missing("GetNumSkillLines")
  end
  local lines = {}
  for index = 1, GetNumSkillLines() do
    lines[index] = packed(GetSkillLineInfo(index))
  end
  return lines
end

local function legacySpells()
  local known = {}
  if not IsPlayerSpell then
    return missing("IsPlayerSpell")
  end
  for spellId = LEGACY_SPELL_RANGE_FIRST, LEGACY_SPELL_RANGE_LAST do
    if IsPlayerSpell(spellId) then
      known[#known + 1] = { id = spellId, name = GetSpellInfo(spellId) }
    end
  end
  return known
end

local function globalsNamed(pattern)
  local names = {}
  for name in pairs(_G) do
    if type(name) == "string" and name:find(pattern) then
      names[#names + 1] = name
    end
  end
  table.sort(names)
  return firstOf(names, 60)
end

local function availability()
  return {
    tooltipDataProcessor = TooltipDataProcessor ~= nil,
    gameTooltipItemHook = GameTooltip:HasScript("OnTooltipSetItem"),
    gameTooltipUnitHook = GameTooltip:HasScript("OnTooltipSetUnit"),
    namePlates = C_NamePlate ~= nil,
    mapCurrentZone = C_Map ~= nil and C_Map.GetBestMapForUnit ~= nil,
    questRewardLink = GetQuestItemLink ~= nil,
    questId = GetQuestID ~= nil,
    lootSlotLink = GetLootSlotLink ~= nil,
    tradeSkillInfo = GetTradeSkillInfo ~= nil,
    tradeSkillRecipeLink = GetTradeSkillRecipeLink ~= nil,
    legacyGlobals = globalsNamed("Legacy"),
    perkGlobals = globalsNamed("Perk")
  }
end

local function snapshotAtLogin()
  record("client", client)
  record("character", character)
  record("gear", gear)
  record("talents", talents)
  record("completedQuests", completedQuests)
  record("questLog", questLog)
  record("reputations", reputations)
  record("skills", skills)
  record("legacySpells", legacySpells)
  record("availability", availability)
end

local function tradeSkillWindow()
  local recipes = {}
  local name, rank, maximum = GetTradeSkillLine()
  for index = 1, GetNumTradeSkills() do
    recipes[index] = {
      info = packed(GetTradeSkillInfo(index)),
      itemLink = GetTradeSkillItemLink(index) or false,
      recipeLink = (GetTradeSkillRecipeLink and GetTradeSkillRecipeLink(index)) or false
    }
  end
  return { profession = name, rank = rank, maximum = maximum, recipes = recipes }
end

local function questOffered()
  return { questId = GetQuestID(), title = GetTitleText(), choices = GetNumQuestChoices(), rewards = GetNumQuestRewards() }
end

local function questTurnIn()
  local choices = {}
  for index = 1, GetNumQuestChoices() do
    choices[index] = GetQuestItemLink("choice", index) or false
  end
  return { questId = GetQuestID(), title = GetTitleText(), choices = choices }
end

local function lootWindow()
  local links = {}
  for slot = 1, GetNumLootItems() do
    links[slot] = GetLootSlotLink(slot) or false
  end
  return links
end

local function namePlateSeen(unit)
  return { unit = unit, guid = UnitGUID(unit), name = UnitName(unit) }
end

local function recordNamePlate(unit)
  local function namePlateCheck()
    return namePlateSeen(unit)
  end
  record("namePlate", namePlateCheck)
end

local function onEvent(_, event, ...)
  if event == "PLAYER_LOGIN" then
    ForeverPlannerProbeDB = results
    snapshotAtLogin()
    print("|cff33ff99Forever Planner probe:|r data collected. Open a profession window, talk to a quest giver, loot something, then log out or /reload so it gets saved.")
  elseif event == "TRADE_SKILL_SHOW" or event == "TRADE_SKILL_UPDATE" then
    record("tradeSkillWindow", tradeSkillWindow)
  elseif event == "QUEST_DETAIL" then
    record("questOffered", questOffered)
  elseif event == "QUEST_COMPLETE" then
    record("questTurnIn", questTurnIn)
  elseif event == "LOOT_OPENED" then
    record("lootWindow", lootWindow)
  elseif event == "NAME_PLATE_UNIT_ADDED" then
    if results.namePlate == nil then
      recordNamePlate(...)
    end
  elseif event == "PLAYER_LOGOUT" then
    record("questLogAtLogout", questLog)
    record("skillsAtLogout", skills)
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
for _, event in ipairs({ "PLAYER_LOGOUT", "PLAYER_LOGIN", "TRADE_SKILL_SHOW", "TRADE_SKILL_UPDATE", "QUEST_DETAIL", "QUEST_COMPLETE", "LOOT_OPENED", "NAME_PLATE_UNIT_ADDED" }) do
  listenTo(event)
end
