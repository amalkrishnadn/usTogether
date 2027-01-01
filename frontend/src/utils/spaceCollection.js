// Apply authoritative HTTP/socket deltas without refetching all three collections.
export function applySpaceChange(items, item, kind, deleted = false) {
  if (!item?._id) return items;
  if (deleted) return items.filter(existing => existing._id !== item._id);
  const existing = items.find(value => value._id === item._id);
  if (existing && Date.parse(existing.updatedAt) > Date.parse(item.updatedAt)) return items;
  const next = [...items.filter(value => value._id !== item._id), item];
  return next.sort((a, b) => {
    if (kind === 'note') return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    const flag = kind === 'bucket' ? 'completed' : 'acquired';
    return Number(Boolean(a[flag])) - Number(Boolean(b[flag])) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}
