import * as THREE from 'three';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jumpStart'
  | 'falling'
  | 'landing';

/** One-shot combat clips that temporarily replace locomotion. */
export type CharacterOverride = 'attack' | 'dodge' | 'death';

/**
 * Three.js AnimationMixer-driven character animation state machine with smooth crossfading.
 * Supports both procedural keyframe AnimationClips on the Hooded Ranger rig AND external
 * GLTF/KayKit/Mixamo AnimationClips when installed via AssetManager.
 */
export class CharacterAnimator {
  private mixer: THREE.AnimationMixer;
  private actions = new Map<CharacterAnimState, THREE.AnimationAction>();
  private currentState: CharacterAnimState = 'idle';
  private landingTimer = 0;
  private overrideActions = new Map<CharacterOverride, THREE.AnimationAction>();
  private override: CharacterOverride | null = null;

  constructor(root: THREE.Object3D, externalClips?: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(root);

    const clips =
      externalClips && externalClips.length > 0
        ? this.mapExternalClips(externalClips)
        : this.buildProceduralRangerClips();

    // clipAction() returns one shared action per clip; fallbacks reuse clips (idle as
    // landing), so clone repeats or LoopOnce on one state would freeze the other.
    const used = new Set<THREE.AnimationClip>();
    const actionFor = (clip: THREE.AnimationClip): THREE.AnimationAction => {
      const action = this.mixer.clipAction(used.has(clip) ? clip.clone() : clip);
      used.add(clip);
      return action;
    };

    for (const [state, clip] of Object.entries(clips) as [CharacterAnimState, THREE.AnimationClip][]) {
      if (!clip) continue;
      const action = actionFor(clip);
      if (state === 'jumpStart' || state === 'landing') {
        action.loop = THREE.LoopOnce;
        action.clampWhenFinished = true;
      } else {
        action.loop = THREE.LoopRepeat;
      }
      this.actions.set(state, action);
    }

    if (externalClips && externalClips.length > 0) {
      const overrides = this.mapOverrideClips(externalClips);
      for (const [kind, clip] of Object.entries(overrides) as [CharacterOverride, THREE.AnimationClip][]) {
        if (!clip) continue;
        const action = actionFor(clip);
        action.loop = THREE.LoopOnce;
        action.clampWhenFinished = true;
        this.overrideActions.set(kind, action);
      }
    }

    const idleAction = this.actions.get('idle');
    if (idleAction) {
      idleAction.reset().play();
    }
  }

  getState(): CharacterAnimState {
    return this.currentState;
  }

  /**
   * Mirror the gameplay action: play a one-shot stretched to `durationSec` (so swing
   * and hit timing match CombatSystem), or return to locomotion with `null`.
   * Packs without the clip keep locomotion.
   */
  setOverride(kind: CharacterOverride | null, durationSec?: number): void {
    if (kind && !this.overrideActions.has(kind)) kind = null;
    if (kind === this.override) return;
    const prev = this.override ? this.overrideActions.get(this.override) : this.actions.get(this.currentState);
    const next = kind ? this.overrideActions.get(kind) : this.actions.get(this.currentState);
    this.override = kind;
    if (!next) return;
    if (kind) next.timeScale = durationSec ? next.getClip().duration / durationSec : 1;
    next.reset().fadeIn(0.08).play();
    if (prev && prev !== next) prev.fadeOut(0.08);
  }

  triggerLanding(): void {
    if (this.override) return;
    this.landingTimer = 0.22;
    this.transitionTo('landing', 0.08);
  }

  setState(next: CharacterAnimState, speedScale = 1.0): void {
    if (this.override) {
      // Track locomotion silently so the override fades back into the right clip.
      this.currentState = next;
      return;
    }
    if (this.landingTimer > 0 && next === 'idle') {
      return;
    }

    const action = this.actions.get(next);
    if (action && (next === 'walk' || next === 'run')) {
      action.timeScale = THREE.MathUtils.clamp(speedScale, 0.65, 1.55);
    }

    if (next !== this.currentState) {
      const fadeDuration =
        next === 'jumpStart' || next === 'landing'
          ? 0.09
          : next === 'falling'
            ? 0.16
            : 0.2;
      this.transitionTo(next, fadeDuration);
    }
  }

  update(dt: number): void {
    if (this.landingTimer > 0) {
      this.landingTimer -= dt;
      if (this.landingTimer <= 0 && this.currentState === 'landing' && !this.override) {
        this.transitionTo('idle', 0.18);
      }
    }
    this.mixer.update(dt);
  }

