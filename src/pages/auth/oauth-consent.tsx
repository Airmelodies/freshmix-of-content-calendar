import { useEffect, useState } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { IconCheck, IconShieldCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/auth-provider";
import { redirectToOAuthClient } from "@/lib/oauth-client-redirect";

interface AuthorizationDetails {
  authorization_id: string;
  redirect_uri: string;
  client: {
    id: string;
    name: string;
    uri?: string;
    logo_uri?: string;
  };
  user: {
    id: string;
    email: string;
  };
  scope: string;
}

const identityScopeLabels: Record<string, string> = {
  openid: "Confirm your identity",
  profile: "Share your basic profile",
  email: "Share your email address",
};

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    if (!authorizationId) {
      setError("This connection request is missing its authorization ID.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setDetails(null);

    (async () => {
      try {
        const { data, error: requestError } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
        if (!active) return;
        if (requestError) {
          setError(requestError.message);
          setLoading(false);
          return;
        }
        if (!data) {
          setError("The connection request could not be loaded.");
          setLoading(false);
          return;
        }
        if ("redirect_url" in data) {
          redirectToOAuthClient(data.redirect_url);
          return;
        }
        setDetails(data);
        setLoading(false);
      } catch {
        if (!active) return;
        setError("The connection request could not be loaded. Please try again.");
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authorizationId, authLoading, user]);

  async function decide(approve: boolean) {
    if (!authorizationId || !details) return;
    setBusy(approve ? "approve" : "deny");
    setError(null);
    try {
      const { data, error: decisionError } = approve
        ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
        : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
      if (decisionError) {
        setError(decisionError.message);
        setBusy(null);
        return;
      }
      const target = data?.redirect_url;
      if (!target) {
        setError("No redirect was returned by the authorization server.");
        setBusy(null);
        return;
      }
      redirectToOAuthClient(target);
    } catch {
      setError("The connection decision could not be completed. Please try again.");
      setBusy(null);
    }
  }

  if (!authLoading && !user) {
    const next = location.pathname + location.search;
    return <Navigate to={`/sign-in?next=${encodeURIComponent(next)}`} replace />;
  }

  if (authLoading || loading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6" role="status">
        <p className="text-sm text-muted-foreground">Loading connection request…</p>
      </main>
    );
  }

  if (!details) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 py-12">
        <Card className="w-full max-w-md" role="alert">
          <CardHeader>
            <CardTitle>Connection unavailable</CardTitle>
            <CardDescription>{error ?? "This connection request is no longer available."}</CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const clientName = details.client?.name || "this app";
  const scopes = details.scope?.split(/\s+/).filter(Boolean) ?? [];

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-3">
          <div className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
            <IconShieldCheck className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <CardTitle>Connect {clientName} to Freshmix of Content Calendar</CardTitle>
            <CardDescription>
              {clientName} will be able to call this app&apos;s enabled tools while you are signed in.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-1 text-sm">
            <p>Signed in as <span className="font-medium">{details.user.email}</span></p>
            <p className="break-all text-xs text-muted-foreground">Redirect: {details.redirect_uri}</p>
          </div>

          <Separator />

          <section className="space-y-3" aria-labelledby="identity-access-heading">
            <h2 id="identity-access-heading" className="text-sm font-medium">Identity access</h2>
            <ul className="space-y-2">
              {(scopes.length > 0 ? scopes : ["openid", "profile", "email"]).map((scope) => (
                <li key={scope} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <IconCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{identityScopeLabels[scope] ?? `Additional permission requested: ${scope}`}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3" aria-labelledby="app-access-heading">
            <h2 id="app-access-heading" className="text-sm font-medium">App actions</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Read and add content ideas</li>
              <li>Read and schedule calendar posts</li>
            </ul>
          </section>

          <p className="text-xs text-muted-foreground">
            This does not bypass this app&apos;s permissions or backend policies.
          </p>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        </CardContent>
        <CardFooter className="flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={busy !== null} onClick={() => decide(false)}>
            {busy === "deny" ? "Cancelling…" : "Cancel connection"}
          </Button>
          <Button disabled={busy !== null} onClick={() => decide(true)}>
            {busy === "approve" ? "Approving…" : "Approve"}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
