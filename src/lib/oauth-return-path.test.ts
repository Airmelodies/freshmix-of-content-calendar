import { oauthReturnPath } from "./oauth-return-path";

describe("oauthReturnPath", () => {
  it("preserves a same-origin path, query, and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#details")).toBe(
      "/.lovable/oauth/consent?authorization_id=abc#details",
    );
  });

  it.each([
    "https://outside.invalid/path",
    "//outside.invalid/path",
    "/\\outside.invalid/path",
    "/consent\nhttps://outside.invalid",
    null,
  ])("rejects an unsafe return target: %s", (value) => {
    expect(oauthReturnPath(value)).toBe("/");
  });
});
