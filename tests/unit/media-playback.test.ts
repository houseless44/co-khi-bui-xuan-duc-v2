import { describe, expect, it } from 'vitest';
import { PlaybackCoordinator } from '../../src/lib/media-playback';

function video() {
  return {
    paused: true,
    async play() {
      this.paused = false;
    },
    pause() {
      this.paused = true;
    },
  };
}
describe('single active illustrative video', () => {
  it('pauses a delayed play completion after a newer clip takes ownership', async () => {
    const coordinator = new PlaybackCoordinator();
    let finish!: () => void;
    const delayed = {
      ...video(),
      play() {
        return new Promise<void>((resolve) => {
          finish = () => {
            this.paused = false;
            resolve();
          };
        });
      },
    };
    const pending = coordinator.play(delayed);
    const latest = video();
    await coordinator.play(latest);
    finish();
    expect(await pending).toBe(false);
    expect(delayed.paused).toBe(true);
    expect(latest.paused).toBe(false);
  });
  it('pauses a previous video when a different clip starts', async () => {
    const coordinator = new PlaybackCoordinator();
    const hero = video();
    const clip = video();
    await coordinator.play(hero);
    await coordinator.play(clip);
    expect(hero.paused).toBe(true);
    expect(clip.paused).toBe(false);
  });
  it('never lets automatic hero playback interrupt an already playing user clip', async () => {
    const coordinator = new PlaybackCoordinator();
    const hero = video();
    const clip = video();
    await coordinator.play(clip);
    expect(await coordinator.play(hero, true)).toBe(false);
    expect(hero.paused).toBe(true);
    expect(clip.paused).toBe(false);
  });
  it('handles playback denial without leaving a phantom active video', async () => {
    const coordinator = new PlaybackCoordinator();
    const failed = {
      ...video(),
      play: async () => {
        throw new Error('Denied');
      },
    };
    expect(await coordinator.play(failed)).toBe(false);
    const hero = video();
    expect(await coordinator.play(hero, true)).toBe(true);
  });
});
