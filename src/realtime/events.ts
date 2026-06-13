import type { GameState, MapId, PlayerId, PlayerInput } from "../game/types";

export const REALTIME_EVENTS = {
  CLIENT_HELLO: "client:hello",
  SERVER_WELCOME: "server:welcome",
  SERVER_CLIENT_COUNT: "server:client-count",
  CLIENT_TEST_MESSAGE: "client:test-message",
  SERVER_TEST_MESSAGE: "server:test-message",
  CLIENT_SET_PLAYER_PROFILE: "client:set-player-profile",
  SERVER_LOBBY_STATE: "server:lobby-state",
  CLIENT_SEND_LOBBY_CHAT: "client:send-lobby-chat",
  SERVER_LOBBY_CHAT_MESSAGE: "server:lobby-chat-message",
  CLIENT_MATCH_RECORDS_REQUEST: "client:match-records-request",
  SERVER_MATCH_RECORDS_STATE: "server:match-records-state",
  CLIENT_CREATE_ROOM: "client:create-room",
  CLIENT_JOIN_LOBBY_ROOM: "client:join-lobby-room",
  SERVER_ROOM_STAGING_STATE: "server:room-staging-state",
  CLIENT_LEAVE_ROOM: "client:leave-room",
  CLIENT_KICK_ROOM_PLAYER: "client:kick-room-player",
  SERVER_ROOM_CLOSED: "server:room-closed",
  SERVER_ROOM_KICKED: "server:room-kicked",
  SERVER_LOBBY_ERROR: "server:lobby-error",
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
} as const;

export interface ClientSetupSnapshot {
  roundsPerMap: number;
  selectedStartingMapId: MapId;
  availableMapIds: MapId[];
}

export interface ClientHelloPayload {
  setup: ClientSetupSnapshot;
  clientVersion?: string;
}

export interface ServerWelcomePayload {
  clientId: string;
  connectedClients: number;
  serverTime: string;
  setup: ClientSetupSnapshot;
}

export interface ServerClientCountPayload {
  connectedClients: number;
  clientIds: string[];
}

export interface ClientTestMessagePayload {
  message: string;
  sentAt: string;
}

export interface ServerTestMessagePayload {
  clientId: string;
  message: string;
  sentAt: string;
  receivedAt: string;
}

export type LobbyRoomCapacity = 4 | 5 | 6;
export type LobbyRoomStatus = "waiting" | "ready-to-start" | "playing";

export type LobbyErrorCode =
  | "invalid-payload"
  | "room-full"
  | "room-not-found"
  | "not-in-room"
  | "not-room-hoster"
  | "invalid-room-state";

export interface ClientSetPlayerProfilePayload {
  displayName: string;
}

export interface LobbyPlayerSnapshot {
  clientId: string;
  displayName: string;
  inRoomId: string | null;
}

export interface LobbyChatMessagePayload {
  messageId: string;
  clientId: string;
  displayName: string;
  message: string;
  sentAt: string;
}

export interface ClientSendLobbyChatPayload {
  message: string;
}

export interface ClientCreateRoomPayload {
  roomName?: string;
  capacity: number;
  setup: ClientSetupSnapshot;
}

export interface LobbyRoomSummaryPayload {
  roomId: string;
  roomName: string;
  hostClientId: string;
  hostDisplayName: string;
  capacity: LobbyRoomCapacity;
  joinedCount: number;
  selectedStartingMapId: MapId;
  status: LobbyRoomStatus;
}

export interface LobbyParticipantPayload {
  clientId: string;
  displayName: string;
  ready: boolean;
  hoster: boolean;
}

export interface ServerLobbyStatePayload {
  players: LobbyPlayerSnapshot[];
  rooms: LobbyRoomSummaryPayload[];
  recentChatMessages: LobbyChatMessagePayload[];
}

export interface LobbyPresenceSummary {
  totalPlayers: number;
  lobbyPlayers: number;
  inRoomPlayers: number;
}

