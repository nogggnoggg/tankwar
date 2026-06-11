## Why

Lobby Chat currently requires players to click the Chat button with the mouse after typing a message. Pressing Enter does not submit the message, which makes the lobby chat flow slower and less intuitive than a standard chat composer.

## What Changes

- Allow the Lobby Chat input to submit on Enter when the lobby is available and the message contains non-whitespace text.
- Keep Enter submission on the same send path as the existing Chat button.
- Clear the input only after a sendable Enter submission succeeds.
- Do not send or clear the input when the message is empty, whitespace-only, or the lobby is unavailable.
- Do not submit on Enter while an input method editor composition is active, so Chinese and other IME users can confirm candidates without sending early.
- Keep the Chat button behavior and disabled state aligned with the Enter submission rules.

## Non-Goals

- Do not add multiline chat input, Shift+Enter newline behavior, chat channels, message editing, or durable chat history.
- Do not change backend Socket.IO event names, payload shape, server broadcast behavior, or lobby chat storage.
- Do not change the Lobby layout, Server Players panel, room list, staging ready gate, Phase 5 gameplay, or spectator flow.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `lobby-room-staging`: Lobby Chat composer must support Enter-key submission for sendable messages while preserving empty-message rejection and IME composition safety.

## Impact

- Affected specs: lobby-room-staging
- Affected code:
  - Modified: src/App.tsx
  - New: src/realtime/lobbyChatComposer.ts, src/realtime/__tests__/lobbyChatComposer.test.ts
  - Removed: none
