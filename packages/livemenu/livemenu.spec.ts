import { ImageMapper, Hotspot, HotspotEngine } from './index';

const hotspot = (overrides: Partial<Hotspot>): Hotspot => ({
  id: 'h1',
  x: 10,
  y: 10,
  width: 20,
  height: 20,
  label: 'Dish A',
  itemId: 'item-1',
  type: 'dish',
  ...overrides,
});

describe('ImageMapper', () => {
  it('registers and retrieves images', () => {
    const mapper = new ImageMapper();
    mapper.registerImage({ id: 'img-1', url: 'https://x/menu.png', hotspots: [hotspot({})], categories: ['mains'] });

    expect(mapper.getImage('img-1')?.hotspots).toHaveLength(1);
    expect(mapper.getAllImages()).toHaveLength(1);
    expect(mapper.getImage('missing')).toBeUndefined();
  });

  it('resolves the hotspot containing a position', () => {
    const mapper = new ImageMapper();
    mapper.registerImage({ id: 'img-1', url: 'u', hotspots: [hotspot({}), hotspot({ id: 'h2', x: 50, y: 50, label: 'B' })], categories: [] });

    expect(mapper.getHotspotAtPosition('img-1', 15, 15)?.id).toBe('h1');
    expect(mapper.getHotspotAtPosition('img-1', 55, 55)?.id).toBe('h2');
    expect(mapper.getHotspotAtPosition('img-1', 45, 45)).toBeNull();
    expect(mapper.getHotspotAtPosition('missing', 15, 15)).toBeNull();
  });
});

describe('HotspotEngine', () => {
  const baseEvent = {} as Event;

  it('notifies listeners for matching interaction types only', () => {
    const engine = new HotspotEngine();
    const seen: string[] = [];
    engine.addEventListener('click', (i) => seen.push(`click:${i.hotspot.id}`));
    engine.addEventListener('tap', (i) => seen.push(`tap:${i.hotspot.id}`));

    engine.triggerInteraction('click', hotspot({}), baseEvent);
    expect(seen).toEqual(['click:h1']);
  });

  it('stops notifying after removeEventListener', () => {
    const engine = new HotspotEngine();
    const cb = jest.fn();
    engine.addEventListener('hover', cb);
    engine.removeEventListener('hover', cb);

    engine.triggerInteraction('hover', hotspot({}), baseEvent);
    expect(cb).not.toHaveBeenCalled();
  });
});
