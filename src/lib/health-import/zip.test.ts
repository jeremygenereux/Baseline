import { describe, expect, it } from "vitest";

import {
  findHealthExport,
  listZipEntries,
  openZipEntry,
  type ByteSource,
} from "@/lib/health-import/zip";

// ─────────────────────────────────────────────────────────────
// Fabrication d'un vrai ZIP, pour éprouver les décalages d'octets —
// c'est exactement là que ce genre de code casse.
// ─────────────────────────────────────────────────────────────

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("deflate-raw");
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(cs);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface Entry {
  name: string;
  content: string;
  deflate: boolean;
}

async function makeZip(entries: Entry[]): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const e of entries) {
    const plain = enc.encode(e.content);
    const data = e.deflate ? await deflateRaw(plain) : plain;
    const name = enc.encode(e.name);
    const method = e.deflate ? 8 : 0;

    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, plain.length, true);
    lv.setUint16(26, name.length, true);
    lv.setUint16(28, 0, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    locals.push(local);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, plain.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);

    offset += local.length;
  }

  const centralSize = centrals.reduce((a, c) => a + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const parts = [...locals, ...centrals, eocd];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

function asSource(bytes: Uint8Array): ByteSource {
  return new Blob([bytes as BlobPart]) as unknown as ByteSource;
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(stream as BodyInit).text();
}

const XML = `<?xml version="1.0"?><HealthData><Record type="X" startDate="2026-07-01 08:00:00 -0400" value="1"/></HealthData>`;

describe("lecture d'une entrée de ZIP", () => {
  it("liste les entrées depuis le répertoire central", async () => {
    const zip = await makeZip([
      { name: "apple_health_export/export.xml", content: XML, deflate: true },
      { name: "apple_health_export/export_cda.xml", content: "<ClinicalDocument/>", deflate: true },
    ]);
    const entries = await listZipEntries(asSource(zip));
    expect(entries.map((e) => e.name)).toEqual([
      "apple_health_export/export.xml",
      "apple_health_export/export_cda.xml",
    ]);
  });

  it("choisit export.xml et non le document clinique CDA", async () => {
    // Apple met les deux dans l'archive. Lire le mauvais donnerait zéro
    // enregistrement, sans erreur.
    const zip = await makeZip([
      { name: "apple_health_export/export_cda.xml", content: "<ClinicalDocument/>", deflate: true },
      { name: "apple_health_export/export.xml", content: XML, deflate: true },
    ]);
    const found = findHealthExport(await listZipEntries(asSource(zip)))!;
    expect(found.name).toBe("apple_health_export/export.xml");
  });

  it("décompresse l'entrée demandée, pas la précédente", async () => {
    // Le décalage de l'en-tête local est le point de rupture classique :
    // une entrée placée en second doit être lue au bon endroit.
    const zip = await makeZip([
      { name: "apple_health_export/export_cda.xml", content: "PREMIÈRE ENTRÉE", deflate: true },
      { name: "apple_health_export/export.xml", content: XML, deflate: true },
    ]);
    const source = asSource(zip);
    const entry = findHealthExport(await listZipEntries(source))!;
    expect(await readAll(await openZipEntry(source, entry))).toBe(XML);
  });

  it("lit aussi une entrée stockée sans compression", async () => {
    const zip = await makeZip([
      { name: "apple_health_export/export.xml", content: XML, deflate: false },
    ]);
    const source = asSource(zip);
    const entry = findHealthExport(await listZipEntries(source))!;
    expect(entry.method).toBe(0);
    expect(await readAll(await openZipEntry(source, entry))).toBe(XML);
  });

  it("refuse clairement un fichier qui n'est pas un ZIP", async () => {
    const junk = new TextEncoder().encode("ceci n'est pas une archive");
    await expect(listZipEntries(asSource(junk))).rejects.toThrow(/ne ressemble pas à un ZIP/);
  });

  it("rend une archive sans export.xml explicitement vide", async () => {
    const zip = await makeZip([
      { name: "apple_health_export/export_cda.xml", content: "<ClinicalDocument/>", deflate: true },
    ]);
    expect(findHealthExport(await listZipEntries(asSource(zip)))).toBeNull();
  });
});
