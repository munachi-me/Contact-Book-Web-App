export function getUnsharedGroupAdditions(input: {
  requestedContactIds: string[];
  currentContactIds: string[];
  directlySharedContactIds: string[];
}) {
  const currentIds = new Set(input.currentContactIds);
  const sharedIds = new Set(input.directlySharedContactIds);
  return [...new Set(input.requestedContactIds)].filter((id) => !currentIds.has(id) && !sharedIds.has(id));
}
