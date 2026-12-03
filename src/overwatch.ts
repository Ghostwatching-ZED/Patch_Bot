import * as cheerio from "cheerio";

const PATCH_NOTES_URL = "https://overwatch.blizzard.com/fr-fr/news/patch-notes/";
type CheerioSelection = ReturnType<cheerio.CheerioAPI>;

export interface PatchNote {
  id: string;
  title: string;
  date: string;
  url: string;
  heroes: HeroSummary[];
  generalSections: GeneralSectionSummary[];
}

export interface HeroSummary {
  name: string;
  imageUrl: string | null;
  changes: AbilitySummary[];
}

export interface AbilitySummary {
  name: string;
  changes: string[];
}

export interface GeneralSectionSummary {
  title: string;
  changes: string[];
}

function summarizeChange(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  const comparison = cleaned.match(
    /^(.*?)\s+(?:augment(?:é|ée|és|ées)|réduit(?:e|s|es)?)\s+(?:à|au)\s+(.+?)\s+\(au lieu de\s+(.+?)\)$/i,
  );

  if (comparison) {
    return `${comparison[1]} : ${comparison[3]} → ${comparison[2]}`;
  }

  const relativeChange = cleaned.match(
    /^(.*?)\s+(augment(?:é|ée|és|ées)|réduit(?:e|s|es)?)\s+de\s+(\d+(?:[,.]\d+)?\s*(?:%|ms|s|points?)?)$/i,
  );
  if (relativeChange) {
    const sign = relativeChange[2].startsWith("augment") ? "+" : "−";
    return `${relativeChange[1]} : ${sign}${relativeChange[3]}`;
  }

  const updatedValue = cleaned.match(
    /^(.*?)\s+(?:augment(?:é|ée|és|ées)|réduit(?:e|s|es)?)\s+(?:à|au)\s+(.+)$/i,
  );
  if (updatedValue) {
    return `${updatedValue[1]} : ${updatedValue[2]}`;
  }

  const possession = cleaned.replace(/^possède désormais\s+/i, "");
  const standaloneValue = possession.match(
    /^(.*?)\s+de\s+(\d+(?:[,.]\d+)?\s*(?:%|ms|s|points?)?)$/i,
  );
  if (standaloneValue) {
    const metric = standaloneValue[1].replace(/^(?:un|une|le|la)\s+/i, "");
    return `${metric} : ${standaloneValue[2]}`;
  }

  const removal = cleaned.match(/^(.*?)\s+supprimé(?:e|s|es)?$/i);
  if (removal) {
    return `${removal[1]} supprimé`;
  }

  if (/^ajout d’un nouvel élément d’iu permettant de savoir/i.test(cleaned)) {
    return "Suivi des alliés à portée et affectés ajouté";
  }

  if (/^les bonus de vitesse conférés par les personnages alliés augmentent désormais/i.test(cleaned)) {
    return "Les bonus de vitesse alliés affectent désormais la limite pendant la rétraction";
  }

  if (/^ne peut plus toucher la même cible plusieurs fois/i.test(cleaned)) {
    return "Une cible ne peut plus être touchée plusieurs fois par utilisation";
  }

  if (/^les munitions se rechargent désormais lors de l’utilisation/i.test(cleaned)) {
    return "Les munitions sont rechargées à l’activation";
  }

  const range = cleaned.match(/\bde\s+(\d+(?:[,.]\d+)?)\s+à\s+(\d+(?:[,.]\d+)?)/i);
  if (range) {
    if (/taille maximale des escouades/i.test(cleaned)) {
      return `Taille maximale des groupes : ${range[1]} → ${range[2]}`;
    }

    return `Valeur ajustée : ${range[1]} → ${range[2]}`;
  }

  return "Fonctionnement ajusté (détails dans la source officielle)";
}

