<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import DataStatusChip from "./DataStatusChip.vue";
import { BARTERING_CHOICES, chooseBarteringRank, selectedBarteringRank } from "../ui/bartering.ts";
import { listedCharacters, selectedCharacter, state } from "../state.ts";
import { MAX_SKILL, WORKING_OVERTIME_CHOICES, optionsSummary, characterSkill, chooseCharacter, choosePlanPath, chooseProfession, discardGuide, guideForm, madeLine, makeGuide, newPlanHint, openPlanPath, otherPlanPath, remakeFromSkill, professionChoices, savedGuide, ignoredCharactersOf, skipPattern, skippedPatternRows, toggleBought, toggleIgnoredCharacter, togglePrep, toggleSteps, toggleTask, unskipPattern } from "../ui/profession-page.ts";
import { compareProfessions, comparison, comparisonNote, comparisonRows, hideComparison, refreshComparison } from "../ui/profession-comparison.ts";
import { planning, planningLabel, whilePlanning } from "../ui/planning.ts";
import { bankTaking, costStillToBuy, guideSummary, otherCharacterTaking, planTabTitle, planTabs, planTotals, shoppingRows, stageRows, toggleStageBought } from "../ui/profession-stage-rows.ts";
import type { StageRow } from "../ui/profession-stage-rows.ts";
import type { PlanPath, PrepTick } from "../types.ts";
import ProfessionComparison from "./ProfessionComparison.vue";
import ProfessionPlanTabs from "./ProfessionPlanTabs.vue";
import ProfessionGuideSidebar from "./ProfessionGuideSidebar.vue";
import ProfessionGuideStage from "./ProfessionGuideStage.vue";

const optionsText = computed(function optionsLine() {
  return optionsSummary(guideForm.workingOvertimeRank, barteringRank.value, guideForm.usesCooldowns);
});

const showsStageTotals = computed(function severalStages() {
  return stages.value.length > 1;
});

const characters = computed(function characterChoices() {
  return listedCharacters().map(function optionOf(character) {
    return { slug: character.slug, name: character.displayName };
  });
});

const selectedSlug = computed(function selectedSlugView() {
  return state.settings.selectedCharacterSlug || "";
});

const professions = computed(function professionOptions() {
  return professionChoices(selectedCharacter());
});

const barteringRank = computed(function barteringRankView() {
  return selectedBarteringRank();
});

function barteringChosen(event: Event): void {
  chooseBarteringRank(Number((event.target as HTMLSelectElement).value) || 0);
}

const skill = computed(function currentSkill() {
  return characterSkill(selectedCharacter(), guideForm.profession);
});

const openPath = computed(function openPathView() {
  return openPlanPath();
});

const saved = computed(function savedPlan() {
  return savedGuide(selectedCharacter(), guideForm.profession, openPath.value);
});

const otherSaved = computed(function otherSavedPlan() {
  return savedGuide(selectedCharacter(), guideForm.profession, otherPlanPath(openPath.value));
});

const otherTotals = computed(function otherPlanTotals() {
  if (otherSaved.value === null) {
    return null;
  }
  return planTotals(otherSaved.value, skill.value, selectedCharacter());
});

function characterToggled(name: string): void {
  if (saved.value !== null) {
    toggleIgnoredCharacter(saved.value, name);
  }
}

const hasNoPrices = computed(function pricesMissing() {
  return state.tsm === null || state.tsm.scope === null;
});

const makeLabel = computed(function makeButtonLabel() {
  if (saved.value !== null || otherSaved.value !== null) {
    return planningLabel("form", "Make new plans");
  }
  return planningLabel("form", "Make a plan");
});

const freshPlanLabel = computed(function freshPlanButtonLabel() {
  return planningLabel("hint", "Make a new plan");
});

async function formPlanMade(): Promise<void> {
  const first = openPath.value;
  const second = otherPlanPath(first);
  await whilePlanning("form", function makeOpenPlan() {
    makeGuide(first);
  });
  await whilePlanning("tab:" + second, function makeOtherPlan() {
    makeGuide(second);
  });
}

function tabChosen(path: PlanPath): void {
  choosePlanPath(path);
  refreshComparison();
}

function missingPlanMade(): void {
  const path = openPath.value;
  whilePlanning("tab:" + path, function makeMissingPlan() {
    makeGuide(path);
  });
}

const missingPlanLabel = computed(function missingPlanButtonLabel() {
  return planningLabel("tab:" + openPath.value, "Make this plan");
});

