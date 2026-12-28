// A small in-memory stand-in for the MongoDB calls the invite code makes, so its
// tests can run whole flows. Only the operators listed here work; anything else throws.
const clone = (value) => structuredClone(value);
const get = (doc, path) => path.split('.').reduce((at, key) => at?.[key], doc);
const set = (doc, path, value) => {
    const keys = path.split('.');
    const last = keys.pop();
    const at = keys.reduce((o, key) => (o[key] = o[key] ?? {}), doc);
    at[last] = value;
};
const unset = (doc, path) => {
    const keys = path.split('.');
    const last = keys.pop();
    const at = keys.reduce((o, key) => o?.[key], doc);
    if (at) delete at[last];
};
const num = (v) => (v instanceof Date ? v.getTime() : v);
const same = (a, b) => num(a) === num(b) || String(a) === String(b);
const OPERATORS = {
    $ne: (value, want) => (Array.isArray(value) ? !value.some((v) => same(v, want)) : !same(value, want)),
    $in: (value, want) => (Array.isArray(value) ? value : [value]).some((v) => want.includes(v)),
    $exists: (value, want) => (value !== undefined) === want,
    $lte: (value, want) => value !== undefined && num(value) <= num(want),
    $gte: (value, want) => value !== undefined && num(value) >= num(want),
    $gt: (value, want) => value !== undefined && num(value) > num(want),
};
const matches = (doc, filter = {}) => Object.entries(filter).every(([key, want]) => {
    if (key === '$or') return want.some((f) => matches(doc, f));
    if (key === '$expr') return true; // login's googleId lookup: see findOne
    const value = get(doc, key);
    const operators = want && typeof want === 'object' && !(want instanceof Date) && Object.keys(want).some((k) => k.startsWith('$'));
    if (!operators) return same(value, want);
    return Object.entries(want).every(([op, arg]) => {
        if (!OPERATORS[op]) throw new Error(`memoryDb: ${op} is not supported`);
        return OPERATORS[op](value, arg);
    });
});
const apply = (doc, update) => {
    for (const [op, fields] of Object.entries(update)) {
        for (const [path, value] of Object.entries(fields)) {
            if (op === '$set') set(doc, path, clone(value));
            else if (op === '$unset') unset(doc, path);
            else if (op === '$inc') set(doc, path, (get(doc, path) || 0) + value);
            else if (op === '$push') set(doc, path, [...(get(doc, path) || []), clone(value)]);
            else throw new Error(`memoryDb: ${op} is not supported`);
        }
    }
};

let ids = 0;
const memoryDb = (seed = {}) => {
    const data = Object.fromEntries(Object.entries(seed).map(([name, rows]) => [name, rows.map(clone)]));
    return { data, collection };

    function collection(name) {
        const rows = data[name] = data[name] || [];
        const update = async (filter, change, many) => {
            const found = rows.filter((d) => matches(d, filter)).slice(0, many ? undefined : 1);
            found.forEach((d) => apply(d, change));
            return { matchedCount: found.length, modifiedCount: found.length };
        };
        const remove = (filter, most) => {
            const gone = rows.filter((d) => matches(d, filter)).slice(0, most);
            gone.forEach((d) => rows.splice(rows.indexOf(d), 1));
            return { deletedCount: gone.length };
        };
        const cursor = (found) => ({
            sort: (by) => {
                const [[key, dir]] = Object.entries(by);
                return cursor([...found].sort((a, b) => (num(get(a, key)) - num(get(b, key))) * dir));
            },
            limit: (n) => cursor(found.slice(0, n)),
            toArray: async () => found.map(clone),
        });
        return {
            findOne: async (filter) => {
                if (filter?.$expr) return null;
                const doc = rows.find((d) => matches(d, filter));
                return doc ? clone(doc) : null;
            },
            find: (filter) => cursor(rows.filter((d) => matches(d, filter))),
            countDocuments: async (filter) => rows.filter((d) => matches(d, filter)).length,
            insertOne: async (doc) => {
                doc._id = doc._id || `id${++ids}`;
                rows.push(clone(doc));
                return { insertedId: doc._id };
            },
            deleteOne: async (filter) => remove(filter, 1),
            deleteMany: async (filter) => remove(filter, rows.length),
            updateOne: (filter, change) => update(filter, change, false),
            updateMany: (filter, change) => update(filter, change, true),
            findOneAndUpdate: async (filter, change, { upsert } = {}) => {
                let doc = rows.find((d) => matches(d, filter));
                if (!doc && upsert) rows.push(doc = { ...filter });
                if (!doc) return null;
                apply(doc, change);
                return clone(doc);
            },
        };
    }
};

module.exports = { memoryDb };
