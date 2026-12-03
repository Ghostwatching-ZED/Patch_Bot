import "dotenv/config";
import { Client, Events, GatewayIntentBits } from "discord.js";
import { fetchLatestPatchNote } from "./overwatch.js";
import { readLastPostedId, saveLastPostedId } from "./storage.js";
import { sendPatchNoteEmbeds } from "./presentation.js";

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Configurez ${name} dans le fichier .env.`);
  }

  return value;
}

const token = requireEnvironmentVariable("DISCORD_TOKEN");
const channelId = requireEnvironmentVariable("DISCORD_CHANNEL_ID");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
let checkInProgress = false;

async function checkForPatchNotes(): Promise<void> {
  if (checkInProgress) {
    return;
  }

  checkInProgress = true;

  try {
    const patch = await fetchLatestPatchNote();
    const lastPostedId = await readLastPostedId();

    if (patch.id === lastPostedId) {
      return;
    }

    await sendPatchNoteEmbeds(client, channelId, patch);
    await saveLastPostedId(patch.id);
    console.log(`Patch note publié : ${patch.title}`);
  } finally {
    checkInProgress = false;
  }
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Bot connecté : ${readyClient.user.tag}`);

  setInterval(() => {
    checkForPatchNotes().catch((error: unknown) => {
      console.error("Échec de la vérification des patch notes :", error);
    });
  }, CHECK_INTERVAL_MS);

  checkForPatchNotes().catch((error: unknown) => {
    console.error("Échec de la vérification initiale des patch notes :", error);
  });
});

client.login(token).catch((error: unknown) => {
  console.error("Connexion à Discord impossible :", error);
  process.exitCode = 1;
});
