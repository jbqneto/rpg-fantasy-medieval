export type GameState = 'loading' | 'playing' | 'paused' | 'inspecting';

export interface GameStateTransition {
  from: GameState;
  to: GameState;
}

type StateListener = (transition: GameStateTransition) => void;

const ALLOWED_TRANSITIONS: Record<GameState, readonly GameState[]> = {
  loading: ['playing'],
  playing: ['paused', 'inspecting'],
  paused: ['playing'],
  inspecting: ['playing', 'paused'],
};

export class GameStateMachine {
  private current: GameState;
  private listeners = new Set<StateListener>();

  constructor(initialState: GameState = 'loading') {
    this.current = initialState;
  }

  getState(): GameState {
    return this.current;
  }

  isPlaying(): boolean {
    return this.current === 'playing';
  }

  isPaused(): boolean {
    return this.current === 'paused';
  }

  isInspecting(): boolean {
    return this.current === 'inspecting';
  }

  canTransition(next: GameState): boolean {
    if (next === this.current) return false;
    return ALLOWED_TRANSITIONS[this.current].includes(next);
  }

  transition(next: GameState): boolean {
    if (!this.canTransition(next)) return false;
    const prev = this.current;
    this.current = next;
    const payload: GameStateTransition = { from: prev, to: next };
    this.listeners.forEach((fn) => fn(payload));
    return true;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  clear(): void {
    this.listeners.clear();
  }
}