const openTitle = computed(function openPathTitle() {
  return planTabTitle(openPath.value);
});

const comparedRows = computed(function comparedRowsView() {
  return comparisonRows(selectedCharacter());
});

const hasComparison = computed(function anyComparison() {
  return comparedRows.value.length > 0;
});

const comparedNote = computed(function comparedNoteView() {
  return comparisonNote(openPath.value);
});

const stages = computed(function stagesView() {
  if (saved.value === null) {
    return [];
  }
  return stageRows(saved.value, skill.value, selectedCharacter());
});

const newPlan = computed(function newPlanView() {
  return newPlanHint(saved.value, selectedCharacter(), skill.value);
});

function freshPlanMade(): void {
  const current = saved.value;
  const hint = newPlan.value;
  if (current !== null && hint !== null) {
    whilePlanning("hint", function remakeFromHint() {
      remakeFromSkill(current, hint.from);
    });
  }
}

const summary = computed(function summaryView() {
  if (saved.value === null) {
    return null;
  }
  return guideSummary(saved.value, stages.value);
});

const made = computed(function madeView() {
  if (summary.value === null) {
    return "";
  }
  return madeLine(summary.value.made, skill.value);
});

const tabs = computed(function tabsView() {
  return planTabs(openPath.value, summary.value, otherTotals.value, planning.key);
});

const showsTabs = computed(function tabsShown() {
  return saved.value !== null || otherSaved.value !== null || hasComparison.value;
});

const isMissingPlan = computed(function openPlanMissing() {
  return saved.value === null && otherSaved.value !== null;
});

const shopping = computed(function shoppingView() {
  return shoppingRows(stages.value);
});

const otherCharacters = computed(function otherCharactersView() {
  return otherCharacterTaking(stages.value, selectedCharacter(), ignoredCharactersOf(saved.value));
});

const bank = computed(function bankView() {
  return bankTaking(stages.value, selectedCharacter());
});

const materialsCost = computed(function costLeft() {
  return costStillToBuy(stages.value);
});

function characterChosen(event: Event): void {
  chooseCharacter((event.target as HTMLSelectElement).value);
}

function professionChosen(event: Event): void {
  chooseProfession((event.target as HTMLSelectElement).value);
}

function stepToggled(indexes: number[]): void {
  if (saved.value !== null) {
    toggleSteps(saved.value, indexes);
  }
}

function prepToggled(tick: PrepTick): void {
  if (saved.value !== null) {
    togglePrep(saved.value, tick);
  }
}

function materialToggled(key: string): void {
  if (saved.value !== null) {
    toggleBought(saved.value, key);
  }
}

function taskToggled(key: string): void {
  if (saved.value !== null) {
    toggleTask(saved.value, key);
  }
}

function stageToggled(stage: StageRow): void {
  if (saved.value !== null) {
    toggleStageBought(saved.value, stage);
  }
}

function comparedChosen(profession: string): void {
  chooseProfession(profession);
}

function patternSkipped(recipeId: number): void {
  const current = saved.value;
  if (current !== null) {
    whilePlanning("skip:" + recipeId, function remakeWithoutPattern() {
      skipPattern(current, recipeId);
    });
  }
}

function patternUnskipped(recipeId: number): void {
  const current = saved.value;
  if (current !== null) {
    whilePlanning("undo:" + recipeId, function remakeWithPattern() {
      unskipPattern(current, recipeId);
    });
  }
}

function undoLabel(recipeId: number): string {
  return planningLabel("undo:" + recipeId, "Undo");
}

const skippedPatterns = computed(function skippedPatternsView() {
  if (saved.value === null) {
    return [];
  }
  return skippedPatternRows(saved.value);
});

const hasSkippedPatterns = computed(function anySkippedPatterns() {
  return skippedPatterns.value.length > 0;
});

function discard(): void {
  discardGuide(guideForm.profession, openPath.value);
}
</script>

