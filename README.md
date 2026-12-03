# Forever Planner

A gear, leveling and crafting planner for World of Warcraft: Forever characters.

**Use it:** https://asherat.github.io/forever-planner/

It runs entirely in your browser. There is no server and no account to set up: a small addon saves your characters in game, and the planner reads them from your WoW folder only when you allow it.

## What it does

- **[Gear](docs/gear.md):** the best upgrade for every slot that you can actually get, on your leveling path and within your budget, plus a gear plan grouped by where to get each pick, with maps.
- **[Professions](docs/professions.md):** the cheapest way to level a profession from your current skill, as a checklist per trainer rank, using your characters' materials and your auction house's prices.
- **[Crafting](docs/crafting.md):** every material of a craft, with what to buy, what to craft and what your characters already have.

## Setup

1. Install the Forever Planner addon: copy the [`ForeverPlanner`](https://github.com/asherat/forever-planner/tree/main/addons/ForeverPlanner) folder into `_forever_\Interface\AddOns`.
2. Log in with each character you want to plan. The addon saves it a few seconds after the loading screen, and says so in chat the first time: gear (with the stats of what you wear), talents, Legacy perks, professions, reputations, quests and your bags. Known recipes update when you open that profession's window, your bank when you visit it and your mailbox when you open it.
3. Open the planner in Chrome or Edge on the PC where WoW is installed and connect your WoW folder (the setup steps on the page, or **Settings → WoW folder**). Pick your `World of Warcraft` or `_forever_` folder. Every character you played with the addon appears by itself. The planner also reads:
   - item sources (drops, vendors, quests) from the QuestieDB addon, which comes with [Questie](https://www.curseforge.com/wow/addons/questie) (only its files are read, so it doesn't have to be turned on),
   - auction prices and your characters' bags, bank and mail from [TradeSkillMaster](https://tradeskillmaster.com/). Without TSM, what the addon saved in your bags, bank and mailbox still counts, but there are no prices.

   It only reads these files. WoW saves addon data and bag contents on /reload and when a character logs out.

   If Chrome says the folder "contains system files", the game is installed in `C:\Program Files (x86)`, and Chrome never lets a website open anything in there. Move it once: close WoW and the Battle.net app, move the `World of Warcraft` folder to a folder like `C:\Games`, then in the Battle.net app choose World of Warcraft, click **Locate the game** and pick the new folder.
4. After playing: /reload or log out, then press **Refresh**.

A character you deleted or renamed in game stays in the addon's save. Remove it in **Settings → Characters**; it comes back by itself if the addon ever saves it again.

## Privacy

- Files from your WoW folder are read in the browser and never uploaded.
- Settings (characters, leveling path, hidden items) live in your browser. **Settings → Backup** saves them to a file.
- The character portrait is the armory's public picture of your character, loaded from Blizzard's render server.

## Data sources and credits

- Item, quest, recipe and zone data: the Battle.net API (WoW: Forever namespaces).
- Items that Forever keeps out of the Battle.net API and the game files, with their stats and quest and reputation sources, plus the stat weights per spec and how often weapon procs trigger: the [wowsims/forever](https://github.com/wowsims/forever) simulator's item database and presets (MIT).
- What weapon procs and other item effects do: the game's spell tables for the WoW: Forever build, from [wago.tools](https://wago.tools).
- Which of those items are in the game yet, checked in game with a developer addon; the others aren't suggested.
- Random suffix stats: the game's `ItemBonus` and `RandPropPoints` tables for the WoW: Forever build, from [wago.tools](https://wago.tools).
- Item sources, quest levels and faction/class restrictions: your local QuestieDB install.
- Prices, inventory and what disenchanting gives: your local TradeSkillMaster data.
- Dungeons and their minimum levels: the game's dungeon finder data (`LFGDungeons`, `ContentTuning`) for the WoW: Forever build, from wago.tools; each dungeon's quests from the Battle.net API.
- Maps: the game's own world map art (`UiMapArt` tiles) and zone positions (`UiMap`, `UiMapAssignment`) for the WoW: Forever build, from [wago.tools](https://wago.tools).
- Dungeon entrances: your local QuestieDB install (`dungeons.lua`).
- Zone level ranges: Icy Veins, "Not Sure Where to Level in WoW Forever? Here's Every Zone from 1 to 60".
- The skill each trainer recipe is learned at, trainer fees, the recipes no trainer teaches, and which vendors sell only a limited stock: [Wowhead](https://www.wowhead.com/forever).
- Undocumented Forever API behaviour: [Pinta365/blizzard_api](https://github.com/Pinta365/blizzard_api) and its notes.

## Development

Building, tests, game data and releases: [docs/development.md](docs/development.md).

## License

MIT for the code. World of Warcraft data belongs to Blizzard Entertainment. See [LICENSE](LICENSE).
