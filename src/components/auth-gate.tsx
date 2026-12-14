import { Brand } from "./brand";

export type OAuthProvider = "google" | "github";

interface AuthGateProps {
  configured: boolean;
  message: string;
  busyProvider: OAuthProvider | null;
  onSignIn: (provider: OAuthProvider) => void;
}

export function AuthGate({ configured, message, busyProvider, onSignIn }: AuthGateProps) {
  return (
    <main className="auth-gate">
      <section className="auth-card">
        <Brand auth />
        {!configured ? (
          <div className="auth-config-notice">
            <h1>Connect your Supabase project</h1>
            <p>
              Copy <code>.env.example</code> to <code>.env.local</code>, add your Supabase project URL and
              publishable key, then restart the dev server.
            </p>
          </div>
        ) : (
          <div>
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Your personal practice space
            </span>
            <h1>Welcome back.</h1>
            <p className="auth-subtitle">Sign in to pick up where you left off.</p>
            <div className="auth-providers">
              <button
                className="auth-provider-button"
                type="button"
                disabled={busyProvider !== null}
                onClick={() => onSignIn("google")}
              >
                {busyProvider === "google" ? "Connecting to Google…" : "Continue with Google"}
              </button>
              <button
                className="auth-provider-button"
                type="button"
                disabled={busyProvider !== null}
                onClick={() => onSignIn("github")}
              >
                {busyProvider === "github" ? "Connecting to GitHub…" : "Continue with GitHub"}
              </button>
            </div>
            <p className="auth-message" role="status" aria-live="polite">
              {message}
            </p>
          </div>
        )}
        <p className="auth-privacy">Your progress is private to your account.</p>
      </section>
    </main>
  );
}