<template>
  <header class="page-heading">
    <h1>Professions</h1>
    <p class="muted">The cheapest way to level a profession at today's prices.</p>
    <details class="page-help">
      <summary>How the plan works</summary>
      <p class="muted">Every plan comes in two kinds, side by side in the tabs. Easy leveling keeps what you spend low and only counts what a vendor pays for what you make. Profit also counts selling it on the auction house: it can cost less in the end, but only if those sales happen.</p>
      <p class="muted">Orange recipes always give a skill point; yellow and green ones give one less often, so the plan counts the extra crafts. The Working Overtime Legacy perk raises that chance by 4% a rank; pick your rank and the plan counts fewer crafts. Crafting a recipe's own components gives skill too. Each trainer rank has its own recipes to learn and materials to buy, and steps below your skill tick themselves.</p>
    </details>
    <DataStatusChip />
  </header>

  <section class="panel guide-form">
    <label>Character
      <select :value="selectedSlug" @change="characterChosen">
        <option v-for="character in characters" :key="character.slug" :value="character.slug">{{ character.name }}</option>
      </select>
    </label>
    <label>Profession
      <select :value="guideForm.profession" @change="professionChosen">
        <option v-for="profession in professions" :key="profession.name" :value="profession.name">{{ profession.label }}</option>
      </select>
    </label>
    <label>Skill
      <span class="guide-skill-range"><input v-model.number="guideForm.from" type="number" min="1" :max="MAX_SKILL - 1" aria-label="From skill">→<input v-model.number="guideForm.to" type="number" min="2" :max="MAX_SKILL" aria-label="To skill"></span>
    </label>
    <button type="button" class="primary" :disabled="hasNoPrices || planning.busy" @click="formPlanMade">{{ makeLabel }}</button>
    <button type="button" class="link" :disabled="hasNoPrices" @click="compareProfessions">Compare professions</button>
    <details class="guide-options">
      <summary>{{ optionsText }}</summary>
      <div class="guide-options-fields">
        <label>Working Overtime (Legacy perk)
          <select v-model.number="guideForm.workingOvertimeRank">
            <option v-for="choice in WORKING_OVERTIME_CHOICES" :key="choice.rank" :value="choice.rank">{{ choice.label }}</option>
          </select>
        </label>
        <label>Bartering (Legacy perk)
          <select :value="barteringRank" @change="barteringChosen">
            <option v-for="choice in BARTERING_CHOICES" :key="choice.rank" :value="choice.rank">{{ choice.label }}</option>
          </select>
        </label>
        <label class="checkbox-line guide-form-option"><input v-model="guideForm.usesCooldowns" type="checkbox"> Craft recipes with a cooldown myself (transmutes, Mooncloth) instead of buying what they make</label>
      </div>
    </details>
  </section>

  <ProfessionPlanTabs v-if="showsTabs" :tabs="tabs" @choose="tabChosen" />

  <ProfessionComparison v-if="hasComparison" :rows="comparedRows" :place="comparison.place" :note="comparedNote" @choose="comparedChosen" @hide="hideComparison" />

  <section v-if="isMissingPlan" class="panel guide-missing-plan">
    <p class="muted">{{ "There's no " + openTitle + " plan for these skills yet." }}</p>
    <button type="button" class="primary" :disabled="hasNoPrices || planning.busy" @click="missingPlanMade">{{ missingPlanLabel }}</button>
  </section>

  <section v-if="summary" class="crafting-layout">
    <div class="crafting-list-column">
      <h2>{{ summary.title }}</h2>
      <p class="muted">{{ made }}</p>
      <p v-if="newPlan" class="verdict-good guide-new-plan">{{ newPlan.text }} <button type="button" class="link" :disabled="planning.busy" @click="freshPlanMade">{{ freshPlanLabel }}</button></p>
      <p v-if="summary.stuck" class="verdict-bad">{{ summary.stuck }}</p>
      <p v-if="hasSkippedPatterns" class="muted">{{ "Skipped patterns: " }}<template v-for="pattern in skippedPatterns" :key="pattern.recipeId">{{ pattern.separator }}{{ pattern.name }} <button type="button" class="link" :disabled="planning.busy" @click="patternUnskipped(pattern.recipeId)">{{ undoLabel(pattern.recipeId) }}</button></template></p>
      <ProfessionGuideStage v-for="stage in stages" :key="stage.key" :stage="stage" :shows-totals="showsStageTotals" @toggle-step="stepToggled" @toggle-prep="prepToggled" @toggle-bought="materialToggled" @toggle-task="taskToggled" @toggle-all="stageToggled(stage)" @skip-pattern="patternSkipped" />
      <div><button type="button" class="link" @click="discard">Remove this plan</button></div>
    </div>
    <ProfessionGuideSidebar :title="summary.title" :total="summary.total" :money-back="summary.moneyBack" :still-to-buy="materialsCost" :shopping="shopping" :other-characters="otherCharacters" :bank="bank" @toggle-character="characterToggled" />
  </section>
</template>
