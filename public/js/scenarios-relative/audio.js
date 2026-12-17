let muted = false;
let volume = 0.55;

export function setRelativeSceneMuted(next) {
  muted = Boolean(next);
}

export function setRelativeSceneVolume(next) {
  volume = Number.isFinite(next) ? Math.min(1, Math.max(0, next)) : volume;
}

export function unlockRelativeSceneAudio() {}

export function hushRelativeSceneAudio() {
  muted = true;
}

export function relativeAudioState() {
  return { muted, volume };
}
