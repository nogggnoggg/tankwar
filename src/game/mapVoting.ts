import type { MapId, MapVoteResolution, MapVoteState } from "./types";

export type ChooseTiedMap = (tiedMapIds: MapId[]) => MapId;

export function createMapVoteState(
  eligibleMapIds: MapId[],
  requiredVoterIds: string[],
): MapVoteState {
  return {
    eligibleMapIds: [...eligibleMapIds],
    requiredVoterIds: [...requiredVoterIds],
    votes: {},
    selectedMapId: null,
  };
}

export function submitMapVote(
  voteState: MapVoteState,
  voterId: string,
  mapId: MapId,
): MapVoteState {
  if (!voteState.requiredVoterIds.includes(voterId)) {
    return cloneMapVoteState(voteState);
  }

  if (!voteState.eligibleMapIds.includes(mapId)) {
    return cloneMapVoteState(voteState);
  }

  return {
    ...cloneMapVoteState(voteState),
    selectedMapId: null,
    votes: {
      ...voteState.votes,
      [voterId]: mapId,
    },
  };
}

export function resolveMapVote(
  voteState: MapVoteState,
  chooseTiedMap: ChooseTiedMap,
): MapVoteResolution {
  const validVotes = voteState.requiredVoterIds.map((voterId) => voteState.votes[voterId]);

  if (validVotes.some((mapId) => !mapId || !voteState.eligibleMapIds.includes(mapId))) {
    return {
      status: "pending",
      selectedMapId: null,
      tiedMapIds: [],
    };
  }

  const voteCounts = new Map<MapId, number>();
  for (const mapId of validVotes) {
    voteCounts.set(mapId!, (voteCounts.get(mapId!) ?? 0) + 1);
  }

  const highestVoteCount = Math.max(...voteCounts.values());
  const tiedMapIds = voteState.eligibleMapIds.filter(
    (mapId) => voteCounts.get(mapId) === highestVoteCount,
  );

  if (tiedMapIds.length === 1) {
    return {
      status: "resolved",
      selectedMapId: tiedMapIds[0],
      tiedMapIds,
    };
  }

  const selectedMapId = chooseTiedMap([...tiedMapIds]);
  return {
    status: "resolved",
    selectedMapId: tiedMapIds.includes(selectedMapId) ? selectedMapId : tiedMapIds[0],
    tiedMapIds,
  };
}

export function cloneMapVoteState(voteState: MapVoteState): MapVoteState {
  return {
    eligibleMapIds: [...voteState.eligibleMapIds],
    requiredVoterIds: [...voteState.requiredVoterIds],
    votes: { ...voteState.votes },
    selectedMapId: voteState.selectedMapId,
  };
}
