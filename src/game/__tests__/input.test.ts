import { describe, expect, it } from "vitest";
import { sampleInputs, sampleRoomClientInput } from "../input";

describe("sampleInputs", () => {
  it("maps both local keyboard control sets to player inputs", () => {
    const inputs = sampleInputs(["KeyW", "Space", "ArrowLeft", "Enter"]);

    expect(inputs.p1).toMatchObject({
      moveForward: true,
      moveBackward: false,
      turnLeft: false,
      turnRight: false,
      fire: true,
    });
    expect(inputs.p2).toMatchObject({
      moveForward: false,
      moveBackward: false,
      turnLeft: true,
      turnRight: false,
      fire: true,
    });
  });

  it("clears released keys and ignores unknown keys", () => {
    const inputs = sampleInputs(["KeyQ", "Escape"]);

    expect(inputs.p1).toEqual({
      moveForward: false,
      moveBackward: false,
      turnLeft: false,
      turnRight: false,
      fire: false,
    });
    expect(inputs.p2).toEqual(inputs.p1);
  });
});

describe("sampleRoomClientInput", () => {
  it("maps WASD and Space to one room client player input", () => {
    const input = sampleRoomClientInput(["KeyW", "KeyS", "KeyA", "KeyD", "Space"]);

    expect(input).toEqual({
      moveForward: true,
      moveBackward: true,
      turnLeft: true,
      turnRight: true,
      fire: true,
    });
  });

  it("does not use the local-only player two keyboard profile", () => {
    const input = sampleRoomClientInput(["ArrowUp", "ArrowLeft", "Enter"]);

    expect(input).toEqual({
      moveForward: false,
      moveBackward: false,
      turnLeft: false,
      turnRight: false,
      fire: false,
    });
  });
});
