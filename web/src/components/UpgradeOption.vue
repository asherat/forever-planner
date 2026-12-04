<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { unskippedSources } from "../sources.ts";
import { state } from "../state.ts";
import type { Candidate, Character, SlotDefinition, Snapshot } from "../types.ts";
import { hideItem } from "../ui/not-interested.ts";
import { isPicked, togglePick } from "../ui/gear-plan.ts";
import { auctionOnlyText, comparisonTooltip, gainView, missingReputationText, optionSubtitle, routeBadge } from "../ui/upgrade-card.ts";
import type { OptionKind } from "../ui/upgrade-card.ts";
import { goldShortWarning, moreSourcesText, optionDungeonSkippers, optionOffPathNote, optionPickButton, optionPrices, optionRowClass, shownSourceRows, suffixNameOf } from "../ui/upgrade-option.ts";
import type { IconName } from "../ui/icons.ts";
import AppIcon from "./AppIcon.vue";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";
import MoneyAmount from "./MoneyAmount.vue";
import SourceLine from "./SourceLine.vue";
import WowheadLink from "./WowheadLink.vue";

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
  return optionOffPathNote(props.kind, props.candidate.item, props.snapshot, props.character);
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
  return suffixNameOf(props.candidate.item);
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

const shownSources = computed(function sourcesShown() {
  return shownSourceRows(sources.value);
});

const moreSources = computed(function hiddenSources() {
  return moreSourcesText(sources.value);
});

const prices = computed(function rowPriceList() {
  return optionPrices(props.candidate, sources.value, props.snapshot, props.character);
});

const goldShortText = computed(function goldShort() {
  return goldShortWarning(props.candidate.item, props.snapshot, props.character);
});

const picked = computed(function isThisPicked() {
  return isPicked(props.character, props.slotDefinition.key, props.candidate.item);
});

const rowClasses = computed(function rowClass() {
  return optionRowClass(props.kind, picked.value);
});

const pickButton = computed(function pickButtonView() {
  return optionPickButton(props.kind, picked.value, props.candidate.item);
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

const skippers = computed(function dungeonSkippers() {
  return optionDungeonSkippers(props.candidate.item, props.snapshot, props.character);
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
