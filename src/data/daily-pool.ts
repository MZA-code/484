/**
 * Débats proposables comme débat du jour : ceux dont les deux teams ont un GIF choisi à la main,
 * pour que le débat le plus vu de la journée soit aussi le plus soigné. Sans aucun (contenu de
 * test), tous les débats.
 */
interface CuratedTeam {
  giphyIds: readonly string[];
  gifUrls?: readonly string[] | undefined;
  images?: readonly string[] | undefined;
}

export function hasChosenGif(team: CuratedTeam): boolean {
  return team.giphyIds.length + (team.gifUrls?.length ?? 0) + (team.images?.length ?? 0) > 0;
}

export function dailyPool(
  rivalries: readonly { id: string; a: CuratedTeam; b: CuratedTeam }[],
): string[] {
  const curated = rivalries.filter((r) => hasChosenGif(r.a) && hasChosenGif(r.b));
  return (curated.length > 0 ? curated : rivalries).map((r) => r.id);
}
