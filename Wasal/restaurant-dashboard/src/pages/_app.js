import '@/styles/globals.css'
import Head from "next/head";
import { useEffect, useState } from "react";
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

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      await onSignIn(email.trim(), password);
    } catch (signInError) {
      console.error("Restaurant staff sign-in failed:", signInError);
      const code = signInError?.code;
      if (
        code === "auth/invalid-credential" ||
        code === "auth/invalid-login-credentials" ||
        code === "auth/user-not-found" ||
        code === "auth/wrong-password"
      ) {
        setFormError(
          "Email or password is incorrect. Confirm this account exists in Firebase Authentication."
        );
      } else if (code === "auth/operation-not-allowed") {
        setFormError(
          "Email/password sign-in is disabled in Firebase Authentication."
        );
      } else if (code === "auth/network-request-failed") {
        setFormError("Could not reach Firebase. Check your internet connection.");
      } else if (code === "auth/too-many-requests") {
        setFormError("Too many sign-in attempts. Try again later.");
      } else {
        setFormError(
          code ? `Sign-in failed (${code}).` : "Sign-in failed. Try again."
        );
      }
    } finally {
      setSubmitting(false);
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
            onChange={(event) => setEmail(event.target.value)}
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
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        {error || formError ? (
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
  });

  useEffect(() => {
    let isCancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (!isCancelled) {
          setSession({
            loading: false,
            user: null,
            staff: null,
            isAdmin: false,
            error: "",
          });
        }
        return;
      }

      if (!isCancelled) {
        setSession({
          loading: true,
          user,
          staff: null,
          isAdmin: false,
          error: "",
        });
      }
      try {
        const tokenResult = await user.getIdTokenResult(true);
        if (isCancelled) return;
        const companyAdminEmail = tokenResult.claims.companyAdminEmail;
        if (
          tokenResult.claims.companyAdmin === true &&
          typeof companyAdminEmail === "string" &&
          companyAdminEmail.trim().toLowerCase() === user.email?.trim().toLowerCase()
        ) {
          setSession({
            loading: false,
            user,
            staff: null,
            isAdmin: true,
            error: "",
          });
          return;
        }

        const staffSnapshot = await getDoc(doc(db, "staff", user.uid));
        if (isCancelled) return;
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
          });
          return;
        }
        setSession({ loading: false, user, staff, isAdmin: false, error: "" });
      } catch (error) {
        console.error("Failed to verify restaurant staff access:", error);
        if (!isCancelled) {
          setSession({
            loading: false,
            user,
            staff: null,
            isAdmin: false,
            error: "Could not verify access. Check your connection and try again.",
          });
        }
      }
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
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
        onSignOut={() => signOut(auth)}
      />
    );
  }

  if (!session.staff) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="text-center">
          <p role="alert" className="mb-4 text-red-600">
            {session.error || "This account has no restaurant role assigned."}
          </p>
          <button
            className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white"
            onClick={() => signOut(auth)}
            type="button"
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <Component
      {...pageProps}
      restaurantId={session.staff.restaurantId}
      onSignOut={() => signOut(auth)}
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
