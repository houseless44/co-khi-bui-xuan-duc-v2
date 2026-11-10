interface PlayableMedia {
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
}

/** Shared by hero and illustrative clips; never starts a second background video. */
export class PlaybackCoordinator {
  private active?: PlayableMedia;

  claim(video: PlayableMedia) {
    if (this.active !== video) this.active?.pause();
    this.active = video;
  }

  release(video: PlayableMedia) {
    if (this.active === video) this.active = undefined;
  }

  async play(video: PlayableMedia, automatic = false): Promise<boolean> {
    if (automatic && this.active && this.active !== video && !this.active.paused) return false;
    this.claim(video);
    try {
      await video.play();
      if (this.active !== video) {
        video.pause();
        return false;
      }
      return true;
    } catch {
      this.release(video);
      return false;
    }
  }
}

export const mediaPlayback = new PlaybackCoordinator();
