export const SHOPPING_CATEGORIES = ['Groceries', 'Household', 'Personal care', 'Other'];

export function applyShoppingChange(items, item, action = 'upsert') {
  if (!item?._id) return items;
  if (action === 'delete') return items.filter((entry) => entry._id !== item._id);
  const current = items.find((entry) => entry._id === item._id);
  if (current && Number(current.revision) >= Number(item.revision)) return items;
  return current ? items.map((entry) => entry._id === item._id ? item : entry) : [item, ...items];
}

export function summarizeShopping(items) {
  const checked = items.filter((item) => item.checked).length;
  return { total: items.length, checked, remaining: items.length - checked };
}

export function visibleShopping(items, status, category, search) {
  const term = search.trim().toLowerCase();
  return items.filter((item) =>
    (status === 'all' || item.checked === (status === 'checked')) &&
    (category === 'All' || item.category === category) &&
    (!term || [item.title, item.quantity, item.category].some((text) => (text || '').toLowerCase().includes(term)))
  ).sort((a, b) => Number(a.checked) - Number(b.checked) || a.title.localeCompare(b.title));
}
