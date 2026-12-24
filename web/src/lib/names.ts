/** "Jaxon Smith-Njigba" to "J. Smith-Njigba". */
export function initial(name: string): string {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first[0]}. ${rest.join(" ")}` : name;
}

/** Surname without a suffix. */
export function lastName(name: string): string {
  const parts = name.replace(/ (Jr\.|Sr\.|I{2,3}|IV|V)$/, "").split(" ");
  return parts.slice(1).join(" ") || name;
}
