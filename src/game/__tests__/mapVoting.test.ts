import { describe, expect, it } from "vitest";
import { PLAYER_IDS } from "../constants";
import { createMapVoteState, resolveMapVote, submitMapVote } from "../mapVoting";
import { STARTER_MAP_IDS } from "../mapPackageSchema";
import { DEFAULT_MAP_ID, LOCAL_MAPS, LOCAL_MAP_IDS, getMapById } from "../maps";

describe("local map catalog", () => {
  it("contains serializable playable map package definitions with six-player spawns", () => {
    expect(LOCAL_MAP_IDS.slice(0, STARTER_MAP_IDS.length)).toEqual(STARTER_MAP_IDS);
    expect(LOCAL_MAP_IDS).toContain("desert-base");
    expect(LOCAL_MAPS.map((map) => map.mapId)).toEqual(LOCAL_MAP_IDS);

    for (const mapId of LOCAL_MAP_IDS) {
      const map = getMapById(mapId);

      expect(DEFAULT_MAP_ID).toBe("training-yard");
      expect(map.name.trim()).not.toBe("");
      expect(["easy", "normal", "hard"]).toContain(map.difficulty);
      expect(Object.keys(map.spawns)).toEqual(PLAYER_IDS);
      expect(JSON.parse(JSON.stringify(map))).toEqual(map);
    }
  });
});

describe("resolveMapVote", () => {
  const mapIds = ["training-yard", "crossfire", "fortress-grid", "split-field"] as const;

  it("stays pending until all required voters submit valid votes", () => {
    const voteState = submitMapVote(createMapVoteState([...mapIds], ["p1", "p2"]), "p1", "training-yard");
    const result = resolveMapVote(voteState, () => "split-field");

    expect(result).toEqual({
      status: "pending",
      selectedMapId: null,
      tiedMapIds: [],
    });
  });

  it("selects the unique highest-voted map without using the tie-breaker", () => {
    let tieBreakerCalls = 0;
    const initialVoteState = createMapVoteState([...mapIds], ["p1", "p2", "p3"]);
    const voteState = submitMapVote(
      submitMapVote(
        submitMapVote(initialVoteState, "p1", "training-yard"),
        "p2",
        "crossfire",
      ),
      "p3",
      "crossfire",
    );

    const result = resolveMapVote(voteState, () => {
      tieBreakerCalls += 1;
      return "training-yard";
    });

    expect(result.status).toBe("resolved");
    expect(result.selectedMapId).toBe("crossfire");
    expect(result.tiedMapIds).toEqual(["crossfire"]);
    expect(tieBreakerCalls).toBe(0);
  });

  it("selects the shared two-player vote without using the tie-breaker", () => {
    let tieBreakerCalls = 0;
    const initialVoteState = createMapVoteState([...mapIds], ["p1", "p2"]);
    const voteState = submitMapVote(
      submitMapVote(initialVoteState, "p1", "training-yard"),
      "p2",
      "training-yard",
    );

    const result = resolveMapVote(voteState, () => {
      tieBreakerCalls += 1;
      return "split-field";
    });

    expect(result).toEqual({
      status: "resolved",
      selectedMapId: "training-yard",
      tiedMapIds: ["training-yard"],
    });
    expect(tieBreakerCalls).toBe(0);
  });

  it("uses the injected tie-breaker when highest votes are tied", () => {
    const initialVoteState = createMapVoteState([...mapIds], ["p1", "p2"]);
    const voteState = submitMapVote(
      submitMapVote(initialVoteState, "p1", "training-yard"),
      "p2",
      "crossfire",
    );

    const result = resolveMapVote(voteState, (tiedMapIds) => {
      expect(tiedMapIds).toEqual(["training-yard", "crossfire"]);
      return "crossfire";
    });

    expect(result).toEqual({
      status: "resolved",
      selectedMapId: "crossfire",
      tiedMapIds: ["training-yard", "crossfire"],
    });
  });

  it("falls back deterministically when the tie-breaker returns an ineligible map", () => {
    const initialVoteState = createMapVoteState([...mapIds], ["p1", "p2"]);
    const voteState = submitMapVote(
      submitMapVote(initialVoteState, "p1", "training-yard"),
      "p2",
      "crossfire",
    );

    const result = resolveMapVote(voteState, () => "not-a-map" as "training-yard");

    expect(result).toEqual({
      status: "resolved",
      selectedMapId: "training-yard",
      tiedMapIds: ["training-yard", "crossfire"],
    });
  });

  it("ignores invalid voters and invalid map votes", () => {
    const initialVoteState = createMapVoteState([...mapIds], ["p1", "p2"]);
    const afterUnknownVoter = submitMapVote(initialVoteState, "p3", "training-yard");
    const afterInvalidMap = submitMapVote(
      afterUnknownVoter,
      "p2",
      "not-a-map" as "training-yard",
    );

    expect(afterUnknownVoter.votes).toEqual({});
    expect(afterInvalidMap.votes).toEqual({});
    expect(resolveMapVote(afterInvalidMap, () => "crossfire").status).toBe("pending");
  });
});
