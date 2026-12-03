# Professions page

[Back to the README](../README.md)

## Planning a profession

- The Professions page plans the cheapest way to level a profession from your current skill (read by the addon) to any target (the end of your next trainer rank unless you change it), with your auction house and vendor prices. It prefers sure skill-ups: a recipe that is about to turn green or grey is only used when it stays cheaper over the next few points, not just the next one. When a recipe uses a part you also craft (Thick Armor Kits for Mystic Thick Armor Kits), it makes the parts while they still give sure skill-ups and the item from them afterwards, rather than switching back and forth. Parts left over from a craft that makes several (Gold Power Cores come 3 at a time) are kept for the next step that needs them, and that step's note says to keep them.
- Every plan comes in two kinds, side by side as tabs, so you can compare them at a glance. **Easy leveling** keeps what you spend low: it only counts what a vendor pays back for what you make, and it may spend at most 10% more than the cheapest way to get there to get more of that back. **Profit: sell what you make** also counts selling it on the auction house and disenchanting it, so the plan can cost less in the end, but it spends more up front and you have to sell what you make. Each tab shows what its plan costs, gets back and nets, and the Profit tab says how much of the money back needs auction house sales. "Make a plan" makes both; each tab keeps its own ticks and skipped patterns.
- Each step says what to craft and about how many times: orange recipes always give a point, yellow and green ones less often, so the plan counts the extra crafts.
- Crafting a recipe's own components counts as skill too, and what one step makes is kept for later steps.
- You choose whether recipes with a cooldown are crafted (with the waiting time shown) or their products bought. That choice and the Working Overtime and Bartering perks sit in the line under the form: click it to change them.
- Each buy list can be copied for TSM, Auctionator or as plain text.

## Stages and checklists

- The plan is split by trainer rank (Apprentice, Journeyman, Expert, Artisan), with when to train the next rank. Each stage lists its recipes to learn (trainer, or a pattern with where to get it and its price), the materials to buy for it, and its cost with a running total. The side panel adds up everything still to buy. A recipe only a quest teaches, or one Forever doesn't have yet, is only used once you know it.
- Each stage is a numbered checklist in the order you play it: first what it needs (training, recipes, tools), then each other character to log into (collect, buy, craft, mail), then your crafter at the auction house and vendor, at the bank and mailbox, and finally the crafting steps.
- Expert and Artisan recipes and rank training name the trainer you need (like "Artisan Leatherworker: Una in Thunder Bluff"), linked to Wowhead and the map, when Questie is connected. Hover a step's item to see its recipe for one craft.
- Each pattern to buy says what skipping it does to the plan, for example "Skip this pattern: the plan costs 1g 20s more" (counting the money back, like the running total). Skipping makes the plan again without it, and the skipped patterns under the plan title can be brought back. On Easy leveling, a skip that would only save money by spending more up front says how much more you'd spend instead.
- The plan already leaves out patterns that don't pay for themselves: it also plans without them and keeps the cheaper plan, so making a long plan can take a few seconds; the button says "Making the plan…" meanwhile.
- Tools count: enchants need the right rod and smithing needs a Blacksmith Hammer. The plan gets each tool at the first step that needs it (crafting a rod, buying a hammer), and skips tools you already have.

## Your characters' materials

- With your WoW folder connected, materials your characters already have (bags, bank, mail, from TSM) are used first, stage by stage, and the plan says who has them.
- A material that's cheaper to craft yourself is listed as its own materials, with a "First craft …" line at the top of the step that needs it, when your character has the profession for it; otherwise it's priced and bought ready-made.
- Untick one of your other characters in the side list to leave its materials out of that plan, for example materials you've set aside for that character's own profession. The plan buys them instead.

## Saved plans

- Your plan is saved per character and profession. Tick every line as you go and come back later. Under "Get ready", each character to log into, your auction house and vendor shopping, and your bank and mailbox show how many ticks are done and what's left to pay. Once everything in a character's list or the shopping list is ticked, it folds to one line; the chevron opens it again. What you tick as made counts as made right away, so later steps use it, until a Refresh reads your bags with it in them.
- A saved plan keeps its recipes and steps, but its costs are always today's auction house prices: Refresh after TSM updates and every step, stage and the whole plan show what they cost now. "Make a new plan" picks the recipes again with today's prices.
- Plans count the money you get back for what you make and don't use later. On Easy leveling that's only what a vendor pays, which is sure. On Profit it also counts selling it on the auction house (as often as that item sells, at most at the price it really sells for, and only about as many as sell in a day) and disenchanting it (green or better armor and weapons, when one of your characters has Enchanting; read from your TSM install), whichever pays most: plans get cheaper, but you have to sell it. Each step shows its cost, money back and net on the right; hover for the details. Each step says how much and how, each stage shows its cost and money back, and the total shows the net cost. Recipes are picked on that net cost, so a plan can lean toward crafts that sell or disenchant well.
- Your plan doesn't change by itself when prices change, but if a new plan from your current skill would now be clearly cheaper (at least 1g and 10%), the plan says how much and offers to make it.
- Steps below your skill and patterns you know tick themselves after a Refresh, and From skill moves up to your current skill (a /reload in game saves it for the addon).

## Comparing professions

- "Compare professions" shows what every primary crafting profession costs a new character to level to 150, 225 and 300 from scratch on your auction house, cheapest first. Secondary professions aren't compared, since they give no legacy points.
- A character with two primary professions can only plan its own, plus Cooking and First Aid.
