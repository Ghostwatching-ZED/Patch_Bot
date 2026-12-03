import "dotenv/config";
import { Client, Events, GatewayIntentBits } from "discord.js";
import { fetchPatchNoteById } from "./overwatch.js";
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
const patchId = process.argv[2] ?? "patch-2026-11-05";
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, () => {
  fetchPatchNoteById(patchId)
    .then(async (patch) => {
      await sendPatchNoteEmbeds(client, channelId, patch);
      console.log(`Aperçu ponctuel envoyé : ${patch.title}`);
    })
    .catch((error: unknown) => {
      console.error("Échec de l’envoi de l’aperçu historique :", error);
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