  private transitionTo(next: CharacterAnimState, duration: number): void {
    const prevAction = this.actions.get(this.currentState);
    const nextAction = this.actions.get(next);
    if (!nextAction) {
      this.currentState = next;
      return;
    }

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, duration, false);
    }
    this.currentState = next;
  }

  private mapExternalClips(
    clips: THREE.AnimationClip[],
  ): Partial<Record<CharacterAnimState, THREE.AnimationClip>> {
    const find = (patterns: RegExp[]): THREE.AnimationClip | undefined =>
      clips.find((c) => patterns.some((p) => p.test(c.name)));
    const named = (...names: string[]) => findNamedClip(clips, names);

    // Exact Quaternius knight names first ("sword" variants hold the blade upright);
    // regexes keep other packs working.
    const idle = named('Idle_swordRight', 'Idle') ?? find([/idle/i, /stand/i]) ?? clips[0];
    const walk = named('Walking') ?? find([/walk/i]) ?? idle;
    const run = named('Run_swordRight', 'Run') ?? find([/run/i, /sprint/i]) ?? walk;
    const jumpStart = named('Jump') ?? find([/jump.*start/i, /jump/i]) ?? run;
    const falling = find([/fall/i, /jump.*idle/i, /air/i]) ?? jumpStart;
    const landing = find([/land/i]) ?? idle;

    return { idle, walk, run, jumpStart, falling, landing };
  }

  private mapOverrideClips(
    clips: THREE.AnimationClip[],
  ): Partial<Record<CharacterOverride, THREE.AnimationClip>> {
    const find = (pattern: RegExp) => clips.find((c) => pattern.test(c.name));
    return {
      attack: findNamedClip(clips, ['Run_swordAttack']) ?? find(/sword.*attack|attack|slash|swing/i),
      dodge: findNamedClip(clips, ['Roll_sword', 'Roll']) ?? find(/roll|dodge/i),
      death: findNamedClip(clips, ['Death']) ?? find(/death|die/i),
    };
  }

  private buildProceduralRangerClips(): Record<CharacterAnimState, THREE.AnimationClip> {
    const rotTrack = (name: string, times: number[], anglesX: number[]) => {
      const values: number[] = [];
      const q = new THREE.Quaternion();
      const axis = new THREE.Vector3(1, 0, 0);
      for (const a of anglesX) {
        q.setFromAxisAngle(axis, a);
        values.push(q.x, q.y, q.z, q.w);
      }
      return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
    };

    const posYTrack = (name: string, times: number[], ys: number[], baseX = 0, baseZ = 0) => {
      const values: number[] = [];
      for (const y of ys) values.push(baseX, y, baseZ);
      return new THREE.VectorKeyframeTrack(`${name}.position`, times, values);
    };

    // 1. IDLE (2.4s gentle breathing & cloak sway)
    const idle = new THREE.AnimationClip('idle', 2.4, [
      posYTrack('BodyRig', [0, 1.2, 2.4], [0, 0.018, 0]),
      rotTrack('TorsoPivot', [0, 1.2, 2.4], [0.02, 0.04, 0.02]),
      rotTrack('LeftLegPivot', [0, 2.4], [0, 0]),
      rotTrack('RightLegPivot', [0, 2.4], [0, 0]),
      rotTrack('LeftArmPivot', [0, 1.2, 2.4], [0.05, 0.09, 0.05]),
      rotTrack('RightArmPivot', [0, 1.2, 2.4], [-0.05, -0.09, -0.05]),
      rotTrack('CapePivot', [0, 1.2, 2.4], [0.12, 0.2, 0.12]),
    ]);

    // 2. WALK (0.76s natural rhythmic stride)
    const wt = [0, 0.19, 0.38, 0.57, 0.76];
    const walk = new THREE.AnimationClip('walk', 0.76, [
      posYTrack('BodyRig', wt, [0.0, 0.045, 0.0, 0.045, 0.0]),
      rotTrack('TorsoPivot', [0, 0.38, 0.76], [0.09, 0.11, 0.09]),
      rotTrack('LeftLegPivot', wt, [0.5, 0, -0.5, 0, 0.5]),
      rotTrack('RightLegPivot', wt, [-0.5, 0, 0.5, 0, -0.5]),
      rotTrack('LeftArmPivot', wt, [-0.38, 0, 0.38, 0, -0.38]),
      rotTrack('RightArmPivot', wt, [0.38, 0, -0.38, 0, 0.38]),
      rotTrack('CapePivot', wt, [0.32, 0.4, 0.32, 0.4, 0.32]),
    ]);

    // 3. RUN / SPRINT (0.52s athletic forward lean & brisk stride)
    const rt = [0, 0.13, 0.26, 0.39, 0.52];
    const run = new THREE.AnimationClip('run', 0.52, [
      posYTrack('BodyRig', rt, [0.0, 0.085, 0.0, 0.085, 0.0]),
      rotTrack('TorsoPivot', [0, 0.26, 0.52], [0.24, 0.28, 0.24]),
      rotTrack('LeftLegPivot', rt, [0.82, 0, -0.82, 0, 0.82]),
      rotTrack('RightLegPivot', rt, [-0.82, 0, 0.82, 0, -0.82]),
      rotTrack('LeftArmPivot', rt, [-0.66, 0, 0.66, 0, -0.66]),
      rotTrack('RightArmPivot', rt, [0.66, 0, -0.66, 0, 0.66]),
      rotTrack('CapePivot', rt, [0.62, 0.74, 0.62, 0.74, 0.62]),
    ]);

    // 4. JUMP START (0.28s explosive upward launch pose)
    const jumpStart = new THREE.AnimationClip('jumpStart', 0.28, [
      posYTrack('BodyRig', [0, 0.28], [-0.05, 0.04]),
      rotTrack('TorsoPivot', [0, 0.28], [0.16, 0.08]),
      rotTrack('LeftLegPivot', [0, 0.28], [-0.25, -0.52]),
      rotTrack('RightLegPivot', [0, 0.28], [0.2, 0.4]),
      rotTrack('LeftArmPivot', [0, 0.28], [-0.2, -0.64]),
      rotTrack('RightArmPivot', [0, 0.28], [0.2, 0.54]),
      rotTrack('CapePivot', [0, 0.28], [0.45, 0.78]),
    ]);

    // 5. FALLING (0.6s airborne balance cycle)
    const falling = new THREE.AnimationClip('falling', 0.6, [
      posYTrack('BodyRig', [0, 0.3, 0.6], [0.02, 0.0, 0.02]),
      rotTrack('TorsoPivot', [0, 0.6], [0.14, 0.14]),
      rotTrack('LeftLegPivot', [0, 0.3, 0.6], [-0.4, -0.32, -0.4]),
      rotTrack('RightLegPivot', [0, 0.3, 0.6], [0.34, 0.42, 0.34]),
      rotTrack('LeftArmPivot', [0, 0.3, 0.6], [-0.55, -0.68, -0.55]),
      rotTrack('RightArmPivot', [0, 0.3, 0.6], [0.46, 0.58, 0.46]),
      rotTrack('CapePivot', [0, 0.3, 0.6], [0.76, 0.88, 0.76]),
    ]);

    // 6. LANDING (0.24s knee-bend impact absorption recovery)
    const landing = new THREE.AnimationClip('landing', 0.24, [
      posYTrack('BodyRig', [0, 0.08, 0.24], [0.0, -0.14, 0.0]),
      rotTrack('TorsoPivot', [0, 0.08, 0.24], [0.14, 0.32, 0.05]),
      rotTrack('LeftLegPivot', [0, 0.08, 0.24], [-0.25, -0.45, 0.0]),
      rotTrack('RightLegPivot', [0, 0.08, 0.24], [0.2, 0.35, 0.0]),
      rotTrack('LeftArmPivot', [0, 0.08, 0.24], [-0.3, -0.42, 0.05]),
      rotTrack('RightArmPivot', [0, 0.08, 0.24], [0.3, 0.42, -0.05]),
      rotTrack('CapePivot', [0, 0.08, 0.24], [0.55, 0.38, 0.14]),
    ]);

    return { idle, walk, run, jumpStart, falling, landing };
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
  }
}

/** Match the last `|` segment of glTF clip names ("HumanArmature|HumanArmature|Idle"). */
function findNamedClip(clips: THREE.AnimationClip[], names: string[]): THREE.AnimationClip | undefined {
  for (const name of names) {
    const clip = clips.find((c) => c.name.split('|').pop() === name);
    if (clip) return clip;
  }
  return undefined;
}
