import test from "node:test";
import assert from "node:assert/strict";
import { daySegments } from "./planner/schedule.mjs";
import { COACH_NAMES, selectCoaches, isAvailable, availableWindows } from "./planner/planner-view.mjs";

const member = (id, ranges = []) => ({
  id, days: { monday: { unavailable: ranges.map(([start_minute, end_minute]) => ({ start_minute, end_minute })) } },
});

test("green requires one free coach; crew planning still requires every member", () => {
  const segment = { start: 600, end: 630, busyIds: ["A", "B", "C"] };
  assert.equal(isAvailable(segment, 4, true), true);
  assert.equal(isAvailable(segment, 4), false);
  assert.equal(isAvailable(segment, 3, true), false);
});

test("an empty selection never claims coaching coverage", () => {
  assert.equal(isAvailable({ busyIds: [] }, 0, true), false);
  assert.deepEqual(availableWindows(daySegments([], "monday"), 0, true), []);
});

test("with one coach selected, only that coach's own availability counts", () => {
  const segments = daySegments([member("A", [[600, 660]])], "monday");
  assert.deepEqual(availableWindows(segments, 1, true), [{ start: 360, end: 600 }, { start: 660, end: 1200 }]);
});

test("a handover makes continuous coaching coverage without rounding quarter hours", () => {
  const segments = daySegments([member("A", [[615, 1200]]), member("B", [[360, 615]])], "monday");
  assert.deepEqual(availableWindows(segments, 2, true), [{ start: 360, end: 1200 }]);
  assert.deepEqual(availableWindows(segments, 2), []);
  assert.equal(segments[0].end, 615);
  assert.equal(segments[1].start, 615);
});

test("a gap when all coaches are busy stays unavailable", () => {
  const segments = daySegments([member("A", [[615, 1200]]), member("B", [[360, 645]])], "monday");
  assert.deepEqual(availableWindows(segments, 2, true), [{ start: 360, end: 615 }, { start: 645, end: 1200 }]);
});

test("the four named coaches are selected in the requested order, ignoring role suffixes", () => {
  const members = [
    { id: "other", name: "Someone Else" },
    ...COACH_NAMES.map((name, index) => ({ id: String(index), name: `${name} (Coach)` })).reverse(),
  ];
  assert.deepEqual(selectCoaches(members).map(coach => coach.id), ["0", "1", "2", "3"]);
});

test("missing or ambiguous coaches are rejected rather than invented as available", () => {
  const members = COACH_NAMES.map((name, index) => ({ id: String(index), name }));
  assert.throws(() => selectCoaches(members.slice(1)), /Sophia McDavid/);
  assert.throws(() => selectCoaches([...members, { id: "duplicate", name: "Sienna Taylor (Coach)" }]), /Sienna Taylor/);
});
