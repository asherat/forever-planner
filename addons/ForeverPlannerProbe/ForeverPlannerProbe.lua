local PROBE_VERSION = "0.3.0"
local SAMPLE_SIZE = 25
local EVENTS_LIMIT = 40
local DELAY_SECONDS = 5
local LEGACY_TREE_ID = 1188
local CHECKED_QUEST_ID = 793
local CHECKED_SKILL_LINES = { 129, 164, 165, 171, 182, 185, 186, 197, 202, 333, 356, 393 }
local CHECKED_GAME_RULES = {
  "PvPRuleset",
  "HardcoreRuleset",
  "RPRuleset",
  "SelfFoundAllowed",
  "RequirePvPFlagForPvPKillCredit",
  "UnflaggedPlayersCanAttackPvPFlaggedPlayers"
}
local LISTENED_EVENTS = {
  "PLAYER_LOGIN",
  "PLAYER_ENTERING_WORLD",
  "PLAYER_LOGOUT",
  "SKILL_LINES_CHANGED",
  "TRADE_SKILL_SHOW",
  "TRADE_SKILL_LIST_UPDATE",
  "CHAT_MSG_SKILL",
  "QUEST_GREETING",
  "GOSSIP_SHOW",
  "QUEST_DETAIL",
  "QUEST_PROGRESS",
  "QUEST_COMPLETE",
  "QUEST_ACCEPTED",
  "QUEST_TURNED_IN"
}

local results = { probeVersion = PROBE_VERSION, rejectedEvents = {}, loadedAt = time() }
local frame = CreateFrame("Frame")
local delayedSnapshotScheduled = false
local skillChangeRecorded = false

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

local function flatList(list)
  if type(list) ~= "table" then
    return plain(list)
  end
  local copy = {}
  for index, value in ipairs(list) do
    copy[index] = flat(value)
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

local function enumValues(enumName)
  local source = resolved("Enum." .. enumName)
  if type(source) ~= "table" then
    return "missing"
  end
  local values = {}
  for name, value in pairs(source) do
    values[tostring(name)] = plain(value)
  end
  return values
end

local function attachToSavedVariables()
  if type(ForeverPlannerProbeDB) ~= "table" or ForeverPlannerProbeDB.probeVersion ~= PROBE_VERSION then
    ForeverPlannerProbeDB = { probeVersion = PROBE_VERSION, characters = {} }
  end
  local firstName, surname = UnitName("player")
  ForeverPlannerProbeDB.characters[tostring(firstName) .. " " .. tostring(surname)] = results
end

local function client()
  return { build = packed(GetBuildInfo()), locale = GetLocale() }
end

local function character()
  local firstName, surname = UnitName("player")
  return {
    name = firstName,
    surname = surname or false,
    fullName = called("GetUnitName", "player"),
    level = UnitLevel("player"),
    class = packed(UnitClass("player")),
    guid = UnitGUID("player")
  }
end

local function gameRules()
  local rules = {}
  for _, ruleName in ipairs(CHECKED_GAME_RULES) do
    local rule = Enum.GameRule[ruleName]
    rules[ruleName] = {
      id = rule or false,
      active = called("C_GameRules.IsGameRuleActive", rule),
      value = called("C_GameRules.GetGameRuleAsFloat", rule)
    }
  end
  return rules
end

local function ruleset()
  return {
    realmName = called("GetRealmName"),
    realmId = called("GetRealmID"),
    nativeRealmId = called("GetNativeRealmID"),
    experiencePreset = called("C_GameRules.GetForeverExperiencePreset"),
    experiencePresets = enumValues("ForeverExperiencePreset"),
    gameMode = called("C_GameRules.GetActiveGameMode"),
    isStandard = called("C_GameRules.IsStandard"),
    isHardcore = called("C_GameRules.IsHardcoreActive"),
    selfFoundAllowed = called("C_GameRules.IsSelfFoundAllowed"),
    rules = gameRules()
  }
end

local function chosenEntryId(node)
  if node.activeEntry and node.activeEntry.entryID then
    return node.activeEntry.entryID
  end
  if node.entryIDs and node.entryIDs[1] then
    return node.entryIDs[1]
  end
  return nil
end

local function entrySpell(configId, entryId)
  local entry = C_Traits.GetEntryInfo(configId, entryId)
  if not entry or not entry.definitionID then
    return { entryId = entryId, entry = flat(entry) }
  end
  local definition = C_Traits.GetDefinitionInfo(entry.definitionID)
  local spellId = false
  local spellName = false
  local overrideName = false
  if definition and definition.spellID then
    spellId = definition.spellID
    spellName = C_Spell.GetSpellName(definition.spellID) or false
  end
  if definition and definition.overrideName then
    overrideName = definition.overrideName
  end
  return {
    entryId = entryId,
    definitionId = entry.definitionID,
    maxRanks = entry.maxRanks,
    spellId = spellId,
    spellName = spellName,
    overrideName = overrideName
  }
