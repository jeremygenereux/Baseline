import { describe, expect, it } from "vitest";

import { hmacHex, sign, signatureString, unixSeconds } from "@/lib/withings/signature";

describe("chaîne à signer", () => {
  it("trie par nom de paramètre et joint les valeurs", () => {
    expect(
      signatureString({ action: "getnonce", client_id: "abc", timestamp: 1_700_000_000 }),
    ).toBe("getnonce,abc,1700000000");
  });

  it("ne dépend pas de l'ordre d'écriture", () => {
    // C'est ce qui rend la signature reproductible des deux côtés.
    const a = signatureString({ action: "requesttoken", client_id: "abc", nonce: "xyz" });
    const b = signatureString({ nonce: "xyz", action: "requesttoken", client_id: "abc" });
    expect(a).toBe(b);
    expect(a).toBe("requesttoken,abc,xyz");
  });

  it("ne signe que les paramètres qu'on lui donne", () => {
    // `code` et `redirect_uri` voyagent dans le corps mais ne sont pas signés :
    // les inclure ferait rejeter chaque appel.
    expect(signatureString({ action: "requesttoken", client_id: "abc", nonce: "n" })).toBe(
      "requesttoken,abc,n",
    );
  });
});

describe("HMAC-SHA256", () => {
  it("reproduit le vecteur de test 1 de la RFC 4231", () => {
    // Preuve que l'algorithme et l'encodage hexadécimal sont les bons, sans
    // dépendre d'une seconde implémentation maison.
    const key = "\x0b".repeat(20);
    expect(hmacHex("Hi There", key)).toBe(
      "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
    );
  });

  it("reproduit le vecteur de test 2 de la RFC 4231", () => {
    expect(hmacHex("what do ya want for nothing?", "Jefe")).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });

  it("change de signature dès que le secret change", () => {
    const params = { action: "getnonce", client_id: "abc", timestamp: 1 };
    expect(sign(params, "secret-a")).not.toBe(sign(params, "secret-b"));
  });

  it("rend une empreinte hexadécimale de 64 caractères", () => {
    expect(sign({ action: "getnonce", client_id: "a", timestamp: 1 }, "s")).toMatch(
      /^[0-9a-f]{64}$/,
    );
  });
});

describe("horodatage", () => {
  it("convertit en secondes, comme l'attend Withings", () => {
    // Envoyer des millisecondes ferait rejeter l'appel pour horodatage aberrant.
    expect(unixSeconds(1_700_000_000_123)).toBe(1_700_000_000);
  });
});
