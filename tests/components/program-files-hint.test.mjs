import { expect, test } from "vitest";
import { mount } from "@vue/test-utils";

const ProgramFilesHint = (await import("../../web/src/components/ProgramFilesHint.vue")).default;

test("explains Chrome's system files message and how to move the game out of Program Files", function hint() {
  const view = mount(ProgramFilesHint);
  expect(view.find("summary").text()).toBe("Chrome says the folder \"contains system files\"?");
  const text = view.find("p").text();
  expect(text).toContain("Your game is in Program Files, and Chrome never lets a website open anything in there.");
  expect(text).toContain("C:\\Program Files (x86)");
  expect(text).toContain("Locate the game");
});
