import "../legacy.ts";
import { guideZone, isEmptyLeg, MAX_CHARACTER_LEVEL, nextZoneSuggestions, routeEndLevel, routeLegs } from "../route.ts";
import type { PendingGap } from "../route.ts";
import type { Character, GuideZone, RouteLeg, Snapshot } from "../types.ts";
import { hasMap, zoneMapAttributes } from "./map-target.ts";
import type { MapAttributes } from "./map-target.ts";
import { tierColor } from "./tiers.ts";
import { selectedCharacter, state } from "../state.ts";

const FILLER_ZONES_SHOWN = 3;

export interface RoutePanelState {
  character: Character;
  snapshot: Snapshot;
}

export interface RouteLegRow {
  key: string;
  leg: RouteLeg;
  index: number;
  isEmpty: boolean;
  nextZone: string;
}

export type PathStatus = "open" | "empty-levels" | "done";

export interface ZoneSuggestions {
  ready: GuideZone[];
  later: GuideZone[];
}

export interface ZoneChoiceRow {
  zone: GuideZone;
  label: string;
}

export interface ZoneFiller {
  zone: GuideZone;
  classes: string;
  text: string;
}

export function routeLegTier(zone: GuideZone | null): string {
  if (zone === null) {
    return "C";
  }
  return zone.tier;
}

export function routeLegClasses(leg: RouteLeg, tier: string, level: number): string {
  const classNames = ["route-leg", tierColor(tier)];
  if (level >= leg.fromLevel && level < leg.toLevel) {
    classNames.push("route-leg-current");
  }
  if (level >= leg.toLevel) {
    classNames.push("route-leg-done");
  }
  return classNames.join(" ");
}

export function routeLegMapAttributes(zone: GuideZone | null): MapAttributes {
  if (zone === null) {
    return {};
  }
  return zoneMapAttributes(zone);
}

export function routeZoneLabelClasses(attributes: MapAttributes): string {
  if (hasMap(attributes)) {
    return "route-leg-zone has-map";
  }
  return "route-leg-zone";
}

export function routeZoneTabIndex(zone: GuideZone | null): number | undefined {
  if (zone === null) {
    return undefined;
  }
  return 0;
}

export function routeLegWarnings(leg: RouteLeg, zone: GuideZone | null): string[] {
  const found: string[] = [];
  if (zone === null) {
    return found;
  }
  if (leg.toLevel > zone.maxLevel + 1) {
    found.push(" past the zone's range, quests turn green");
  }
  if (leg.fromLevel + 1 < zone.minLevel) {
    found.push(" · starts before the zone's level " + zone.minLevel + ", quests will be harder");
  }
  return found;
}

export function currentRoutePanel(): RoutePanelState | null {
  const character = selectedCharacter();
  if (character === null || !state.snapshots[character.slug]) {
    return null;
  }
  return { character: character, snapshot: state.snapshots[character.slug] };
}

export function routePanelLegs(panel: RoutePanelState | null): RouteLeg[] {
  if (panel === null) {
    return [];
  }
  return routeLegs(panel.character, panel.snapshot);
}

function legRow(leg: RouteLeg, index: number, all: RouteLeg[]): RouteLegRow {
  let nextZone = "";
  if (index + 1 < all.length && all[index + 1].zone !== null) {
    nextZone = String(all[index + 1].zone);
  }
  return { key: index + "-" + leg.zone, leg: leg, index: index, isEmpty: isEmptyLeg(leg), nextZone: nextZone };
}

export function routeLegRows(legs: RouteLeg[]): RouteLegRow[] {
  return legs.map(legRow);
}

export function routePanelEnd(panel: RoutePanelState | null): number {
  if (panel === null) {
    return 0;
  }
  return routeEndLevel(panel.character, panel.snapshot);
}

export function routePathStatus(endLevel: number, legs: RouteLeg[]): PathStatus {
  if (endLevel < MAX_CHARACTER_LEVEL) {
    return "open";
  }
  if (legs.some(isEmptyLeg)) {
    return "empty-levels";
  }
  return "done";
}

export function nextZoneQuestion(legs: RouteLeg[], endLevel: number): string {
  if (legs.length === 0) {
    return "Where are you leveling now?";
  }
  return "From level " + endLevel + ", where next?";
}

