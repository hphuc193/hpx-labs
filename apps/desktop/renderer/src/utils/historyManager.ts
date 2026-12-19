/**
 * Reusable Command / History Manager for Studios
 * Supports bounded undo/redo stacks, action coalescing (debounced continuous updates),
 * and dirty-state tracking.
 */

export interface HistoryEntry<T> {
  state: T;
  description?: string;
  timestamp: number;
}

export class HistoryManager<T> {
  private undoStack: HistoryEntry<T>[] = [];
  private redoStack: HistoryEntry<T>[] = [];
  private currentState: T;
  private maxHistory: number;
  private isCoalescing = false;
  private coalescingBaseState: T | null = null;
  private listeners: ((canUndo: boolean, canRedo: boolean) => void)[] = [];

  constructor(initialState: T, maxHistory = 50) {
    this.currentState = JSON.parse(JSON.stringify(initialState));
    this.maxHistory = maxHistory;
  }

  public getState(): T {
    return this.currentState;
  }

  public subscribe(listener: (canUndo: boolean, canRedo: boolean) => void): () => void {
    this.listeners.push(listener);
    listener(this.canUndo(), this.canRedo());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.canUndo(), this.canRedo()));
  }

  /**
   * Starts a continuous gesture (like dragging a shape or slider)
   * Future intermediate pushes won't flood the undo stack until endCoalescing() is called.
   */
  public beginCoalescing() {
    if (!this.isCoalescing) {
      this.isCoalescing = true;
      this.coalescingBaseState = JSON.parse(JSON.stringify(this.currentState));
    }
  }

  /**
   * Ends continuous gesture and commits the change from the base state to the final state.
   */
  public endCoalescing(description?: string) {
    if (this.isCoalescing && this.coalescingBaseState !== null) {
      this.undoStack.push({
        state: this.coalescingBaseState,
        description,
        timestamp: Date.now(),
      });
      if (this.undoStack.length > this.maxHistory) {
        this.undoStack.shift();
      }
      this.redoStack = [];
      this.isCoalescing = false;
      this.coalescingBaseState = null;
      this.notify();
    }
  }

  /**
   * Push a distinct discrete state onto the undo stack
   */
  public pushState(newState: T, description?: string) {
    if (this.isCoalescing) {
      this.currentState = JSON.parse(JSON.stringify(newState));
      return;
    }

    this.undoStack.push({
      state: JSON.parse(JSON.stringify(this.currentState)),
      description,
      timestamp: Date.now(),
    });

    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }

    this.currentState = JSON.parse(JSON.stringify(newState));
    this.redoStack = [];
    this.notify();
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undo(): T | null {
    if (!this.canUndo()) return null;

    const entry = this.undoStack.pop()!;
    this.redoStack.push({
      state: JSON.parse(JSON.stringify(this.currentState)),
      description: entry.description,
      timestamp: Date.now(),
    });

    this.currentState = entry.state;
    this.notify();
    return JSON.parse(JSON.stringify(this.currentState));
  }

  public redo(): T | null {
    if (!this.canRedo()) return null;

    const entry = this.redoStack.pop()!;
    this.undoStack.push({
      state: JSON.parse(JSON.stringify(this.currentState)),
      description: entry.description,
      timestamp: Date.now(),
    });

    this.currentState = entry.state;
    this.notify();
    return JSON.parse(JSON.stringify(this.currentState));
  }

  public reset(newState: T) {
    this.undoStack = [];
    this.redoStack = [];
    this.currentState = JSON.parse(JSON.stringify(newState));
    this.isCoalescing = false;
    this.coalescingBaseState = null;
    this.notify();
  }
}
