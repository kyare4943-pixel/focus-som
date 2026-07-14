import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { isSupabaseConfigured, supabase } from "./supabase";
import i18n from "../i18n";

WebBrowser.maybeCompleteAuthSession();

const redirectTo = makeRedirectUri();

function assertConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(i18n.t("auth.errors.supabaseMissing"));
  }
}

/** Translate raw Supabase auth errors into clear, localized messages. */
function mapAuthError(error: { message: string }): Error {
  const msg = error.message.toLowerCase();
  if (msg.includes("email not confirmed")) {
    return new Error(i18n.t("auth.errors.emailNotConfirmed"));
  }
  if (msg.includes("invalid login credentials")) {
    return new Error(i18n.t("auth.errors.wrongCredentials"));
  }
  return new Error(error.message);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw mapAuthError(error);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
): Promise<void> {
  assertConfigured();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: { full_name: fullName },
    },
  });

  // Rate-limit or email-send errors: the account is created server-side even
  // when Supabase can't send the confirmation email. Fall back to sign-in so
  // the user isn't blocked.
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("rate limit") || msg.includes("email") || msg.includes("sending")) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
      if (!signInErr) return; // sign-in worked — account existed
      if (signInErr) throw mapAuthError(signInErr);
    }
    throw mapAuthError(error);
  }

  // If Supabase returned a session directly (email confirmation disabled) we're done.
  // If it returned no session (confirmation pending) we still proceed — the user
  // will be signed in once they confirm, but we don't block them here.
  if (!data.session) {
    // Try immediate sign-in in case confirmation is off on this project.
    await supabase.auth.signInWithPassword({ email, password }).catch(() => {});
  }
}

export async function resendVerification(email: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw error;
}

export async function sendPasswordReset(email: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) throw error;
}

/** Create a session from an OAuth/magic-link redirect URL (native). */
export async function createSessionFromUrl(url: string): Promise<void> {
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) throw new Error(errorCode);
  const { access_token, refresh_token, code } = params;
  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
    return;
  }
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  }
}

export async function signInWithGoogle(): Promise<void> {
  assertConfigured();
  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
    });
    if (error) throw error;
    return;
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url ?? "", redirectTo);
  if (result.type === "success" && result.url) {
    await createSessionFromUrl(result.url);
  }
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.auth.signOut();
}

/** Server-side account deletion via SECURITY DEFINER function (see schema.sql). */
export async function deleteAccount(): Promise<void> {
  assertConfigured();
  const { error } = await supabase.rpc("delete_user");
  if (error) throw error;
  await supabase.auth.signOut();
}
