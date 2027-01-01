import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuthSession } from "../../hooks/useAuthSession";
import { supabase } from "../../utils/supabase";
import AdminShell from "./AdminShell";
import EntityEditorPage from "./EntityEditorPage";
import EntityListPage from "./EntityListPage";
import SignInPage from "./SignInPage";
import "./admin.css";

function RequireEditor() {
  const { session, role, isLoading, error } = useAuthSession();
  const location = useLocation();

  async function signOut() {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      window.alert(`Could not sign out: ${signOutError.message}`);
    }
  }

  if (isLoading) {
    return <div className="admin-loading">Checking your session…</div>;
  }
  if (error) {
    return <div className="admin-alert admin-alert-error">{error}</div>;
  }
  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }
  if (role !== "admin" && role !== "editor") {
    return (
      <main className="admin-centered">
        <section className="admin-card">
          <h1>Editor access required</h1>
          <p>Your account is signed in, but it does not have editor access.</p>
          <button
            className="admin-button admin-button-secondary"
            onClick={() => void signOut()}
            type="button"
          >
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return (
    <AdminShell session={session} role={role}>
      <Outlet />
    </AdminShell>
  );
}

export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="login" element={<SignInPage />} />
      <Route element={<RequireEditor />}>
        <Route index element={<EntityListPage />} />
        <Route path="entities/new" element={<EntityEditorPage />} />
        <Route path="entities/:id" element={<EntityEditorPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
