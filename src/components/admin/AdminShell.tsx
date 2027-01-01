import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import { LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "../../utils/supabase";

interface AdminShellProps {
  children: ReactNode;
  session: Session;
  role: "admin" | "editor";
}

export default function AdminShell({ children, session, role }: AdminShellProps) {

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      window.alert(`Could not sign out: ${error.message}`);
    }
  }

  return (
    <div className="admin-app">
      <header className="admin-topbar">
        <Link className="admin-brand" to="/admin">
          <ShieldCheck size={21} aria-hidden="true" />
          <span>History archive</span>
          <span className="admin-brand-label">Admin</span>
        </Link>
        <div className="admin-account">
          <span className="admin-role">{role}</span>
          <span className="admin-email">{session?.user.email}</span>
          <button
            className="admin-button admin-button-quiet"
            onClick={() => void signOut()}
            type="button"
          >
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </header>
      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}
