## ADDED Requirements

### Requirement: Lobby Chat Keyboard Submission

The lobby chat composer SHALL submit chat with the Enter key when the lobby connection is available and the current message contains non-whitespace text. Enter-key submission MUST use the same lobby chat send path as the Chat button. The composer MUST NOT submit while text input composition is active, and MUST NOT submit or clear the message when the current message is empty, whitespace-only, or the lobby connection is unavailable.

#### Scenario: Enter submits a sendable lobby chat message

- **WHEN** the lobby connection is available and player `Alice` types lobby chat text `ready?`
- **WHEN** Alice presses Enter while input composition is not active
- **THEN** the client submits `ready?` through the lobby chat send path
- **THEN** the lobby chat input is cleared

#### Scenario: Enter ignores empty or whitespace-only chat text

- **WHEN** the lobby connection is available and the lobby chat input contains only whitespace
- **WHEN** the player presses Enter while input composition is not active
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input is not cleared by the Enter action

##### Example: whitespace message is not sendable

| Lobby available | Input text | Key | Composition active | Expected submit | Expected input after key |
| --------------- | ---------- | --- | ------------------ | --------------- | ------------------------ |
| yes | `"   "` | Enter | no | no | `"   "` |

#### Scenario: Enter does not submit while lobby is unavailable

- **WHEN** the lobby connection is unavailable and the lobby chat input contains `ready?`
- **WHEN** the player presses Enter while input composition is not active
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input still contains `ready?`

#### Scenario: Enter respects input method composition

- **WHEN** the lobby connection is available and the player is composing text through an input method editor
- **WHEN** the player presses Enter to confirm the composition candidate
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input remains available for continued editing

##### Example: composition Enter is not sendable

| Lobby available | Input text | Key | Composition active | Expected submit |
| --------------- | ---------- | --- | ------------------ | --------------- |
| yes | `"ni"` | Enter | yes | no |
