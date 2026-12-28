import { colorFor } from '../../shared/catalog/catalog-colors';

export interface CategoryLook { icon: string; color: string; }

/** The usual lab departments get a picture people recognise. The first match wins. */
const KNOWN: [RegExp, CategoryLook][] = [
  [/ha?ematol|blood|coag/i, { icon: 'fa-droplet', color: '#c62f3b' }],
  [/immun|serolog|allerg/i, { icon: 'fa-shield-virus', color: '#6d4bc4' }],
  [/micro|bacter|culture/i, { icon: 'fa-bacterium', color: '#23803f' }],
  [/virol|virus|covid/i, { icon: 'fa-virus', color: '#a83a86' }],
  [/molecul|genet|pcr|dna/i, { icon: 'fa-dna', color: '#1f6fb8' }],
  [/histo|cyto|biops|tissue/i, { icon: 'fa-microscope', color: '#a83a86' }],
  [/urin|stool|clinical path/i, { icon: 'fa-bottle-droplet', color: '#a8650b' }],
  [/hormon|endocr|thyroid/i, { icon: 'fa-vials', color: '#0b7f86' }],
  [/cardi|heart/i, { icon: 'fa-heart-pulse', color: '#c62f3b' }],
  [/radiol|x-?ray|imaging|scan/i, { icon: 'fa-x-ray', color: '#4b5b73' }],
  [/toxic|drug/i, { icon: 'fa-capsules', color: '#b4501e' }],
  [/parasit/i, { icon: 'fa-worm', color: '#6f7418' }],
  [/chem/i, { icon: 'fa-flask', color: '#1264c8' }]
];

/** Any other department keeps one colour, worked out from its code. */
export function categoryLook(category: { code: string; name: string }): CategoryLook {
  const known = KNOWN.find(([pattern]) => pattern.test(category.name));
  if (known) return known[1];
  return { icon: 'fa-vial', color: colorFor(category.code) };
}
