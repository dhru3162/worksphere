export type OAuthProvider = 'google' | 'github';
export type OAuthIntent = 'login' | 'signup';
export type OAuthErrorCode =
  | `${OAuthProvider}_${'disabled' | 'cancelled' | 'failed' | 'account_exists' | 'signup_required'}`
  | 'account_inactive';

export interface VerifiedOAuthProfile {
  subject: string;
  email: string;
  name: string;
}

export class OAuthFlowError extends Error {
  constructor(readonly code: OAuthErrorCode) {
    super(code);
  }
}
