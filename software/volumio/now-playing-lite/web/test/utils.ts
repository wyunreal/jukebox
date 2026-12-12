import { vi } from "vitest";
import type { VolumioActions } from "../src/lib/types";

export function makeActions(overrides: Partial<VolumioActions> = {}): VolumioActions {
  return {
    toggle: vi.fn<VolumioActions["toggle"]>().mockResolvedValue(null),
    next: vi.fn<VolumioActions["next"]>().mockResolvedValue(null),
    prev: vi.fn<VolumioActions["prev"]>().mockResolvedValue(null),
    playAt: vi.fn<VolumioActions["playAt"]>().mockResolvedValue(null),
    playAlbum: vi.fn<VolumioActions["playAlbum"]>().mockResolvedValue(true),
    addAlbum: vi.fn<VolumioActions["addAlbum"]>().mockResolvedValue(true),
    playRadio: vi.fn<VolumioActions["playRadio"]>().mockResolvedValue(true),
    addRadio: vi.fn<VolumioActions["addRadio"]>().mockResolvedValue(true),
    playPlaylist: vi
      .fn<VolumioActions["playPlaylist"]>()
      .mockResolvedValue(true),
    addPlaylist: vi
      .fn<VolumioActions["addPlaylist"]>()
      .mockResolvedValue(true),
    clearQueue: vi.fn<VolumioActions["clearQueue"]>().mockResolvedValue({} as Response),
    seek: vi.fn<VolumioActions["seek"]>().mockResolvedValue(null),
    setVolume: vi.fn<VolumioActions["setVolume"]>().mockResolvedValue(null),
    toggleMute: vi.fn<VolumioActions["toggleMute"]>().mockResolvedValue(null),
    toggleShuffle: vi
      .fn<VolumioActions["toggleShuffle"]>()
      .mockResolvedValue(null),
    toggleRepeat: vi
      .fn<VolumioActions["toggleRepeat"]>()
      .mockResolvedValue(null),
    ...overrides,
  };
}

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
