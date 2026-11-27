import { apiRequest } from "../../../shared/api/client";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface CurrentUser {
  user_id: string;
  email: string;
  full_name: string;
  roles: string[];
  permissions: string[];
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<TokenPair>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<CurrentUser>("/auth/me"),
  logout: () =>
    apiRequest<void>("/auth/logout", {
      method: "POST",
    }),
};