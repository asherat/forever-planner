# Changelog

All notable changes to Forever Planner. Versions follow `vX.Y.Z` tags on `main`; the live site shows the current version in its header.

## v0.136.0 — 2026-12-03

- Gear page: the sidebar scrolls with the page instead of in a box of its own. Zone suggestions in the leveling path are one line each, three at first, with each zone's notes and dungeons shown when you hover it, so your gear plan sits right under the path.

## v0.135.2 — 2026-12-03

- The Crafting page starts empty when you open it yourself; only "Craft all" in your gear plan fills it, so switching characters on the Gear page no longer changes it.
- The Crafting page has a Bartering selector under Options instead of a note pointing to the Professions page.

## v0.135.1 — 2026-12-03

- Professions: the "Get ready" lists are open again. The shopping list and each alt's list fold to one line once everything in them is ticked, with a chevron to open them; the bank and mailbox list always stays open.

## v0.135.0 — 2026-12-03

- The Professions page is calmer: the form fits on one line with the perks and cooldown choice behind a summary line, the data status is a "Prices from …" chip (also on the Crafting page), the tabs show the net first, steps show their net with the cost and money back on hover, stage totals only appear when a plan has several stages, and the "Get ready" groups are one line each until you open them.
- "Still to buy" counts patterns you haven't bought yet, so it matches the shopping group.

## v0.134.1 — 2026-12-03

- The setup steps and Settings → WoW folder explain what to do when Chrome says the folder "contains system files": the game is in Program Files, which Chrome never lets websites open, so move it once and use Battle.net's Locate the game.

## v0.134.0 — 2026-12-03

- Every page says when your Forever Planner addon is out of date, with both versions, where to download it and how to update.
- The footer has a "Report a problem" link to GitHub.
- The README says item sources come from QuestieDB, which comes with Questie and doesn't have to be turned on.

## v0.133.1 — 2026-12-03

- Professions: a part made in the step above counts the items its crafts make, not the number of crafts. Two Gold Power Core crafts make 6 cores, so the Gyrochronatom step shows 5 / 5 instead of 2 / 5.

## v0.133.0 — 2026-12-03

- Professions: a part crafted for skill and the same item bought or taken from your bags for the rest of a step show as one row ("20 / 31 × Thick Armor Kit · 5 made in the step above") instead of two.
- Ticking a part row no longer loses what you made: the ticked items are used first in their step, so ticking 5 Thick Armor Kits keeps 20 of 31 covered instead of buying 5 more. A tick counts as made only until the next Refresh reads bags saved after it, so nothing is counted twice. A ticked step that makes parts for later steps keeps handing them on the same way.

## v0.132.1 — 2026-12-03

- The Forever Planner addon 0.3.1 reads a profession's recipes on every update of its window again. 0.3.0 read them once on opening and once on closing, but the game still shows the previous window's recipes on the first update and has no profession name at closing, so recipes were saved under the wrong profession. Open each profession window once after updating to put them right.

## v0.132.0 — 2026-12-03

- Settings → Characters shows when the addon last saved each character (in orange after a month) and has a Remove button with Undo. A removed character is left out of every page, its TSM bags too, until the addon saves it again, so a deleted or renamed character goes away for good.

## v0.131.0 — 2026-12-03

- The Forever Planner addon 0.3.0 also saves what's in your bags, your bank (when you visit it) and your mailbox (when you open it), so owned gear and materials count without TSM. It says once in chat when it first saves a character, and reads a profession's recipes when you open and close its window instead of after every craft.
- A game in another language works: class, faction, professions and the Bartering and Working Overtime perks are matched by the game's IDs, not their names.

## v0.130.6 — 2026-12-02

- Development and the site's build move to Node 26, the current long-term version. Nothing changes for players.

## v0.130.5 — 2026-12-02

- Newer versions underneath, nothing changed for players: Vue 3.5.46, Vite 8.4.1, Vitest 5.1.2, Playwright 1.65.2, knip 6.50.0, eslint-plugin-vue 10.13.0, @vitejs/plugin-vue 6.1.1, and the GitHub Actions on their latest versions. TypeScript stays on 6.0.3, because vue-tsc can't run on TypeScript 7 yet.

## v0.130.4 — 2026-12-02

- The footer and the README credit Wowhead for trainer recipe levels, trainer fees and vendor stock limits.

## v0.130.3 — 2026-12-02

- Development: `npm run lint` also runs knip, which fails on unused files, exports, types and dependencies; 33 names it found are no longer exported. Nothing changes for players.

## v0.130.2 — 2026-12-02

- The leveling path and the README no longer mention a video.

## v0.130.1 — 2026-12-02

- Tidy-up before 1.0, with nothing changed for players: the one-time conversions of data saved by older versions are removed (the old shared gear plan, quest list and crafting cart, bought ticks from before stages, Profit plans from before the tabs, the single TSM file, old perk fields and retired settings), along with unused styles. Tests and notes use made-up character names, and the README credits TSM's disenchant data.

## v0.130.0 — 2026-12-02

- The crafting tool shows an item's stats when you point at it in the search list or in your crafting list: armor, stats, effects and required level for gear, and what a vendor pays for anything else, plus the skill that makes it. The stats load the first time you point at an item.

## v0.129.0 — 2026-12-02

- The crafting tool's search no longer lists every item when you click it. Type two letters and a short list appears, with each item's icon, its name in its quality colour and its profession; names that start with what you typed come first. Use the arrow keys and Enter to add one, or click it to see its icon and set the amount first.

## v0.128.1 — 2026-12-02

- An empty slot on the paper doll shows its pick, or its best upgrade, faded inside it, instead of an empty box. Each slot has one badge: ✓ for a pick, or else the upgrade's "+N%".
- Specs have their icon: Demonology, Feral (cat), Restoration and the rest, in the Gear for box and on Cat and Bear.

## v0.128.0 — 2026-12-02

- The gear page looks like the game's character pane: your name, level and class in the title bar, your options in two boxes under the paper doll, and each slot marked with how much its best upgrade adds ("+10%") or a ✓ for a pick in your plan. Hover a slot to compare what you wear with the upgrade side by side; click it to jump to its upgrades.
- Upgrades are one row each instead of a card: icons for where to get it, prices rounded (exact on hover, with the gold per point), and the gain as a large share of your gear. Not interested and Skip are icons that show when you point at a row.
- Before you connect your WoW folder, the top bar's main button is Connect WoW folder.
- Professions: a step that earns money shows its net in green, "Take 193× Heavy Leather" says "in bank" instead of repeating the number, and the plan header lost its large gaps.

## v0.127.0 — 2026-12-02

- Battleground rewards now need their reputation: Forest Stalker's Bracers needs Exalted with Warsong Outriders (or Silverwing Sentinels), so it's no longer suggested to a character who is Neutral. The game names no faction for these 109 items, so the planner takes it from the vendor that sells them on your side.
- A pick in your gear plan that needs more reputation than you're close to is marked like one off your path, saying which standing it needs.

## v0.126.1 — 2026-12-02

- Game data refreshed from the Battle.net API and the wowsims database.

## v0.126.0 — 2026-12-02

- The crafting page's recipe line is shorter: "(Mira Stonebrook knows this recipe)", or for a recipe nobody knows, what learning it costs and who sells the pattern.
- Profession plans no longer count a recipe as free from a trainer when no trainer teaches it: recipes only a quest teaches and recipes Forever doesn't have are left out unless you know them.
- Patterns now come from the game files, which also know the patterns Forever hides from Battle.net, such as Plans: Rough Bronze Bracers. They arrive with the next game data refresh; plans that used such a recipe as a free trainer one will then cost a little more, as they should.
- Trainer fees and recipe learn levels read again from Wowhead: Cooking's rank fees, 4 recipe fees and 3 Leatherworking learn levels changed.

## v0.125.1 — 2026-12-02

- Development only: a tool that makes every character's profession plans from your WoW folder and checks the page text they produce, and 39 functions that nothing else used are no longer exported. Nothing you see changes.

