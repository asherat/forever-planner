<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { activeSpec, specPreset } from "../scoring.ts";
import { firstCraftSource, skippableDungeons, unskippedSources } from "../sources.ts";
import { formatMoney } from "../prices.ts";
import { state } from "../state.ts";
import type { Candidate, Character, SlotDefinition, Snapshot } from "../types.ts";
import { hideItem, skipDungeon } from "../ui/not-interested.ts";
import { isPicked, togglePick } from "../ui/gear-plan.ts";
import { auctionOnlyText, comparisonTooltip, gainView, goldShortOf, missingReputationText, offPathText, optionSubtitle, routeBadge, rowPrices } from "../ui/upgrade-card.ts";
import type { OptionKind } from "../ui/upgrade-card.ts";
import type { IconName } from "../ui/icons.ts";
import AppIcon from "./AppIcon.vue";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";
import MoneyAmount from "./MoneyAmount.vue";
import SourceLine from "./SourceLine.vue";
import WowheadLink from "./WowheadLink.vue";

const MAX_SOURCES_SHOWN = 2;
const KIND_PILLS: Record<OptionKind, { icon: IconName; text: string; title: string } | null> = {
  best: null,
  quicker: { icon: "quicker", text: "Quicker", title: "A smaller gain, but you can get it now" },
  onTheWay: { icon: "onTheWay", text: "On your way", title: "Free, from a quest or drop on your leveling path" },
  offPath: null
};

const props = defineProps<{ kind: OptionKind; candidate: Candidate; character: Character; snapshot: Snapshot; slotDefinition: SlotDefinition }>();

const isOffPath = computed(function offPathKind() {
  return props.kind === "offPath";
});

const offPathNote = computed(function offPathMessage() {
  if (!isOffPath.value) {
    return "";
  }
  return offPathText(props.candidate.item, props.snapshot, props.character);
});

const item = computed(function candidateItem() {
  return props.candidate.item;
});

const pill = computed(function kindPill() {
  return KIND_PILLS[props.kind];
});

const subtitle = computed(function rowSubtitle() {
  return optionSubtitle(props.candidate, props.snapshot);
});

const suffixName = computed(function bestSuffix() {
  if (!props.candidate.item.suffix) {
    return "";
  }
  return props.candidate.item.suffix.name;
});

const tooltip = computed(function rowTooltip() {
  return comparisonTooltip(props.slotDefinition, props.snapshot, props.character, props.candidate);
});

const gain = computed(function rowGain() {
  return gainView(props.candidate, props.character);
});

const badge = computed(function pathBadge() {
  return routeBadge(props.candidate);
});

const reputationNote = computed(function reputationText() {
  return missingReputationText(props.candidate.item, props.snapshot, offPathNote.value);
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

const prices = computed(function rowPriceList() {
  return rowPrices(props.candidate.item, firstCraftSource(sources.value), props.snapshot, props.character, props.candidate.gain, specPreset(activeSpec(props.character, props.snapshot)).unit);
});

const goldShortText = computed(function goldShort() {
  const money = goldShortOf(props.candidate.item, props.snapshot, props.character);
  if (money === null) {
    return "";
  }
  return "More than the " + formatMoney(money) + " you have";
});

const picked = computed(function isThisPicked() {
  return isPicked(props.character, props.slotDefinition.key, props.candidate.item);
});

const rowClasses = computed(function rowClass() {
  if (isOffPath.value) {
    return "upgrade-option is-off-path";
  }
  if (picked.value) {
    return "upgrade-option is-picked";
  }
  return "upgrade-option";
});

const pickButton = computed(function pickButtonView(): { icon: IconName; label: string } {
  if (isOffPath.value) {
    return { icon: "remove", label: "Remove " + props.candidate.item.name + " from your plan" };
  }
  if (picked.value) {
    return { icon: "check", label: props.candidate.item.name + " is in your plan" };
  }
  return { icon: "plus", label: "Add " + props.candidate.item.name + " to your plan" };
});

function pick(): void {
  togglePick(props.slotDefinition.key, props.candidate.item);
}

function rowClicked(event: MouseEvent): void {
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
  return skippableDungeons(props.candidate.item, props.snapshot, props.character, state).map(skipperFor);
});

const hasNotes = computed(function anyNotes() {
  return Boolean(offPathNote.value || reputationNote.value || badge.value);
});
</script>

<template>
  <div :class="rowClasses" @click="rowClicked">
    <div class="upgrade-item" tabindex="0">
      <ItemIcon :item="item" size="icon-medium" />
      <div class="upgrade-name">
        <span class="upgrade-title"><WowheadLink :item="item" /><span v-if="pill" class="upgrade-pill" :title="pill.title"><AppIcon :name="pill.icon" />{{ pill.text }}</span></span>
        <span class="upgrade-meta">{{ subtitle }}<template v-if="suffixName"> · {{ suffixName }}</template></span>
      </div>
      <ComparisonTooltip :tooltip="tooltip" extra-class="tooltip-comparison" />
    </div>
    <ul class="upgrade-sources">
      <li v-if="auctionOnly"><AppIcon name="auction" />{{ auctionOnly }}</li>
      <template v-else>
        <SourceLine v-for="row in shownSources" :key="row.key" :source="row.source" />
        <li v-if="moreSources" class="muted">{{ moreSources }}</li>
      </template>
    </ul>
    <div class="upgrade-prices">
      <span v-for="price in prices" :key="price.key" class="upgrade-price" :title="price.title"><span class="upgrade-price-amount">{{ price.label }} <MoneyAmount v-if="price.copper !== null" :copper="price.copper" short /></span><small v-if="price.note" class="upgrade-price-note">{{ price.note }}</small></span>
      <span v-if="goldShortText" class="upgrade-too-expensive" :title="goldShortText"><AppIcon name="tooExpensive" /><span class="visually-hidden">{{ goldShortText }}</span></span>
    </div>
    <div :class="gain.className"><strong v-if="gain.share">{{ gain.share }}</strong><small>{{ gain.amount }}</small></div>
    <div class="upgrade-actions">
      <button type="button" class="pick-toggle" :aria-label="pickButton.label" :title="pickButton.label" :aria-pressed="picked" @click="pick"><AppIcon :name="pickButton.icon" /></button>
      <span v-if="!isOffPath" class="upgrade-more">
        <button type="button" class="icon-button" :aria-label="'Not interested in ' + item.name" title="Not interested" @click="notInterested"><AppIcon name="notInterested" /></button>
        <button v-for="skipper in skippers" :key="skipper.name" type="button" class="icon-button" :aria-label="skipper.label" :title="skipper.label" @click="skipper.skip"><AppIcon name="skip" /></button>
      </span>
    </div>
    <p v-if="hasNotes" class="upgrade-notes">
      <span v-if="offPathNote" class="upgrade-off-path-note"><AppIcon name="locked" />{{ offPathNote }}</span>
      <span v-if="reputationNote" class="upgrade-requirement"><AppIcon name="locked" />{{ reputationNote }}</span>
      <span v-if="badge" :class="badge.className">{{ badge.text }}</span>
    </p>
  </div>
</template>