end

local function traitNode(configId, nodeId)
  local node = C_Traits.GetNodeInfo(configId, nodeId)
  local entryId = chosenEntryId(node)
  local spell = false
  if entryId then
    spell = entrySpell(configId, entryId)
  end
  return {
    id = nodeId,
    ranksPurchased = node.ranksPurchased,
    currentRank = node.currentRank,
    activeRank = node.activeRank,
    maxRanks = node.maxRanks,
    posX = node.posX,
    posY = node.posY,
    subTreeId = node.subTreeID or false,
    isVisible = node.isVisible,
    entryCount = #(node.entryIDs or {}),
    spell = spell
  }
end

local function treeCurrencies(configId, treeId)
  local currencies = {}
  for index, currency in ipairs(C_Traits.GetTreeCurrencyInfo(configId, treeId, false) or {}) do
    currencies[index] = flat(currency)
  end
  return currencies
end

local function traitTree(treeId, configId)
  local nodes = {}
  for index, nodeId in ipairs(C_Traits.GetTreeNodes(treeId)) do
    local succeeded, outcome = pcall(traitNode, configId, nodeId)
    if succeeded then
      nodes[index] = outcome
    else
      nodes[index] = { id = nodeId, error = tostring(outcome) }
    end
  end
  local currenciesRead, currencies = pcall(treeCurrencies, configId, treeId)
  if not currenciesRead then
    currencies = { error = tostring(currencies) }
  end
  return { treeId = treeId, configId = configId, nodeCount = #nodes, nodes = nodes, currencies = currencies }
end

local function talentTree()
  local configId = C_ClassTalents.GetActiveConfigID()
  local info = C_Traits.GetConfigInfo(configId)
  return traitTree(info.treeIDs[1], configId)
end

local function legacyTree()
  return traitTree(LEGACY_TREE_ID, C_Traits.GetConfigIDByTreeID(LEGACY_TREE_ID))
end

local function summaryOf(tree)
  local purchasedNodes = 0
  for _, node in ipairs(tree.nodes) do
    if (node.ranksPurchased or 0) > 0 then
      purchasedNodes = purchasedNodes + 1
    end
  end
  return {
    treeId = tree.treeId,
    configId = tree.configId,
    nodeCount = tree.nodeCount,
    purchasedNodes = purchasedNodes,
    currencies = tree.currencies
  }
end

local function talentSummary()
  return summaryOf(talentTree())
end

local function legacySummary()
  return summaryOf(legacyTree())
end

local function completedQuests()
  local ids = C_QuestLog.GetAllCompletedQuestIDs()
  return {
    count = #ids,
    sample = firstOf(ids, SAMPLE_SIZE),
    brokenAlliancesDone = C_QuestLog.IsQuestFlaggedCompleted(CHECKED_QUEST_ID)
  }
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
  local bySkillLine = {}
  for _, skillLineId in ipairs(CHECKED_SKILL_LINES) do
    bySkillLine[skillLineId] = called("C_TradeSkillUI.GetProfessionInfoBySkillLineID", skillLineId)
  end
  return {
    indices = indices,
    lines = lines,
    bySkillLine = bySkillLine,
    tradeSkillLines = called("C_TradeSkillUI.GetAllProfessionTradeSkillLines")
  }
end

local function recipeLine(recipeId)
  local info = C_TradeSkillUI.GetRecipeInfo(recipeId)
  if not info then
    return tostring(recipeId) .. ":missing"
  end
  local learned = 0
  if info.learned then
    learned = 1
  end
  return table.concat({
    tostring(recipeId),
    tostring(info.skillLineAbilityID),
    tostring(learned),
    tostring(info.relativeDifficulty),
    tostring(info.maxTrivialLevel),
    tostring(info.numSkillUps)
  }, ":")
end

local function tradeSkillWindow()
  local profession = C_TradeSkillUI.GetBaseProfessionInfo()
  local professionName = "unknown"
  if profession and profession.professionName then
    professionName = profession.professionName
  end
  local recipeIds = C_TradeSkillUI.GetAllRecipeIDs()
  local recipes = {}
  for index, recipeId in ipairs(recipeIds) do
    recipes[index] = recipeLine(recipeId)
  end
  return {
    professionName = professionName,
    profession = flat(profession),
    recipeCount = #recipeIds,
    recipeFormat = "spell:skillLineAbility:learned:relativeDifficulty:maxTrivialLevel:numSkillUps",
    recipes = recipes
  }
end

local function recordTradeSkillWindow()
  results.tradeSkillWindows = results.tradeSkillWindows or {}
  local succeeded, outcome = pcall(tradeSkillWindow)
  if not succeeded then
    results.tradeSkillWindows.lastError = tostring(outcome)
    return
  end
  if outcome.recipeCount > 0 then
    results.tradeSkillWindows[outcome.professionName] = outcome
  end
end

local function rememberSkillMessage(message)
  results.skillMessages = results.skillMessages or {}
  if #results.skillMessages < SAMPLE_SIZE then
    results.skillMessages[#results.skillMessages + 1] = message
  end
end

local function rememberEvent(event, ...)
  results.questEvents = results.questEvents or {}
  if #results.questEvents < EVENTS_LIMIT then
    results.questEvents[#results.questEvents + 1] = { event = event, arguments = packed(...) }
  end
end

local function rememberTurnIn(questId, experience, money)
  results.questsTurnedIn = results.questsTurnedIn or {}
  results.questsTurnedIn[#results.questsTurnedIn + 1] = {
    questId = questId,
    experience = experience,
    money = money,
    flaggedCompletedNow = C_QuestLog.IsQuestFlaggedCompleted(questId)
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

local function questProgress()
  return { questId = GetQuestID(), title = GetTitleText() }
end

local function questGreeting()
  return {
    available = GetNumAvailableQuests(),
    active = GetNumActiveQuests(),
    firstAvailableTitle = GetAvailableTitle(1) or false
  }
end

local function gossipQuests()
  return {
    available = flatList(C_GossipInfo.GetAvailableQuests()),
    active = flatList(C_GossipInfo.GetActiveQuests())
  }
end

local function recordQuestEvent(event, ...)
  if event == "QUEST_GREETING" then
    record("questGreeting", questGreeting)
  elseif event == "GOSSIP_SHOW" then
    record("gossip", gossipQuests)
  elseif event == "QUEST_DETAIL" then
    record("questOffered", questDialog)
  elseif event == "QUEST_PROGRESS" then
    record("questProgress", questProgress)
  elseif event == "QUEST_COMPLETE" then
    record("questTurnIn", questDialog)
  elseif event == "QUEST_TURNED_IN" then
    rememberTurnIn(...)
  end
end

local function onItemTooltip(tooltip, data)
  if results.itemTooltip ~= nil or tooltip ~= GameTooltip then
    return
  end
  local function itemTooltipSeen()
    return { data = flat(data), displayedItem = called("TooltipUtil.GetDisplayedItem", tooltip) }
  end
  record("itemTooltip", itemTooltipSeen)
end

local function hookTooltips()
  TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, onItemTooltip)
  return true
end

local function delayedSnapshot()
  record("rulesetDelayed", ruleset)
  record("professionsDelayed", professions)
  record("talentTreeDelayed", talentTree)
  record("legacyTreeDelayed", legacyTree)
end

local function scheduleDelayedSnapshot()
  if delayedSnapshotScheduled then
    return
  end
  delayedSnapshotScheduled = true
  C_Timer.After(DELAY_SECONDS, delayedSnapshot)
end

local function snapshotAtLogin()
  record("client", client)
  record("character", character)
  record("rulesetAtLogin", ruleset)
  record("completedQuestsAtLogin", completedQuests)
  record("professionsAtLogin", professions)
  record("talentTreeAtLogin", talentSummary)
  record("legacyTreeAtLogin", legacySummary)
end

local function snapshotAtLogout()
  record("completedQuestsAtLogout", completedQuests)
  record("professionsAtLogout", professions)
  record("talentTreeAtLogout", talentSummary)
  record("legacyTreeAtLogout", legacySummary)
  results.savedAt = time()
end

local function onEvent(_, event, ...)
  if event == "PLAYER_LOGIN" then
    attachToSavedVariables()
    snapshotAtLogin()
    print("|cff33ff99Forever Planner probe 0.3.0:|r collecting. Open each of your profession windows, talk to a quest giver (accept or hand in a quest if you can), hover an item in your bags, then log out.")
  elseif event == "PLAYER_ENTERING_WORLD" then
    scheduleDelayedSnapshot()
  elseif event == "SKILL_LINES_CHANGED" then
    if not skillChangeRecorded then
      skillChangeRecorded = true
      record("professionsOnSkillChange", professions)
    end
  elseif event == "TRADE_SKILL_SHOW" or event == "TRADE_SKILL_LIST_UPDATE" then
    recordTradeSkillWindow()
  elseif event == "CHAT_MSG_SKILL" then
    rememberSkillMessage(...)
  elseif event == "PLAYER_LOGOUT" then
    snapshotAtLogout()
  else
    rememberEvent(event, ...)
    recordQuestEvent(event, ...)
  end
end

local function listenTo(event)
  local succeeded, problem = pcall(frame.RegisterEvent, frame, event)
  if not succeeded then
    results.rejectedEvents[event] = tostring(problem)
  end
end

frame:SetScript("OnEvent", onEvent)
for _, event in ipairs(LISTENED_EVENTS) do
  listenTo(event)
end
record("tooltipHooks", hookTooltips)