## v0.125.0 — 2026-12-02

- The gear page shows your character's gold: in the header, on a card whose item costs more than you have ("More than the 33g 68s you have"), and above your gear plan, which now adds up what its picks cost to buy.
- Dungeon bosses Questie has no location for (about one drop source in six, such as High Interrogator Gerstahn in Blackrock Depths) are named with their dungeon, get "Skip <dungeon>", and sit under their dungeon in the gear plan. The location comes from the Forever simulator's database.
- On the crafting page, a recipe none of your characters knows says where it's learned, which character comes closest and what it costs to learn, and the total adds those recipes.

## v0.124.0 — 2026-12-02

- The Professions page makes an Easy and a Profit plan at once and shows them as two tabs. Each tab shows what its plan costs, gets back and nets, and the Profit tab says how much of the money back needs auction house sales, so you can weigh the gold and the risk at a glance. The "Plan for" dropdown is gone; a Profit plan you saved before moves to its tab.
- "Compare professions" follows the open tab, says how it counts the money back, and can be hidden.
- When two trainers teach a recipe, they're listed one per line instead of running together.
- The plan header shows your skill, the sidebar starts with what's still to buy, and the cooldown checkbox no longer drops below its label on a phone.

## v0.123.1 — 2026-12-02

- The buttons that make a profession plan (Make a plan, Make a new plan, Skip this pattern, Undo) say "Making the plan…" while the plan is made, instead of the page freezing without a word.

## v0.123.0 — 2026-12-02

- Profession plans leave out patterns that don't pay for themselves: making a plan now also tries it without each pattern and keeps the cheaper plan. On PvP Horde prices no plan got more expensive, and some got much cheaper: Tailoring 1 to 300 on Easy leveling from 277g to 236g, a druid's Leatherworking 165 to 300 from 134g to 118g. Making a long plan can take a few seconds.
- On Easy leveling, "Skip this pattern" says "the plan spends … more" when skipping would only save money by spending more up front.

## v0.122.1 — 2026-12-02

- A step that keeps what it makes for a later step says so once: "Keep 19 for Mystic Thick Armor Kit" instead of "Keep 1 for … Keep 18 for …" for the same step.
- "Skip this pattern" now counts the money back on Easy leveling too, like the running total. Before, it could say a skip saves a few silver when it costs gold in the end.

## v0.122.0 — 2026-12-02

- The Professions page asks what the plan is for: **Easy leveling** (the default) keeps what you spend low and only counts what a vendor pays back, spending at most 10% more than the cheapest way to get more of that back; **Profit: sell what you make** counts selling and disenchanting as before. On PvP Horde prices, Easy levels Leatherworking 165 to 225 for 27.5g instead of 51.7g.
- Each pattern to buy says what skipping it does, for example "Skip this pattern: the plan costs 1g 20s more", so you can leave out a pattern that's far away. Plans made before show this once they're made again.
- The target skill now starts at the end of your next trainer rank (75, 150, 225 or 300) instead of 300.

## v0.121.3 — 2026-12-02

- Counting on auction house sales is now a choice on the Professions page, off by default: without it, only what a vendor pays for what you make counts, which is sure. With it, a sale counts at most at what the item really sells for in the region.
- Each step shows its cost, money back and net on the right, with the details on hover, instead of a line of small text.
- Items sold by an "Agent of the Black Market" are no longer treated as cheap vendor goods (Frilled Lichen at 1s instead of 64s made Alchemy look like it earned 137g).
- Amounts below zero show one minus sign, and the comparison shows a profit as "+X back".

## v0.121.2 — 2026-12-02

- When prices change, a saved profession plan tells you if a new plan from your current skill would be clearly cheaper (at least 1g and 10%, counting the money back), with a button that makes it. The plan itself still never changes by itself.

## v0.121.1 — 2026-12-02

- Profession plans only count on selling about a day's worth of an item when picking recipes, instead of only at the end. Plans no longer make piles of an item that then mostly goes to a vendor: Leatherworking 1 to 300 nets about 52g instead of 102g on PvP Horde prices, now cheaper than every guide we compared, and no plan got dearer.

## v0.121.0 — 2026-12-02

- Profession plans count the money back for what you make: selling it on the auction house (weighted by how often that item sells, and only about a day's worth), disenchanting it (when one of your characters has Enchanting, using your TSM install's disenchant table) or selling it to a vendor, whichever pays most. Recipes are now picked on the net cost, each step shows its money back, and stages and the total show cost, money back and net. Checked on real prices: no plan got dearer, and a druid's Leatherworking 165 to 300 went from 103g to 71g net. The profession comparison shows net costs too.

## v0.120.15 — 2026-12-02

- Attack and casting speed effects count on the gear page: Kiss of the Spider, Mind Quickening Gem, Scrolls of Blinding Light and Ragehammer's Enrage. A speed buff counts as haste, 10 haste rating per 1% as in the Forever simulator, for the specs that use that speed (melee, ranged or spells), and its tooltip line says so, for example "counted as +2.5% Attack speed (20% Attack speed for 15 sec, every 2 min)".

## v0.120.14 — 2026-12-02

- Profession plans keep the spare parts of a batch for later steps: when a craft makes several (Gold Power Cores come 3 at a time) and a step needs fewer, the rest go to the next step that uses them instead of being thrown away. Buy lists and plan costs drop accordingly (Engineering 150 to 225: about 12 silver), and the step that makes them says "Keep 1 Gold Power Core for …".

## v0.120.13 — 2026-12-02

- A saved profession plan shows today's prices: its steps, stages, patterns and whole-plan total follow the auction house after a Refresh, instead of staying at the prices of the day you made the plan. The plan line says "Planned <date> · today's prices". The recipes and steps stay as planned until you make a new plan.

## v0.120.12 — 2026-12-02

- Profession plans make the parts first, then the item made from them, instead of switching back and forth. Leatherworking from 175 now makes 17 Thick Armor Kits and then 30 Mystic Thick Armor Kits, instead of kits, Mystic kits, kit-and-Mystic pairs and more Mystic kits, and it costs less: Tailoring to 225 about 8% less, Leatherworking to 225 about 6% less, and no profession costs more to 300.

## v0.120.11 — 2026-12-02

- Profession plans no longer start a recipe that is cheaper for just a point or two before fading to green, when a sure one costs about the same: a recipe is now chosen on its cost over the next 5 points. For example, Leatherworking from 165 now makes Guardian Gloves instead of 7 green Mystic Heavy Armor Kits for 3 points.

## v0.120.10 — 2026-12-02

- Nothing changes on the pages. The Questie and TSM readers are imported where they are used instead of being passed around through the page's global window object.

## v0.120.9 — 2026-12-02

- Nothing changes on the pages. The crafting and profession planners no longer read the shared state: prices, vendors, your Bartering rank and the bags that count are handed to them, and the crafting page's auction house choice and list live with the page.

## v0.120.8 — 2026-12-02

- Nothing changes on the pages. The code that finds where an item comes from no longer reads the shared state: Questie, the auction house prices and your bags are handed to it, and so to the gear ranking that uses it.

## v0.120.7 — 2026-12-01

- Nothing changes on the pages. The price code no longer reads the shared state: the auction house prices and vendor data are handed to it, so it can be tested on its own.

## v0.120.6 — 2026-12-01

- Nothing changes on the pages. The two WoW addons are now tested automatically: their Lua runs against a fake game client on every test run, including that the planner can read what the companion addon saves.

## v0.120.5 — 2026-12-01

- Nothing changes on the pages. The developer scanner addon says at login how many listed items haven't been scanned yet, so it's clear when to run /fpscan again.

## v0.120.4 — 2026-12-01

- Nothing changes on the pages. The game data refresh can also be started by pushing a `refresh-…` tag, and only release tags (`v…`) count as the site's version. Release pushes are atomic, so a release made by hand and one made by the refresh at the same moment can't both half-land.

