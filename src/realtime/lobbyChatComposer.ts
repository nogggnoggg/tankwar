export interface LobbyChatSendabilityInput {
  lobbyAvailable: boolean;
  message: string;
}

export interface LobbyChatKeySubmissionInput extends LobbyChatSendabilityInput {
  composing: boolean;
  key: string;
}

export function canSendLobbyChat(input: LobbyChatSendabilityInput): boolean {
  return input.lobbyAvailable && input.message.trim().length > 0;
}

export function shouldSubmitLobbyChatOnKey(input: LobbyChatKeySubmissionInput): boolean {
  return input.key === "Enter" && !input.composing && canSendLobbyChat(input);
}
