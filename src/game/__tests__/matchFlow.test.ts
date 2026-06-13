import { describe, expect, it } from "vitest";
import { LOCAL_PLAYER_IDS, PLAYER_IDS, getPlayerIdsForCapacity } from "../constants";
import { createInitialGameState } from "../defaultState";
import {
  createNextRoundState,
  enterMapVote,
  findUniqueScoreLeader,
  isMapCycleComplete,
  rankPlayerScores,
  startConfiguredMatch,
  submitMapVote,
} from "../match";
import { getMapById } from "../maps";
import { LOCAL_MAP_IDS } from "../maps";
import { STARTER_MAP_IDS } from "../mapPackageSchema";
import type { MapId } from "../types";

describe("local match setup and transitions", () => {
  it("supports multiplayer player slots while keeping local practice two-player by default", () => {
    expect(PLAYER_IDS).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);
    expect(LOCAL_PLAYER_IDS).toEqual(["p1", "p2"]);
    expect(getPlayerIdsForCapacity(4)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(getPlayerIdsForCapacity(5)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(getPlayerIdsForCapacity(6)).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);

    const localMatch = startConfiguredMatch(3);
    expect(localMatch.playerIds).toEqual(["p1", "p2"]);
    expect(Object.keys(localMatch.tanks)).toEqual(["p1", "p2"]);
    expect(localMatch.scores).toEqual({ p1: 0, p2: 0 });

    const fourPlayerMatch = startConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(4));
    expect(fourPlayerMatch.playerIds).toEqual(["p1", "p2", "p3", "p4"]);
    expect(Object.keys(fourPlayerMatch.tanks)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(fourPlayerMatch.scores).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
  });

  it("defines spawn points for p1 through p6 on every supported local map", () => {
    expect(LOCAL_MAP_IDS.slice(0, STARTER_MAP_IDS.length)).toEqual(STARTER_MAP_IDS);
    expect(LOCAL_MAP_IDS).toContain("desert-base");

    for (const mapId of LOCAL_MAP_IDS) {
      const map = getMapById(mapId);

      expect(Object.keys(map.spawns)).toEqual(PLAYER_IDS);
      for (const playerId of PLAYER_IDS) {
        expect(Number.isFinite(map.spawns[playerId].position.x)).toBe(true);
        expect(Number.isFinite(map.spawns[playerId].position.y)).toBe(true);
        expect(Number.isFinite(map.spawns[playerId].rotation)).toBe(true);
      }
    }
  });

  it("starts in pre-match and only accepts supported rounds per map", () => {
    const initial = createInitialGameState();
    const invalid = startConfiguredMatch(4);
    const configured = startConfiguredMatch(5);

    expect(initial.status).toBe("pre-match");
    expect(invalid.status).toBe("pre-match");
    expect(configured.status).toBe("playing");
    expect(configured.matchConfig.roundsPerMap).toBe(5);
    expect(configured.round).toBe(1);
    expect(configured.mapCycle).toBe(1);
    expect(configured.currentMapId).toBe("training-yard");
  });

  it("starts the first map cycle with the selected map data", () => {
    const configured = startConfiguredMatch(7, "crossfire");
    const selectedMap = getMapById("crossfire");

    expect(configured.status).toBe("playing");
    expect(configured.matchConfig.roundsPerMap).toBe(7);
    expect(configured.currentMapId).toBe("crossfire");
    expect(configured.round).toBe(1);
    expect(configured.mapCycle).toBe(1);
    expect(configured.scores).toEqual({ p1: 0, p2: 0 });
    expect(configured.obstacles).toEqual(selectedMap.obstacles);
    expect(configured.tanks.p1.position).toEqual(selectedMap.spawns.p1.position);
    expect(configured.tanks.p2.position).toEqual(selectedMap.spawns.p2.position);
  });

  it("starts local practice on new maps while keeping local player ids only", () => {
    const configured = startConfiguredMatch(3, "fortress-grid");
    const selectedMap = getMapById("fortress-grid");

    expect(configured.status).toBe("playing");
    expect(configured.playerIds).toEqual(["p1", "p2"]);
    expect(Object.keys(configured.tanks)).toEqual(["p1", "p2"]);
    expect(configured.currentMapId).toBe("fortress-grid");
    expect(configured.availableMapIds).toEqual(LOCAL_MAP_IDS);
    expect(configured.obstacles).toEqual(selectedMap.obstacles);
  });

  it("keeps pre-match setup for unsupported starting map ids", () => {
    const invalidMap = startConfiguredMatch(3, "not-a-map" as MapId);

    expect(invalidMap.status).toBe("pre-match");
    expect(invalidMap.currentMapId).toBe("training-yard");
    expect(invalidMap.matchConfig.roundsPerMap).toBe(3);
  });

  it("starts the next same-map round before the map cycle is complete", () => {
    const roundOver = startConfiguredMatch(3);
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    roundOver.round = 2;

    const attemptedVoting = enterMapVote(roundOver);
    expect(isMapCycleComplete(roundOver)).toBe(false);
    expect(attemptedVoting.status).toBe("round-over");

    const nextRound = createNextRoundState(roundOver);
    expect(nextRound.status).toBe("playing");
    expect(nextRound.currentMapId).toBe("training-yard");
    expect(nextRound.round).toBe(3);
    expect(nextRound.mapCycle).toBe(1);
    expect(nextRound.scores.p1).toBe(1);
  });

  it("expands player ids on the next round when pending players are promoted", () => {
    const roundOver = startConfiguredMatch(3, "training-yard", ["p1", "p2"]);
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    roundOver.round = 1;

    const nextRound = createNextRoundState(roundOver, ["p1", "p2", "p3", "p4"]);

    expect(nextRound.status).toBe("playing");
    expect(nextRound.playerIds).toEqual(["p1", "p2", "p3", "p4"]);
    expect(Object.keys(nextRound.tanks)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(nextRound.scores).toEqual({ p1: 1, p2: 0, p3: 0, p4: 0 });
    expect(nextRound.tanks.p3?.alive).toBe(true);
    expect(nextRound.tanks.p4?.alive).toBe(true);
  });

  it("enters map voting after a completed map cycle and starts the next map cycle", () => {
    const roundOver = startConfiguredMatch(3);
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    roundOver.round = 3;

    const voting = enterMapVote(roundOver);
    expect(isMapCycleComplete(roundOver)).toBe(true);
    expect(voting.status).toBe("map-vote");
    expect(voting.mapVote).toMatchObject({
      eligibleMapIds: LOCAL_MAP_IDS,
      requiredVoterIds: LOCAL_PLAYER_IDS,
      votes: {},
      selectedMapId: null,
    });

    const afterP1 = submitMapVote(voting, "p1", "training-yard", () => "crossfire");
    expect(afterP1.status).toBe("map-vote");
    expect(afterP1.mapVote?.votes).toEqual({ p1: "training-yard" });

    const afterP2 = submitMapVote(afterP1, "p2", "crossfire", () => "crossfire");
    expect(afterP2.status).toBe("playing");
    expect(afterP2.currentMapId).toBe("crossfire");
    expect(afterP2.round).toBe(1);
    expect(afterP2.mapCycle).toBe(2);
    expect(afterP2.scores.p1).toBe(1);
    expect(afterP2.mapVote).toBeNull();
  });

  it("expands player ids on the next map cycle when pending players are promoted", () => {
    const roundOver = startConfiguredMatch(3, "training-yard", ["p1", "p2"]);
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 1;
    roundOver.scores.p2 = 1;
    roundOver.round = 3;

    const voting = enterMapVote(roundOver);
    const afterP1 = submitMapVote(voting, "p1", "crossfire", () => "crossfire", ["p1", "p2", "p3"]);
    const afterP2 = submitMapVote(afterP1, "p2", "crossfire", () => "crossfire", ["p1", "p2", "p3"]);

    expect(afterP2.status).toBe("playing");
    expect(afterP2.playerIds).toEqual(["p1", "p2", "p3"]);
    expect(Object.keys(afterP2.tanks)).toEqual(["p1", "p2", "p3"]);
    expect(afterP2.scores).toEqual({ p1: 1, p2: 1, p3: 0 });
    expect(afterP2.currentMapId).toBe("crossfire");
    expect(afterP2.mapCycle).toBe(2);
  });

  it("uses all multiplayer slots as map voters and resolves tied map votes", () => {
    const roundOver = startConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(4));
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p1";
    roundOver.scores.p1 = 2;
    roundOver.scores.p3 = 2;
    roundOver.round = 3;

    const voting = enterMapVote(roundOver);
    expect(voting.status).toBe("map-vote");
    expect(voting.mapVote?.requiredVoterIds).toEqual(["p1", "p2", "p3", "p4"]);

    const afterP1 = submitMapVote(voting, "p1", "training-yard", () => "crossfire");
    const afterP2 = submitMapVote(afterP1, "p2", "training-yard", () => "crossfire");
    const afterP3 = submitMapVote(afterP2, "p3", "crossfire", () => "crossfire");
    const afterP4 = submitMapVote(afterP3, "p4", "crossfire", (tiedMapIds) => {
      expect(tiedMapIds).toEqual(["training-yard", "crossfire"]);
      return "crossfire";
    });

    expect(afterP4.status).toBe("playing");
    expect(afterP4.currentMapId).toBe("crossfire");
    expect(afterP4.playerIds).toEqual(["p1", "p2", "p3", "p4"]);
    expect(afterP4.scores.p1).toBe(2);
    expect(afterP4.scores.p3).toBe(2);
  });

  it("keeps six-player map-cycle voters derived from active player slots", () => {
    const roundOver = startConfiguredMatch(3, "crossfire", getPlayerIdsForCapacity(6));
    roundOver.status = "round-over";
    roundOver.roundWinnerId = "p5";
    roundOver.scores.p5 = 3;
    roundOver.round = 3;

    const voting = enterMapVote(roundOver);

    expect(voting.status).toBe("map-vote");
    expect(voting.mapVote?.requiredVoterIds).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
      "p5",
      "p6",
    ]);
  });

  it("identifies a unique six-player score leader and ranks tied scores by placement", () => {
    const state = startConfiguredMatch(3, "training-yard", getPlayerIdsForCapacity(6));
    state.scores = {
      p1: 2,
      p2: 3,
      p3: 2,
      p4: 0,
      p5: 4,
      p6: 0,
    };

    expect(findUniqueScoreLeader(state)).toBe("p5");
    expect(rankPlayerScores(state)).toEqual([
      { playerId: "p5", score: 4, placement: 1 },
      { playerId: "p2", score: 3, placement: 2 },
      { playerId: "p1", score: 2, placement: 3 },
      { playerId: "p3", score: 2, placement: 3 },
      { playerId: "p4", score: 0, placement: 5 },
      { playerId: "p6", score: 0, placement: 5 },
    ]);

    state.scores.p1 = 4;
    expect(findUniqueScoreLeader(state)).toBeNull();
  });
});