## v0.120.3 — 2026-12-01

- Game data refreshed from the Battle.net API and the wowsims database.

## v0.120.2 — 2026-12-01

- Nothing changes on the pages. The game data refresh downloads and rebuilds in a job of its own and keeps the result, so a failure afterwards only needs the release part run again, never the long download.

## v0.120.1 — 2026-12-01

- Nothing changes on the pages. The game data refresh no longer fails at the end on a check that only a deploy can pass, and it now checks the code before its long download instead of after.

## v0.120.0 — 2026-12-01

- Gear: procs on armor, rings and trinkets now count too, going off on your main hand's hits (Gloves of Holy Might, Hand of Justice's extra swing), and internal cooldowns slow procs down as they do in game.
- Gear: trinket Use: effects count as the stat they give times the share of the cooldown they last: Earthstrike +46.7 attack power, Talisman of Ephemeral Power +29.2 spell power. Attack and cast speed effects still aren't counted.

## v0.119.0 — 2026-12-01

- Gear: weapon procs now count. Damage procs add their average damage per second to the weapon (Thunderfury +30, Fiery War Axe +4.8), and procs that raise a stat count as that stat on average over a fight (Destiny +37.9 Strength). A few "Equip:" effects that weren't counted before, like "+14 Attack Power", count as their stat too.
- Hover an item to see how each of its effects was counted, or "not counted" for stuns, slows, heals and trinket Use: effects.

## v0.118.16 — 2026-12-01

- Gear: only the character's own bags, bank and mail count as "You have it". Gear on your other characters is no longer suggested to mail over: TSM can't tell whether it's soulbound, so the planner could suggest mailing an item you once wore.

## v0.118.15 — 2026-12-01