export function summarizeLobbyPresence(players: LobbyPlayerSnapshot[]): LobbyPresenceSummary {
  const inRoomPlayers = players.filter((player) => player.inRoomId !== null).length;

  return {
    totalPlayers: players.length,
    lobbyPlayers: players.length - inRoomPlayers,
    inRoomPlayers,
  };
}

export interface ClientJoinLobbyRoomPayload {
  roomId: string;
}

export interface ServerRoomStagingStatePayload {
  roomId: string;
  roomName: string;
  capacity: LobbyRoomCapacity;
  hostClientId: string;
  participants: LobbyParticipantPayload[];
  readyClientIds: string[];
  selectedStartingMapId: MapId;
  status: LobbyRoomStatus;
}

export interface ClientLeaveRoomPayload {
  roomId: string;
}

export interface ClientKickRoomPlayerPayload {
  roomId: string;
  targetClientId: string;
}

export interface ServerRoomClosedPayload {
  roomId: string;
  reason: "host-exit" | "host-disconnect";
  message: string;
}

export interface ServerRoomKickedPayload {
  roomId: string;
  targetClientId: string;
  message: string;
}

export interface ServerLobbyErrorPayload {
  roomId?: string;
  code: LobbyErrorCode;
  message: string;
}

export type RoomStatus = "waiting" | "playing" | "round-over" | "map-vote" | "ended" | "abandoned";

export type RoomErrorCode =
  | "room-full"
  | "room-not-found"
  | "not-in-room"
  | "invalid-room-state"
  | "invalid-payload";

export interface RoomPlayerSnapshot {
  playerId: PlayerId;
  clientId: string | null;
  displayName: string;
  connected: boolean;
  roundStatus: "active" | "spectating";
}

export interface RoomSpectatorSnapshot {
  clientId: string;
  displayName: string;
  connected: boolean;
}

export interface RoomPendingPlayerSnapshot {
  clientId: string;
  displayName: string;
  connected: boolean;
  reservedPlayerId: PlayerId;
  joinedAt: string;
}

export interface RoomNewSessionRequestSnapshot {
  requestedByPlayerId: PlayerId;
  requestedByClientId: string;
  requestedAt: string;
  requiredPlayerIds: PlayerId[];
  agreedPlayerIds: PlayerId[];
}

export type RoomPlayersSnapshot = RoomPlayerSnapshot[];
export type RoomRole = "player" | "pending-player" | "spectator";

export interface ClientJoinRoomPayload {
  roomId: string;
  setup: ClientSetupSnapshot;
}

export interface ServerRoomJoinedPayload {
  roomId: string;
  clientId: string;
  role: RoomRole;
  playerId: PlayerId | null;
  reservedPlayerId?: PlayerId;
  roomStatus: RoomStatus;
  setup: ClientSetupSnapshot;
}

export interface ServerRoomStatePayload {
  roomId: string;
  roomStatus: RoomStatus;
  players: RoomPlayersSnapshot;
  pendingPlayers: RoomPendingPlayerSnapshot[];
  spectators: RoomSpectatorSnapshot[];
  tick: number;
  serverTime: string;
  gameState: GameState | null;
  readyPlayerIds: PlayerId[];
  newSessionRequest: RoomNewSessionRequestSnapshot | null;
  errorMessage?: string;
}

export interface ClientPlayerInputPayload {
  roomId: string;
  input: PlayerInput;
  sequence: number;
  sentAt: string;
}

export interface ClientRoomReadyPayload {
  roomId: string;
}

export interface ClientMapVotePayload {
  roomId: string;
  mapId: MapId;
}

export interface ClientNewSessionRequestPayload {
  roomId: string;
}

export interface ClientNewSessionAgreePayload {
  roomId: string;
}

export interface ServerMatchParticipantResultPayload {
  playerId: PlayerId;
  clientId: string;
  displayName: string;
  score: number;
  placement: number;
}

export interface ServerMatchEndedPayload {
  roomId: string;
  winnerPlayerId: PlayerId;
  winnerClientId: string;
  participants: ServerMatchParticipantResultPayload[];
  startedAt: string;
  endedAt: string;
  durationMs: number;
  finalScores: Partial<Record<PlayerId, number>>;
  roundsPerMap: number;
  endingMapId: MapId;
  mapCycle: number;
}

