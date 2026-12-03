import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dataFile = fileURLToPath(new URL("../data/last-posted.json", import.meta.url));

export async function readLastPostedId(): Promise<string | null> {
  try {
    const data = await readFile(dataFile, "utf8");
    const state: unknown = JSON.parse(data);

    if (
      typeof state !== "object" ||
      state === null ||
      !("id" in state) ||
      typeof state.id !== "string"
    ) {
      throw new Error("Le fichier data/last-posted.json ne contient pas d’identifiant valide.");
    }

    return state.id;
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }

    throw error;
  }
}

export async function saveLastPostedId(id: string): Promise<void> {
  await mkdir(dirname(dataFile), { recursive: true });
  await writeFile(dataFile, `${JSON.stringify({ id }, null, 2)}\n`, "utf8");
}
