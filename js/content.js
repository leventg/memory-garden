// Ders kataloğu, paket yükleme ve indeksleme.
//
// Katalog (content/index.json) tüm dersleri listeler. Bir dersin hazır soru paketi olabilir ya da olmayabilir;
// paketi olmayan ders de seçilebilir ve kullanıcının kendi kartlarıyla aynı şekilde çalışır.

export async function loadCatalog(base = 'content/') {
  return (await fetch(`${base}index.json`)).json();
}

/** Yalnızca seçili derslerin paketlerini indirir. Eksik ya da bozuk paket sessizce atlanır. */
export async function loadPacks(catalog, selectedIds, base = 'content/') {
  const wanted = catalog.subjects.filter((s) => s.pack && selectedIds.includes(s.id));
  const packs = new Map();
  await Promise.all(
    wanted.map(async (s) => {
      try {
        const res = await fetch(base + s.pack);
        if (res.ok) packs.set(s.id, await res.json());
      } catch {
        /* çevrimdışı ve önbellekte yok: ders kendi kartlarıyla çalışmaya devam eder */
      }
    }),
  );
  return packs;
}

const deckAsTopic = (deck) => ({
  id: deck.id,
  name: deck.name,
  custom: true,
  items: deck.cards.map((c) => ({ id: c.id, type: 'flash', q: c.front, a: c.back })),
});

/**
 * Seçili dersleri, paket konularını (seviyeye göre süzülmüş) ve kullanıcının destelerini tek yapıda birleştirir.
 *
 * @param {object} p
 * @param {object} p.catalog  content/index.json
 * @param {Map}    p.packs    subjectId → paket
 * @param {object} p.state    uygulama durumu (subjects, customSubjects, decks)
 * @returns {{subjects: Array, topics: Map, items: Map, order: Array}}
 *   order: tüm maddeler müfredat sırasıyla; her madde topicId ve subjectId taşır.
 */
export function indexContent({ catalog, packs, state }) {
  const chosen = [
    ...catalog.subjects.filter((s) => state.subjects[s.id]),
    ...state.customSubjects.filter((s) => state.subjects[s.id]).map((s) => ({ ...s, custom: true, levels: [] })),
  ];
  const topics = new Map();
  const items = new Map();
  const order = [];

  const subjects = chosen.map((meta) => {
    const level = state.subjects[meta.id]?.level ?? 'HL';
    const allowed = (x) => level === 'HL' || !x.hl;
    const packTopics = (packs.get(meta.id)?.topics ?? [])
      .filter(allowed)
      .map((t) => ({ id: t.id, name: t.name, items: t.items.filter(allowed) }));
    const deckTopics = state.decks.filter((d) => d.subjectId === meta.id).map(deckAsTopic);
    const subject = { ...meta, level, hasPack: packs.has(meta.id), topics: [...packTopics, ...deckTopics] };

    for (const topic of subject.topics) {
      topic.subjectId = subject.id;
      topic.flower = subject.flower ?? 0;
      topics.set(topic.id, topic);
      topic.items = topic.items.map((raw) => {
        const item = { ...raw, topicId: topic.id, subjectId: subject.id };
        items.set(item.id, item);
        order.push(item);
        return item;
      });
    }
    return subject;
  });

  return { subjects, topics, items, order };
}

/** Kullanıcının destesi, içinde kart varsa her zaman açıktır; paket konusu kullanıcı açtıysa. */
export const isUnlocked = (topic, unlocked) => (topic.custom ? topic.items.length > 0 : !!unlocked[topic.id]);

/** Açık konulardaki maddeler, müfredat sırasıyla. */
export const activeItems = (content, unlocked) =>
  content.order.filter((it) => isUnlocked(content.topics.get(it.topicId), unlocked));