export interface MatchRecordPayload extends ServerMatchEndedPayload {
  recordId: string;
  createdAt: string;
}

export interface ClientMatchRecordsRequestPayload {
  limit?: number;
}

export interface ServerMatchRecordsStatePayload {
  records: MatchRecordPayload[];
  generatedAt: string;
}

export interface ServerRoomErrorPayload {
  roomId?: string;
  code: RoomErrorCode;
  message: string;
}

export interface ClientToServerEvents {
  "client:hello": (payload: ClientHelloPayload) => void;
  "client:test-message": (payload: ClientTestMessagePayload) => void;
  "client:set-player-profile": (payload: ClientSetPlayerProfilePayload) => void;
  "client:send-lobby-chat": (payload: ClientSendLobbyChatPayload) => void;
  "client:match-records-request": (payload: ClientMatchRecordsRequestPayload) => void;
  "client:create-room": (payload: ClientCreateRoomPayload) => void;
  "client:join-lobby-room": (payload: ClientJoinLobbyRoomPayload) => void;
  "client:leave-room": (payload: ClientLeaveRoomPayload) => void;
  "client:kick-room-player": (payload: ClientKickRoomPlayerPayload) => void;
  "client:join-room": (payload: ClientJoinRoomPayload) => void;
  "client:player-input": (payload: ClientPlayerInputPayload) => void;
  "client:room-ready": (payload: ClientRoomReadyPayload) => void;
  "client:map-vote": (payload: ClientMapVotePayload) => void;
  "client:new-session-request": (payload: ClientNewSessionRequestPayload) => void;
  "client:new-session-agree": (payload: ClientNewSessionAgreePayload) => void;
}

export interface ServerToClientEvents {
  "server:welcome": (payload: ServerWelcomePayload) => void;
  "server:client-count": (payload: ServerClientCountPayload) => void;
  "server:test-message": (payload: ServerTestMessagePayload) => void;
  "server:lobby-state": (payload: ServerLobbyStatePayload) => void;
  "server:lobby-chat-message": (payload: LobbyChatMessagePayload) => void;
  "server:match-records-state": (payload: ServerMatchRecordsStatePayload) => void;
  "server:room-staging-state": (payload: ServerRoomStagingStatePayload) => void;
  "server:room-closed": (payload: ServerRoomClosedPayload) => void;
  "server:room-kicked": (payload: ServerRoomKickedPayload) => void;
  "server:lobby-error": (payload: ServerLobbyErrorPayload) => void;
  "server:room-joined": (payload: ServerRoomJoinedPayload) => void;
  "server:room-state": (payload: ServerRoomStatePayload) => void;
  "server:match-ended": (payload: ServerMatchEndedPayload) => void;
  "server:room-error": (payload: ServerRoomErrorPayload) => void;
}

export interface InterServerEvents {
  ping: () => void;
}

export interface SocketData {
  setupSnapshot?: ClientSetupSnapshot;
  displayName?: string;
  stagingRoomId?: string;
  roomId?: string;
  roomRole?: RoomRole;
  playerId?: PlayerId;
  reservedPlayerId?: PlayerId;
}

export function createClientSetupSnapshot(
  roundsPerMap: number,
  selectedStartingMapId: MapId,
  availableMapIds: MapId[],
): ClientSetupSnapshot {
  return {
    roundsPerMap,
    selectedStartingMapId,
    availableMapIds: [...availableMapIds],
  };
}

export function hasMessageText(payload: ClientTestMessagePayload): boolean {
  return payload.message.trim().length > 0;
}

export function hasLobbyChatText(payload: ClientSendLobbyChatPayload): boolean {
  return payload.message.trim().length > 0;
}

export function isSupportedLobbyRoomCapacity(capacity: number): capacity is LobbyRoomCapacity {
  return capacity === 4 || capacity === 5 || capacity === 6;
}
