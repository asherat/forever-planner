import { setStatus } from "../state.ts";

export function reportFolderError(error: Error): void {
  setStatus("Could not read your WoW folder: " + error.message, "error");
}
