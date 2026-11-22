export const COACH_NAMES = ["Sophia McDavid", "Lotte Martin", "Gwennie Hunter", "Sienna Taylor"];

export function selectCoaches(members) {
  const normalized = name => name.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
  return COACH_NAMES.map(name => {
    const matches = members.filter(member => normalized(member.name) === normalized(name));
    if (matches.length !== 1) {
      throw new Error(`Could not identify ${name} in the saved availability. Please contact the site owner to update the data.`);
    }
    return matches[0];
  });
}

export function isAvailable(segment, selectedCount, coachesView = false) {
  if (!selectedCount) return false;
  return coachesView ? segment.busyIds.length < selectedCount : segment.busyIds.length === 0;
}

// A coaching window can continue across a handover from one coach to another.
// Keep the calendar's exact individual boundaries, merging only the window list.
export function availableWindows(segments, selectedCount, coachesView = false) {
  const windows = [];
  for (const segment of segments) {
    if (!isAvailable(segment, selectedCount, coachesView)) continue;
    const previous = windows.at(-1);
    if (previous && previous.end === segment.start) previous.end = segment.end;
    else windows.push({ start: segment.start, end: segment.end });
  }
  return windows;
}
