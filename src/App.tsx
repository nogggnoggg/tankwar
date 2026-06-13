import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DEFAULT_ROUNDS_PER_MAP,
  SUPPORTED_ROUNDS_PER_MAP,
} from "./game/constants";
import { createInitialGameState } from "./game/defaultState";
import { KeyboardInputController } from "./game/input";
import {
  createNextRoundState,
  enterMapVote,
  isMapCycleComplete,
  startConfiguredMatch,
  submitMapVote,
} from "./game/match";
import { DEFAULT_MAP_ID, LOCAL_MAPS, LOCAL_MAP_IDS } from "./game/maps";
import { renderGame } from "./game/render";
import { updateGameState } from "./game/update";
import type { GameState, MapDefinition, MapId, PlayerId } from "./game/types";
import {
  createClientSetupSnapshot,
  summarizeLobbyPresence,
  type LobbyPlayerSnapshot,
  type LobbyRoomCapacity,
  type LobbyRoomSummaryPayload,
} from "./realtime/events";
import {
  INITIAL_LOBBY_CLIENT_STATE,
  createLobbyClient,
  type LobbyClient,
  type LobbyClientState,
} from "./realtime/lobbyClient";
import { canSendLobbyChat, shouldSubmitLobbyChatOnKey } from "./realtime/lobbyChatComposer";
import { getNewSessionControlState } from "./realtime/newSessionControls";
import {
  INITIAL_ROOM_CLIENT_STATE,
  createRoomClient,
  type RoomClient,
  type RoomClientState,
} from "./realtime/roomClient";
import {
  INITIAL_REALTIME_STATE,
  createRealtimeClient,
  type RealtimeClient,
  type RealtimeClientState,
} from "./realtime/socketClient";
import { RecentMatchRecordsPanel } from "./RecentMatchRecordsPanel";

const PLAYER_LABELS: Record<PlayerId, string> = {
  p1: "P1",
  p2: "P2",
  p3: "P3",
  p4: "P4",
  p5: "P5",
  p6: "P6",
};

type AppScreen = "lobby" | "local";

