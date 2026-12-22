import { Fragment, Suspense, lazy, useCallback, useState, useEffect, useRef } from "react";
import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import Nav from "./components/Nav";
import Home from "./pages/Home";
import Prayers from "./pages/Prayers";
import ReadPecha from "./pages/ReadPecha";
import Books from "./pages/Books";
import ReadBook from "./pages/ReadBook";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import Admin from "./pages/Admin";
import { restoreAuthSession } from "./services/authService";
import { getRefreshToken, isAdminSession } from "./utils/storage";
import {
  getLikedByCurrentUser,
  likePrayer,
  unlikePrayer,
} from "./services/likesService";

const AddPrayer = lazy(() => import("./pages/AddPrayer"));
const AddBook = lazy(() => import("./pages/AddBook"));
const ManageBookPages = lazy(() => import("./pages/ManageBookPages"));

function App() {
  const { pathname } = useLocation();
  const [session, setSession] = useState(null);
  const [restoringSession, setRestoringSession] = useState(() => Boolean(getRefreshToken()));
  const sessionVersion = useRef(0);
  const [likedPrayers, setLikedPrayers] = useState([]);
  const [likeError, setLikeError] = useState(null);
  const userId = session?.user?.id ?? null;

  const updateSession = useCallback((auth) => {
    sessionVersion.current += 1;
    setSession(auth ? { user: auth.user, role: auth.role } : null);
    if (auth == null) {
      setLikedPrayers([]);
      setLikeError(null);
    }
  }, []);

  const fetchLikedPrayers = useCallback(() => {
    const version = sessionVersion.current;
    return getLikedByCurrentUser()
      .then((likes) => {
        if (sessionVersion.current !== version) return;
        setLikedPrayers(likes);
        setLikeError(null);
      })
      .catch((err) => {
        if (sessionVersion.current !== version) return;
        setLikeError(err.response?.data?.message || "Could not load your liked prayers.");
      });
  }, []);

  const handleLikeButton = async (prayerId) => {
    const version = sessionVersion.current;
    setLikeError(null);
    try {
      if (likedPrayers.includes(prayerId)) {
        await unlikePrayer(prayerId);
      } else {
        await likePrayer(prayerId);
      }
      await fetchLikedPrayers();
    } catch (err) {
      if (sessionVersion.current !== version) return;
      setLikeError(err.response?.data?.message || "Could not update this prayer's like status.");
    }
  };

  useEffect(() => {
    if (userId != null) fetchLikedPrayers();
  }, [fetchLikedPrayers, userId]);

  useEffect(() => {
    const handleSessionExpired = () => updateSession(null);
    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () =>
      window.removeEventListener("auth:session-expired", handleSessionExpired);
  }, [updateSession]);

  useEffect(() => {
    let active = true;
    if (!getRefreshToken()) return;
    restoreAuthSession()
      .then((auth) => {
        if (active) updateSession(auth);
      })
      .catch(() => {
        if (active) updateSession(null);
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });
    return () => { active = false; };
  }, [updateSession]);

  const isBookReader = /^\/books\/[^/]+$/.test(pathname);
  const isAdmin = isAdminSession(session);

  if (restoringSession) {
    return <main className="mx-auto w-full max-w-6xl px-6 py-20 text-[#f4e9d2]" role="status">Restoring your session...</main>;
  }

  return (
    <Fragment>
      {!isBookReader && <Nav user={session?.user} isAdmin={isAdmin} onLogout={() => updateSession(null)} />}
      <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-20 text-[#f4e9d2]" role="status">Opening page...</main>}>
      <Routes>
        <Route path="/" element={isAdmin ? <Navigate to="/admin" replace /> : <Home />} />
        <Route path="/prayers" element={<Prayers userId={userId} />} />
        <Route path="/books" element={<Books userId={userId} />} />
        <Route
          path="/books/:id"
          element={<ReadBook key={pathname} userId={userId} />}
        />
        <Route
          path="/prayer/:id"
          element={
            <ReadPecha
              userId={userId}
              likedPrayers={likedPrayers}
              likeError={likeError}
              handleLikeButton={handleLikeButton}
            />
          }
        />
        <Route path="/login" element={userId != null ? <Navigate to={isAdmin ? "/admin" : "/"} replace /> : <Login onLogin={updateSession} />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to={userId != null ? "/" : "/login"} replace />} />
        <Route path="/admin/prayers/new" element={isAdmin ? <AddPrayer /> : <Navigate to={userId != null ? "/" : "/login"} replace />} />
        <Route path="/admin/books/new" element={isAdmin ? <AddBook /> : <Navigate to={userId != null ? "/" : "/login"} replace />} />
        <Route path="/admin/books/:id/edit" element={isAdmin ? <AddBook key={pathname} /> : <Navigate to={userId != null ? "/" : "/login"} replace />} />
        <Route path="/admin/books/:id/pages" element={isAdmin ? <ManageBookPages key={pathname} /> : <Navigate to={userId != null ? "/" : "/login"} replace />} />
        <Route
          path="*"
          element={<h2 style={{ zIndex: "1" }}>Page Not Found</h2>}
        />
        <Route path="/insertPecha" element={<Navigate to="/admin/prayers/new" replace />} />
      </Routes>
      </Suspense>
    </Fragment>
  );
}

export default App;
