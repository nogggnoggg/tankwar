import { EMPTY_PLAYER_INPUT, LOCAL_PLAYER_IDS } from "./constants";
import type { LocalPlayerId, PlayerStateMap, PlayerInput } from "./types";

type InputAction = keyof PlayerInput;

const ROOM_CLIENT_KEY_BINDINGS: Record<string, InputAction> = {
  KeyW: "moveForward",
  KeyS: "moveBackward",
  KeyA: "turnLeft",
  KeyD: "turnRight",
  Space: "fire",
};

const KEY_BINDINGS: Record<LocalPlayerId, Record<string, InputAction>> = {
  p1: ROOM_CLIENT_KEY_BINDINGS,
  p2: {
    ArrowUp: "moveForward",
    ArrowDown: "moveBackward",
    ArrowLeft: "turnLeft",
    ArrowRight: "turnRight",
    Enter: "fire",
  },
};

const CONTROL_KEYS = new Set(
  LOCAL_PLAYER_IDS.flatMap((playerId) => Object.keys(KEY_BINDINGS[playerId])),
);

export function isControlKey(code: string): boolean {
  return CONTROL_KEYS.has(code);
}

export function samplePlayerInput(keys: Iterable<string>, playerId: LocalPlayerId): PlayerInput {
  return sampleInputForBindings(keys, KEY_BINDINGS[playerId]);
}

export function sampleRoomClientInput(keys: Iterable<string>): PlayerInput {
  return sampleInputForBindings(keys, ROOM_CLIENT_KEY_BINDINGS);
}

function sampleInputForBindings(
  keys: Iterable<string>,
  bindings: Record<string, InputAction>,
): PlayerInput {
  const pressed = new Set(keys);
  const input: PlayerInput = { ...EMPTY_PLAYER_INPUT };

  for (const [code, action] of Object.entries(bindings)) {
    input[action] = pressed.has(code);
  }

  return input;
}

export function sampleInputs(keys: Iterable<string>): PlayerStateMap<PlayerInput> {
  return {
    p1: samplePlayerInput(keys, "p1"),
    p2: samplePlayerInput(keys, "p2"),
  };
}

export class KeyboardInputController {
  private readonly pressedKeys = new Set<string>();

  handleKeyDown = (event: KeyboardEvent): void => {
    if (!isControlKey(event.code)) {
      return;
    }

    event.preventDefault();
    this.pressedKeys.add(event.code);
  };

  handleKeyUp = (event: KeyboardEvent): void => {
    if (!isControlKey(event.code)) {
      return;
    }

    event.preventDefault();
    this.pressedKeys.delete(event.code);
  };

  sample(): PlayerStateMap<PlayerInput> {
    return sampleInputs(this.pressedKeys);
  }

  sampleRoomClient(): PlayerInput {
    return sampleRoomClientInput(this.pressedKeys);
  }

  reset(): void {
    this.pressedKeys.clear();
  }
}
