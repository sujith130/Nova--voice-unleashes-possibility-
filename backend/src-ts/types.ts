export type UserRole = 'user' | 'admin';
export type AuthProvider = 'local' | 'google';

export interface JwtUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface ToolCall<TArgs extends Record<string, unknown> = Record<string, unknown>> {
  tool: string;
  args: TArgs;
}
