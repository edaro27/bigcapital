import assert from 'node:assert/strict';
import { computeSalesChannelReorderUpdates } from '../src/containers/SalesChannels/sortOrder.ts';

// Sequential sort orders: only the two swapped channels need updates.
assert.deepEqual(
  computeSalesChannelReorderUpdates(
    [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
      { id: 3, sortOrder: 2 },
    ],
    0,
    1,
  ),
  [
    { id: 2, sortOrder: 0 },
    { id: 1, sortOrder: 1 },
  ],
);

// Duplicate sort orders: re-indexes drifted items so the move takes effect.
assert.deepEqual(
  computeSalesChannelReorderUpdates(
    [
      { id: 10, sortOrder: 0 },
      { id: 20, sortOrder: 0 },
      { id: 30, sortOrder: 0 },
    ],
    2,
    -1,
  ),
  [
    { id: 30, sortOrder: 1 },
    { id: 20, sortOrder: 2 },
  ],
);

// Out-of-bounds moves produce no updates.
assert.deepEqual(
  computeSalesChannelReorderUpdates(
    [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
    ],
    0,
    -1,
  ),
  [],
);
assert.deepEqual(
  computeSalesChannelReorderUpdates(
    [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
    ],
    1,
    1,
  ),
  [],
);

console.log('Sales channel sort order tests passed.');
