export function categorySlug(name: string): string {
  return (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function findCategoryByParam<T extends { id: string; name: string }>(list: T[], param: string): T | undefined {
  const p = decodeURIComponent(param).trim();
  return list.find((c) => c.id === p) || list.find((c) => categorySlug(c.name) === categorySlug(p));
}
