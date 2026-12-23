/** `1 slot`, `3 slots`: the count with the singular or plural noun (also `1 Zug`, `5 Züge`). */
export const countOf = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;
