## ADDED Requirements

### Requirement: Lobby Server Player Presence Panel

The served lobby screen SHALL display a dedicated Server Players panel between the rooms area and the Lobby Chat panel on desktop layouts. The panel MUST derive player totals and player status from `ServerLobbyStatePayload.players`, MUST NOT derive those values from `server:client-count`, and MUST NOT require new server events or durable player storage for Phase 4.

#### Scenario: Desktop lobby shows room, player, and chat panels

- **WHEN** the built app is served through the realtime server at a desktop viewport
- **THEN** the lobby screen displays the rooms area, the Server Players panel, and the Lobby Chat panel as distinct lobby panels
- **THEN** the Server Players panel appears visually between the rooms area and the Lobby Chat panel
- **THEN** the rooms area remains a bounded column and does not consume the horizontal space reserved for Server Players and Lobby Chat

#### Scenario: Player counts use lobby player records

- **WHEN** lobby state contains three players named `Alice`, `Bob`, and `Carol`
- **WHEN** `Alice.inRoomId` is `null`, `Bob.inRoomId` is `alpha`, and `Carol.inRoomId` is `alpha`
- **THEN** the Server Players panel displays total players `3`
- **THEN** the Server Players panel displays lobby players `1`
- **THEN** the Server Players panel displays in-room players `2`
- **THEN** the counts remain independent from diagnostic Socket.IO socket count data

##### Example: status count derivation

| Player | `inRoomId` | Display bucket |
| ------ | ---------- | -------------- |
| Alice | `null` | Lobby |
| Bob | `alpha` | In Room |
| Carol | `alpha` | In Room |

#### Scenario: Player names are colored by lobby status

- **WHEN** the Server Players panel lists a player whose `inRoomId` is `null`
- **THEN** that player's display name uses the lobby/default white foreground treatment
- **WHEN** the Server Players panel lists a player whose `inRoomId` is not `null`
- **THEN** that player's display name uses a non-white accent foreground treatment
- **THEN** the accented treatment represents room or staging presence in Phase 4, not active 4-6 player gameplay

#### Scenario: Room list stays compact while player panel owns presence detail

- **WHEN** the lobby state contains two open rooms
- **THEN** the Open Rooms area displays each room as a compact content-height row
- **THEN** the room rows do not stretch vertically to fill unused panel height
- **THEN** lobby player presence details appear in the Server Players panel rather than inside the room rows

#### Scenario: Narrow layout preserves lobby order

- **WHEN** the lobby screen renders at a narrow viewport
- **THEN** the rooms area, Server Players panel, and Lobby Chat panel remain reachable without overlapping each other
- **THEN** the responsive order remains rooms area first, Server Players second, and Lobby Chat third
