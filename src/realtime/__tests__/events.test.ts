import { describe, expect, it } from "vitest";
import { createInitialGameState } from "../../game/defaultState";
import {
  REALTIME_EVENTS,
  createClientSetupSnapshot,
  isSupportedLobbyRoomCapacity,
  type ClientCreateRoomPayload,
  type ClientJoinLobbyRoomPayload,
  type ClientJoinRoomPayload,
  type ClientKickRoomPlayerPayload,
  type ClientLeaveRoomPayload,
  type ClientMatchRecordsRequestPayload,
  type ClientMapVotePayload,
  type ClientNewSessionAgreePayload,
  type ClientNewSessionRequestPayload,
  type ClientPlayerInputPayload,
  type ClientRoomReadyPayload,
  type ClientSendLobbyChatPayload,
  type ClientSetPlayerProfilePayload,
  type LobbyChatMessagePayload,
  type MatchRecordPayload,
  type RoomNewSessionRequestSnapshot,
  type ServerMatchEndedPayload,
  type ServerMatchRecordsStatePayload,
  type ServerLobbyErrorPayload,
  type ServerLobbyStatePayload,
  type ServerRoomClosedPayload,
  type ServerRoomErrorPayload,
  type ServerRoomKickedPayload,
  type ServerRoomJoinedPayload,
  type ServerRoomStagingStatePayload,
  type ServerRoomStatePayload,
} from "../events";

