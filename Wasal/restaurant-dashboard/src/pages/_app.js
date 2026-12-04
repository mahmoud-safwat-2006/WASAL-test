import "@/styles/globals.css";
import Head from "next/head";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase/firebase";
import AdminDashboard from "../components/AdminDashboard";

function SignIn({ onSignIn, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      await onSignIn(trimmedEmail, password);
    } catch (signInError) {
      console.error("Restaurant staff sign-in failed:", signInError);
      if (!isMountedRef.current) return;

      const code = signInError?.code;
      if (
        code === "auth/invalid-credential" ||
        code === "auth/invalid-login-credentials" ||
        code === "auth/user-not-found" ||
        code === "auth/wrong-password"
      ) {
        setFormError("Email or password is incorrect.");
      } else if (code === "auth/user-disabled") {
        setFormError("This account has been disabled.");
      } else if (code === "auth/operation-not-allowed") {
        setFormError(
          "Email/password sign-in is disabled in Firebase Authentication."
        );
      } else if (code === "auth/network-request-failed") {
        setFormError("Could not reach Firebase. Check your internet connection.");
      } else if (code === "auth/too-many-requests") {
        setFormError("Too many sign-in attempts. Try again later.");
      } else {
        setFormError("Sign-in failed. Please try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 shadow-lg"
      >
        <div className="text-center">
          <h1 className="text-3xl font-bold text-emerald-700">Wasal</h1>
          <p className="mt-2 text-gray-500">Company or restaurant sign in</p>
        </div>

        <label className="block text-sm font-medium text-gray-700">
          Email
          <input
            autoComplete="email"
            autoCapitalize="none"
            className="mt-1 w-full rounded-lg border p-3"
            disabled={submitting}
            onChange={(event) => {
              setEmail(event.target.value);
              setFormError("");
            }}
            required
            type="email"
            value={email}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Password
          <input
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border p-3"
            disabled={submitting}
            onChange={(event) => {
              setPassword(event.target.value);
              setFormError("");
            }}
            required
            type="password"
            value={password}
          />
        </label>

        {formError || error ? (
          <p role="alert" className="text-sm text-red-600">
            {formError || error}
          </p>
        ) : null}

        <button
          className="w-full rounded-lg bg-emerald-700 p-3 font-semibold text-white disabled:opacity-60"
          disabled={submitting}
          type="submit"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}

function AuthenticatedApp({ Component, pageProps }) {
  const [session, setSession] = useState({
    loading: true,
    user: null,
    staff: null,
    isAdmin: false,
    error: "",
    canRetry: false,
  });
  const authRequestIdRef = useRef(0);

  const verifySessionUser = useCallback(async (user) => {
    const requestId = ++authRequestIdRef.current;

    if (!user) {
      setSession({
        loading: false,
        user: null,
        staff: null,
        isAdmin: false,
        error: "",
        canRetry: false,
      });
      return;
    }

    setSession({
      loading: true,
      user,
      staff: null,
      isAdmin: false,
      error: "",
      canRetry: false,
    });

    try {
      let tokenResult = await user.getIdTokenResult(true);
      if (requestId !== authRequestIdRef.current) return;

      let companyAdminEmail = tokenResult.claims.companyAdminEmail;
      let isCompanyAdmin =
        tokenResult.claims.companyAdmin === true &&
        typeof companyAdminEmail === "string" &&
        companyAdminEmail.trim().toLowerCase() ===
          user.email?.trim().toLowerCase();

      if (!isCompanyAdmin) {
        try {
          const syncResponse = await fetch("/api/wasal", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${tokenResult.token}`,
            },
            body: JSON.stringify({
              action: "syncCompanyAdminAccess",
              data: {},
            }),
          });
          if (syncResponse.ok) {
            const syncPayload = await syncResponse.json().catch(() => ({}));
            if (syncPayload?.data?.isAdmin) {
              tokenResult = await user.getIdTokenResult(true);
              if (requestId !== authRequestIdRef.current) return;
              companyAdminEmail = tokenResult.claims.companyAdminEmail;
              isCompanyAdmin =
                tokenResult.claims.companyAdmin === true &&
                typeof companyAdminEmail === "string" &&
                companyAdminEmail.trim().toLowerCase() ===
                  user.email?.trim().toLowerCase();
            }
          }
        } catch (syncError) {
          console.error("Admin claim sync failed:", syncError);
        }
      }

      if (isCompanyAdmin) {
        setSession({
          loading: false,
          user,
          staff: null,
          isAdmin: true,
          error: "",
          canRetry: false,
        });
        return;
      }

      const staffSnapshot = await getDoc(doc(db, "staff", user.uid));
      if (requestId !== authRequestIdRef.current) return;

      const staff = staffSnapshot.exists() ? staffSnapshot.data() : null;
      if (
        staff?.role !== "restaurant" ||
        !staff.restaurantId ||
        staff.status === "suspended"
      ) {
        setSession({
          loading: false,
          user,
          staff: null,
          isAdmin: false,
          error:
            "This account is signed in but has no company-admin claim or active restaurant role.",
          canRetry: false,
        });
        return;
      }

      setSession({
        loading: false,
        user,
        staff,
        isAdmin: false,
        error: "",
        canRetry: false,
      });
    } catch (error) {
      console.error("Failed to verify restaurant staff access:", error);
      if (requestId !== authRequestIdRef.current) return;

      setSession({
        loading: false,
        user,
        staff: null,
        isAdmin: false,
        error: "Could not verify access. Check your connection and try again.",
        canRetry: true,
      });
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      verifySessionUser(user);
    });

    return () => {
      authRequestIdRef.current += 1;
      unsubscribe();
    };
  }, [verifySessionUser]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Failed to sign out:", error);
    }
  }, []);

  if (session.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading secure session...</p>
      </main>
    );
  }

  if (!session.user) {
    return (
      <SignIn
        error={session.error}
        onSignIn={(email, password) =>
          signInWithEmailAndPassword(auth, email, password)
        }
      />
    );
  }

  if (session.isAdmin) {
    return (
      <AdminDashboard
        adminUser={session.user}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!session.staff) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <p role="alert" className="mb-4 text-red-600">
            {session.error || "This account has no restaurant role assigned."}
          </p>
          <div className="flex items-center justify-center gap-3">
            {session.canRetry ? (
              <button
                className="rounded-lg border border-emerald-700 px-5 py-3 font-semibold text-emerald-700"
                onClick={() => verifySessionUser(session.user)}
                type="button"
              >
                Try again
              </button>
            ) : null}
            <button
              className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white"
              onClick={handleSignOut}
              type="button"
            >
              Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <Component
      {...pageProps}
      restaurantId={session.staff.restaurantId}
      onSignOut={handleSignOut}
      staffUser={session.user}
    />
  );
}

export default function App(props) {
  return (
    <>
      <Head>
        <title>Wasal | Operations dashboard</title>
        <meta
          name="description"
          content="Manage Wasal restaurant orders and menu."
        />
      </Head>
      <AuthenticatedApp {...props} />
    </>
  );
}