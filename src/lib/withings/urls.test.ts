import { describe, expect, it } from "vitest";

import {
  AUTHORIZE_URL,
  SCOPE,
  authorizeUrl,
  describeStatus,
  extractCode,
} from "@/lib/withings/urls";

const CREDS = {
  clientId: "138c191863b5c2ac",
  redirectUri: "https://exemple.test/withings",
};

describe("URL d'autorisation", () => {
  it("porte tous les paramètres attendus", () => {
    const url = new URL(authorizeUrl(CREDS, "etat-123"));
    expect(`${url.origin}${url.pathname}`).toBe(AUTHORIZE_URL);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("client_id")).toBe(CREDS.clientId);
    expect(url.searchParams.get("redirect_uri")).toBe(CREDS.redirectUri);
    expect(url.searchParams.get("scope")).toBe(SCOPE);
    expect(url.searchParams.get("state")).toBe("etat-123");
  });

  it("ne demande que les mesures et l'activité", () => {
    // Pas `user.info` : rien dans l'app n'a besoin de lire le compte lui-même.
    expect(SCOPE).toBe("user.metrics,user.activity");
  });

  it("encode une URL de redirection contenant des caractères réservés", () => {
    const url = new URL(
      authorizeUrl({ ...CREDS, redirectUri: "https://exemple.test/cb?x=1&y=2" }, "s"),
    );
    expect(url.searchParams.get("redirect_uri")).toBe("https://exemple.test/cb?x=1&y=2");
  });
});

describe("lecture du code de retour", () => {
  it("lit le code dans une URL de redirection complète", () => {
    // Withings interdit localhost : la redirection atterrit hors de l'app, et
    // c'est la barre d'adresse qu'on recopie.
    expect(
      extractCode("https://exemple.test/withings?code=abc123&state=xyz"),
    ).toBe("abc123");
  });

  it("accepte le code seul", () => {
    expect(extractCode("abc123")).toBe("abc123");
    expect(extractCode("  abc-123_XYZ  ")).toBe("abc-123_XYZ");
  });

  it("lit le code quel que soit sa position dans la requête", () => {
    expect(extractCode("https://exemple.test/cb?state=xyz&code=def456")).toBe("def456");
  });

  it("refuse un collage sans code plutôt que d'en inventer un", () => {
    expect(extractCode("https://exemple.test/withings?error=access_denied")).toBeNull();
    expect(extractCode("")).toBeNull();
    expect(extractCode("   ")).toBeNull();
    expect(extractCode("https://exemple.test/withings")).toBeNull();
  });

  it("refuse une phrase qui ressemble à tout sauf à un code", () => {
    expect(extractCode("je ne sais pas quoi coller")).toBeNull();
  });
});

describe("traduction des refus", () => {
  it("explique un identifiant ou un secret invalide", () => {
    // Le cas réellement observé contre l'API : HTTP 200, statut 503 dans le corps.
    const message = describeStatus(503, "Invalid Params: invalid client id/secret");
    expect(message).toContain("statut 503");
    expect(message).toContain("WITHINGS_CLIENT_SECRET");
  });

  it("nomme le remède quand le jeton est révoqué", () => {
    expect(describeStatus(283)).toContain("refaire l'autorisation");
  });

  it("reste lisible sur un statut inconnu plutôt que muet", () => {
    const message = describeStatus(4242);
    expect(message).toContain("statut 4242");
    expect(message.length).toBeGreaterThan(20);
  });
});
