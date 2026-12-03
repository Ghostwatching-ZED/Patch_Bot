import "dotenv/config";
import { Client, Events, GatewayIntentBits } from "discord.js";
import { fetchLatestPatchNote } from "./overwatch.js";
import { readLastPostedId, saveLastPostedId } from "./storage.js";
import { sendPatchNoteEmbeds } from "./presentation.js";

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Configurez ${name} dans les secrets du dépôt GitHub.`);
  }

  return value;
}

const token = requireEnvironmentVariable("DISCORD_TOKEN");
const channelId = requireEnvironmentVariable("DISCORD_CHANNEL_ID");
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function checkOnce(): Promise<void> {
  const patch = await fetchLatestPatchNote();
  const lastPostedId = await readLastPostedId();

  if (patch.id === lastPostedId) {
    console.log("Aucun nouveau patch à publier.");
    return;
  }

  await sendPatchNoteEmbeds(client, channelId, patch);
  await saveLastPostedId(patch.id);
  console.log(`Patch note publié : ${patch.title}`);
}

client.once(Events.ClientReady, () => {
  checkOnce()
    .catch((error: unknown) => {
      console.error("Échec de la vérification des patch notes :", error);
      process.exitCode = 1;
    })
    .finally(() => {
      client.destroy();
    });
});

client.login(token).catch((error: unknown) => {
  console.error("Connexion à Discord impossible :", error);
  process.exitCode = 1;
  client.destroy();
});
