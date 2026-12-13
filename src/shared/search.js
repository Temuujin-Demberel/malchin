/** Pure matching utility: callers supply the item-to-text mapping. */
export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('mn').trim().replace(/\s+/g, ' ');
export function matchItems(query, items, textOf) {
    const words = normalize(query).split(' ').filter(Boolean);
    return items.filter(item => words.every(word => normalize(textOf(item)).includes(word)));
}
