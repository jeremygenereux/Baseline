/**
 * BASELINE — lecture d'une entrée de ZIP, en flux, dans le navigateur.
 *
 * Apple livre `export.zip`. Le décompresser à la main pour obtenir un
 * `export.xml` de 800 Mo est de la friction, et le charger entier en mémoire
 * n'est pas envisageable.
 *
 * Un ZIP se lit par la fin : le répertoire central est le dernier bloc du
 * fichier. `File.slice()` permet de ne lire que ce bloc, d'y trouver l'entrée
 * voulue, puis de ne décompresser que celle-là — via `DecompressionStream`,
 * qui est natif. Aucune dépendance.
 */

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
/** Taille maximale du commentaire de fin de ZIP. */
const EOCD_SEARCH_BYTES = 66_000;

export interface ZipEntry {
  name: string;
  compressedSize: number;
  uncompressedSize: number;
  /** 0 = stocké tel quel, 8 = deflate. */
  method: number;
  localHeaderOffset: number;
}

/** Une source d'octets adressable — `File` en satisfait le contrat. */
export interface ByteSource {
  size: number;
  slice(start: number, end: number): { arrayBuffer(): Promise<ArrayBuffer> };
}

function findEocd(view: DataView): number {
  // Le signature se cherche depuis la fin : un commentaire peut en contenir
  // une copie, la dernière occurrence est la bonne.
  for (let i = view.byteLength - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === EOCD_SIGNATURE) return i;
  }
  return -1;
}

export async function listZipEntries(file: ByteSource): Promise<ZipEntry[]> {
  const tailStart = Math.max(0, file.size - EOCD_SEARCH_BYTES);
  const tail = new DataView(await file.slice(tailStart, file.size).arrayBuffer());

  const eocd = findEocd(tail);
  if (eocd < 0) {
    throw new Error(
      "Ce fichier ne ressemble pas à un ZIP — la fin d'archive est introuvable.",
    );
  }

  const centralSize = tail.getUint32(eocd + 12, true);
  const centralOffset = tail.getUint32(eocd + 16, true);

  if (centralOffset === 0xffffffff || centralSize === 0xffffffff) {
    throw new Error(
      "Archive au format ZIP64 — décompresse-la à la main et fournis export.xml.",
    );
  }

  const cd = new DataView(
    await file.slice(centralOffset, centralOffset + centralSize).arrayBuffer(),
  );
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];

  let p = 0;
  while (p + 46 <= cd.byteLength && cd.getUint32(p, true) === CENTRAL_SIGNATURE) {
    const method = cd.getUint16(p + 10, true);
    const compressedSize = cd.getUint32(p + 20, true);
    const uncompressedSize = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    const localHeaderOffset = cd.getUint32(p + 42, true);
    const name = decoder.decode(
      new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen),
    );

    entries.push({ name, compressedSize, uncompressedSize, method, localHeaderOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

/**
 * L'entrée du carnet de santé, distinguée de `export_cda.xml` — un second
 * fichier, au format clinique CDA, qui n'est pas celui qu'on lit.
 */
export function findHealthExport(entries: ZipEntry[]): ZipEntry | null {
  return (
    entries.find(
      (e) => e.name.endsWith("export.xml") && !e.name.includes("cda"),
    ) ?? null
  );
}

/**
 * Ouvre l'entrée en flux. Le fichier compressé n'est jamais entièrement en
 * mémoire : seuls les morceaux qui traversent le décompresseur le sont.
 */
export async function openZipEntry(
  file: ByteSource,
  entry: ZipEntry,
): Promise<ReadableStream<Uint8Array>> {
  // L'en-tête local répète les longueurs de nom et d'extra, qui peuvent
  // différer de celles du répertoire central. Les données commencent après.
  const header = new DataView(
    await file.slice(entry.localHeaderOffset, entry.localHeaderOffset + 30).arrayBuffer(),
  );
  const nameLen = header.getUint16(26, true);
  const extraLen = header.getUint16(28, true);
  const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen;

  const blob = file.slice(dataStart, dataStart + entry.compressedSize) as unknown as Blob;
  const raw = blob.stream() as ReadableStream<Uint8Array>;

  if (entry.method === 0) return raw;
  if (entry.method === 8) {
    // `DecompressionStream` accepte des `BufferSource` en entrée ; sa signature
    // typée est plus large que `ReadableStream<Uint8Array>` et ne s'unifie pas.
    return raw.pipeThrough(
      new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<
        Uint8Array,
        Uint8Array
      >,
    );
  }

  throw new Error(
    `Compression ZIP non gérée (méthode ${entry.method}) — décompresse à la main.`,
  );
}
