import { FormEvent, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mail, ShieldCheck } from "lucide-react";
import { supabase } from "../../utils/supabase";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from
    ?.pathname ?? "/admin";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsSending(true);

    const { error: signInError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}${from}`,
      },
    });

    setIsSending(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    setMessage("Check your email for a sign-in link.");
  }

  return (
    <main className="admin-centered admin-login-page">
      <section className="admin-card admin-login-card">
        <div className="admin-login-mark">
          <ShieldCheck size={25} aria-hidden="true" />
        </div>
        <p className="admin-eyebrow">History archive</p>
        <h1>Editor sign in</h1>
        <p className="admin-muted">
          Enter your authorized email address to receive a secure sign-in link.
        </p>
        <form className="admin-form" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          {error && <p className="admin-alert admin-alert-error">{error}</p>}
          {message && <p className="admin-alert admin-alert-success">{message}</p>}
          <button
            className="admin-button admin-button-primary admin-full-button"
            disabled={isSending}
            type="submit"
          >
            <Mail size={17} aria-hidden="true" />
            {isSending ? "Sending link…" : "Send magic link"}
          </button>
        </form>
        <Link className="admin-back-link" to="/">Return to timeline</Link>
      </section>
    </main>
  );
}
