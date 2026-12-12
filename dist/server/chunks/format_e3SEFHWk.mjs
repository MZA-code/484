// src/lib/format.ts
/**
* Remplit les marqueurs `{clé}` d'un texte. Un marqueur sans valeur reste visible,
* pour qu'un oubli se remarque au lieu de disparaître en silence.
*/
function formatText(template, values) {
	return template.replace(/\{(\w+)\}/g, (marker, key) => key in values ? String(values[key]) : marker);
}
export { formatText as t };
