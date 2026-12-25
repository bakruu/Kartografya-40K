import { describe, expect, it } from 'vitest';
import { placeLabels } from '../../src/map/layers/labels';

const box = (x: number, y: number) => ({ x, y, width: 50, height: 12 });

describe('placeLabels', () => {
  it('shows labels that do not overlap', () => {
    expect([...placeLabels([box(0, 0), box(100, 0), box(0, 40)])]).toEqual([0, 1, 2]);
  });

  it('hides a label that overlaps one placed before it', () => {
    expect([...placeLabels([box(0, 0), box(20, 5), box(100, 0)])]).toEqual([0, 2]);
  });

  it('skips missing candidates, such as worlds off screen', () => {
    expect([...placeLabels([null, box(0, 0), null])]).toEqual([1]);
  });
});
