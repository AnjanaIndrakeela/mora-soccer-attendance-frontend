"use client";

import { cn } from "cn";
import { useTheme } from "next-themes";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";

/** Minimal typing for the parts of Google Identity Services this app uses. */
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(options: { client_id: string; callback: (response: { credential: string }) => void; ux_mode?: "popup" | "redirect" }): void;
          renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
        };
      };
    };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** True when Google sign-in is configured for this build. */
export const googleSignInEnabled = Boolean(CLIENT_ID);

/**
 * Google's own "Sign in with Google" button (Google Identity Services). On success it passes the ID token
 * (`credential`) to `onCredential`; the backend verifies it. Renders nothing when no client ID is configured.
 */
export function GoogleSignInButton({
  text,
  onCredential,
  disabled,
}: {
  text: "signin_with" | "signup_with" | "continue_with";
  onCredential: (credential: string) => void;
  disabled?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [ready, setReady] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const el = container.current;
    const gis = window.google?.accounts.id;
    if (!ready || !CLIENT_ID || !el || !gis) return;
    gis.initialize({ client_id: CLIENT_ID, callback: (response) => callback.current(response.credential), ux_mode: "popup" });
    el.replaceChildren();
    gis.renderButton(el, {
      type: "standard",
      theme: resolvedTheme === "dark" ? "filled_black" : "outline",
      size: "large",
      shape: "rectangular",
      text,
      logo_alignment: "center",
      // Google caps the button at 400px.
      width: Math.min(Math.round(el.offsetWidth), 400),
    });
  }, [ready, resolvedTheme, text]);

  if (!CLIENT_ID) return null;
  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div
        ref={container}
        aria-disabled={disabled}
        className={cn("flex min-h-10 w-full justify-center", disabled && "pointer-events-none opacity-50")}
      />
    </>
  );
}

/** "or" divider between the Google button and the email form. */
export function AuthDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase" aria-hidden>
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