function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef(new KeyboardInputController());
  const initialStateRef = useRef<GameState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = createInitialGameState();
  }
  const stateRef = useRef<GameState>(initialStateRef.current);
  const [gameState, setGameState] = useState<GameState>(() => stateRef.current);
  const [selectedRoundsPerMap, setSelectedRoundsPerMap] =
    useState<number>(DEFAULT_ROUNDS_PER_MAP);
  const [selectedStartingMapId, setSelectedStartingMapId] = useState<MapId>(DEFAULT_MAP_ID);
  const [voteSelections, setVoteSelections] =
    useState<Record<PlayerId, MapId>>(createDefaultVoteSelections);
  const [canvasError, setCanvasError] = useState<string | null>(null);
  const [realtimeState, setRealtimeState] =
    useState<RealtimeClientState>(INITIAL_REALTIME_STATE);
  const [lobbyClientState, setLobbyClientState] =
    useState<LobbyClientState>(INITIAL_LOBBY_CLIENT_STATE);
  const [roomClientState, setRoomClientState] =
    useState<RoomClientState>(INITIAL_ROOM_CLIENT_STATE);
  const [roomIdInput, setRoomIdInput] = useState("alpha");
  const [testMessage, setTestMessage] = useState("phase-2-smoke");
  const [displayNameInput, setDisplayNameInput] = useState("Player");
  const [lobbyChatInput, setLobbyChatInput] = useState("");
  const [lobbyRoomNameInput, setLobbyRoomNameInput] = useState("Alpha");
  const [lobbyRoomCapacity, setLobbyRoomCapacity] = useState<LobbyRoomCapacity>(4);
  const [lobbyRoomMapId, setLobbyRoomMapId] = useState<MapId>(DEFAULT_MAP_ID);
  const [appScreen, setAppScreen] = useState<AppScreen>("lobby");
  const [debugEnabled] = useState(
    () => new URLSearchParams(window.location.search).get("debug") === "1",
  );
  const realtimeClientRef = useRef<RealtimeClient | null>(null);
  const lobbyClientRef = useRef<LobbyClient | null>(null);
  const roomClientRef = useRef<RoomClient | null>(null);
  const roomClientStateRef = useRef<RoomClientState>(INITIAL_ROOM_CLIENT_STATE);
  const roomStateSourceRef = useRef<"direct" | "lobby" | null>(null);
  const setupSnapshotRef = useRef(
    createClientSetupSnapshot(selectedRoundsPerMap, selectedStartingMapId, LOCAL_MAP_IDS),
  );
  setupSnapshotRef.current = createClientSetupSnapshot(
    selectedRoundsPerMap,
    selectedStartingMapId,
    LOCAL_MAP_IDS,
  );

  const clearRoomMode = () => {
    inputRef.current.reset();
    roomStateSourceRef.current = null;
    roomClientStateRef.current = INITIAL_ROOM_CLIENT_STATE;
    setRoomClientState(INITIAL_ROOM_CLIENT_STATE);
  };

  const applyRoomClientState = (nextState: RoomClientState, source: "direct" | "lobby") => {
    roomStateSourceRef.current = nextState.roomId ? source : null;
    roomClientStateRef.current = nextState;
    setRoomClientState(nextState);
    const roomGameState = nextState.roomState?.gameState;
    if (roomGameState) {
      stateRef.current = roomGameState;
      setGameState(roomGameState);
      setAppScreen("local");
    }
  };

  useEffect(() => {
    const roomSnapshot = roomClientStateRef.current;
    if (appScreen !== "local" && !roomSnapshot.roomId) {
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;

    if (!canvas || !ctx) {
      return;
    }

    setCanvasError(null);
    const controller = inputRef.current;
    let frameId = 0;
    let lastTimestamp = performance.now();

    const renderFrame = (timestamp: number) => {
      const deltaMs = timestamp - lastTimestamp;
      lastTimestamp = timestamp;
      resizeCanvas(canvas, ctx);
      const roomSnapshot = roomClientStateRef.current;
      const roomGameState = roomSnapshot.roomState?.gameState ?? null;
      const sampledInputs = controller.sample();
      const currentState = stateRef.current;
      const nextState = roomGameState
        ? roomGameState
        : currentState.status === "playing"
          ? updateGameState(currentState, sampledInputs, deltaMs)
          : currentState;

      if (
        roomGameState &&
        roomSnapshot.status === "joined" &&
        roomSnapshot.roomState?.roomStatus === "playing" &&
        roomSnapshot.role === "player" &&
        roomSnapshot.playerId
      ) {
        const roomInput = controller.sampleRoomClient();
        roomClientRef.current?.sendPlayerInput(roomInput);
        lobbyClientRef.current?.sendPlayerInput(roomInput);
      }

      stateRef.current = nextState;
      renderGame(ctx, nextState);
      if (nextState !== currentState) {
        setGameState(nextState);
      }
      frameId = requestAnimationFrame(renderFrame);
    };

    window.addEventListener("keydown", controller.handleKeyDown);
    window.addEventListener("keyup", controller.handleKeyUp);
    resizeCanvas(canvas, ctx);
    renderGame(ctx, stateRef.current);
    frameId = requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener("keydown", controller.handleKeyDown);
      window.removeEventListener("keyup", controller.handleKeyUp);
      cancelAnimationFrame(frameId);
    };
  }, [appScreen, roomClientState.roomId]);

  useEffect(() => {
    const roomClient = createRoomClient({
      getSetupSnapshot: () => setupSnapshotRef.current,
      onStateChange: (nextState) => {
        applyRoomClientState(nextState, "direct");
      },
    });
    roomClientRef.current = roomClient;

    return () => {
      roomClient.disconnect();
      roomClientRef.current = null;
      roomClientStateRef.current = INITIAL_ROOM_CLIENT_STATE;
      roomStateSourceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lobbyClient = createLobbyClient({
      getSetupSnapshot: () => setupSnapshotRef.current,
      onStateChange: (nextState) => {
        setLobbyClientState(nextState);
        if (nextState.roomState || nextState.role || nextState.matchEnded) {
          applyRoomClientState(
            {
              errorMessage: nextState.errorMessage,
              matchEnded: nextState.matchEnded,
              playerId: nextState.playerId,
              reservedPlayerId: nextState.reservedPlayerId,
              role: nextState.role,
              roomId: nextState.roomId,
              roomState: nextState.roomState,
              status:
                nextState.matchEnded || nextState.roomState?.roomStatus === "ended"
                  ? "ended"
                  : "joined",
            },
            "lobby",
          );
          return;
        }

        if (roomStateSourceRef.current === "lobby" && !nextState.roomId) {
          clearRoomMode();
          setAppScreen("lobby");
        }
      },
    });
    lobbyClientRef.current = lobbyClient;
    lobbyClient.connect();

    return () => {
      lobbyClient.disconnect();
      lobbyClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    const realtimeClient = createRealtimeClient({
      getSetupSnapshot: () => setupSnapshotRef.current,
      onStateChange: setRealtimeState,
    });
    realtimeClientRef.current = realtimeClient;
    realtimeClient.connect();

    return () => {
      realtimeClient.disconnect();
      realtimeClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    const disconnectActiveSockets = () => {
      lobbyClientRef.current?.disconnect();
      roomClientRef.current?.disconnect();
      realtimeClientRef.current?.disconnect();
    };

    window.addEventListener("pagehide", disconnectActiveSockets);
    window.addEventListener("beforeunload", disconnectActiveSockets);

    return () => {
      window.removeEventListener("pagehide", disconnectActiveSockets);
      window.removeEventListener("beforeunload", disconnectActiveSockets);
    };
  }, []);

  useEffect(() => {
    realtimeClientRef.current?.sendHello(setupSnapshotRef.current);
  }, [selectedRoundsPerMap, selectedStartingMapId]);

  const commitState = (nextState: GameState) => {
    inputRef.current.reset();
    stateRef.current = nextState;
    setGameState(nextState);
  };

  const startMatch = () => {
    commitState(startConfiguredMatch(selectedRoundsPerMap, selectedStartingMapId));
  };

  const startNewMatch = () => {
    const roomSnapshot = roomClientStateRef.current;
    const newSessionControl = getNewSessionControlState(roomSnapshot);
    if (newSessionControl.action === "request") {
      roomClientRef.current?.requestNewSession();
      lobbyClientRef.current?.requestNewSession();
      return;
    }

    if (newSessionControl.action === "agree") {
      roomClientRef.current?.agreeNewSession();
      lobbyClientRef.current?.agreeNewSession();
      return;
    }

    if (roomSnapshot.roomId) {
      return;
    }

    lobbyClientRef.current?.leaveRoom();
    roomClientRef.current?.disconnect();
    clearRoomMode();
    setSelectedRoundsPerMap(DEFAULT_ROUNDS_PER_MAP);
    setSelectedStartingMapId(DEFAULT_MAP_ID);
    setVoteSelections(createDefaultVoteSelections());
    commitState(createInitialGameState());
    setAppScreen("local");
  };

  const openLocalPractice = () => {
    startNewMatch();
  };

  const returnToLobby = () => {
    lobbyClientRef.current?.leaveRoom();
    roomClientRef.current?.disconnect();
    clearRoomMode();
    setAppScreen("lobby");
  };

  const beginNextRound = () => {
    if (roomClientState.roomId) {
      roomClientRef.current?.sendReady();
      lobbyClientRef.current?.sendReady();
      return;
    }

    commitState(createNextRoundState(stateRef.current));
  };

  const beginMapVote = () => {
    if (roomClientState.roomId) {
      roomClientRef.current?.sendReady();
      lobbyClientRef.current?.sendReady();
      return;
    }

    setVoteSelections(createDefaultVoteSelections());
    commitState(enterMapVote(stateRef.current));
  };

  const updateVoteSelection = (playerId: PlayerId, mapId: MapId) => {
    setVoteSelections((current) => ({
      ...current,
      [playerId]: mapId,
    }));
  };

  const submitVote = (playerId: PlayerId) => {
    const eligibleMapIds =
      stateRef.current.mapVote?.eligibleMapIds ?? stateRef.current.availableMapIds;
    const selectedMapId = eligibleMapIds.includes(voteSelections[playerId])
      ? voteSelections[playerId]
      : (eligibleMapIds[0] ?? DEFAULT_MAP_ID);

    if (roomClientState.roomId) {
      roomClientRef.current?.sendMapVote(selectedMapId);
      lobbyClientRef.current?.sendMapVote(selectedMapId);
      return;
    }

    commitState(submitMapVote(stateRef.current, playerId, selectedMapId, chooseRandomMap));
  };

  const joinRoom = () => {
    roomClientRef.current?.joinRoom(roomIdInput);
  };

  const sendRealtimeTestMessage = () => {
    realtimeClientRef.current?.sendTestMessage(testMessage);
  };

  const updateDisplayName = () => {
    lobbyClientRef.current?.setDisplayName(displayNameInput);
  };

  const createLobbyRoom = () => {
    lobbyClientRef.current?.createRoom(
      lobbyRoomNameInput,
      lobbyRoomCapacity,
      createClientSetupSnapshot(selectedRoundsPerMap, lobbyRoomMapId, LOCAL_MAP_IDS),
    );
  };

  const joinLobbyRoom = (roomId: string) => {
    lobbyClientRef.current?.joinRoom(roomId);
  };

  const readyLobbyRoom = () => {
    lobbyClientRef.current?.sendReady();
  };

  const exitLobbyRoom = () => {
    lobbyClientRef.current?.leaveRoom();
  };

  const kickLobbyPlayer = (clientId: string) => {
    lobbyClientRef.current?.kickPlayer(clientId);
  };

  const mapCycleComplete = isMapCycleComplete(gameState);
  const roomModeActive = Boolean(roomClientState.roomId);
  const matchEnded = roomClientState.matchEnded;
  const roomAssignedPlayerId = roomClientState.playerId;
  const newSessionControl = getNewSessionControlState(roomClientState);
  const statusLabel = roomModeActive
    ? roomStatusText(roomClientState, gameState, mapCycleComplete)
    : statusText(gameState, mapCycleComplete);
  const lobbyState = lobbyClientState.lobbyState;
  const lobbyPlayers = lobbyState?.players ?? [];
  const lobbyPresenceSummary = summarizeLobbyPresence(lobbyPlayers);
  const recentMatchRecords = lobbyClientState.matchRecordsState?.records ?? [];
  const stagingState = lobbyClientState.stagingState;
  const currentMap = getLocalMapMetadata(gameState.currentMapId);
  const stagingMap = stagingState ? getLocalMapMetadata(stagingState.selectedStartingMapId) : null;
  const voteMapOptions = (gameState.mapVote?.eligibleMapIds ?? gameState.availableMapIds).map(
    getLocalMapMetadata,
  );
  const voteOptionIds = new Set(voteMapOptions.map((map) => map.mapId));
  const getVoteSelection = (playerId: PlayerId): MapId =>
    voteOptionIds.has(voteSelections[playerId])
      ? voteSelections[playerId]
      : (voteMapOptions[0]?.mapId ?? DEFAULT_MAP_ID);
  const activeScreen = roomModeActive ? "local" : stagingState ? "staging" : appScreen === "local" ? "local" : "lobby";
  const lobbyAvailable =
    lobbyClientState.status === "connected" ||
    lobbyClientState.status === "staging" ||
    lobbyClientState.status === "ready-to-start";
  const lobbyChatSendable = canSendLobbyChat({
    lobbyAvailable,
    message: lobbyChatInput,
  });
  const sendLobbyChat = () => {
    if (!lobbyChatSendable) {
      return;
    }

    lobbyClientRef.current?.sendChat(lobbyChatInput);
    setLobbyChatInput("");
  };
  const handleLobbyChatKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      !shouldSubmitLobbyChatOnKey({
        composing: event.nativeEvent.isComposing,
        key: event.key,
        lobbyAvailable,
        message: lobbyChatInput,
      })
    ) {
      return;
    }

    event.preventDefault();
    sendLobbyChat();
  };
  const isLobbyHoster =
    Boolean(stagingState && lobbyClientState.clientId === stagingState.hostClientId);
  const currentLobbyParticipant = stagingState?.participants.find(
    (participant) => participant.clientId === lobbyClientState.clientId,
  );
  const lobbyNotification =
    lobbyClientState.lastClosed?.message ??
    lobbyClientState.lastKicked?.message ??
    lobbyClientState.errorMessage ??
    "";

  const diagnosticsPanel = debugEnabled ? (
      <section className="realtime-overlay" aria-label="Realtime diagnostics" data-testid="debug-diagnostics">
        <div>
          <span className="label">Diagnostics</span>
          <strong>{realtimeStatusText(realtimeState.status)}</strong>
          <span>
            Sockets: {realtimeState.connectedClients}
            {realtimeState.clientId ? ` | ${realtimeState.clientId.slice(0, 6)}` : ""}
          </span>
        </div>
        <div className="realtime-message-row">
          <input
            aria-label="Realtime test message"
            value={testMessage}
            onChange={(event) => setTestMessage(event.target.value)}
          />
          <button
            className="primary-button"
            type="button"
            onClick={sendRealtimeTestMessage}
            disabled={realtimeState.status !== "connected" || testMessage.trim().length === 0}
          >
            Send
          </button>
        </div>
        <div className="room-join-row">
          <input
            aria-label="Room id"
            value={roomIdInput}
            onChange={(event) => setRoomIdInput(event.target.value)}
          />
          <button
            className="primary-button"
            type="button"
            onClick={joinRoom}
            disabled={roomIdInput.trim().length === 0 || roomClientState.status === "joining"}
          >
            Join 1v1
          </button>
        </div>
        <span className="realtime-last-message">
          Room: {roomClientState.roomId ?? "-"} | Slot: {roomClientState.playerId ?? "-"} |{" "}
          {roomClientState.roomState?.roomStatus ?? roomClientState.status}
        </span>
        <span className="realtime-last-message">
          {realtimeState.lastMessage
            ? `${realtimeState.lastMessage.clientId.slice(0, 6)}: ${realtimeState.lastMessage.message}`
            : roomClientState.errorMessage ?? realtimeState.errorMessage ?? "No realtime messages"}
        </span>
      </section>
  ) : null;

  return (
    <main className="game-shell" data-status={gameState.status} data-screen={activeScreen}>
      {activeScreen === "lobby" ? (
        <section className="lobby-screen" aria-label="Multiplayer lobby" data-testid="multiplayer-lobby">
          <header className="lobby-screen-header">
            <div>
              <span className="label">Multiplayer</span>
              <h1>Lobby</h1>
            </div>
            <div className="lobby-header-actions">
              <span className="lobby-status" data-testid="lobby-connection-status">
                {lobbyStatusText(lobbyClientState.status)}
              </span>
              <button className="secondary-button" type="button" onClick={openLocalPractice}>
                Local Practice
              </button>
            </div>
          </header>
          <div className="lobby-screen-grid">
            <section className="lobby-panel lobby-main-panel" aria-label="Lobby rooms">
              <div className="lobby-counts" data-testid="lobby-counts">
                <span>Players {lobbyPresenceSummary.totalPlayers}</span>
                <span>Rooms {lobbyState?.rooms.length ?? 0}</span>
              </div>
              <div className="lobby-row">
                <input
                  aria-label="Player name"
                  value={displayNameInput}
                  onChange={(event) => setDisplayNameInput(event.target.value)}
                />
                <button
                  className="primary-button"
                  type="button"
                  onClick={updateDisplayName}
                  disabled={!lobbyAvailable || displayNameInput.trim().length === 0}
                >
                  Set Name
                </button>
              </div>
              <div className="lobby-section-heading">
                <span className="label">Create Room</span>
              </div>
              <div className="lobby-create-grid">
                <input
                  aria-label="New room name"
                  value={lobbyRoomNameInput}
                  onChange={(event) => setLobbyRoomNameInput(event.target.value)}
                />
                <select
                  aria-label="Room capacity"
                  value={lobbyRoomCapacity}
                  onChange={(event) =>
                    setLobbyRoomCapacity(Number(event.target.value) as LobbyRoomCapacity)
                  }
                >
                  <option value={4}>4</option>
                  <option value={5}>5</option>
                  <option value={6}>6</option>
                </select>
                <select
                  aria-label="Room starting map"
                  value={lobbyRoomMapId}
                  onChange={(event) => setLobbyRoomMapId(event.target.value as MapId)}
                >
                  {LOCAL_MAPS.map((map) => (
                    <option value={map.mapId} key={map.mapId}>
                      {map.name}
                    </option>
                  ))}
                </select>
                <button
                  className="primary-button"
                  type="button"
                  onClick={createLobbyRoom}
                  disabled={!lobbyAvailable}
                >
                  Create Room
                </button>
              </div>
              <div className="lobby-section-heading">
                <span className="label">Open Rooms</span>
              </div>
              <div className="room-list" aria-label="Room list">
                {(lobbyState?.rooms ?? []).length > 0 ? (
                  lobbyState!.rooms.map((room) => {
                    const roomMap = getLocalMapMetadata(room.selectedStartingMapId);

                    return (
                      <div className="room-list-row" key={room.roomId} data-testid="lobby-room-row">
                        <div>
                          <strong>{room.roomName}</strong>
                          <span>
                            {room.hostDisplayName} | {room.joinedCount}/{room.capacity} |{" "}
                            {room.status}
                          </span>
                          <span className="room-map-line">
                            {roomMap.name} | {roomMap.difficulty}
                          </span>
                        </div>
                        <button
                          className="compact-button"
                          type="button"
                          onClick={() => joinLobbyRoom(room.roomId)}
                          disabled={
                            room.status !== "playing" &&
                            (room.status !== "waiting" || room.joinedCount >= room.capacity)
                          }
                          data-testid="join-lobby-room-button"
                        >
                          {room.status === "playing" ? "Watch" : "Join"}
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <span className="lobby-muted">No rooms</span>
                )}
              </div>
              <span className="lobby-notification" role="status" data-testid="lobby-notification">
                {lobbyNotification}
              </span>
              <RecentMatchRecordsPanel records={recentMatchRecords} />
            </section>
            <section className="lobby-panel lobby-players-panel" aria-label="Server players" data-testid="server-players-panel">
              <div className="lobby-section-heading">
                <span className="label">Server Players</span>
              </div>
              <div className="server-player-counts" data-testid="server-player-counts">
                <span>Total {lobbyPresenceSummary.totalPlayers}</span>
                <span>Lobby {lobbyPresenceSummary.lobbyPlayers}</span>
                <span>In Room {lobbyPresenceSummary.inRoomPlayers}</span>
              </div>
              <div className="server-player-list" aria-label="Server player list">
                {lobbyPlayers.length > 0 ? (
                  lobbyPlayers.map((player) => {
                    const playerInRoom = player.inRoomId !== null;
                    const accentIndex = playerInRoom ? playerAccentIndex(player) : undefined;

                    return (
                      <div
                        className={playerInRoom ? "server-player-row in-room" : "server-player-row in-lobby"}
                        data-accent={accentIndex}
                        data-testid="server-player-row"
                        key={player.clientId}
                      >
                        <strong>{player.displayName}</strong>
                        <span>{lobbyPresenceStatusText(player, lobbyState?.rooms ?? [])}</span>
                      </div>
                    );
                  })
                ) : (
                  <span className="lobby-muted">No players</span>
                )}
              </div>
            </section>
            <section className="lobby-panel lobby-chat-panel" aria-label="Lobby chat panel">
              <div className="lobby-section-heading">
                <span className="label">Lobby Chat</span>
              </div>
              <div className="lobby-chat-list" aria-label="Lobby chat messages">
                {(lobbyState?.recentChatMessages ?? []).map((message) => (
                  <span key={message.messageId}>
                    {message.displayName}: {message.message}
                  </span>
                ))}
                {lobbyState?.recentChatMessages.length ? null : (
                  <span className="lobby-muted">No lobby messages</span>
                )}
              </div>
              <div className="lobby-row">
                <input
                  aria-label="Lobby chat message"
                  value={lobbyChatInput}
                  onChange={(event) => setLobbyChatInput(event.target.value)}
                  onKeyDown={handleLobbyChatKeyDown}
                />
                <button
                  className="primary-button"
                  type="button"
                  onClick={sendLobbyChat}
                  disabled={!lobbyChatSendable}
                >
                  Chat
                </button>
              </div>
            </section>
          </div>
        </section>
      ) : null}

      {activeScreen === "staging" && stagingState ? (
        <section className="staging-screen" aria-label="Room staging" data-testid="room-staging">
          <header className="lobby-screen-header">
            <div>
              <span className="label">Room</span>
              <h1>{stagingState.roomName}</h1>
            </div>
            <div className="staging-status">
              {stagingMap ? (
                <span className="staging-map-summary">
                  {stagingMap.name} | {stagingMap.difficulty}
                </span>
              ) : null}
              <span>{stagingState.participants.length}/{stagingState.capacity}</span>
              <strong>{stagingState.status}</strong>
            </div>
          </header>
          <div className="staging-slot-grid">
            {Array.from({ length: stagingState.capacity }, (_, index) => {
              const participant = stagingState.participants[index];
              return (
                <div className="staging-slot" key={participant?.clientId ?? `empty-${index}`}>
                  {participant ? (
                    <>
                      <strong>
                        {participant.displayName}
                        {participant.hoster ? " hoster" : ""}
                      </strong>
                      <span>{participant.ready ? "ready" : "waiting"}</span>
                      {isLobbyHoster && !participant.hoster && !participant.ready ? (
                        <button
                          className="compact-button"
                          type="button"
                          onClick={() => kickLobbyPlayer(participant.clientId)}
                        >
                          Kick
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <strong>Open Slot</strong>
                      <span>waiting</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <div className="staging-actions">
            <button
              className="primary-button"
              type="button"
              onClick={readyLobbyRoom}
              disabled={Boolean(currentLobbyParticipant?.ready)}
              data-testid="room-ready-button"
            >
              Ready
            </button>
            <button
              className="primary-button"
              type="button"
              onClick={exitLobbyRoom}
              data-testid="room-exit-button"
            >
              Exit Room
            </button>
          </div>
        </section>
      ) : null}

      {activeScreen === "local" ? (
        <>
          <div className="canvas-stage">
            {canvasError ? (
              <div className="canvas-error" role="status">
                {canvasError}
              </div>
            ) : null}
            <canvas
              ref={canvasRef}
              className="game-canvas"
              width={ARENA_WIDTH}
              height={ARENA_HEIGHT}
              aria-label="TankWar playfield"
            />
          </div>

          <section className="hud-overlay" aria-label="Match status">
            {gameState.playerIds.slice(0, 3).map((playerId) => (
              <div className="score-pill" key={playerId}>
                <span className="label">{PLAYER_LABELS[playerId]}</span>
                <strong>{gameState.scores[playerId] ?? 0}</strong>
              </div>
            ))}
            <div className="round-pill">
              <span className="label">Map Cycle {gameState.mapCycle}</span>
              <strong>
                Round {gameState.round}/{gameState.matchConfig.roundsPerMap}
              </strong>
              <span className="status-text">{statusLabel}</span>
            </div>
            {gameState.playerIds.slice(3).map((playerId) => (
              <div className="score-pill p2-score" key={playerId}>
                <span className="label">{PLAYER_LABELS[playerId]}</span>
                <strong>{gameState.scores[playerId] ?? 0}</strong>
              </div>
            ))}
            <div className="map-pill">
              <span className="label">Map</span>
              <strong>{currentMap.name}</strong>
              <span>{currentMap.difficulty}</span>
            </div>
            <button
              className="new-match-button"
              type="button"
              onClick={startNewMatch}
              disabled={newSessionControl.disabled}
            >
              {newSessionControl.label}
            </button>
            <button className="new-match-button" type="button" onClick={returnToLobby}>
              Lobby
            </button>
          </section>

          {roomClientState.roomState ? (
            <section className="room-roster-panel" aria-label="Room roster" data-testid="room-roster-panel">
              <div>
                <span className="label">
                  {roomClientState.role === "spectator"
                    ? "Spectator"
                    : roomClientState.role === "pending-player"
                      ? `Pending ${roomClientState.reservedPlayerId?.toUpperCase() ?? "-"}`
                    : `Slot ${roomClientState.playerId?.toUpperCase() ?? "-"}`}
                </span>
                <strong>Room {roomClientState.roomId}</strong>
              </div>
              <div className="room-roster-list">
                {roomClientState.roomState.players.map((player) => (
                  <span key={player.playerId}>
                    {PLAYER_LABELS[player.playerId]} {player.displayName} {gameState.scores[player.playerId] ?? 0}{" "}
                    {player.roundStatus}
                  </span>
                ))}
              </div>
              <div className="room-pending-list">
                <span>Pending {roomClientState.roomState.pendingPlayers.length}</span>
                {roomClientState.roomState.pendingPlayers.map((pendingPlayer) => (
                  <span key={pendingPlayer.clientId}>
                    {pendingPlayer.reservedPlayerId.toUpperCase()} {pendingPlayer.displayName}
                  </span>
                ))}
              </div>
              <div className="room-spectator-list">
                <span>Spectators {roomClientState.roomState.spectators.length}</span>
                {roomClientState.roomState.spectators.map((spectator) => (
                  <span key={spectator.clientId}>{spectator.displayName}</span>
                ))}
              </div>
              {newSessionControl.statusText ? (
                <div className="room-new-session-panel" data-testid="room-new-session-panel">
                  <span>{newSessionControl.statusText}</span>
                  <span>
                    Agreed{" "}
                    {roomClientState.roomState.newSessionRequest?.agreedPlayerIds
                      .map((playerId) => PLAYER_LABELS[playerId])
                      .join(", ") ?? "-"}
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}

          {gameState.status === "pre-match" && !matchEnded ? (
        <section className="overlay-panel setup-panel" aria-label="Match setup">
          <div>
            <span className="label">Rounds per map</span>
            <strong>Choose map-cycle length</strong>
          </div>
          <div className="round-options" aria-label="Rounds per map">
            {SUPPORTED_ROUNDS_PER_MAP.map((roundCount) => (
              <button
                className={selectedRoundsPerMap === roundCount ? "is-selected" : ""}
                type="button"
                key={roundCount}
                onClick={() => setSelectedRoundsPerMap(roundCount)}
              >
                {roundCount}
              </button>
            ))}
          </div>
          <div>
            <span className="label">Starting map</span>
            <strong>Choose first battlefield</strong>
          </div>
          <div className="map-options" aria-label="Starting map">
            {LOCAL_MAPS.map((map) => (
              <button
                className={selectedStartingMapId === map.mapId ? "map-option is-selected" : "map-option"}
                type="button"
                key={map.mapId}
                aria-pressed={selectedStartingMapId === map.mapId}
                onClick={() => setSelectedStartingMapId(map.mapId)}
              >
                <span className="map-name">{map.name}</span>
                <span className="map-meta">{map.difficulty}</span>
              </button>
            ))}
          </div>
          <button className="primary-button" type="button" onClick={startMatch}>
            Start
          </button>
          <div className="controls-help" aria-label="Controls">
            <span>P1 W/S move, A/D turn, Space fire</span>
            <span>P2 Arrows move/turn, Enter fire</span>
          </div>
        </section>
          ) : null}

          {matchEnded ? (
        <section className="overlay-panel match-ended-panel" aria-label="Match ended">
            <div>
              <span className="label">Match Ended</span>
              <strong>{matchEnded.winnerPlayerId.toUpperCase()} wins</strong>
            </div>
            <div className="match-ended-grid">
              <span>Room {matchEnded.roomId}</span>
              <span>
                {matchEnded.participants
                  .map((participant) => `${participant.playerId.toUpperCase()} ${participant.score}`)
                  .join(" | ")}
              </span>
            <span>{formatDuration(matchEnded.durationMs)}</span>
          </div>
        </section>
          ) : null}

          {gameState.status === "round-over" && !matchEnded ? (
        <section className="overlay-panel round-over-panel" aria-label="Round over">
          <div>
            <span className="label">Round Winner</span>
            <strong>{gameState.roundWinnerId?.toUpperCase()} wins the round</strong>
          </div>
          {roomModeActive ? (
            <button
              className="primary-button"
              type="button"
              onClick={beginNextRound}
              disabled={roomClientState.role !== "player"}
            >
              Ready
            </button>
          ) : mapCycleComplete ? (
            <button className="primary-button" type="button" onClick={beginMapVote}>
              Map Vote
            </button>
          ) : (
            <button className="primary-button" type="button" onClick={beginNextRound}>
              Next Round
            </button>
          )}
        </section>
          ) : null}

          {gameState.status === "map-vote" && !matchEnded ? (
        <section className="overlay-panel vote-panel" aria-label="Map voting">
          <div>
            <span className="label">Next Map</span>
            <strong>Map vote</strong>
          </div>
          {(roomModeActive
            ? roomAssignedPlayerId
              ? [roomAssignedPlayerId]
              : []
            : (["p1", "p2"] as PlayerId[])
          ).map((playerId) => (
            <div className="vote-row" key={playerId}>
              <label>
                <span className="label">{PLAYER_LABELS[playerId]}</span>
                <select
                  value={getVoteSelection(playerId)}
                  onChange={(event) => updateVoteSelection(playerId, event.target.value as MapId)}
                  disabled={Boolean(gameState.mapVote?.votes[playerId])}
                >
                  {voteMapOptions.map((map) => (
                    <option value={map.mapId} key={map.mapId}>
                      {map.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary-button"
                type="button"
                onClick={() => submitVote(playerId)}
                disabled={Boolean(gameState.mapVote?.votes[playerId]) || voteMapOptions.length === 0}
              >
                Vote
              </button>
            </div>
          ))}
          {roomModeActive && !roomAssignedPlayerId ? (
            <span className="noninteractive-room-status">Waiting for active players</span>
          ) : null}
        </section>
          ) : null}
        </>
      ) : null}
      {diagnosticsPanel}
    </main>
  );
}

function chooseRandomMap(tiedMapIds: MapId[]): MapId {
  return tiedMapIds[Math.floor(Math.random() * tiedMapIds.length)];
}

function createDefaultVoteSelections(): Record<PlayerId, MapId> {
  return {
    p1: DEFAULT_MAP_ID,
    p2: DEFAULT_MAP_ID,
    p3: DEFAULT_MAP_ID,
    p4: DEFAULT_MAP_ID,
    p5: DEFAULT_MAP_ID,
    p6: DEFAULT_MAP_ID,
  };
}

function statusText(state: GameState, mapCycleComplete: boolean): string {
  if (state.status === "round-over" && state.roundWinnerId) {
    return mapCycleComplete ? "Map cycle complete" : `${state.roundWinnerId.toUpperCase()} round`;
  }

  if (state.status === "pre-match") {
    return "Setup";
  }

  if (state.status === "map-vote") {
    return "Map vote";
  }

  return "Playing";
}

function realtimeStatusText(status: RealtimeClientState["status"]): string {
  if (status === "connected") {
    return "Connected";
  }

  if (status === "connecting") {
    return "Connecting";
  }

  if (status === "unavailable") {
    return "Unavailable";
  }

  return "Disconnected";
}

function lobbyStatusText(status: LobbyClientState["status"]): string {
  if (status === "ready-to-start") {
    return "Ready";
  }

  if (status === "staging") {
    return "Staging";
  }

  if (status === "connected") {
    return "Connected";
  }

  if (status === "connecting") {
    return "Connecting";
  }

  if (status === "error") {
    return "Error";
  }

  if (status === "disconnected") {
    return "Disconnected";
  }

  return "Idle";
}

function lobbyPresenceStatusText(
  player: LobbyPlayerSnapshot,
  rooms: LobbyRoomSummaryPayload[],
): string {
  if (player.inRoomId === null) {
    return "Lobby";
  }

  const room = rooms.find((candidate) => candidate.roomId === player.inRoomId);
  return room ? room.roomName : "In Room";
}

function playerAccentIndex(player: LobbyPlayerSnapshot): number {
  let hash = 0;
  for (const character of player.clientId) {
    hash = (hash + character.charCodeAt(0)) % 4;
  }
  return hash;
}

function getLocalMapMetadata(mapId: MapId): MapDefinition {
  return LOCAL_MAPS.find((map) => map.mapId === mapId) ?? LOCAL_MAPS[0];
}

function roomStatusText(
  roomClientState: RoomClientState,
  state: GameState,
  mapCycleComplete: boolean,
): string {
  if (roomClientState.matchEnded) {
    return "Match ended";
  }

  const roomStatus = roomClientState.roomState?.roomStatus;
  if (roomStatus === "waiting") {
    return "Waiting";
  }

  if (roomStatus === "abandoned") {
    return "Abandoned";
  }

  if (roomStatus === "ended") {
    return "Ended";
  }

  return statusText(state, mapCycleComplete);
}

function formatDuration(durationMs: number): string {
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function resizeCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const ratio = window.devicePixelRatio || 1;
  const parentRect = canvas.parentElement?.getBoundingClientRect();
  const maxWidth = Math.max(320, parentRect?.width ?? window.innerWidth);
  const maxHeight = Math.max(240, parentRect?.height ?? window.innerHeight);
  const widthFromHeight = maxHeight * (ARENA_WIDTH / ARENA_HEIGHT);
  const displayWidth = Math.min(maxWidth, widthFromHeight);
  const displayHeight = displayWidth * (ARENA_HEIGHT / ARENA_WIDTH);
  const targetWidth = Math.floor(ARENA_WIDTH * ratio);
  const targetHeight = Math.floor(ARENA_HEIGHT * ratio);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

export default App;
