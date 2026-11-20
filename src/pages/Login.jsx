import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, User, Lock, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { safeReturnTo } from "@/lib/authReturnTo";

// Employee sign-in is username + password only. The server maps the username to
// its account and the platform verifies the password — the account's email is
// never sent to the browser, and no credential is stored here.
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const returnTo = safeReturnTo();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const name = username.trim();
    if (!name || !password) return;
    setLoading(true);
    try {
      // The username is resolved and the password verified on the server, so the
      // account's email address never leaves the backend.
      const res = await base44.functions.invoke("loginWithUsername", { username: name, password });
      const data = res?.data || {};

      if (data.status === "ok" && data.access_token) {
        base44.auth.setToken(data.access_token);
        window.location.href = returnTo;
        return;
      }
      if (data.status === "locked") {
        setError("Too many failed attempts. This username is locked for 5 minutes.");
        return;
      }
      if (data.status === "rate_limited") {
        setError("Too many sign-in attempts. Please wait a few minutes and try again.");
        return;
      }
      if (data.status === "failed") {
        const remaining = data.attempts_remaining;
        setError(
          typeof remaining === "number"
            ? `Incorrect username or password. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
            : "Incorrect username or password."
        );
        return;
      }
      
             setError("Sign-in is temporarily unavailable. Please try again.");
    } catch (error) {
      console.error('LOGIN ERROR:', error);

      setError(
        `Sign-in is temporarily unavailable: ${
          error?.message || error
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      icon={LogIn}
      title="Employee Login"
      subtitle="Sign in with your username and password"
    >
      {new URLSearchParams(window.location.search).get("setup") === "1" && !error && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 text-green-700 text-sm">
          Account setup complete. Sign in with your new username.
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              placeholder="Your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Signing in...
            </>
          ) : (
            "Log in"
          )}
        </Button>
      </form>

      <p className="mt-6 text-xs text-center text-muted-foreground">
        Employee accounts are issued by your administrator.
      </p>
    </AuthLayout>
  );
}