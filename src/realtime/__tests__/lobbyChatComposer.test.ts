import { describe, expect, it } from "vitest";
import { canSendLobbyChat, shouldSubmitLobbyChatOnKey } from "../lobbyChatComposer";

describe("Lobby Chat Keyboard Submission", () => {
  it("allows sendable lobby chat text when the lobby is available", () => {
    expect(canSendLobbyChat({ lobbyAvailable: true, message: "ready?" })).toBe(true);
  });

  it("rejects whitespace-only lobby chat text without clearing it", () => {
    expect(canSendLobbyChat({ lobbyAvailable: true, message: "   " })).toBe(false);
    expect(
      shouldSubmitLobbyChatOnKey({
        composing: false,
        key: "Enter",
        lobbyAvailable: true,
        message: "   ",
      }),
    ).toBe(false);
  });

  it("rejects send attempts while the lobby is unavailable", () => {
    expect(canSendLobbyChat({ lobbyAvailable: false, message: "ready?" })).toBe(false);
    expect(
      shouldSubmitLobbyChatOnKey({
        composing: false,
        key: "Enter",
        lobbyAvailable: false,
        message: "ready?",
      }),
    ).toBe(false);
  });

  it("submits on Enter when text is sendable and composition is inactive", () => {
    expect(
      shouldSubmitLobbyChatOnKey({
        composing: false,
        key: "Enter",
        lobbyAvailable: true,
        message: "ready?",
      }),
    ).toBe(true);
  });

  it("does not submit on non-Enter keys", () => {
    expect(
      shouldSubmitLobbyChatOnKey({
        composing: false,
        key: "a",
        lobbyAvailable: true,
        message: "ready?",
      }),
    ).toBe(false);
  });

  it("does not submit while input method composition is active", () => {
    expect(
      shouldSubmitLobbyChatOnKey({
        composing: true,
        key: "Enter",
        lobbyAvailable: true,
        message: "ni",
      }),
    ).toBe(false);
  });
});
