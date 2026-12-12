/**
 * Point d'entrée de l'îlot du débat du jour : charge les données du jeu (le même fichier JSON
 * que le jeu, déjà en cache), puis affiche le débat. Même squelette pendant le chargement.
 */
import { useEffect, useState } from 'preact/hooks';
import type { DebateData } from '../debate/types';
import DailyDebate, { type DailyProps } from './DailyDebate';

interface Props extends Omit<DailyProps, 'data'> {
  dataUrl: string;
}

export default function DailyApp({ dataUrl, daily, texts }: Props) {
  const [data, setData] = useState<DebateData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(dataUrl)
      .then((r) =>
        r.ok ? (r.json() as Promise<DebateData>) : Promise.reject(new Error(String(r.status))),
      )
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [dataUrl]);

  if (failed) return <p class="debate-status">{texts.error}</p>;
  if (!data) {
    return (
      <div class="debate-skeleton" aria-busy="true">
        <p class="debate-status">{texts.loading}</p>
        <div class="debate-skeleton-arena">
          <div class="debate-skeleton-card" />
          <div class="debate-skeleton-card" />
        </div>
      </div>
    );
  }
  return <DailyDebate data={data} daily={daily} texts={texts} />;
}