describe("room realtime event contracts", () => {
  it("defines shared room event names", () => {
    expect(REALTIME_EVENTS).toMatchObject({
      CLIENT_JOIN_ROOM: "client:join-room",
      SERVER_ROOM_JOINED: "server:room-joined",
      SERVER_ROOM_STATE: "server:room-state",
      CLIENT_PLAYER_INPUT: "client:player-input",
      CLIENT_ROOM_READY: "client:room-ready",
      CLIENT_MAP_VOTE: "client:map-vote",
      CLIENT_NEW_SESSION_REQUEST: "client:new-session-request",
      CLIENT_NEW_SESSION_AGREE: "client:new-session-agree",
      SERVER_MATCH_ENDED: "server:match-ended",
      SERVER_ROOM_ERROR: "server:room-error",
    });
  });

  it("keeps core room payloads JSON-serializable", () => {
    const setup = createClientSetupSnapshot(3, "training-yard", [
      "training-yard",
      "crossfire",
      "fortress-grid",
      "split-field",
    ]);
    const gameState = createInitialGameState();
    const newSessionRequest: RoomNewSessionRequestSnapshot = {
      requestedByPlayerId: "p1",
      requestedByClientId: "socket-1",
      requestedAt: "2026-06-08T10:00:02.000Z",
      requiredPlayerIds: ["p1", "p2"],
      agreedPlayerIds: ["p1"],
    };
    const payloads: Array<
      | ClientJoinRoomPayload
      | ServerRoomJoinedPayload
      | ServerRoomStatePayload
      | ClientPlayerInputPayload
      | ClientRoomReadyPayload
      | ClientMapVotePayload
      | ClientNewSessionRequestPayload
      | ClientNewSessionAgreePayload
      | RoomNewSessionRequestSnapshot
      | ServerMatchEndedPayload
      | ServerRoomErrorPayload
    > = [
      {
        roomId: "alpha",
        setup,
      },
      {
        roomId: "alpha",
        clientId: "socket-1",
        role: "player",
        playerId: "p1",
        roomStatus: "waiting",
        setup,
      },
      {
        roomId: "alpha",
        clientId: "socket-3",
        role: "pending-player",
        playerId: null,
        reservedPlayerId: "p3",
        roomStatus: "playing",
        setup,
      },
      {
        roomId: "alpha",
        roomStatus: "playing",
        players: [
          {
            playerId: "p1",
            clientId: "socket-1",
            displayName: "Alice",
            connected: true,
            roundStatus: "active",
          },
          {
            playerId: "p2",
            clientId: "socket-2",
            displayName: "Bob",
            connected: true,
            roundStatus: "spectating",
          },
        ],
        pendingPlayers: [
          {
            clientId: "socket-3",
            displayName: "Carol",
            connected: true,
            reservedPlayerId: "p3",
            joinedAt: "2026-06-08T10:00:01.000Z",
          },
        ],
        spectators: [
          {
            clientId: "socket-5",
            displayName: "Eve",
            connected: true,
          },
        ],
        tick: 1,
        serverTime: "2026-06-08T10:00:00.000Z",
        gameState,
        readyPlayerIds: [],
        newSessionRequest,
      },
      {
        roomId: "alpha",
        input: {
          moveForward: true,
          moveBackward: false,
          turnLeft: false,
          turnRight: false,
          fire: false,
        },
        sequence: 1,
        sentAt: "2026-06-08T10:00:00.000Z",
      },
      { roomId: "alpha" },
      { roomId: "alpha", mapId: "crossfire" },
      { roomId: "alpha" },
      { roomId: "alpha" },
      newSessionRequest,
      {
        roomId: "alpha",
        winnerPlayerId: "p1",
        winnerClientId: "socket-1",
        startedAt: "2026-06-08T10:00:00.000Z",
        endedAt: "2026-06-08T10:02:15.250Z",
        durationMs: 135250,
        finalScores: { p1: 2, p2: 1 },
        participants: [
          {
            playerId: "p1",
            clientId: "socket-1",
            displayName: "Alice",
            score: 2,
            placement: 1,
          },
          {
            playerId: "p2",
            clientId: "socket-2",
            displayName: "Bob",
            score: 1,
            placement: 2,
          },
        ],
        roundsPerMap: 3,
        endingMapId: "training-yard",
        mapCycle: 1,
      },
      {
        roomId: "alpha",
        code: "room-full",
        message: "Room alpha is full.",
      },
    ];

    for (const payload of payloads) {
      expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
    }
  });

  it("distinguishes pending-player and spectator room-joined payloads", () => {
    const setup = createClientSetupSnapshot(3, "training-yard", [
      "training-yard",
      "crossfire",
    ]);
    const pendingPayload: ServerRoomJoinedPayload = {
      roomId: "alpha",
      clientId: "socket-3",
      role: "pending-player",
      playerId: null,
      reservedPlayerId: "p3",
      roomStatus: "playing",
      setup,
    };
    const spectatorPayload: ServerRoomJoinedPayload = {
      roomId: "alpha",
      clientId: "socket-5",
      role: "spectator",
      playerId: null,
      roomStatus: "playing",
      setup,
    };

    expect(JSON.parse(JSON.stringify(pendingPayload))).toEqual(pendingPayload);
    expect(JSON.parse(JSON.stringify(spectatorPayload))).toEqual(spectatorPayload);
  });
});

