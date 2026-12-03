# Upgradinator

A gear, leveling and crafting planner for World of Warcraft: Forever characters.

**Use it:** https://asherat.github.io/upgradinator/

Until December 2026 it was called Forever Planner. If you have the old `ForeverPlanner` addon, delete that folder and install Upgradinator instead.

It runs in your browser, with no server and no account: a small addon saves your characters in game, and the planner reads them from your WoW folder.

## What it does

- **[Gear](docs/gear.md):** the best upgrade for every slot that you can actually get on your leveling path and within your budget, and a plan of where to get each pick.
- **[Professions](docs/professions.md):** the cheapest way to level a profession, as a checklist per trainer rank, using your characters' materials and your auction house's prices.
- **[Crafting](docs/crafting.md):** everything a craft needs, and what to buy, craft or take from your characters.

## Setup

1. Copy the [`Upgradinator`](https://github.com/asherat/upgradinator/tree/main/addons/Upgradinator) addon folder into `_forever_\Interface\AddOns`.
2. Log in with each character you want to plan. The addon saves it a few seconds after the loading screen and says so in chat the first time. Open each profession window once so it saves your recipes, and visit your bank and mailbox so it sees what's in them.
3. Open the planner in Chrome or Edge on your gaming PC and connect your `World of Warcraft` or `_forever_` folder. Your characters appear by themselves.
4. After playing: /reload or log out, then press **Refresh**.

The planner also reads two addons if you have them. They don't need to be turned on.

- **QuestieDB**, which comes with [Questie](https://www.curseforge.com/wow/addons/questie): where items drop, who sells them, and quests.
- **[TradeSkillMaster](https://tradeskillmaster.com/)**: auction house prices, and the bags, bank and mail of all your characters. Without it there are no prices.

**Chrome says the folder "contains system files"?** The game is in `C:\Program Files (x86)`, which Chrome never lets a website open. Close WoW and Battle.net, move the `World of Warcraft` folder to a folder like `C:\Games`, then click **Locate the game** in Battle.net and pick the new folder.

A character you deleted in game can be removed in **Settings → Characters**.

## Privacy

- Your WoW files are read in the browser and never uploaded.
- Your settings stay in your browser. **Settings → Backup** saves them to a file.
- Portraits and icons load from Blizzard's servers.

## Credits

- Game data: Blizzard's Battle.net API, and the game's own files through [wago.tools](https://wago.tools).
- Items Forever hides from those, stat weights and how often procs trigger: the [wowsims/forever](https://github.com/wowsims/forever) simulator (MIT).
- Item sources and dungeon entrances: your own QuestieDB. Prices, inventory and disenchanting: your own TradeSkillMaster data.
- Zone level ranges: Icy Veins' "Every Zone from 1 to 60" guide.
- Trainer recipe levels and fees, and vendors with limited stock: [Wowhead](https://www.wowhead.com/forever).
- Undocumented Forever API behaviour: [Pinta365/blizzard_api](https://github.com/Pinta365/blizzard_api).

## Development

Building, tests, game data and releases: [docs/development.md](docs/development.md).

## License

MIT for the code. World of Warcraft data belongs to Blizzard Entertainment. See [LICENSE](LICENSE).