function parseHeroSummaries(
  $: cheerio.CheerioAPI,
  patch: CheerioSelection,
): HeroSummary[] {
  const heroes: HeroSummary[] = [];
  let isStadiumSection = false;

  patch.children(".PatchNotes-section").each((_, sectionElement) => {
    const section = $(sectionElement);
    if (section.hasClass("PatchNotes-section-generic_update")) {
      const title = section.find(".PatchNotes-sectionTitle").first().text().trim();
      isStadiumSection = /stadium/i.test(title);
      return;
    }

    if (isStadiumSection || !section.hasClass("PatchNotes-section-hero_update")) {
      return;
    }

    section.find(".PatchNotesHeroUpdate").each((_, element) => {
      const hero = $(element);
      const generalUpdates = hero.find(".PatchNotesHeroUpdate-generalUpdates").first();
      const changes: AbilitySummary[] = [];
      const generalChanges = generalUpdates
        .find("li")
        .map((_, item) => summarizeChange($(item).text()))
        .get();
      const generalTitle = generalUpdates.find("p").first().text().trim();

      if (generalChanges.length > 0) {
        changes.push({
          name: generalTitle || "Modifications générales",
          changes: generalChanges,
        });
      }

      hero.find(".PatchNotesAbilityUpdate").each((_, abilityElement) => {
        const ability = $(abilityElement);
        const name = ability.find(".PatchNotesAbilityUpdate-name").first().text().trim();
        const abilityChanges = ability
          .find(".PatchNotesAbilityUpdate-detailList li")
          .map((__, item) => summarizeChange($(item).text()))
          .get();

        if (name && abilityChanges.length > 0) {
          changes.push({ name, changes: abilityChanges });
        }
      });

      const summary = {
        name: hero.find(".PatchNotesHeroUpdate-name").first().text().trim(),
        imageUrl: hero.find(".PatchNotesHeroUpdate-icon").first().attr("src") ?? null,
        changes,
      };

      if (summary.name.length > 0) {
        heroes.push(summary);
      }
    });
  });

  return heroes;
}

function parseGeneralSections(
  $: cheerio.CheerioAPI,
  patch: CheerioSelection,
): GeneralSectionSummary[] {
  return patch
    .find(".PatchNotes-section")
    .toArray()
    .filter((element) => !$(element).hasClass("PatchNotes-section-hero_update"))
    .map((element) => {
      const section = $(element);
      const title = section.find(".PatchNotes-sectionTitle").first().text().trim();
      const changes = section
        .find("li")
        .map((_, item) => summarizeChange($(item).text()))
        .get();

      return { title, changes };
    })
    .filter((section) => section.title.length > 0);
}

export function parsePatchNote(html: string, patchId?: string): PatchNote {
  const $ = cheerio.load(html);
  const patch = patchId
    ? $(".PatchNotes-patch")
        .filter((_, element) => $(element).find(".anchor").first().attr("id") === patchId)
        .first()
    : $(".PatchNotes-patch.PatchNotes-live").first();
  const title = patch.find(".PatchNotes-patchTitle").first().text().trim();
  const date = patch.find(".PatchNotes-date").first().text().trim();
  const anchor = patch.find(".anchor").first().attr("id");

  if (!title || !date || !anchor) {
    throw new Error(
      patchId
        ? `Impossible de trouver le patch note ${patchId} sur le site Overwatch.`
        : "Impossible de trouver le patch note le plus récent sur le site Overwatch.",
    );
  }

  return {
    id: anchor,
    title,
    date,
    url: `${PATCH_NOTES_URL}#${anchor}`,
    heroes: parseHeroSummaries($, patch),
    generalSections: parseGeneralSections($, patch),
  };
}

async function fetchPatchNotesPage(): Promise<string> {
  const response = await fetch(PATCH_NOTES_URL, {
    headers: {
      "user-agent": "OverwatchPatchNotesDiscordBot/1.0",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Le site Overwatch a répondu avec le statut ${response.status}.`);
  }

  return response.text();
}

export async function fetchLatestPatchNote(): Promise<PatchNote> {
  return parsePatchNote(await fetchPatchNotesPage());
}

export async function fetchPatchNoteById(patchId: string): Promise<PatchNote> {
  return parsePatchNote(await fetchPatchNotesPage(), patchId);
}
