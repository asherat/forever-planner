<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { activeSpec, specPreset } from "../scoring.ts";
import { firstCraftSource, itemReputationRequirement, meetsReputation, reputationRequirementText, skippableDungeons, unskippedSources } from "../sources.ts";
import { state } from "../state.ts";
import type { Candidate, Character, SlotDefinition, Snapshot } from "../types.ts";
import { hideItem, skipDungeon } from "../ui/not-interested.ts";
import { isPicked, togglePick } from "../ui/gear-plan.ts";
import { auctionOnlyText, comparisonTooltip, gainText, goldShortOf, offPathText, optionSubtitle, priceParts, routeBadge } from "../ui/upgrade-card.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";
import MoneyAmount from "./MoneyAmount.vue";
import SourceLine from "./SourceLine.vue";
import WowheadLink from "./WowheadLink.vue";

const MAX_SOURCES_SHOWN = 2;

const props = defineProps<{ label: string; candidate: Candidate; character: Character; snapshot: Snapshot; slotDefinition: SlotDefinition; offPath?: boolean }>();

const offPathNote = computed(function offPathMessage() {
  if (!props.offPath) {
    return "";
  }
  return offPathText(props.candidate.item, props.snapshot, props.character);
});

const item = computed(function candidateItem() {
  return props.candidate.item;
});

const subtitle = computed(function cardSubtitle() {
  return optionSubtitle(props.candidate, props.snapshot);
});

const tooltip = computed(function cardTooltip() {
  return comparisonTooltip(props.slotDefinition, props.snapshot, props.character, props.candidate);
});

const gain = computed(function cardGain() {
  return gainText(props.candidate, props.character);
});

const suffixNote = computed(function randomStatsNote() {
  if (!props.candidate.item.suffix) {
    return "";
  }
  return "Comes with random stats. Best for you: " + props.candidate.item.suffix.name + ".";
});

const badge = computed(function pathBadge() {
  return routeBadge(props.candidate);
});

const reputationNote = computed(function reputationText() {
  if (itemReputationRequirement(props.candidate.item) === null || meetsReputation(props.candidate.item, props.snapshot)) {
    return "";
  }
  return reputationRequirementText(props.candidate.item, props.snapshot);
});

const sources = computed(function itemSources() {
  return unskippedSources(props.candidate.item, props.snapshot, props.character, state);
});

const auctionOnly = computed(function onlyOnAuctionHouse() {
  return auctionOnlyText(props.candidate.item, props.snapshot, props.character);
});

function sourceRow(source: (typeof sources.value)[number], index: number) {
  return { key: index, source: source };
}

const shownSources = computed(function sourcesShown() {
  return sources.value.slice(0, MAX_SOURCES_SHOWN).map(sourceRow);
});

const moreSources = computed(function hiddenSources() {
  if (sources.value.length <= MAX_SOURCES_SHOWN) {
    return "";
  }
  return "+" + (sources.value.length - MAX_SOURCES_SHOWN) + " more";
});

const craftSource = computed(function craftOf() {
  return firstCraftSource(sources.value);
});

function pricePart(part: ReturnType<typeof priceParts>[number], index: number) {
  return { key: index, part: part, isMoney: part.kind === "money" };
}

const prices = computed(function priceLine() {
  return priceParts(props.candidate.item, craftSource.value, props.snapshot, props.character, props.candidate.gain, specPreset(activeSpec(props.character, props.snapshot)).unit).map(pricePart);
});

const goldYouHave = computed(function goldShort() {
  return goldShortOf(props.candidate.item, props.snapshot, props.character);
});

const dungeons = computed(function cardDungeons() {
  return skippableDungeons(props.candidate.item, props.snapshot, props.character, state);
});

const picked = computed(function isThisPicked() {
  return isPicked(props.character, props.slotDefinition.key, props.candidate.item);
});

const cardClasses = computed(function cardClass() {
  if (props.offPath) {
    return "option option-off-path";
  }
  if (picked.value) {
    return "option picked";
  }
  return "option";
});

const pickLabel = computed(function pickText() {
  if (props.offPath) {
    return "Remove from plan";
  }
  if (picked.value) {
    return "Picked ✓";
  }
  return "Pick";
});

function pick(): void {
  togglePick(props.slotDefinition.key, props.candidate.item);
}

function cardClicked(event: MouseEvent): void {
  if ((event.target as HTMLElement).closest("a, button")) {
    return;
  }
  pick();
}

function notInterested(): void {
  hideItem(props.candidate.item.id);
}

function skipperFor(dungeonName: string) {
  return {
    name: dungeonName,
    label: "Skip " + dungeonName,
    skip: function skipThisDungeon() {
      skipDungeon(dungeonName);
    }
  };
}

const skippers = computed(function dungeonSkippers() {
  return dungeons.value.map(skipperFor);
});
</script>

<template>
  <div :class="cardClasses" @click="cardClicked">
    <div class="option-label">{{ label }}</div>
    <div class="option-heading" tabindex="0">
      <ItemIcon :item="item" size="icon-medium" />
      <div class="option-title">
        <WowheadLink :item="item" />
        <span class="muted">{{ subtitle }}</span>
      </div>
      <ComparisonTooltip :tooltip="tooltip" extra-class="tooltip-comparison" />
    </div>
    <div class="gains"><span :class="gain.className">{{ gain.text }}</span></div>
    <div v-if="offPathNote" class="option-off-path-note">{{ offPathNote }}</div>
    <div v-if="suffixNote" class="option-note">{{ suffixNote }}</div>
    <div v-if="badge" :class="badge.className">{{ badge.text }}</div>
    <div v-if="reputationNote" class="option-requirement">{{ reputationNote }}</div>
    <ul v-if="auctionOnly" class="sources">
      <li>{{ auctionOnly }}</li>
    </ul>
    <ul v-else class="sources">
      <SourceLine v-for="row in shownSources" :key="row.key" :source="row.source" />
      <li v-if="moreSources" class="muted">{{ moreSources }}</li>
    </ul>
    <div v-if="prices.length" class="option-price">
      <template v-for="price in prices" :key="price.key">
        <MoneyAmount v-if="price.isMoney" :copper="price.part.copper" />
        <template v-else>{{ price.part.text }}</template>
      </template>
    </div>
    <div v-if="goldYouHave !== null" class="option-price-note verdict-bad">{{ "More than the " }}<MoneyAmount :copper="goldYouHave" />{{ " you have" }}</div>
    <div class="option-actions">
      <button v-if="offPath" type="button" class="pick-button" @click="pick">{{ pickLabel }}</button>
      <template v-else>
        <button type="button" class="pick-button" :aria-pressed="picked" @click="pick">{{ pickLabel }}</button>
        <button type="button" class="link" @click="notInterested">Not interested</button>
        <button v-for="skipper in skippers" :key="skipper.name" type="button" class="link" @click="skipper.skip">{{ skipper.label }}</button>
      </template>
    </div>
  </div>
</template>
