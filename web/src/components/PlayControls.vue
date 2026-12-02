<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { activeSpecView, changeGoldLimit, chooseFeralForm, chooseGearFor, choosePlaystyle, feralFormGroup, gearForGroup, goldLimitText, playstyleGroup } from "../ui/play-controls.ts";
import { characterHeader } from "../ui/character-header.ts";
import ChoiceGroup from "./ChoiceGroup.vue";
import MoneyAmount from "./MoneyAmount.vue";
import { selectedCharacter, state } from "../state.ts";

const view = computed(function controlsView() {
  const character = selectedCharacter();
  if (character === null || !state.snapshots[character.slug]) {
    return null;
  }
  const snapshot = state.snapshots[character.slug];
  const header = characterHeader(character, snapshot);
  return {
    playstyle: playstyleGroup(character, snapshot),
    goldLimit: goldLimitText(character),
    money: header.money,
    spec: activeSpecView(character, snapshot),
    gearFor: gearForGroup(character, snapshot),
    feralForm: feralFormGroup(character, snapshot)
  };
});

function goldLimitChanged(event: Event): void {
  changeGoldLimit((event.target as HTMLInputElement).value);
}
</script>

<template>
  <template v-if="view">
    <fieldset class="pane-box">
      <legend>Where you play</legend>
      <div id="playstyle-choices" class="choices"><ChoiceGroup name="playstyle" :group="view.playstyle" @choose="choosePlaystyle" /></div>
      <p v-if="view.money !== null" class="pane-money">You have <MoneyAmount :copper="view.money" /></p>
      <label class="gold-limit">
        <span>Max per upgrade</span>
        <input id="gold-limit" name="gold-limit" type="number" min="0" step="1" inputmode="numeric" placeholder="no limit" aria-label="Max gold per upgrade" :value="view.goldLimit" @change="goldLimitChanged">
        <span>g</span>
      </label>
    </fieldset>
    <fieldset id="gear-for" class="pane-box">
      <legend>Gear for</legend>
      <div v-if="view.gearFor" id="gear-for-choices" class="choices"><ChoiceGroup name="gear-for" :group="view.gearFor" @choose="chooseGearFor" /></div>
      <p v-else class="pane-spec"><img v-if="view.spec.iconUrl" class="choice-icon" :src="view.spec.iconUrl" alt="">{{ view.spec.label }}</p>
      <div v-if="view.feralForm" id="feral-form-choices" class="choices"><ChoiceGroup name="feral-form" :group="view.feralForm" @choose="chooseFeralForm" /></div>
    </fieldset>
  </template>
</template>
