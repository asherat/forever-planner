# Gear page

[Back to the README](../README.md)

## Gear planner

- Shows your character the way the game's character pane does: your name, level and class in its title bar, your gear in the slots around your character, and your options in two boxes at the bottom. A slot with a pick in your plan has a ✓; otherwise a slot with an upgrade shows how much it adds to your whole gear ("+10%"). An empty slot shows its pick, or its best upgrade, faded inside it. Hover a slot to compare what you wear with the best upgrade or your pick, side by side; click it to jump to that slot's upgrades.
- Lists upgrades in order of value, one row each: for each slot the best upgrade within reach, a quicker option you can get now (marked Quicker) and sometimes one on your way. Each row shows the item, where to get it (with an icon for quest, drop, vendor, auction house or craft), its price (rounded; hover for the exact amount and the gold per point), and its gain as a share of your gear. The + button or a click on the row adds it to your plan; the eye and skip icons beside it are Not interested and Skip <dungeon>.
- Reads your specs from your talents and lets you choose main or off spec, cat or bear for feral druids, whether you mostly quest or run dungeons, and the most gold you want to spend on one upgrade. Questing on a PvP realm automatically values stamina more, since other players will attack you.
- Only suggests items you can actually get: right faction and class, reputation within reach, quests you haven't completed, a known source, and items the game has released. Battleground rewards need their battleground's reputation (Warsong Outriders or Silverwing Sentinels for Warsong Gulch, for example); what they cost in honor and marks isn't known, so check that at the vendor.
- Item effects count where they can be valued. Procs ("Chance on hit", on weapons, armor or trinkets) count their damage as damage per second and a stat buff as that stat on average over a fight; procs on something other than a weapon go off on your main hand's hits. A trinket's Use: buff counts as the stat it gives times the share of its cooldown it lasts. A few "Equip:" effects count as their stat. Attack and casting speed (Kiss of the Spider, Mind Quickening Gem) count as haste, 10 haste rating per 1% as in the Forever simulator, but only for a spec that uses that speed: casting speed does nothing for a rogue. Hover an item to see how each of its effects was counted, or that it wasn't (stuns, slows, heals and the like).
- Your character's gold shows in the "Where you play" box. An upgrade whose cheapest way to get it costs more gets a red coin icon next to its price (hover: "More than the 33g 68s you have"), and your gear plan adds up what its picks cost to buy next to your gold.
- Quest names, vendors and mobs that drop an item link to their Wowhead page. Dungeon bosses are named with their dungeon, even the ones Questie has no location for.
- "Skip <dungeon>" on an upgrade stops counting that dungeon's drops and quests. It isn't offered for an item you already have, since the upgrade is then the copy you have.

## Leveling path

- Pick the zones you want to level in. The planner suggests three zones for your next levels, best first; "Show all zones" lists the rest. Hover a zone to see its notes and dungeons on its map. The planner knows each zone's level range and asks how to fill gaps between zones.
- Gear suggestions follow your path: quest rewards and drops only count for zones on it.
- Zones you've finished (you reached the level you planned to leave them at) drop off the path by themselves, so it always starts where you are.

## Maps

- Hover a zone in the leveling path, a vendor, drop, quest giver or dungeon entrance, or a recipe source to see where it is: the game's own continent map with the zone marked, and the zone map with a pin at the exact coordinates.
- Click coordinates in your gear plan to copy a `/way` command for Questie or TomTom.

## Your gear plan

- Click the upgrades you want, as many as you like; picked rows get a gold stripe and a ✓. Click again to unpick.
- Each spec keeps its own plan: switching between main and off spec, or between cat and bear, switches the plan and the picks on the paper doll.
- The plan on the right, under your leveling path, lists your picks grouped by where to get them: things to buy on the auction house and to craft first, then each zone of your path in order with its dungeons, then other places. Vendor buys are listed under the vendor's zone. Picked slots get a ✓ on the paper doll. Quests show their next step, who gives it and the chain progress; drops and vendors show who and where.
- Gear this character already has in its bags, bank or mail (from TSM) shows as "You have it", first in the plan. Gear on your other characters isn't counted, since the planner can't tell whether it's soulbound. Crafting costs count all materials at market price, so you can compare them fairly with buying.
- Refresh drops picks you've equipped or outgrown.
- A pick that's no longer on your path (its zone dropped off, or you changed the path), that only drops in a dungeon you skipped, or that needs a reputation more than one standing above yours, stays in your plan, marked in red: in its slot's upgrades as a row with a red stripe, the reason under it and an × to remove it, and in the plan on the right.
- "Craft all" opens your crafted picks in the [crafting tool](crafting.md).
