/** Whether any of the texts contains the query, ignoring case and accents. */
export function matches(query: string, ...texts: (string | undefined)[]) {
  const wanted = fold(query.trim());
  return texts.some(
    (text) => text !== undefined && fold(text).includes(wanted),
  );
}

function fold(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}
