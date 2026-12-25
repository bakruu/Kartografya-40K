import { describe, expect, it } from 'vitest';
import { planetTypes } from '../../src/content/schemas';
import { planetPresets } from '../../src/map/planet/presets';

describe('planet presets', () => {
  it('cover exactly the planet types the content schema allows', () => {
    expect(Object.keys(planetPresets).sort()).toEqual([...planetTypes].sort());
  });

  it.each(Object.entries(planetPresets))(
    '%s keeps its amounts between 0 and 1',
    (_type, preset) => {
      for (const amount of [preset.seaLevel, preset.ice, preset.lightAmount, preset.clouds]) {
        expect(amount).toBeGreaterThanOrEqual(0);
        expect(amount).toBeLessThanOrEqual(1);
      }
    },
  );
});
