import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import OAuthConsent from "./oauth-consent";

const mocks = vi.hoisted(() => ({
  getDetails: vi.fn(),
  approve: vi.fn(),
  deny: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      oauth: {
        getAuthorizationDetails: mocks.getDetails,
        approveAuthorization: mocks.approve,
        denyAuthorization: mocks.deny,
      },
    },
  },
}));

vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "user-1", email: "person@example.com" }, loading: false }),
}));

vi.mock("@/lib/oauth-client-redirect", () => ({
  redirectToOAuthClient: mocks.redirect,
}));

const authorizationDetails = {
  authorization_id: "auth-123",
  redirect_uri: "https://client.example/callback",
  client: { id: "client-1", name: "Example Assistant" },
  user: { id: "user-1", email: "person@example.com" },
  scope: "openid email profile",
};

function renderConsent(query = "?authorization_id=auth-123") {
  return render(
    <MemoryRouter initialEntries={[`/.lovable/oauth/consent${query}`]}>
      <Routes>
        <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getDetails.mockResolvedValue({ data: authorizationDetails, error: null });
  mocks.approve.mockResolvedValue({ data: { redirect_url: "https://client.example/approved" }, error: null });
  mocks.deny.mockResolvedValue({ data: { redirect_url: "https://client.example/denied" }, error: null });
});

it("approves a connection and returns to the client", async () => {
  renderConsent();
  fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
  await waitFor(() => expect(mocks.approve).toHaveBeenCalledWith("auth-123", { skipBrowserRedirect: true }));
  expect(mocks.redirect).toHaveBeenCalledWith("https://client.example/approved");
});

it("denies a connection and returns to the client", async () => {
  renderConsent();
  fireEvent.click(await screen.findByRole("button", { name: "Cancel connection" }));
  await waitFor(() => expect(mocks.deny).toHaveBeenCalledWith("auth-123", { skipBrowserRedirect: true }));
  expect(mocks.redirect).toHaveBeenCalledWith("https://client.example/denied");
});

it("redirects immediately when the client is already authorized", async () => {
  mocks.getDetails.mockResolvedValue({ data: { redirect_url: "https://client.example/existing" }, error: null });
  renderConsent();
  await waitFor(() => expect(mocks.redirect).toHaveBeenCalledWith("https://client.example/existing"));
});

it("shows a missing authorization ID error", async () => {
  renderConsent("");
  expect(await screen.findByRole("alert")).toHaveTextContent("missing its authorization ID");
});

it("shows an expired or invalid authorization error", async () => {
  mocks.getDetails.mockResolvedValue({ data: null, error: { message: "Authorization request expired" } });
  renderConsent();
  expect(await screen.findByRole("alert")).toHaveTextContent("Authorization request expired");
});

it.each([
  { action: "Approve", method: "approve" as const, message: "Approval failed" },
  { action: "Cancel connection", method: "deny" as const, message: "Denial failed" },
])("keeps the consent screen visible when $method fails", async ({ action, method, message }) => {
  mocks[method].mockResolvedValue({ data: null, error: { message } });
  renderConsent();
  fireEvent.click(await screen.findByRole("button", { name: action }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByRole("heading", { name: /Connect Example Assistant/ })).toBeInTheDocument();
});