- Gear: a card for an item you already have (in your bags, or an alt's bags, bank or mail) no longer offers to skip the dungeon it drops in, since the upgrade is the copy you have. After you skip a dungeon, cards still shown for another reason no longer list its drops either.

## v0.118.14 — 2026-12-01

- Gear: a pick in your plan that only drops in a dungeon you skipped is now marked in red, like a pick off your path: "Only from The Deadmines, which you skipped", with Remove from plan. Before, it stayed in the plan looking as if you could still get it.

## v0.118.13 — 2026-12-01

- Nothing looks different. Behind the scenes, where an item comes from is now worked out for the character it's given rather than whichever one is selected, and a failed game data refresh says why.

## v0.118.12 — 2026-12-01

- Nothing looks different. The old region setting, left over from Battle.net and no longer changeable, is gone; icons and portraits never depended on it. Behind the scenes, gear scoring and ranking now get everything they use passed in.

## v0.118.11 — 2026-12-01

- Upgrade sources and crafting prices update as soon as your prices, bags or settings change, instead of relying on the page to clear its stored results at the right moment. Nothing looks different; it removes a way for old prices or sources to linger.

## v0.118.10 — 2026-12-01

- Nothing changes on the pages. The game data refresh keeps its downloads even when a later step fails, so running it again is quick.

## v0.118.9 — 2026-12-01

- Nothing changes on the pages. The game data refresh now puts its results on top of the latest code, so a long refresh no longer clashes with a release made while it ran.

## v0.118.8 — 2026-12-01

- Nothing changes on the pages. The README is now a short overview with setup, privacy and credits; what each page does is in [docs/](docs/), one page each for gear, professions and crafting, plus one for development.

## v0.118.7 — 2026-12-01

- Nothing changes on the pages. The game data now refreshes itself twice a month from the Battle.net API and the wowsims database, as Blizzard's terms ask, and each refresh is tested and released automatically.

## v0.118.6 — 2026-12-01

- Nothing changes on the pages. Every release is now checked automatically before it goes live: the three pages load in a real browser, read a made-up WoW folder and make a plan, or the release stops.

## v0.118.5 — 2026-12-01

- Gear: items the game doesn't have yet are no longer suggested. A scan in game found 10 items in the wowsims database that Forever doesn't know (the Gilded Blademaster's set and the Rugged Totemic Backpack); they're left out until a later scan finds them.

## v0.118.4 — 2026-12-01

- The planner no longer looks up item tooltips on Wowhead for reputation requirements. A scan in game showed that Battle.net and the wowsims database already have every one of them (all 73 for the items Forever hides), so nothing is sent to Wowhead any more; Wowhead is only linked to.

## v0.118.3 — 2026-12-01

- The footer also credits wago.tools, through which the planner gets the game's own data tables and map art. Links in the footer are underlined, so they can be told from the text.

## v0.118.2 — 2026-12-01

- Icons of the items that come from the wowsims database now load from Blizzard instead of Wowhead. Eight that didn't show before now do; the two Blizzard doesn't have (Swarming Idol, Gruff's Tough Tongue) show a question mark.
- Professions: 15 patterns that need more skill than their yellow level, such as Plans: Elemental Sharpening Stone (300), are no longer planned before you can learn them.

## v0.118.1 — 2026-12-01

- Every page's footer has a Licences section with the MIT notice of the wowsims/forever simulator, whose item database and stat weights the planner uses.

## v0.118.0 — 2026-11-30

- Professions: each character under "From your other characters" has a tick box. Untick one to leave it out of that plan: its materials aren't used and it crafts nothing for you, so the plan buys instead. The choice is saved with the plan and doesn't affect that character's own plans.

## v0.117.1 — 2026-11-30

- Every page now ends with a short footer: the game data comes from Blizzard's Battle.net API, the planner isn't affiliated with Blizzard, and a Privacy section says what stays on your PC.

## v0.117.0 — 2026-11-30

- No more Battle.net key: characters come only from the Forever Planner addon, so nobody needs a developer account. The Battle.net settings, adding characters by name and the "Character data from" choice are gone, and the stored client ID and secret are deleted from your browser.
- The setup panel now walks you through it: get the addon, play your characters, connect your WoW folder.
- Your portrait still shows: it's the armory's public picture, found from the addon's character ID. A character the armory hasn't drawn yet shows its class icon instead.
- The planner remembers your characters between visits, so the page isn't empty while Chrome waits for you to allow the WoW folder again.

## v0.116.0 — 2026-11-30

- Addon 0.2.0: it also saves the stats of what you wear. The planner uses them for gear its own item data doesn't have (plain world drops like Hawkeye's Cloak), which counted as having no stats without a Battle.net key and made every upgrade for that slot look much bigger. Update the addon folder and play each character once (or /reload).

## v0.115.0 — 2026-11-30

- Leveling path: zones you've finished drop off by themselves (on Refresh, which says which ones, and when the page opens), so the path starts where you are and finished zones no longer count for gear.
- Gear plan: a pick that's no longer on your path is marked in red instead of hiding in the plan: on its slot's row of upgrade cards ("In your plan, off your path", with Remove from plan) and in the plan on the right.

## v0.114.0 — 2026-11-30

- Professions: Refresh moves From skill up to your current skill, so after a /reload in game the form starts where you are. Your To skill is kept.

## v0.113.1 — 2026-11-30

- Code: the professions page's view code is split into four modules (form and actions, comparison, step rows, stage rows). Nothing changes on the page.

## v0.113.0 — 2026-11-29

- Professions: hovering a step's colour bar shows at which skill the recipe turns yellow, green and grey, and up to which skill every craft is a sure point (with your Working Overtime).

## v0.112.2 — 2026-11-29

- Professions: Working Overtime now multiplies the skill-up chance (×1.2 at rank 5) instead of adding 20 points, which matches real crafting results much better. Plans with the perk count a few more crafts in yellow and green and switch recipes a little earlier. A plan you already made keeps its counts until you make a new one.

## v0.112.1 — 2026-11-29

- Professions: a trainer fee or pattern price no longer holds off a switch to a recipe the plan learns anyway, since you pay it either way. First Aid now switches from Linen Bandage to Heavy Linen at 47 instead of 53 (later with Working Overtime), and some plans get a little cheaper.

## v0.112.0 — 2026-11-29

- Professions: "Compare professions" is for everyone now, not per character: it compares every primary crafting profession as a new character would level it (only that profession's own crafts, no Legacy perks), with today's prices on your auction house, so you can tell others which one is cheapest.
- Professions: the greyed-out gathering professions in the profession list are gone again.

## v0.111.4 — 2026-11-29

- Professions: a character's gathering professions (Herbalism, Mining, Skinning) show in the profession list greyed out, so it is clear why it can only plan its own crafts.

## v0.111.3 — 2026-11-29

- Professions: a Learn row says from which skill the trainer teaches the recipe when that is earlier than the plan needs it ("at 143 · Learn Big Bronze Bomb · learnable from 140").

## v0.111.2 — 2026-11-29

- Professions: a step with yellow or green crafts says "about 26×": it is an average, so craft until you reach the end of its range. Steps that are all orange, and components made for the next step (like the Copper Tubes for the scopes), stay exact.

## v0.111.1 — 2026-11-29

- Professions: the crafting steps say when to learn each trainer recipe. A "Learn" row ("at 97: Learn Silver Contact · 3s") sits right before the step that needs it, one per trainer visit, and ticks itself once you know the recipes. The Needs list keeps only rank training and tools.

## v0.111.0 — 2026-11-29

- Professions: trainer fees count. Each recipe from a trainer adds its fee (Crude Scope 2s), and each rank you train during the plan adds its own (Journeyman 5s, Expert 50s, Artisan 5g), in the plan total, the stage cost and the Needs list. Fees come from Wowhead's Forever data. Make a new plan to include them.

## v0.110.4 — 2026-11-29

- Professions and crafting: mail you sent to another character counts as soon as the sender reloads or logs out, as if it were already in the other character's mailbox. Before, it only counted once that character had opened the mailbox and reloaded.

## v0.110.3 — 2026-11-29

- Professions: craft lines count crafts again and say what you get: "Craft 17× Bronze Bar · makes 34, 2 per craft". A mail with several items lists them one per row, and the character in "Mail to …" and "Collect the mail from …" is in their class colour.

## v0.110.2 — 2026-11-29

- Professions: when the leftover craft is the component you are already making, it is made with the others: Engineering 62 → 75 is now 7 Copper Tubes, then 6 Crude Scopes. Make a new plan to get it.

## v0.110.1 — 2026-11-29

- Professions: a recipe crafted together with its own component no longer adds a whole extra pair for one leftover point. Engineering 62 → 75 is now 6 Copper Tubes, 6 Crude Scopes and one more Copper Tube (13 crafts for 13 points) instead of 7 and 7. Make a new plan to get it.

## v0.110.0 — 2026-11-29

- Professions: each "Mail to …" line shows its postage (30 copper per stack, from each item's stack size in the game files), and postage you haven't paid yet counts in "Still to buy".

## v0.109.1 — 2026-11-29

- Professions: Working Overtime and Bartering start at the ranks the Forever Planner addon read for each character in game. Picking another rank keeps it for that character; picking the addon's rank again follows the addon from then on.

## v0.109.0 — 2026-11-29

- Professions: pick your Bartering rank next to Working Overtime. It is remembered per character and lowers vendor prices right away, on the Professions page and everywhere else for that character. The Crafting page now just shows it.

## v0.108.3 — 2026-11-29

- Professions: what another character crafts for you is counted in items, not crafts. Smelting bronze makes 2 bars at a time, so it now says "Craft 76× Bronze Bar · 38 crafts" instead of "38× Bronze Bar". The parts come first (copper and tin before bronze), each saying what it is for ("38 for the Bronze Bar, 6 to mail"), in the checklist and in "From your other characters".

## v0.108.2 — 2026-11-29

- Professions: the checklist numbers run on from one stage to the next instead of starting at 1 in every stage.

## v0.108.1 — 2026-11-29

- Professions: a stage no longer lists its starting skill under Needs, and the Needs box is left out when there is nothing else to show.

## v0.108.0 — 2026-11-29

- Professions: character names are in their class colour, next to their class icon. The dark theme uses the game's colours; the light theme uses darker shades of them so every class stays readable.

## v0.107.0 — 2026-11-29

- Professions: character names show their class icon in the stage checklist, in "From your other characters" and in the "who has it" hover on materials.

## v0.106.0 — 2026-11-29

- Professions: each stage is now a numbered checklist in the order you play it, like gw2.app's crafting steps. It starts with what the stage needs (skill, training, recipes, tools, ticked when you have them), then each character to log into (collect the mail, buy, craft, mail), then your crafter at the auction house and vendor (with the patterns), at the bank and mailbox, and last the crafting steps. Every line can be ticked, and the stage counts what's done. Patterns you already know count as done.

## v0.105.2 — 2026-11-29

- No visible changes: the crafting planner no longer saves its own settings or looks up the selected character itself, and the profession plan adds up what to take from each character across stages. Checked to give the same professions, crafting and gear pages.

## v0.105.1 — 2026-11-29

- No visible changes: the profession planner's logic moved out of the page code into its own module, checked to give exactly the same pages on six real plans.

## v0.105.0 — 2026-11-29

- Professions: a component you craft for skill first (Copper Tube before Crude Scope) has its own tick box. Ticked, it counts as made: its materials drop off the buy list and the step still shows it as "Made in the step above". Ticking the step itself still ticks both.

## v0.104.0 — 2026-11-29

- Professions: each step has a coloured bar showing how much of it is orange, yellow, green or grey (hover it for the skill levels), and no longer says "Craft".
- Professions: a step's materials are always shown as a tree with lines, like gw2.app; the round button on the line opens what a material is made from. A component you craft for skill first (Heavy Blasting Powder, Thick Leather) shows its own materials on its own row, and on the step as "Made in the step above".
- Professions: a row made of several steps of the same recipe lists each material once.

## v0.103.0 — 2026-11-29

- Professions: click a step's materials line to open its material tree, and the round arrows to open each branch. Hovering a material's count or name shows who has it. The chosen way to get a material is a filled button, the recommended one has a green border.
- Professions and crafting: a material a vendor sells without a stock limit (Weak Flux, thread, vials and the like) is always bought from the vendor, and the auction house isn't offered for it.

## v0.102.0 — 2026-11-29

- Professions: every step has "Where the materials come from", a tree in the style of gw2.app's crafting calculator. Each material shows how many your characters have of how many you need (green when you have them all, orange when you have some), and how to get the rest: on the auction house, from a vendor, or crafted by one of your characters, with the price of each. The recommended way has a green border; click another and it's used for that material in the whole plan. Hover the count to see which of your characters has them, and where.

## v0.101.0 — 2026-11-29

- Professions: each stage starts with one card per character, in the order you play it. First anyone who has to mail something to another character, then each character that crafts for you (what to get or buy first, what to craft, what to send to whom), and last your crafter: what to buy, what's in your bank and what's in your bags. Log in once with each character, and you have everything for that stage.

## v0.100.1 — 2026-11-29

- Professions: each stage's "From your characters" is grouped by character, the characters that mail something to another one first, then the ones that craft for you ("12× Copper Bar, craft 3 more"), then "In your bank". The steps no longer say "Have … craft … and mail them": that's all done before you start the stage.

## v0.100.0 — 2026-11-29

- Professions: the list on the right follows how you play it. "From your other characters" says per character what to mail and what to craft first ("12× Copper Bar, craft 3 more, buy 1× Copper Ore"), and "In your bank" lists what to take out of your crafter's bank and mailbox.
- Professions: a character that crafts for you uses its own materials first; another character mails it the rest ("1× Copper Ore, to Doran Kettleby"), and only then is it bought.
- Professions and crafting: when several of your characters have a material, it comes from the one that has the most, so you pay postage once instead of mailing a few from each.

## v0.99.0 — 2026-11-29

- Professions: your other characters' recipes count. When another character on the same realm type and faction already knows how to make a material, and buying its materials is cheaper than buying it ready-made, the step says so: "Have Doran Kettleby craft 18× Tin Bar, 18× Copper Bar and mail them", and the buy list has the ore instead of the bars.

## v0.98.2 — 2026-11-29

- Professions and crafting: materials come from the crafting character's own bags, bank and mail first, and only then from your other characters. Plans used to take them in whatever order TSM lists your characters, so they could send you to an alt for Linen Cloth you already had.

## v0.98.1 — 2026-11-29

- Professions: "To skill" keeps your saved plan's target (150 stays 150) instead of going back to 300 every time you open the page.
- Professions: with characters from the addon, the form now starts at your own profession and skill instead of the first profession at skill 1.

## v0.98.0 — 2026-11-29

- Experimental: characters can come from the new Forever Planner addon instead of Battle.net. With the addon installed and your WoW folder connected, **Settings → Characters → Character data from** offers "Forever Planner addon"; every character that logged in with it appears by itself, with gear, both talent specs, professions and known recipes, reputations and completed quests as of your last session. Battle.net stays the default, and your plans are kept when you switch back and forth.

## v0.97.0 — 2026-11-29

- Profession and crafting plans no longer buy materials from vendors that only have a few in stock (Coarse Blasting Powder, Copper Tube, Bronze Tube and the like in every profession). Those come from the auction house or get crafted. Which vendors are limited comes from Wowhead. Patterns from a limited vendor still count, since you only need one.
- Gear: an empty gear plan has a button, "Add the best upgrade for every slot", that picks each card's best upgrade (both rings and both trinkets too). A plan with picks has "Empty the plan", which empties it straight away and shows an Undo.
- Gear: an elite (group) quest counts from the level you can pick it up at, not its quest level, and its card says "Elite quest: … (level 50, bring a group)". Which quests are elite comes from Battle.net. Normal quests still count from their quest level.
- Gear: a quest reward with no level requirement counts from the level you can pick up the quest, instead of a guess from its item level. Together, Blazewind Breastplate ("Broken Alliances", Badlands) now shows on a path through the Badlands.
- Professions: every pattern under Learn has "Skip this pattern". The plan is made again without it, and the skipped patterns are listed under the plan title with an Undo.

## v0.96.1 — 2026-11-29

- Professions: two steps in a row that craft the same thing are shown as one ("91 → 100 Craft 19× Coarse Dynamite" instead of 91 → 93 and 93 → 100), with one tick box for both.

## v0.96.0 — 2026-11-29

- Professions: something you make first for skill is now its own step, before the step that uses it: "75 → 91 Craft 18× Coarse Blasting Powder, keep them for the Coarse Dynamite", then "91 → 93 Craft 6× Coarse Dynamite". Components that give no skill stay as a "First craft" line on the step.

## v0.95.0 — 2026-11-29

- Professions: a step that needs something made first now says so in order: "First craft 18× Coarse Blasting Powder (gives skill too)", then "Then craft 6× Coarse Dynamite". It used to be a "Craft first" note at the bottom of the step, which read as if you were told too late.
- Professions: pick your rank of the Working Overtime Legacy perk (4% more skill-up chance a rank, up to 20% at rank 5) and the plan counts fewer crafts on yellow and green recipes. It's remembered per character.

## v0.94.0 — 2026-11-29

- Professions: every buy list says where to buy, "On the auction house" or "From a vendor", in each rank and in "Everything still to buy".
- Professions: a new list on the right, "From your other characters", adds up what the plan takes from each of your other characters and where it is (bags, bank, mailbox), so you can log in to each one and mail it to your crafter.

## v0.93.1 — 2026-11-29

- Map pins for creatures that roam or have many spawn points now sit in the middle of where they are, instead of on the first point in Questie's list, which could be a stray one far away (Gul'gash was pinned in the south-west of his area, he's in the north-east).

## v0.93.0 — 2026-11-29

- Every price now comes from your character's own auction house: the cheapest listing at the last TSM sync, or its 14-day value when nothing is listed. The region average is gone everywhere, including the gear cards and the gold limit, because it mixes every ruleset and faction and can be far off what you'd pay.
- A character whose auction house TSM has no prices for gets no prices at all instead of region averages, and the status line says to add that auction house in the TSM desktop app.

## v0.92.0 — 2026-11-27

- Professions: a tick box chooses what to do about recipes with a cooldown (transmutes, Mooncloth). Off, as before: the plan never crafts them and buys what they make. On: it crafts them itself, and every step that has such crafts says how many and about how long the waiting adds up to ("Cooldowns: 49 crafts here have one, about 190 days of waiting in all"). "Compare professions" follows the same choice.
- A later step only counts on an earlier step's products when enough of them were made.

## v0.91.2 — 2026-11-27

- "Copy for TSM" searches by item id ("i:2318/x101;…"), which TSM's own search parser reads directly, so an item with an unusual name can't be missed.
- On a phone the top bar scrolls away with the page instead of covering a fifth of the screen.

## v0.91.1 — 2026-11-27

- "Copy for TSM" now copies a search for TSM's Shopping tab, with the amounts ("Light Leather/exact/x101;…"), instead of a group to import. Your own groups stay as they are.

## v0.91.0 — 2026-11-27

- Every shopping list can be copied: "Copy for TSM · Auctionator · as text" under each rank's buy list on Professions, under the full "still to buy" list, and under the Crafting shopping list. TSM gets an importable item list, Auctionator a shopping list named after the plan, and text has the amounts. Things you buy from a vendor are left out of the two auction house formats, and so is anything you've ticked as bought.

## v0.90.1 — 2026-11-27

- Hunters: plain "attack power" on an item now counts as ranged attack power too, so Beast Mastery and Marksmanship see those items as upgrades.
- Crafting: when a recipe makes more than you need (5 potions for 1), the tool compares the whole batch against buying just what you need.
- Crafting: a buy/craft choice you click lasts for the list you're working on, not forever.
- The code is linted in CI (named functions, no ternaries), and a few stat names with a stray comma from Battle.net are cleaned up.

## v0.90.0 — 2026-11-27

- Less text everywhere. Professions: recipes from the trainer are one line per rank ("At the trainer: Thick Leather (175), …") instead of repeating the trainer under each recipe, pattern sources no longer repeat the pattern's name, sources with no known place are dropped, and the explanation of how the plan works is behind a "How the plan works" toggle.
- The full "still to buy" list is folded away under the totals; the per-rank buy lists stay.
- Crafting and Professions lose their big intro panel. "Connect WoW folder" is the top bar's button until a folder is connected, then it's "Refresh".
- Crafting: something you just buy no longer says its price four times, empty side panels are hidden, and the two option panels are one.
- Gear cards no longer repeat your spec on every card; the header already says it.
- One type scale across the site (six sizes instead of thirteen), and side panel headings are the same size on every page.
- Dates are short ("27 Nov, 21:29") and follow your browser's language.
- "Compare professions" only shows when there is more than one profession to compare.

## v0.89.0 — 2026-11-27

- Professions: crafting a recipe's own components now counts as skill. Making 21 Coarse Blasting Powder for 7 Coarse Dynamite is 28 crafts, and the plan counts all of them, so routes are shorter and cheaper (Tailoring and Engineering most of all). Those lines read "Craft first, for skill too".
- What one step makes is used by later steps instead of being bought or made again. The step that makes it says "Keep 4 for Advanced Target Dummy (191 → 194)", and the step that uses it says so too.
- The plan may craft a component itself even when the auction house is a little cheaper, when the extra skill points make up for it.
- Component recipes are listed under Learn, with their pattern price. A component you can't learn yet at that skill is bought instead of "crafted first".
- Recipes with a cooldown (Mooncloth, transmutes) are no longer used for leveling; before, a plan could ask for 100 Mooncloth.
- A plan's costs, buy lists and recipe choices now come from the same prices, including what your other characters can craft at every depth.
- Steps show the colour they start and end at ("Orange → Yellow").
- Items Battle.net has no name for take the name of the recipe that makes them, and an unfinished test recipe is gone.

## v0.88.2 — 2026-11-27

- Professions: choosing another character re-reads prices for that character's realm type and faction.
- Professions: amounts in the buy lists line up with the item icons.
- README corrections and an unused function removed; the compiler now rejects unused variables.

## v0.88.1 — 2026-11-27

- "Compare professions" only lists primary professions: Cooking and First Aid give no legacy points.

## v0.88.0 — 2026-11-27

- Professions: Enchanting now plans with the enchants themselves, not just rods and oils.
- Plans know the tools recipes need, from the game files: the right Runed Rod for enchants, a Blacksmith Hammer, an Arclight Spanner. Each step says what it needs, and the first step that needs a tool gets it ("Craft first: 1× Runed Silver Rod", or a hammer in the buy list). A better rod you already have covers the lesser ones.

## v0.87.0 — 2026-11-27

- Professions: recipes from a trainer and the "train the next rank" line say which trainer you need. For Expert and Artisan that's the actual NPCs of your faction (like "Artisan Leatherworker: Una in Thunder Bluff"), with Wowhead and map links; lower ranks say any trainer of the profession.
- Hover the item on a step to see its recipe: what one craft takes and how many it makes.

## v0.86.0 — 2026-11-27

- Professions: "Compare professions" shows what each profession costs to level to 150, 225 and 300, cheapest first. Pick one from the table to plan it.
- A character with two primary professions only sees its own (plus Cooking and First Aid) in the list; with one, its own stays on top marked "(yours)".
- Plans no longer pick recipes that only look cheap because of a material your character can't make (like Essence of Fire without Alchemy): those materials are priced at what they cost to buy.

## v0.85.0 — 2026-11-27

- Professions: materials your characters already have (bags, bank, mail, from TSM) are used first, stage by stage, so the buy lists only show what's left to buy; each stage lists what to take from whom. "Still to buy" uses today's prices.
- A material that's cheaper to craft (like Cured Heavy Hide) is listed as its own materials (Heavy Hide and Salt), and the step that needs it says "Craft first: 9× Cured Heavy Hide". Materials from a profession your character doesn't have are bought instead.
- Fixed: making a plan could break the Professions page for some recipe chains. The same fix keeps the crafting tool from breaking on them.
- Fixed: the Professions page header didn't show the version, and could load old data after an update.

## v0.84.0 — 2026-11-27

- Professions: the plan is split into stages by trainer rank (Apprentice, Journeyman, Expert, Artisan), like gw2crafts' tiers. Each stage says when to train the rank and lists its recipes to learn, the materials to buy for it and its cost with a running total. "Tick all" marks a stage's shopping as bought, and the side panel adds up what's still to buy across all stages.
- Materials you ticked in an existing plan stay ticked.

## v0.83.0 — 2026-11-27

- New Professions page: the cheapest way to level a profession with your prices, step by step ("125 → 130: craft 7× Heavy Leather"), with the recipes and patterns to learn and the materials to buy. Recipe colors come from the game files and Wowhead.
- The plan is saved per character and profession, so you can buy the materials and carry on later: tick steps and materials as you go; steps below your Battle.net skill tick themselves.

## v0.82.1 — 2026-11-27

- Fixed: Refresh could show your character as it was hours ago (old logout time, old gear) even though Battle.net already had the new data. The browser was reusing an old copy of your profile; Refresh now always asks Battle.net.

## v0.82.0 — 2026-11-27

- Crafting tool: your materials are used in list order, so the first craft takes them and the next ones get what's left. Reorder your crafts with ↑ ↓, or untick "Use my materials in list order" to see each item's cost as if all your materials were for it.
- Items that need no crafting (cheaper to buy ready-made, or already in your bags) are listed first.

## v0.81.0 — 2026-11-27

- Each spec has its own gear plan, cat and bear included. Switching to Resto (or Bear) shows that spec's picks on the list and the paper doll instead of your Cat picks. Your existing picks stay with the spec you're on.

## v0.80.1 — 2026-11-27

- Crafting costs on the gear page count every material at market price again, including ones you have: your materials are worth what they'd sell for, so this keeps the comparison with buying on the AH fair. "You have it" for gear stays.

## v0.80.0 — 2026-11-27

- Upgrades you already have, in the bags, bank or mailbox of this character or an alt on the same realm type and faction, say so ("You have it, in your bank", "You have it on Bank Alt…: mail it over") and come first in your gear plan. Soulbound gear on alts is left out.
- Crafting costs on the gear page only count the materials you still need to buy ("Craft 1g 2s with what you have").

## v0.79.0 — 2026-11-27

- Vendor buys in your gear plan are listed under the vendor's zone, next to everything else you'll do there; "Buy on the auction house" is just the auction house now.
- The paper doll marks slots where you picked something with a ✓ and shows the pick; hover it for the comparison.
- Housekeeping: the build no longer prints a configuration warning.

## v0.78.1 — 2026-11-27

- Your gear plan starts with what to buy, then what to craft, since you can do both right away.

## v0.78.0 — 2026-11-27

- Pick as many upgrades per slot as you like, for example a quick one to wear now and the best one for later.
- Your gear plan lists crafts first (you can make them right away), and each dungeon right after its zone, so Krol'dok Stronghold comes right after Riverglades. The leveling path is back on top of the sidebar.
- Upgrades now need at least 2% of your whole gear to be suggested (was 1%); free ones on your leveling path need 1%, so tiny ones like a +1 shoulder no longer show.

## v0.77.1 — 2026-11-27

- The crafting tool's hints now point to your gear plan instead of the old crafting list.

## v0.77.0 — 2026-11-27

- New: your gear plan. Click the upgrade cards you want (one per slot) and they're highlighted; click again to unpick. The plan on the right lists your picks by where to get them, along your leveling path: each zone in order, then other places and dungeons, then things to buy and to craft, with the next quest step, quest giver, mob or vendor for each. Remove a pick there with ×.
- It replaces the quest list and the crafting list; what you had in them was moved into your plan. "Craft all" in the plan opens your crafted picks in the crafting tool.
- Refresh removes picks you've equipped or outgrown.

## v0.76.0 — 2026-11-27

- New "On your way" pick: when a slot's best and quicker picks aren't free on your leveling path, the card also shows the best upgrade you'll get anyway from a quest or a named mob in your planned zones, like the Corrupted Riverglades Pendant from Mad Marrius. These count even when they're under 1%.

## v0.75.0 — 2026-11-27

- Each upgrade now also shows how much stronger it makes you overall, as a share of your whole gear: "+72.1 attack power (+9.5%)".
- Upgrades that add less than 1% to your whole gear are no longer suggested; they aren't worth the trip or the gold.

## v0.74.0 — 2026-11-27

- "What to get next" is now ordered by the biggest improvement. Upgrades you can wear in a level or two no longer count for half, so a big helmet upgrade at your next level no longer sits below small ones.

## v0.73.0 — 2026-11-27

- Physical specs only get their class's best armor type: leather for rogues and ferals, mail from level 40 for hunters and Enhancement shamans, plate from level 40 for Arms, Fury, Protection and Retribution. Casters and healers can still get lighter armor with good stats.
- Fixed: hunters and shamans were offered mail, and warriors and paladins plate, before level 40, when they can't wear it yet. Those pieces now show as level 40 upgrades.

## v0.72.0 — 2026-11-27

- Feral druids are only suggested leather armor. Cloth with good stats (like White Bandit Mask) no longer shows up for Feral, since Bear Form multiplies the armor on your gear and Feral uses one set for both forms. Restoration can still get cloth.

## v0.71.0 — 2026-11-27

- Hover maps now show every zone fully explored, as on a discovered map in game: roads, towns and terrain instead of the blank undiscovered parchment.

## v0.70.1 — 2026-11-27

- Housekeeping: removed a stray link file that v0.70.0 added to the repository by mistake.

## v0.70.0 — 2026-11-27

- The quest list now leads with the quest: each entry shows the next quest to do, its level and where to pick it up, then the chain progress and any other quests you can take now. The item it rewards is a small line at the bottom.

## v0.69.0 — 2026-11-27

- Behind the scenes: the page now updates itself from its data (a Vue reactive store) instead of redrawing everything after each click. This finishes the move to TypeScript and Vue. Everything works the same; a full re-rank takes about 30 ms.

## v0.68.0 — 2026-11-27

- Behind the scenes: the last old-style script (loading your character from Battle.net, the Wowhead reputation checks and the gear ranking run) is rewritten in TypeScript, with tests for reading the character profile. All of the planner's code is TypeScript and Vue now. Everything works the same.

## v0.67.0 — 2026-11-27

- An upgrade you can only get by buying it (it otherwise only drops by chance or from chests, like Falcon's Hook) now says "Buy it on the auction house (18 listed)" instead of listing world drops and chests, which looked like you should farm it.

## v0.66.0 — 2026-11-27

- Behind the scenes: the shared code of both pages (settings and storage, Battle.net, prices, reading the WoW folder, hover maps) is rewritten in TypeScript. Everything works the same.

## v0.65.0 — 2026-11-27

- Behind the scenes: reading your WoW folder is rewritten in TypeScript and now has tests. It finds and reads the same files.

## v0.64.1 — 2026-11-27

- Fixed: on a phone, the crafting tool was wider than the screen and scrolled sideways. The plans now fit; the Have / Vendor / AH / Craft buttons wrap when there isn't room.

## v0.64.0 — 2026-11-27

- Behind the scenes: the crafting tool page now runs on Vue. It looks and works the same.

## v0.63.0 — 2026-11-27

- Behind the scenes: the crafting tool's planner (what to buy, craft or take from your characters) is rewritten in TypeScript and now has tests. It gives the same answers.

## v0.62.0 — 2026-11-27

- Behind the scenes: the whole gear page is now one Vue page (character header and portrait included); the old page code only ranks the gear. It looks and works the same.

## v0.61.0 — 2026-11-27

- Behind the scenes: the top bar (character choice, Refresh, Settings) now runs on Vue. It looks and works the same.

## v0.60.1 — 2026-11-27

- Fixed: on a phone, the Settings dialog was cut off on the right (the character line, the surname field and the Backup tab). It now fits the screen.

## v0.60.0 — 2026-11-27

- Behind the scenes: the Settings dialog (characters, Battle.net, WoW folder, backup) now runs on Vue. It looks and works the same.

## v0.59.0 — 2026-11-27

- Behind the scenes: the crafting list now runs on Vue. It works the same; the empty list lost a few pixels of stray space.

## v0.58.0 — 2026-11-27

- Behind the scenes: the play controls (where you play, max gold per upgrade, main/off spec, feral form) now run on Vue. They look and work the same.

## v0.57.0 — 2026-11-27

- Behind the scenes: the character's gear slots and their hover tooltips now run on Vue. They look and work the same.

## v0.56.0 — 2026-11-27

- Behind the scenes: the upgrade cards ("What to get next") now run on Vue. They look and work the same, comparison tooltips, prices and hover maps included.

## v0.55.0 — 2026-11-27

- Behind the scenes: the quest list now runs on Vue. It looks and works the same, including quest chains, hover maps and copying /way commands.

## v0.54.0 — 2026-11-27

- Behind the scenes: the leveling path panel now runs on Vue. It looks and works the same, hover maps included.

## v0.53.0 — 2026-11-27

- Behind the scenes: the first parts of the page now run on Vue (the Undo line and the "Not interested" list). They look and work the same.

## v0.52.0 — 2026-11-27

- Questie reading is rewritten in TypeScript, and that fixed a misreading: some creatures and containers showed up as "Unknown creature" or "Container" with wrong levels, now they have their real names (for example Witch Doctor Zum'rah in Zul'Farrak, as a boss).

## v0.51.0 — 2026-11-27

- Behind the scenes: the leveling path logic is rewritten in TypeScript, which finishes moving the planner's logic to typed code. Recommendations and the path editor are unchanged.

## v0.50.0 — 2026-11-27

- Behind the scenes: ranking upgrades, the quicker option and ring/trinket pairing are rewritten in TypeScript. Recommendations are unchanged.

## v0.49.0 — 2026-11-27

- Behind the scenes: where items come from (sources, reputation, prices, gold limit) is rewritten in TypeScript. Recommendations are unchanged.

## v0.48.0 — 2026-11-27

- Behind the scenes: item scoring (weights, random suffixes, proficiencies) is rewritten in TypeScript. Recommendations are unchanged.

## v0.47.0 — 2026-11-27

- Behind the scenes: TSM price and inventory reading is the first part rewritten in TypeScript. A TSM row with missing values no longer turns into a broken price.

## v0.46.0 — 2026-11-27

- Behind the scenes: the planner is now built with Vite, the first step of moving to TypeScript and Vue. Nothing changes on the page.

## v0.45.0 — 2026-11-27

- Fixed: random-stat items could still pass the gold limit through their any-suffix auction house price.
- Fixed: the gold limit used an auction house price even when nothing was listed.
- Fixed: a vendor item with an unknown price counted as a quick option under a gold limit.
- Fixed: on a leveling path, quest rewards ignored the quest's own level, and a zone you visit twice only counted its first visit.
- Fixed: dual-wielders could be offered the same quest-reward weapon for both hands.
- Fixed: an item sold by the other faction's vendor was hidden even when it also drops.
- Crafting costs on upgrade cards now use the same material prices as the crafting tool.
- Faster rendering, more tests, and a sturdier data builder.

## v0.44.0 — 2026-11-27

- Every dungeon counts automatically, on your leveling path or not; the dungeon list and the "Include …" checkboxes are gone. Upgrade cards from a dungeon have a "Skip <dungeon>" link when you're done with it or don't want to run it.
- "Not interested" and "Skip" show an Undo right away.
- Refresh tidies the not-interested list: items that aren't an upgrade for any of your specs anymore, and skipped dungeons with nothing left for you, are dropped from it.

## v0.43.0 — 2026-11-27

- "Add a dungeon" also leaves out dungeons more than 5 levels below you, even when they have a small upgrade.
- Fixed a horizontal scroll bar in the leveling path panel caused by long dungeon names in the menu.

## v0.42.0 — 2026-11-27

- "Add a dungeon" lists only dungeons with upgrades for you (boss and rare drops and quest rewards, for your spec and gold limit), with how many and how big the best one is: "Zul'Farrak (42+) · 11 upgrades, best +40". Without Questie connected it shows dungeons up to 5 levels below you instead.

## v0.41.0 — 2026-11-27

- "Add a dungeon" leaves out dungeons more than 10 levels below you. Dungeons you've already added stay.

## v0.40.0 — 2026-11-27

- The dungeon list and dungeon levels now come from the game's own dungeon finder data instead of a website: every WoW Forever dungeon plus the four classic raids, each from the level the game gives it. New dungeons appear by themselves after a data update.

## v0.39.0 — 2026-11-27

- A "Dungeons" list in the leveling path: add any of the 28 WoW Forever dungeons, on your path or not. Its boss drops count from the level its quests need (or Icy Veins' range without Questie), and its quests too when "Include its quests" is ticked.
- A zone's "Include …" checkbox now adds or removes its dungeons in that same list, so the two always match. Dungeons you'd already ticked move into the list.

## v0.38.0 — 2026-11-27

- Removed zones leave their levels empty in your path until you choose what to do, even after removing several zones or reloading. Each empty stretch asks where to level instead, and the path no longer says it reaches level 60 while levels are empty.

## v0.37.0 — 2026-11-27

- Items found in containers (chests and the like) no longer count as something you can go and get, like trash and world drops. The card still shows the container; the item is suggested only when it has another source or is on the auction house.

## v0.36.0 — 2026-11-27

- Removing a zone from the middle of your leveling path asks how to fill its levels: pick another zone for them, or let the next zone start earlier. Before, the next zone silently stretched back, even below its level range.
- A zone that starts before its level range shows a warning, like one that runs past it.

## v0.35.0 — 2026-11-27

- Random-stat items (like "Greater Maul of the Tiger") no longer count as something you can buy on the auction house. TSM's price covers every suffix together, so the one we suggest may cost much more or not be listed. Their cards show "AH … for any suffix" for information; crafted ones are unaffected.

## v0.34.0 — 2026-11-27

- "Max gold per upgrade" per character: upgrades that cost more to buy or craft are left out, and expensive auction house listings no longer count as a quick option.
- Auction house prices show what you pay per point of gain, e.g. "≈ 26s per attack power".
- Items that drop from many different creatures (trash and world drops) no longer count as something you can go and get; they show up only when they're on the auction house. Boss drops still count.
- Vendor items know their price, so the gold limit applies to them too.

## v0.33.0 — 2026-11-27

- When the best upgrade is something you'd have to buy on the auction house, the quicker option now shows the best one you can get without the auction house, such as a quest reward.

## v0.32.0 — 2026-11-27

- About 4,200 more items: the ones WoW Forever keeps hidden from Battle.net until players discover them, such as Bigger Rock on Bigger Stick from Eye of Mugg. They come from the WoW Forever simulator's item database, with their stats, quests and reputation requirements, so you see them before you get them.

## v0.31.0 — 2026-11-27

- Every class and spec has its own stat weights, taken from the WoW Forever simulator instead of a few shared presets. Upgrades show their gain in attack power, spell power, healing or stamina.
- Weapon damage counts per slot: hunters value their bow, dual-wielders value the off hand less than the main hand, and tanks value armor.
- Questing values hit and expertise at half (normal mobs need much less hit than dungeon bosses). Questing on a PvP realm still makes sure stamina counts.

## v0.30.0 — 2026-11-27

- Feral druids: weapon DPS now counts. In Forever, Cat and Bear form attacks use your weapon's damage (unlike Classic), so a high-DPS weapon can beat one with more stats. Weapon speed still doesn't matter.

## v0.29.0 — 2026-11-27

- Items with random stats ("…of the Tiger", "…of the Monkey") now count as upgrades. Each one is compared using the suffix that's best for your spec, and the card tells you which one to look for, e.g. "Wild Leather Helmet of the Tiger".

## v0.28.0 — 2026-11-26

- "Where do you play most?" has two choices: Questing and Dungeons. Questing on a PvP realm automatically values stamina and armor more, using the ruleset from your profile, and shows as "Questing (PvP realm)". A saved "World PvP" choice becomes questing.

## v0.27.0 — 2026-11-26

- Quest list shows the quests you can pick up right now in each chain, based on which prerequisites you've completed. Chains with parallel branches show each open branch, and a "done" count shows your progress.
- Refresh cleans up your lists: quests whose reward you've earned and items you've equipped are removed from the quest list and the crafting list.

## v0.26.0 — 2026-11-26

- Quest list: "Add quest upgrades (N)" adds the quest for every upgrade at once, and "Clear list" empties it.
- Quests from a zone you took off your leveling path are flagged, with a button to remove them.

## v0.25.0 — 2026-11-26

- The gear page compares only for the spec you selected. Upgrade cards and the header no longer show the other spec's gains.

## v0.24.0 — 2026-11-26

- Mobs that drop an item link to their Wowhead page, on upgrade cards and for recipe drops in the crafting tool.
- Added this changelog and a project guide (`CLAUDE.md`) with the design decisions and conventions.

## v0.23.0 — 2026-11-26

- Quest names on upgrade cards and in the quest list link to Wowhead.
- Gear vendors and recipe vendors link to their Wowhead page.

## v0.22.0 — 2026-11-26

- Hover maps now use the game's own world map art instead of drawn shapes. Each map is about 50 KB and only downloads when you hover it.

## v0.21.0 — 2026-11-26

- Hover maps for leveling zones, vendors, drops, quest givers, dungeon entrances and recipe sources.

## v0.20.0 — 2026-11-26

- Quest list in the sidebar: shows the next step of each quest chain you haven't completed, who gives it and where, with a copyable `/way` command.

## v0.19.0 — 2026-11-26

- Settings dialog redesigned with tabs.
- Audit fixes: weapon proficiency rules (one-hand vs two-hand), settings import and region validation, per-source folder errors, saved lists with Lua comments, icon fetch failures, accessibility.
- Tests, a test workflow, an MIT license and a rewritten README.

## v0.18.2 — 2026-11-26

- Deploy workflow split into build and deploy jobs (fixes failed publishes).

## v0.18.1 — 2026-11-26

- Leveling path separates zones you can go to now from zones that need a filler zone first.

## v0.18.0 — 2026-11-26

- Zone level ranges and factions from Icy Veins' "Every Zone from 1 to 60" guide.
- Leveling path zone cards list each zone's dungeons.

## v0.17.0 — 2026-11-26

- Vendor and auction house prices are shown separately; vendor materials are preferred unless the auction house is much cheaper.
- Bartering (Legacy perk) vendor discount in the crafting tool.

## v0.16.0 — 2026-11-26

- Crafting list: "Add crafted upgrades" and "Clear list" buttons.

## v0.15.0 — 2026-11-26

- Rewards from quests you already completed are no longer suggested.
- Leveling path sits above the crafting list.

## v0.14.0 — 2026-11-26

- Leveling path and crafting list moved into a sidebar.
- Rings and trinkets are suggested as pairs, so both picks never come from the same quest.

## v0.13.0 — 2026-11-26

- Header shows only the version.

## v0.12.1 — 2026-11-26

- Version shown in the top bar.

## v0.12.0 — 2026-11-26

- Simpler upgrade cards: sources, auction house price and crafted price.
- Crafting list on the gear page with "Craft all", which opens the crafting tool.

## v0.11.0 — 2026-11-26

- Items without a known source are skipped.
- Quests are filtered by faction and class using Questie.

## v0.10.0 — 2026-11-26

- Missing reputation requirements are looked up in Wowhead item tooltips.
- Every slot always offers a quicker option you can actually reach.

## v0.9.0 — 2026-11-26

- Main/off spec selector, with cat/bear for feral druids.
- Test and placeholder items filtered out.

## v0.8.0 — 2026-11-26

- Crafting tool is scoped to a ruleset and faction instead of a character.

## v0.7.1 — 2026-11-26

- Fixes reading TradeSkillMaster and Questie files with Windows line endings.
- Inventory grouped by account; characters found in the WoW folder can be added in one click.

## v0.7.0 — 2026-11-26

- Leveling path editor with tier-ranked zones; gear suggestions follow the path.

## v0.6.0 — 2026-11-26

- Reputation items only suggested within reach of your current standing.
- Crafting tool shows buy and craft prices, known recipes and bind-on-pickup materials.

## v0.5.0 — 2026-11-26

- Crafting tool: recipe trees, materials from your characters' bags (TradeSkillMaster), shopping list, coin icons.

## v0.4.1 — 2026-11-26

- Fixes a settings crash and the browser offering to save the client secret as a password.
- Files are cache-busted per build.

## v0.4.0 — 2026-11-26

- Item sources from your local Questie install; reputation requirements taken into account.

## v0.3.0 — 2026-11-26

- Published on GitHub Pages instead of a Chrome extension.
- Specs detected from talents; stat weights replaced by a Questing / Dungeons / World PvP choice.
- Stat and comparison tooltips on the paper doll and upgrade list.

## v0.2.0 — 2026-11-26

- Character paper doll with an upgrade icon per slot and a prioritized upgrade list.
- Auction house prices and material costs from TradeSkillMaster.

## v0.1.0 — 2026-11-26

- First version: next upgrade per slot for two specs, built from Battle.net game data.
