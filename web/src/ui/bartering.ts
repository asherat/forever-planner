import { barteringRankOf, choosePerkRank, saveSettings, selectedCharacter } from "../state.ts";

export interface PerkChoice {
  rank: number;
  label: string;
}

export const BARTERING_CHOICES: PerkChoice[] = [
  { rank: 0, label: "None" },
  { rank: 1, label: "Rank 1 (5% off)" },
  { rank: 2, label: "Rank 2 (10% off)" }
];

export function selectedBarteringRank(): number {
  return barteringRankOf(selectedCharacter());
}

export function chooseBarteringRank(rank: number): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  choosePerkRank(character, "Bartering", rank);
  saveSettings();
}
