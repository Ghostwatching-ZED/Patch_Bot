import { Client, EmbedBuilder } from "discord.js";
import type { AbilitySummary, HeroSummary, PatchNote } from "./overwatch.js";

function formatHeroSummary(hero: HeroSummary): string {
  const summary = hero.changes
    .map((ability: AbilitySummary) => {
      const changes = ability.changes.map((change) => `• ${change}`).join("\n");
      return `**${ability.name}**\n${changes}`;
    })
    .join("\n\n");

  return (summary || "Aucun détail de capacité détecté. Consulte la source officielle.")
    .slice(0, 3500);
}

function createPatchEmbeds(patch: PatchNote): EmbedBuilder[] {
  if (patch.heroes.length === 0) {
    const generalSummary = patch.generalSections
      .map((section) => {
        const changes = section.changes.length > 0
          ? section.changes.map((change) => `• ${change}`).join("\n")
          : "Détails disponibles dans la source officielle.";
        return `**${section.title}**\n${changes}`;
      })
      .join("\n\n");

    return [
      new EmbedBuilder()
        .setColor(0xf99e1a)
        .setTitle(patch.title)
        .setURL(patch.url)
        .setDescription(
          `Résumé du ${patch.date}.\n\n${generalSummary || "Aucun résumé détaillé disponible."}`.slice(0, 3500),
        ),
    ];
  }

  return patch.heroes.map((hero) => {
    const embed = new EmbedBuilder()
      .setColor(0xf99e1a)
      .setAuthor({ name: `${patch.title} · ${patch.date}`.slice(0, 256) })
      .setTitle(hero.name)
      .setDescription(`${formatHeroSummary(hero)}\n\n[Patch note officiel](${patch.url})`)
      .setFooter({ text: "Résumé concis — commentaires longs omis; détails sur la source officielle." });

    if (hero.imageUrl) {
      embed.setThumbnail(hero.imageUrl);
    }

    return embed;
  });
}

function getEmbedTextLength(embed: EmbedBuilder): number {
  const data = embed.toJSON();
  return (
    (data.author?.name.length ?? 0) +
    (data.title?.length ?? 0) +
    (data.description?.length ?? 0) +
    (data.footer?.text.length ?? 0) +
    (data.fields?.reduce((total, field) => total + field.name.length + field.value.length, 0) ?? 0)
  );
}

export async function sendPatchNoteEmbeds(
  client: Client,
  channelId: string,
  patch: PatchNote,
): Promise<void> {
  const channel = await client.channels.fetch(channelId);
  if (!channel?.isSendable()) {
    throw new Error(`Le salon Discord ${channelId} est introuvable ou ne permet pas l’envoi de messages.`);
  }

  const maxEmbedsPerMessage = 10;
  const maxEmbedTextPerMessage = 5500;
  const embeds = createPatchEmbeds(patch);
  let batch: EmbedBuilder[] = [];
  let batchTextLength = 0;
  let sentMessageCount = 0;
  let sentEmbedCount = 0;

  const sendBatch = async (embedsToSend: EmbedBuilder[]): Promise<void> => {
    const sentMessage = await channel.send({ embeds: embedsToSend });
    if (sentMessage.embeds.length !== embedsToSend.length) {
      throw new Error(
        `Discord a confirmé ${sentMessage.embeds.length} carte(s) sur ${embedsToSend.length} envoyée(s).`,
      );
    }

    sentMessageCount += 1;
    sentEmbedCount += sentMessage.embeds.length;
    console.log(`Message Discord : ${sentMessage.embeds.length} carte(s) confirmée(s).`);
  };

  for (const embed of embeds) {
    const embedTextLength = getEmbedTextLength(embed);
    if (embedTextLength > maxEmbedTextPerMessage) {
      throw new Error("Un résumé dépasse la taille maximale prévue pour un message Discord.");
    }

    if (
      batch.length >= maxEmbedsPerMessage ||
      batchTextLength + embedTextLength > maxEmbedTextPerMessage
    ) {
      await sendBatch(batch);
      batch = [];
      batchTextLength = 0;
    }

    batch.push(embed);
    batchTextLength += embedTextLength;
  }

  if (batch.length > 0) {
    await sendBatch(batch);
  }

  console.log(`${sentEmbedCount} carte(s) confirmée(s) dans ${sentMessageCount} message(s).`);
}
