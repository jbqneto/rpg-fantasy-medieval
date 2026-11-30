import { CAMERA_CONFIG } from '../config/constants';

export interface InputCallbacks {
  onInteract?: () => void;
  onAttack?: () => void;
  onDodge?: () => void;
  onToggleHud?: () => void;
  onToggleAudio?: () => void;
  onEscape?: () => void;
  onPointerLockChange?: (locked: boolean) => void;
  onUserGesture?: () => void;
}

interface ActivePointer {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  pointerType: string;
  button: number;
}

export class InputManager {
  private element: HTMLElement;
  private callbacks: InputCallbacks;
  private keys = new Set<string>();
  private jumpQueued = false;
  private rightMouseBlocking = false;
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private wheelDelta = 0;
  private activePointers = new Map<number, ActivePointer>();
  private lastPinchDistance: number | null = null;
  private didDrag = false;
  private pointerLocked = false;
  private sensitivity: number = CAMERA_CONFIG.DEFAULT_SENSITIVITY;
  private movementBlocked = false;

  // Mobile virtual touch controls state
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualSprinting = false;
  private virtualBlocking = false;

  constructor(element: HTMLElement, callbacks: InputCallbacks = {}) {
    this.element = element;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  setSensitivity(value: number): void {
    this.sensitivity = Math.max(
      CAMERA_CONFIG.MIN_SENSITIVITY,
      Math.min(CAMERA_CONFIG.MAX_SENSITIVITY, value),
    );
  }

  getSensitivity(): number {
    return this.sensitivity;
  }

  setMovementBlocked(blocked: boolean): void {
    this.movementBlocked = blocked;
    if (blocked) {
      this.keys.clear();
      this.jumpQueued = false;
      this.rightMouseBlocking = false;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      this.virtualBlocking = false;
      this.virtualSprinting = false;
      this.activePointers.clear();
      this.lastPinchDistance = null;
    }
  }

  setVirtualMove(x: number, z: number): void {
    this.callbacks.onUserGesture?.();
    if (this.movementBlocked) {
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      return;
    }
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveZ = Math.max(-1, Math.min(1, z));
  }

  setVirtualSprint(active: boolean): void {
    this.callbacks.onUserGesture?.();
    this.virtualSprinting = active;
  }

  setVirtualBlock(active: boolean): void {
    this.callbacks.onUserGesture?.();
    this.virtualBlocking = !this.movementBlocked && active;
  }

  triggerVirtualJump(): void {
    this.callbacks.onUserGesture?.();
    if (!this.movementBlocked) {
      this.jumpQueued = true;
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.element && this.element.requestPointerLock) {
        const res = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock may be blocked in sandboxed iframes; drag fallback remains active.
          });
        }
      }
    } catch {
      // Safe fallback to click-and-drag orbit
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.element && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  getMoveAxes(): { x: number; z: number } {
    if (this.movementBlocked) return { x: 0, z: 0 };
    let x = this.virtualMoveX;
    let z = this.virtualMoveZ;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  isSprinting(): boolean {
    if (this.movementBlocked) return false;
    return this.virtualSprinting || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  isBlocking(): boolean {
    return !this.movementBlocked &&
      (this.rightMouseBlocking || this.virtualBlocking || this.keys.has('KeyR'));
  }

  consumeJump(): boolean {
    if (this.movementBlocked) {
      this.jumpQueued = false;
      return false;
    }
    const val = this.jumpQueued;
    this.jumpQueued = false;
    return val;
  }

  consumeLookDelta(): { x: number; y: number } {
    const x = this.lookDeltaX;
    const y = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { x, y };
  }

  consumeWheelDelta(): number {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    return d;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    this.callbacks.onUserGesture?.();

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.jumpQueued = true;
    }

    if (!e.repeat) {
      if (e.code === 'KeyF') {
        if (!this.movementBlocked) this.callbacks.onAttack?.();
      } else if (e.code === 'KeyQ') {
        if (!this.movementBlocked) this.callbacks.onDodge?.();
      } else if (e.code === 'KeyE') {
        this.callbacks.onInteract?.();
      } else if (e.code === 'KeyH') {
        this.callbacks.onToggleHud?.();
      } else if (e.code === 'KeyM') {
        this.callbacks.onToggleAudio?.();
      } else if (e.code === 'Escape') {
        this.callbacks.onEscape?.();
      }
    }

    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.rightMouseBlocking = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualBlocking = false;
    this.virtualSprinting = false;
    this.activePointers.clear();
    this.lastPinchDistance = null;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    this.callbacks.onUserGesture?.();
    if (!this.movementBlocked && e.pointerType === 'mouse') {
      if (e.button === 2) this.rightMouseBlocking = true;
      if (e.button === 0 && this.pointerLocked) this.callbacks.onAttack?.();
    }

    this.activePointers.set(e.pointerId, {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      pointerType: e.pointerType,
      button: e.button,
    });

    if (this.activePointers.size === 1) {
      this.didDrag = false;
      this.lastPinchDistance = null;
    } else if (this.activePointers.size === 2) {
      this.didDrag = true;
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerLocked) {
      const clampedX = Math.max(-120, Math.min(120, e.movementX));
      const clampedY = Math.max(-120, Math.min(120, e.movementY));
      this.lookDeltaX += clampedX * CAMERA_CONFIG.POINTER_SENSITIVITY_SCALE * this.sensitivity;
      this.lookDeltaY += clampedY * CAMERA_CONFIG.POINTER_SENSITIVITY_SCALE * this.sensitivity;
      return;
    }

    const tracked = this.activePointers.get(e.pointerId);
    if (!tracked) return;

    const dx = e.clientX - tracked.x;
    const dy = e.clientY - tracked.y;
    tracked.x = e.clientX;
    tracked.y = e.clientY;

    // Two-finger pinch zoom on touch screens
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDistance !== null) {
        const pinchDelta = this.lastPinchDistance - dist;
        this.wheelDelta += pinchDelta * 0.025;
      }
      this.lastPinchDistance = dist;
      return;
    }

    if (this.activePointers.size === 1) {
      const totalDist =
        Math.abs(e.clientX - tracked.startX) + Math.abs(e.clientY - tracked.startY);
      if (totalDist > 5) {
        this.didDrag = true;
      }
      // Slightly more responsive touch look scale for natural one-thumb camera sweep
      const scale =
        tracked.pointerType === 'touch'
          ? CAMERA_CONFIG.DRAG_SENSITIVITY_SCALE * 1.45
          : CAMERA_CONFIG.DRAG_SENSITIVITY_SCALE;
      this.lookDeltaX += dx * scale * this.sensitivity;
      this.lookDeltaY += dy * scale * this.sensitivity;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button === 2) this.rightMouseBlocking = false;
    const tracked = this.activePointers.get(e.pointerId);
    if (
      tracked &&
      tracked.pointerType === 'mouse' &&
      this.activePointers.size === 1 &&
      !this.didDrag &&
      !this.pointerLocked &&
      tracked.button === 0 &&
      !this.movementBlocked
    ) {
      // Quick mouse click on canvas attempts pointer lock; never called for touch pointers
      this.requestPointerLock();
    }

    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDistance = null;
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button === 2) this.rightMouseBlocking = false;
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDistance = null;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    this.wheelDelta += e.deltaY * CAMERA_CONFIG.WHEEL_ZOOM_SPEED;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.element;
    this.callbacks.onPointerLockChange?.(this.pointerLocked);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    this.element.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    this.element.addEventListener('wheel', this.onWheel, { passive: true });
    this.element.addEventListener('contextmenu', this.onContextMenu);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    this.element.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    this.element.removeEventListener('wheel', this.onWheel);
    this.element.removeEventListener('contextmenu', this.onContextMenu);
  }
}
