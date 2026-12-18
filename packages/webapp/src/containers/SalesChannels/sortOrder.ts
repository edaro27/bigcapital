/**
 * Computes the minimal sort-order updates needed to move a sales channel by one
 * position while re-indexing any duplicate or non-sequential sort orders.
 */
export function computeSalesChannelReorderUpdates<
  T extends { id: number; sortOrder: number },
>(
  channels: readonly T[],
  index: number,
  direction: -1 | 1,
): Array<{ id: number; sortOrder: number }> {
  const targetIndex = index + direction;
  if (
    index < 0 ||
    index >= channels.length ||
    targetIndex < 0 ||
    targetIndex >= channels.length
  ) {
    return [];
  }

  const reordered = [...channels];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);

  return reordered
    .map((channel, sortOrder) => ({
      id: channel.id,
      sortOrder,
      previousSortOrder: channel.sortOrder,
    }))
    .filter((entry) => entry.previousSortOrder !== entry.sortOrder)
    .map(({ id, sortOrder }) => ({ id, sortOrder }));
}
