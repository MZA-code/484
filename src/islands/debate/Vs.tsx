/**
 * Pastille VS entre les deux cartes : « V » et « S » aux couleurs des deux teams, séparés par
 * une fente en biais (styles dans debate.css).
 */

/**
 * Lettres du VS, dessinées (lettrage) : épaisses, noires, avec l'ombre crème décalée des cartes.
 * Le V est un tracé plein aux pointes coupées net, le S un seul trait épais.
 */
const VS_PATHS = {
  v: { d: 'M8 6H40L50 64L60 6H92L65 114H35Z', fill: true },
  s: {
    d: 'M80 32C80 17 67 9 50 9C32 9 21 19 21 34C21 50 35 55 50 60C65 65 79 70 79 86C79 101 67 111 50 111C32 111 21 102 21 87',
    fill: false,
  },
} as const;

function VsLetter({ letter }: { letter: keyof typeof VS_PATHS }) {
  const { d, fill } = VS_PATHS[letter];
  const paint = (color: string) =>
    fill
      ? { fill: color }
      : { fill: 'none', stroke: color, 'stroke-width': 22, 'stroke-linecap': 'butt' as const };
  return (
    <svg class="vs-letter" viewBox="0 0 100 120" aria-hidden="true">
      <path d={d} transform="translate(7 7)" {...paint('var(--fg)')} />
      <path d={d} {...paint('var(--ink)')} />
    </svg>
  );
}

export function Vs({ colors }: { colors: readonly [string, string] }) {
  return (
    <span class="vs" aria-hidden="true" style={{ '--vs-a': colors[0], '--vs-b': colors[1] }}>
      <span class="vs-half vs-v">
        <VsLetter letter="v" />
      </span>
      <span class="vs-half vs-s">
        <VsLetter letter="s" />
      </span>
    </span>
  );
}
