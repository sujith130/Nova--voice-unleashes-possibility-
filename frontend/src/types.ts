export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}