export function routeZoneSuggestions(panel: RoutePanelState | null, legs: RouteLeg[], endLevel: number): ZoneSuggestions {
  if (panel === null) {
    return { ready: [], later: [] };
  }
  let previousZone: string | null = null;
  if (legs.length > 0) {
    previousZone = legs[legs.length - 1].zone;
  }
  return nextZoneSuggestions(endLevel, panel.snapshot.factionType, previousZone);
}

function readyChoice(zone: GuideZone): ZoneChoiceRow {
  return { zone: zone, label: zone.minLevel + "–" + zone.maxLevel };
}

function laterChoice(zone: GuideZone): ZoneChoiceRow {
  return { zone: zone, label: "starts at " + zone.minLevel };
}

export function readyZoneChoices(zones: GuideZone[]): ZoneChoiceRow[] {
  return zones.map(readyChoice);
}

export function laterZoneChoices(zones: GuideZone[]): ZoneChoiceRow[] {
  return zones.map(laterChoice);
}

export function zoneToggleText(showsAll: boolean, hiddenCount: number): string {
  if (showsAll) {
    return "Show fewer zones";
  }
  return "Show all zones (" + hiddenCount + " more)";
}

export function showsZoneToggle(showsAll: boolean, hiddenCount: number): boolean {
  return hiddenCount > 0 || showsAll;
}

export function zoneChoiceClasses(zone: GuideZone, attributes: MapAttributes): string {
  const classNames = ["zone-choice", tierColor(zone.tier)];
  if (hasMap(attributes)) {
    classNames.push("has-map");
  }
  return classNames.join(" ");
}

function zoneFiller(zone: GuideZone, text: string): ZoneFiller {
  return { zone: zone, classes: "route-gap-option " + tierColor(zone.tier), text: text };
}

function removedZonesOf(leg: RouteLeg): string[] {
  return leg.removedZones || [];
}

export function emptyLevelsQuestion(leg: RouteLeg): string {
  return "Levels " + leg.fromLevel + "–" + leg.toLevel + " are empty (you removed " + removedZonesOf(leg).join(" and ") + "). Where do you want to level instead?";
}

export function emptyLevelsFillers(leg: RouteLeg, nextZone: string, factionType: string): ZoneFiller[] {
  const removedZones = removedZonesOf(leg);
  const fillers: ZoneFiller[] = [];
  for (const zone of nextZoneSuggestions(leg.fromLevel, factionType, nextZone).ready) {
    if (removedZones.indexOf(zone.name) === -1 && fillers.length < FILLER_ZONES_SHOWN) {
      fillers.push(zoneFiller(zone, " " + zone.name + " from " + leg.fromLevel + " to " + leg.toLevel));
    }
  }
  return fillers;
}

export function emptyLevelsEarlyText(leg: RouteLeg, nextZone: string): string {
  let text = "Start " + nextZone + " at " + leg.fromLevel;
  const next = guideZone(nextZone);
  if (next !== null && next.minLevel > leg.fromLevel + 1) {
    text += " (quests will be harder)";
  }
  return text;
}

export function gapQuestionText(gap: PendingGap): string {
  return gap.zone + " starts at level " + gap.startLevel + ", but your path reaches " + gap.fromLevel + ". How do you want to close the gap?";
}

export function stayInZoneText(gap: PendingGap, legs: RouteLeg[]): string {
  if (legs.length === 0) {
    return "";
  }
  return "Stay in " + legs[legs.length - 1].zone + " until " + gap.startLevel;
}

export function gapFillerChoices(gap: PendingGap, factionType: string): ZoneFiller[] {
  const fillers: ZoneFiller[] = [];
  for (const zone of nextZoneSuggestions(gap.fromLevel, factionType, gap.zone).ready.slice(0, FILLER_ZONES_SHOWN)) {
    fillers.push(zoneFiller(zone, " Fill " + gap.fromLevel + "–" + gap.startLevel + " in " + zone.name));
  }
  return fillers;
}

export function gapEarlyStartText(gap: PendingGap): string {
  return "Start " + gap.zone + " early at " + gap.fromLevel + " (quests will be harder)";
}