describe("lobby realtime event contracts", () => {
  it("defines shared lobby event names", () => {
    expect(REALTIME_EVENTS).toMatchObject({
      CLIENT_SET_PLAYER_PROFILE: "client:set-player-profile",
      SERVER_LOBBY_STATE: "server:lobby-state",
      CLIENT_SEND_LOBBY_CHAT: "client:send-lobby-chat",
      SERVER_LOBBY_CHAT_MESSAGE: "server:lobby-chat-message",
      CLIENT_CREATE_ROOM: "client:create-room",
      CLIENT_JOIN_LOBBY_ROOM: "client:join-lobby-room",
      SERVER_ROOM_STAGING_STATE: "server:room-staging-state",
      CLIENT_LEAVE_ROOM: "client:leave-room",
      CLIENT_KICK_ROOM_PLAYER: "client:kick-room-player",
      SERVER_ROOM_CLOSED: "server:room-closed",
      SERVER_ROOM_KICKED: "server:room-kicked",
      SERVER_LOBBY_ERROR: "server:lobby-error",
    });
  });

  it("keeps core lobby payloads JSON-serializable", () => {
    const setup = createClientSetupSnapshot(3, "training-yard", [
      "training-yard",
      "crossfire",
    ]);
    const chatMessage: LobbyChatMessagePayload = {
      messageId: "msg-1",
      clientId: "socket-1",
      displayName: "Alice",
      message: "ready?",
      sentAt: "2026-06-09T10:00:00.000Z",
    };
    const stagingState: ServerRoomStagingStatePayload = {
      roomId: "room-1",
      roomName: "Alpha",
      capacity: 4,
      hostClientId: "socket-1",
      selectedStartingMapId: "training-yard",
      participants: [
        {
          clientId: "socket-1",
          displayName: "Alice",
          ready: false,
          hoster: true,
        },
      ],
      readyClientIds: [],
      status: "waiting",
    };
    const payloads: Array<
      | ClientSetPlayerProfilePayload
      | ClientSendLobbyChatPayload
      | LobbyChatMessagePayload
      | ClientCreateRoomPayload
      | ClientJoinLobbyRoomPayload
      | ServerLobbyStatePayload
      | ServerRoomStagingStatePayload
      | ClientRoomReadyPayload
      | ClientLeaveRoomPayload
      | ClientKickRoomPlayerPayload
      | ServerRoomClosedPayload
      | ServerRoomKickedPayload
      | ServerLobbyErrorPayload
    > = [
      { displayName: "Alice" },
      { message: "ready?" },
      chatMessage,
      { roomName: "Alpha", capacity: 4, setup },
      { roomId: "room-1" },
      {
        players: [
          {
            clientId: "socket-1",
            displayName: "Alice",
            inRoomId: "room-1",
          },
        ],
        rooms: [
          {
            roomId: "room-1",
            roomName: "Alpha",
            hostClientId: "socket-1",
            hostDisplayName: "Alice",
            capacity: 4,
            joinedCount: 1,
            selectedStartingMapId: "training-yard",
            status: "waiting",
          },
        ],
        recentChatMessages: [chatMessage],
      },
      stagingState,
      { roomId: "room-1" },
      { roomId: "room-1" },
      { roomId: "room-1", targetClientId: "socket-2" },
      {
        roomId: "room-1",
        reason: "host-exit",
        message: "Room closed because the hoster left.",
      },
      {
        roomId: "room-1",
        targetClientId: "socket-2",
        message: "You were removed from the room.",
      },
      {
        roomId: "room-1",
        code: "invalid-payload",
        message: "Room capacity must be 4, 5, or 6.",
      },
    ];

    for (const payload of payloads) {
      expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
    }
  });

  it("defines shared match record event names", () => {
    expect(REALTIME_EVENTS).toMatchObject({
      CLIENT_MATCH_RECORDS_REQUEST: "client:match-records-request",
      SERVER_MATCH_RECORDS_STATE: "server:match-records-state",
    });
  });

  it("keeps match record request and state payloads JSON-serializable", () => {
    const record: MatchRecordPayload = {
      recordId: "match-alpha",
      roomId: "alpha",
      winnerPlayerId: "p2",
      winnerClientId: "socket-bob",
      participants: [
        {
          playerId: "p2",
          clientId: "socket-bob",
          displayName: "Bob",
          score: 3,
          placement: 1,
        },
        {
          playerId: "p1",
          clientId: "socket-alice",
          displayName: "Alice",
          score: 1,
          placement: 2,
        },
      ],
      startedAt: "2026-06-13T10:00:00.000Z",
      endedAt: "2026-06-13T10:03:00.000Z",
      durationMs: 180000,
      finalScores: { p1: 1, p2: 3 },
      roundsPerMap: 3,
      endingMapId: "split-field",
      mapCycle: 2,
      createdAt: "2026-06-13T10:04:00.000Z",
    };
    const payloads: Array<
      ClientMatchRecordsRequestPayload | ServerMatchRecordsStatePayload
    > = [
      { limit: 2 },
      {
        records: [record],
        generatedAt: "2026-06-13T10:04:01.000Z",
      },
    ];

    for (const payload of payloads) {
      expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
    }
  });

  it("recognizes supported lobby room capacities", () => {
    expect([4, 5, 6].every(isSupportedLobbyRoomCapacity)).toBe(true);
    expect([2, 3, 7].some(isSupportedLobbyRoomCapacity)).toBe(false);
  });
});
