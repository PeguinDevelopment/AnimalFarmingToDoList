(() => {
  'use strict';
  const A = window.Animals;
  const Wd = window.World;
  // Edition: ohne window.EDITION läuft die Tier-Edition (AnimalFarming). Jede Edition hat eigene Daten.
  const ED = window.EDITION || {};
  const EDITION_ID = ED.id || 'tiere';
  const KEY = ED.storageKey || 'pfoetchenplan-v1';
  const APP_NAME = ED.appName || 'AnimalFarmingToDoList';
  // Wortschatz: alle sichtbaren Begriffe, die sich je nach Edition ändern
  const TX = Object.assign({
    cur: 'Kiesel', curN: 'Kiesel', curIcon: '🪨', curDat: 'Kieseln',
    baby: 'Babytier', babies: 'Babytiere', creature: 'Tier', creatures: 'Tiere', creaturesDat: 'Tieren',
    world: 'Tierwiese', worldIcon: '⛰️', meadow: 'Wiese', shop: 'Wiesen-Laden', home: 'Tierhaus', spot: 'Pfoten-Platz', spotIcon: '🐾',
    paw: '🐾', homesDat: 'Hütten, Türmen und Häusern', hello: 'Hallo! 👋', hatchHead: 'Überraschung!', chest: 'Schatztruhe', egg: 'Ei',
  }, ED.text || {});
  const $ = s => document.querySelector(s);

  // ---------- Helfer ----------
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  // Geplante Aufgaben: Datum als „JJJJ-MM-TT“ (Ortszeit) – gut lesbar im Backup und sortierbar
  const isoDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const validDue = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const addDays = (iso, n) => isoDay(new Date(iso + 'T12:00').getTime() + n * 864e5);
  const isDue = t => !t.done && !isWaiting(t) && !!validDue(t.due) && t.due <= isoDay();
  const norm = x => String(x || '').trim().toLowerCase();
  /* Wiederholen: t.repeat = { every: n, unit: 'day' | 'week' | 'month' }.
     Beim Abhaken kommt eine frische Kopie; ihr Datum zählt ab dem Tag des Abhakens (kein Stapel verpasster Termine). */
  const REPEAT_UNITS = ['day', 'week', 'month'];
  const validRepeat = r => (r && REPEAT_UNITS.includes(r.unit) && Number.isInteger(r.every) && r.every >= 1 && r.every <= 365 ? r : null);
  function addMonths(iso, n) {
    const d = new Date(iso + 'T12:00'), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));  // 31. → letzter Tag des Monats
    return isoDay(d.getTime());
  }
  const nextRepeat = (r, from = isoDay()) => (r.unit === 'month' ? addMonths(from, r.every) : addDays(from, r.every * (r.unit === 'week' ? 7 : 1)));
  const repeatLabel = r => (r.every === 1 ? { day: 'täglich', week: 'wöchentlich', month: 'monatlich' }[r.unit]
    : `alle ${r.every} ${{ day: 'Tage', week: 'Wochen', month: 'Monate' }[r.unit]}`);
  /* Wartet auf etwas: t.wait = { for: 'Antwort vom Amt', until: 'JJJJ-MM-TT' | null }.
     Solange sie wartet, steht sie eingeklappt unter „⏸ Wartet“; ab „until“ taucht sie zum Nachschauen unter „Für heute“ auf. */
  const waitBack = t => !!t.wait && !t.done && !!validDue(t.wait.until) && t.wait.until <= isoDay();
  const isWaiting = t => !!t.wait && !t.done && !waitBack(t);
  function dueLabel(due) {
    const today = isoDay();
    if (due === today) return 'heute';
    if (due === addDays(today, 1)) return 'morgen';
    const txt = new Date(due + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    return due < today ? `war für ${txt} geplant` : txt;
  }
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const MAX_VISIBLE = 6; // so viele offene Aufgaben pro Liste, der Rest ist eingeklappt
  const COLORS = ED.colors || ['#084a85', '#1e88e5', '#1d3f9e', '#00897b', '#0e9fb0', '#2e9e44', '#5f8f1a', '#d35400', '#b23a12', '#b8860b'];
  const THEMES = ED.themes || [
    { id: 'meer', name: 'Meer', a: '#cfe5f7', b: '#0b6fb8', meta: '#eef5fb' },
    { id: 'himmel', name: 'Himmel', a: '#cde4fb', b: '#1677d6', meta: '#edf6ff' },
    { id: 'gipfel', name: 'Gipfel', a: '#ffffff', b: '#1d3f9e', meta: '#f4f7fc' },
    { id: 'tuerkis', name: 'Türkis', a: '#c6ece9', b: '#00857f', meta: '#ebf8f7' },
    { id: 'wald', name: 'Wald', a: '#cdeccf', b: '#23843a', meta: '#eef7ee' },
    { id: 'herbst', name: 'Herbst', a: '#2e9e44', b: '#c44d12', meta: '#f3f6f1' },
    { id: 'sonne', name: 'Sonne', a: '#1e88e5', b: '#f0a500', meta: '#f2f7fb' },
    { id: 'nacht', name: 'Nacht', a: '#0d1a2e', b: '#3cc8e8', meta: '#0d1a2e' },
  ];
  const CHEERS = ED.cheers || ['Geschafft! 🌿', 'Super gemacht! ✨', 'Ein Haken mehr 💛', 'Yay! 🎉', 'Jeder Haken zählt 🍀',
    'Stark! 💪', 'Das war ein Schritt nach vorn 🐾', 'Gut gemacht – auch kleine Dinge sind Dinge 💛',
    'Wieder ein Stück den Berg hoch ⛰️', 'Erledigt! Zeit für ein Stück Schokolade? 🍫'];
  const TAGLINES = ED.taglines || ['Eins nach dem anderen. Du musst heute nicht alles schaffen.', 'Kleine Schritte zählen genauso.',
    'Such dir was Kleines aus – das reicht für den Anfang.', 'Pausen sind auch produktiv. 🌿',
    'Deine Tierchen freuen sich über jeden Haken.', 'Du machst das gut. Wirklich.',
    'Jeder Berg wird Schritt für Schritt bestiegen. ⛰️', 'Auch kleine Bäche werden zu Flüssen. 💧',
    'Ein Kapitel nach dem anderen. 📖', 'Kurz durchatmen wie im Wald. 🌲'];

  /* Belohnung je Aufgabenart. Eine Edition kann sie über ED.rewards anpassen; neue Arten einfach ergänzen.
     cur = Währung pro Haken, paws = Schritte bis zum nächsten Wesen. */
  const REWARDS = Object.assign({
    normal: { cur: 1, paws: 1 },
    // icon: leer = das eigene Schatztruhen-Symbol der App (wie beim Tagesgeschenk); eine Edition kann ein anderes setzen
    heavy: { cur: 3, paws: 2, icon: '', label: 'Emotional anstrengend',
      cheers: ED.heavyCheers || ['Das hat Mut gekostet, und du hast es geschafft. 💜', 'Das war schwer. Und du hast es trotzdem gemacht. Ein echter Schatz! ✨',
        'Richtig stark. Sei heute besonders lieb zu dir. 💜', 'Mutig! Das zählt doppelt. ✨'] },
  }, ED.rewards || {});
  const rewardOf = t => (t && t.heavy ? 'heavy' : 'normal');
  const heavyIcon = () => REWARDS.heavy.icon || ICON_CHEST;

  /* ---------- Zustand ----------
     Regeln, damit Backups & Erweiterungen nie etwas kaputt machen:
     1. Alles hängt an festen IDs (Tiere, Gadgets, Gebiete, Plätze) – nie an Positionen in Listen.
     2. Bei Änderungen am Datenformat SCHEMA erhöhen und in migrate() einen neuen Schritt ergänzen.
     3. Unbekannte Felder/IDs (z. B. aus einem Backup einer neueren Version) werden mitgespeichert,
        nur nicht angezeigt – nie gelöscht. */
  const SCHEMA = 2;
  const newMap = (name = 'Meine Wiese') => ({
    id: 'm' + uid(), name, createdAt: Date.now(), archived: false,
    unlocked: [...Wd.START_REGIONS],  // freigeschaltete Gebiete (IDs)
    slots: {},                        // Platz-ID → Gadget-ID
    finds: [],                        // Fundstücke {id, type, region, x, y}
    animalSpots: {},                  // Tier-ID → selbst gewählter Tierplatz (z. B. "wald:af3")
    landOff: [],                      // gekaufte Landschafts-Dinge, die auf dieser Karte ausgeblendet sind
  });
  // Start-Bewohner und Start-Kategorien je Edition
  const STARTER = ED.starter || { id: 'start-pinguin', kind: 'pinguin', look: { fur: 0, acc: 'muetze', color: '#2e9e44', stone: 0 }, name: 'Krümel', catName: 'Allgemein', spot: 'wald:af4' };
  const START_CATS = ED.categories || [
    // Start mit nur zwei Kategorien – weitere legt man selbst an oder sie kommen per Import dazu
    { id: 'allgemein', name: 'Allgemein', color: '#00897b', animal: 'pinguin' },
    { id: 'uni', name: 'Uni', color: '#084a85', animal: 'hochland' },
  ];
  function defaultState() {
    const m = newMap();
    m.animalSpots[STARTER.id] = STARTER.spot;   // Start-Bewohner steht gleich gut sichtbar im ersten Gebiet
    const { spot, ...starter } = STARTER;
    return {
      v: 1, schema: SCHEMA, edition: EDITION_ID,
      categories: START_CATS.map(c => ({ ...c })),
      tasks: [],
      templates: [],       // Vorlagen: { id, title, catId, important, heavy?, repeat?, note, subtasks: [Titel] }
      // Start-Bewohner wohnt von Anfang an auf der Wiese (ohne Schlüpf-Fenster)
      animals: [{ ...starter, look: { ...starter.look }, bornAt: Date.now(), welcomed: true }],
      progress: {},
      checks: 0,
      pebbles: 0,          // Kiesel – Währung für den Wiesen-Laden
      inv: {},             // gekaufte Gadgets: { id: Anzahl } – gehören der Person, nicht der Karte
      world: { active: m.id, maps: [m] },  // Karten (später archivierbar), eine ist aktiv
      daily: { last: null, days: 0, chests: 0 }, // Tagesgeschenk: gesammelte Tage bis zur Truhe (keine Serie nötig)
      vouchers: 0,         // Wunsch-Gutscheine aus der Schatztruhe
      brave: 0,            // geschaffte „emotional anstrengende“ Aufgaben
      settings: { appName: APP_NAME, theme: THEMES[0].id, calm: false, size: 'm', perBaby: 3, collapsed: {}, showDone: {}, showMore: {}, showWait: {}, impOpen: false, planOpen: true, tipClosed: false, introSeen: false },
    };
  }
  // Schrittweise Umstellung alter Speicherstände/Backups auf das aktuelle Format
  const MIGRATIONS = {
    // 1 → 2: Wiese als „Karte“ mit Gebiets-IDs statt Positionsnummern
    2: s => {
      const ids = Wd.REGIONS.map(r => r.id);
      const m = newMap();
      if (typeof s.regions === 'number') m.unlocked = ids.slice(0, Math.max(4, s.regions));
      Object.entries(s.slots || {}).forEach(([k, g]) => {
        const old = /^r(\d+)([bfs]\d)$/.exec(k);
        m.slots[old && ids[+old[1]] ? `${ids[+old[1]]}:${old[2]}` : k] = g;
      });
      m.finds = (s.finds || []).map(f => f.region ? f : { ...f, region: ids[Math.floor((f.x || 0) / Wd.RW)] || ids[0], x: (f.x || 0) % Wd.RW });
      if (Array.isArray(s.owned)) s.inv = Object.fromEntries(s.owned.map(id => [id, 1]));
      delete s.regions; delete s.slots; delete s.finds; delete s.owned;
      s.world = s.world || { active: m.id, maps: [m] };
      return s;
    },
  };
  function migrate(s) {
    for (let v = (s.schema || 1) + 1; v <= SCHEMA; v++) if (MIGRATIONS[v]) s = MIGRATIONS[v](s);
    s.schema = Math.max(s.schema || 1, SCHEMA);
    const d = defaultState();
    const world = s.world && Array.isArray(s.world.maps) && s.world.maps.length ? s.world : d.world;
    world.maps = world.maps.map(m => ({ ...newMap(), ...m, slots: m.slots || {}, finds: m.finds || [], animalSpots: m.animalSpots || {}, landOff: Array.isArray(m.landOff) ? m.landOff : [], unlocked: m.unlocked?.length ? m.unlocked : [...Wd.START_REGIONS] }));
    if (!world.maps.some(m => m.id === world.active)) world.active = world.maps[0].id;
    return {
      ...d, ...s, world,
      settings: (st => ({ ...st, appName: !st.appName || st.appName === 'Plan' ? APP_NAME : st.appName, theme: THEMES.some(t => t.id === st.theme) ? st.theme : THEMES[0].id }))({ ...d.settings, ...(s.settings || {}) }),
      progress: s.progress || {},
      animals: (s.animals || d.animals).map(a => a.kind === 'kuh' ? { ...a, kind: 'hochland', look: { ...a.look, fur: 0 } } : a),
      checks: s.checks ?? (s.tasks || []).reduce((n, t) => n + (t.rewarded ? 1 : 0) + (t.subtasks || []).filter(x => x.rewarded).length, 0),
      pebbles: s.pebbles ?? s.checks ?? 0,
      inv: s.inv || {},
      tasks: (s.tasks || []).map(t => ({ subtasks: [], note: '', ...t })),
      templates: (Array.isArray(s.templates) ? s.templates : []).map(p => ({ ...p, subtasks: Array.isArray(p.subtasks) ? p.subtasks : [] })),
      categories: (s.categories && s.categories.length ? s.categories : d.categories)
        .map(c => c.color === '#0b6fb8' ? { ...c, color: '#084a85' } : c) // altes Uni-Blau → dunkler
        .map(c => {
          if (ED.id) return c; // nur Tier-Edition: alte Standard-Tiere umstellen
          // Alte Standard-Tiere auf die neue Reihenfolge umstellen – nur wenn nie selbst geändert
          const OLD = { therapie: 'hase', umzug: 'hund', sonstiges: 'katze', vorlesung: 'pferd' };
          const NEW = { therapie: 'steinbock', umzug: 'hochland', sonstiges: 'hund', vorlesung: 'hase' };
          if (OLD[c.id] && (c.animal === OLD[c.id] || c.animal === 'kuh')) return { ...c, animal: NEW[c.id] };
          return c; // unbekannte Tiere bleiben gespeichert, angezeigt wird ersatzweise der Pinguin
        }),
    };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) return migrate(s);
    } catch (e) { /* frischer Start */ }
    return defaultState();
  }
  // Repariert Zählerstände (z. B. nach manuell bearbeiteten Backups): nie negativ, nie NaN
  function sanitizeRewards(s) {
    const n = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
    Object.keys(s.progress || {}).forEach(k => { s.progress[k] = n(s.progress[k]); });
    s.pebbles = n(s.pebbles); s.checks = n(s.checks); s.vouchers = n(s.vouchers); s.brave = n(s.brave);
    s.tasks.forEach(t => {
      if (t.done && !t.rewarded && t.doneAt == null) t.rewarded = true;          // alte Daten: erledigt = schon belohnt
      (t.subtasks || []).forEach(x => { if (x.done && x.rewarded == null) x.rewarded = true; });
    });
    return s;
  }
  let state = sanitizeRewards(load());
  function save() {
    settleAnimals();
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Speichern hat nicht geklappt 😕'); }
  }

  const ui = { view: 'heute', sheet: null, overlay: null, focus: null, timer: null, addDraft: '', addCat: null, addImp: false, addToday: false, confirm: null, refocus: null,
    edit: false, placing: null, worldX: 0, shopGroup: 'land' };

  const catById = id => state.categories.find(c => c.id === id);
  const taskById = id => state.tasks.find(t => t.id === id);
  const kindOf = cat => A.KINDS[cat?.animal] || A.KINDS.pinguin;
  const latestOfKind = kind => [...state.animals].reverse().find(a => a.kind === kind);
  const mini = (kind, look) => A.draw(kind, look || { fur: 0, acc: 'keins' });

  // ---------- Wiese: Inventar ----------
  const curMap = () => state.world.maps.find(m => m.id === state.world.active) || state.world.maps[0];

  // Ein Gebäude wird weggeräumt oder ersetzt: seine Bewohner ziehen aus (auf einen freien Platz oder ins Tierhaus)
  function moveOutOf(slotId) {
    const m = curMap(), out = [];
    Object.entries(m.homes || {}).forEach(([id, h]) => { if (h && String(h.w).startsWith(`s:${slotId}:`)) { delete m.homes[id]; out.push(id); } });
    return out;
  }
  function movedOutToast(ids) {
    if (!ids.length) return;
    const names = ids.map(id => state.animals.find(a => a.id === id)?.name).filter(Boolean), many = names.length > 1;
    const home = ids.filter(id => !whereIs(id)).length;
    toast(`${names.join(', ')} ${many ? 'sind' : 'ist'} ausgezogen 🏡 ${home ? `${home} ${home > 1 ? 'kuscheln' : 'kuschelt'} jetzt im ${TX.home}, der Rest steht auf der ${TX.meadow}.` : `und ${many ? 'stehen' : 'steht'} wieder auf der ${TX.meadow}.`}`);
  }
  /* ---------- Wohnen: Wiese, Schlösser & Türme, Tierhaus ----------
     Jedes Wesen ist immer in state.animals gespeichert – egal wo es gerade wohnt. Es geht also nie eines verloren.
     - Wiese: map.animalSpots (Tier-ID → Platz-ID)
     - Gebäude: map.homes (Tier-ID → { w: Platz-ID "<Gebäude-ID>:<n>", at: Einzugszeit }), Fahnenfarbe in map.flags (Gebäude-ID → Farbe).
       Ein Gebäude hat 3 Plätze pro Fenster; aus den Fenstern schauen täglich wechselnd ein paar Bewohner.
     - sonst „kuschelt es im Tierhaus“ (unsichtbar), bis es einen Platz auf der Wiese oder in einem Gebäude bekommt.
     settleAnimals() hält bei jedem Speichern fest, wer wo auf der Wiese steht. So schiebt ein neues Tier nie ein altes
     von seinem Platz. Mit auto = true ziehen Wesen ohne Platz in freie Gebäude-Plätze (nur bei der Umstellung auf weniger Plätze). */
  function settleAnimals(auto = false) {
    const m = curMap();
    if (!m) return { moved: [], hidden: [] };
    m.animalSpots ||= {}; m.homes ||= {};
    const placed = Wd.placeAnimals(m, state.animals);
    placed.forEach(p => { m.animalSpots[p.id] = p.spot; });
    const inHome = new Set(Wd.housedAnimals(m, state.animals).map(h => h.id)), onSpot = new Set(placed.map(p => p.id));
    const homeless = state.animals.filter(a => !onSpot.has(a.id) && !inHome.has(a.id));
    const moved = [];
    if (auto && homeless.length) {
      const away = m.away || {};
      // reihum verteilen: erst Platz 0 in jedem Haus, dann Platz 1 …
      const seatN = w => +w.id.split(':').pop(), free = Wd.freeWindows(m, state.animals).sort((p, q) => seatN(p) - seatN(q)), now = Date.now();
      // wer seinen alten Platz verloren hat, zieht möglichst in ein Haus im selben Gebiet
      [...homeless].filter(a => !away[a.id]).reverse().forEach((a, i) => {
        const reg = String(m.animalSpots[a.id] || '').split(':')[0], k = Math.max(0, free.findIndex(w => w.reg === reg)), w = free[k];
        if (w) { free.splice(k, 1); m.homes[a.id] = { w: w.id, at: now + i }; delete m.animalSpots[a.id]; moved.push({ a, w }); }
      });
    }
    const movedIds = new Set(moved.map(x => x.a.id));
    // Wer im Tierhaus/Feenhaus ist, bleibt dort, bis man es selbst umzieht – sonst würde ein frei gewordener Platz
    // sofort von einem anderen Wesen aus dem Haus besetzt. (Neu geschlüpfte bekommen weiter automatisch einen freien Platz.)
    const now2 = Date.now();
    homeless.forEach(a => { if (!movedIds.has(a.id) && !m.away?.[a.id]) (m.away ||= {})[a.id] = now2; });
    return { moved, hidden: homeless.filter(a => !movedIds.has(a.id)) };
  }
  // Wo wohnt ein Wesen? { type: 'spot', spot, reg } | { type: 'home', win } | null (= Tierhaus)
  function whereIs(id) {
    const m = curMap();
    const h = Wd.housedAnimals(m, state.animals).find(x => x.id === id);
    if (h) return { type: 'home', win: h.win };
    const p = Wd.placeAnimals(m, state.animals).find(x => x.id === id);
    return p ? { type: 'spot', ...p } : null;
  }
  const inTierhaus = () => { const m = curMap(), on = new Set([...Wd.placeAnimals(m, state.animals).map(p => p.id), ...Wd.housedAnimals(m, state.animals).map(h => h.id)]); return state.animals.filter(a => !on.has(a.id)); };
  // Fahnenfarbe: selbst gewählt, sonst die Farbe der Kategorie des Wesens, das zuerst eingezogen ist
  const catColorOf = a => (state.categories.find(c => c.name === a?.catName) || state.categories.find(c => c.animal === a?.kind) || {}).color || COLORS[0];
  const flagOf = (b, firstId) => curMap().flags?.[b] || catColorOf(state.animals.find(a => a.id === firstId));
  // erstes Gadget mit Fenstern → seine Laden-Abteilung (für „Gebäude im Laden holen“)
  const homeShopGroup = () => (Wd.GADGETS.find(g => g.home && g.price) || {}).group;
  const ownsLand = id => Wd.byId[id]?.group === 'land' && state.inv[id] > 0;
  const landHidden = id => (curMap().landOff || []).includes(id);
  // gekaufte Landschaft, die auf der aktiven Karte zu sehen ist (ausgeblendete bleiben gekauft)
  const ownedLand = () => Object.keys(state.inv).filter(id => ownsLand(id) && !landHidden(id));
  // Gadgets auf allen Karten (auch archivierten) zählen als „verbaut“
  const placedCount = gid => state.world.maps.reduce((n, m) => n + Object.values(m.slots).filter(x => x === gid).length, 0);
  const available = gid => (state.inv[gid] || 0) - placedCount(gid);
  const openCount = () => curMap().unlocked.filter(id => Wd.regionById[id]).length;
  // offene Gebiete + gesperrte Nachbarn – genau wie auf der Karte
  const shownRegions = () => Wd.shownRegions(curMap().unlocked);
  // Bezahlen: mit Kieseln oder mit einem Wunsch-Gutschein
  function pay(price, voucher) {
    if (voucher) { if ((state.vouchers || 0) < 1) return false; state.vouchers--; return true; }
    if ((state.pebbles || 0) < price) return false;
    state.pebbles -= price; return true;
  }
  function doUnlock(voucher, id) {
    const m = curMap(), next = Wd.regionById[id] || Wd.nextRegion(m.unlocked);
    if (!next || !Wd.canUnlock(m.unlocked, next.id)) return;
    if (!pay(Wd.regionPrice(openCount()), voucher)) return;
    m.unlocked.push(next.id);
    save();
    if (ui.sheet) closeSheet();
    ui.view = 'tiere'; render();
    scrollWorldTo(next.id, true);
    toast(`Neues Gebiet entdeckt: ${next.name}! 🗺️`);
  }
  function purchase(voucher) {
    const arg = ui.sheet?.arg;
    if (!arg) return;
    if (arg.kind === 'region') { doUnlock(voucher, arg.id); return; }
    const g = Wd.byId[arg.id];
    if (!g || g.premium) return;
    if (g.group === 'land' && state.inv[g.id]) return;
    if (!pay(g.price, voucher)) return;
    state.inv[g.id] = (state.inv[g.id] || 0) + 1;
    save();
    if (g.group === 'land') { closeSheet(); toast(`${g.name} ist jetzt auf deiner Karte! 🏞️`); return; }
    startPlacing(g.id);
    toast(`${g.name} ${voucher ? 'mit Gutschein geholt' : 'gekauft'}! Tippe auf einen ${g.sky ? '✨ Himmelsplatz' : 'freien Platz'}.`);
  }

  // ---------- Einführung (beim ersten Öffnen; im Karo-Heft-Stil) ----------
  const miniRow = (title, cls, sub) => `<div class="task ${cls}" style="--cat:#084a85">
    <span class="check" aria-hidden="true">${CHECK}</span>
    <span class="task-main"><span class="task-title"><span class="hl">${title}</span></span>${sub || ''}</span></div>`;
  // Hintergrundbild füllt den ganzen Rahmen (wird bei Bedarf beschnitten statt schmaler zu werden)
  // (unten verankert: beschnitten wird nur der Himmel, nie der Boden)
  const coverSvg = svg => svg.replace('<svg ', '<svg preserveAspectRatio="xMidYMax slice" ');
  const introAnimal = (kind, acc, color, fur = 0) => A.draw(kind, { fur, acc, color, stone: 3 });
  /* Alle Maße sind Vielfache eines Kästchens (26 px), damit Schrift und Bilder genau auf dem Karo liegen. */
  /* Willkommens-Animation (für jede Edition nutzbar): Ei wackelt → Held schlüpft → Gruß (4 s) → die Familie hüpft nach und nach dazu.
     Die Wesen stecken IN der Landschafts-Grafik (gleiche Koordinaten) → sie stehen immer auf dem Boden.
     cfg: { region, owned, hero:[art, zubehör, farbe], eggColor, back:[[art, zubehör, farbe, x]…], front:[…], hello, hearts:[…] } */
  function welcomeScene(cfg) {
    const X = Wd.regionById[cfg.region].i * Wd.RW;
    const place = (svg, x, footY, size) => svg.replace('<svg', `<svg x="${X + x - size / 2}" y="${footY - size}" width="${size}" height="${size}"`);
    let d = 2.7;
    const pop = ([k, a, c, x], footY, size) => `<g class="wl-pop" style="animation-delay:${(d += .28).toFixed(2)}s">${place(introAnimal(k, a, c), x, footY, size)}</g>`;
    const hx = X + 180, hFoot = 257, hs = 66, hearts = cfg.hearts || ['💛', '✨', '💛'];
    const scene = `${cfg.back.map(b => pop(b, 208, 50)).join('')}${cfg.front.map(f => pop(f, 257, 60)).join('')}
      <g class="wl-egg">${place(A.egg(cfg.eggColor), 180, hFoot, hs)}</g>
      <g class="wl-born">${place(introAnimal(...cfg.hero), 180, hFoot, hs)}</g>
      <g class="wl-bubble"><rect x="${hx - 34}" y="${hFoot - hs - 26}" width="68" height="20" rx="10" fill="#fff"/>
        <path d="M${hx - 5} ${hFoot - hs - 6} l5 6 l5 -6 Z" fill="#fff"/>
        <text x="${hx}" y="${hFoot - hs - 12}" font-size="11" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#14233a">${cfg.hello || TX.hello}</text></g>
      <g class="wl-heart"><text x="${X + 60}" y="112" font-size="18">${hearts[0]}</text><text x="${X + 172}" y="100" font-size="18">${hearts[1]}</text><text x="${X + 290}" y="112" font-size="18">${hearts[2]}</text></g>`;
    const bg = Wd.regionPreview(cfg.region, cfg.owned || []).replace('<svg ', '<svg preserveAspectRatio="xMidYMax slice" ');
    return `<div class="intro-art map welcome">${bg.replace(/<\/svg>\s*$/, scene + '</svg>')}</div>`;
  }
  // Eine Edition kann ihre eigene Einführung liefern (ED.intro bekommt die Bausteine)
  const INTRO = ED.intro ? ED.intro({ A, Wd, TX, miniRow, introAnimal, coverSvg, welcomeScene, ICON_CHEST: () => ICON_CHEST }) : [
    { title: 'Willkommen bei AnimalFarming ToDoList!', art: () => welcomeScene({
        region: 'blumenwiese', owned: ['blumenmeer'], hero: ['pinguin', 'muetze', '#2e9e44'], eggColor: '#2e9e44',
        back: [['hochland', 'glocke', '#1d3f9e', 62], ['otter', 'schal', '#1e88e5', 132], ['eisbaer', 'schal', '#2e9e44', 228], ['fuchs', 'haekelblume', '#f2b01e', 298]],
        front: [['hase', 'schleife', '#1e88e5', 38], ['tiger', 'muetze', '#e8701a', 106], ['ente', 'keins', '', 254], ['steinbock', 'halstuch', '#00a5a0', 322]],
      }),
      points: ['Hier wird aus jedem Haken ein Stück <mark>Tierfamilie</mark>.', 'Keine langweilige To-do-Liste: Babytiere, eine eigene Welt, Schatztruhen und noch viel mehr.', 'Produktiv sein und dabei Spaß haben. <b>Die Tiere warten schon auf dich!</b> 🐾'] },
    { title: 'Bau dir deine eigene Welt.', art: () => `<div class="intro-art map">${coverSvg(Wd.regionPreview('gletscher', ['gletschersee', 'nordlicht', 'milchstrasse']))}
        <div class="map-crew">${introAnimal('pinguin', 'schal', '#e8701a')}${introAnimal('otter', 'keins', '')}${introAnimal('hase', 'muetze', '#00a5a0')}</div></div>`,
      points: ['Jeder Haken bringt dir <mark>1 🪨 Kiesel</mark>.', 'Damit holst du dir Bäume, Brunnen, Sternbilder und schaltest neue Gebiete frei: vom Schwarzwald bis zum Gletscher.', 'Deine Babytiere ziehen dort ein, und <b>du bestimmst</b>, wer wo wohnt.'] },
    { title: 'Loslegen in 60 Sekunden.', art: () => `<div class="intro-art list starter">
        <div class="mini-cat"><span>${introAnimal('pinguin', 'keins', '')}</span><b>Uni</b><small>2 offen</small></div>
        ${miniRow('Hausarbeit gliedern', 'is-imp')}${miniRow('Literatur suchen', '')}
        <div class="mini-add">+ Aufgabe hinzufügen</div></div>`,
      points: ['<b>1.</b> Unter <b>Listen</b> legst du Kategorien an, zum Beispiel <mark>Uni</mark> oder <mark>Umzug</mark>. Jede bekommt eine Farbe und ein Tier.', '<b>2.</b> Unter <b>＋ Aufgaben eintragen</b> wird jede Zeile eine Aufgabe.', '<b>3.</b> Kreis antippen = erledigt. 💛 heißt wichtig, ✂️ teilt eine Aufgabe in kleine Schritte.'] },
    { title: 'Jeden Tag eine Überraschung.', art: () => `<div class="intro-art gifts">
        <div class="gift-strip">${[2, 2, 3, 3, 4, 4].map((n, i) => `<span class="${i < 3 ? 'done' : ''}">${TX.curIcon}<b>+${n}</b></span>`).join('')}<span class="chest-cell">${ICON_CHEST}</span></div>
        <div class="gift-chest">${Wd.chest(true)}</div></div>`,
      points: ['Jeden Tag gibt es <mark>Kiesel geschenkt</mark>, einfach fürs Vorbeischauen.', 'Am 7. Tag öffnest du eine <b>Schatztruhe</b>: Wunsch-Gutschein oder goldenes Sternbild.', 'Pause gemacht? Kein Problem, <b>nichts verfällt</b>.'] },
    { title: 'Dein erstes Ei wartet!', art: () => `<div class="intro-art loop">
        <div class="loop-tile"><span>📝</span><b>Eintragen</b></div><div class="loop-arrow">→</div>
        <div class="loop-tile"><span>✓</span><b>Abhaken</b></div>
        <div class="loop-arrow">↑</div><div></div><div class="loop-arrow">↓</div>
        <div class="loop-tile"><span class="loop-svg">${Wd.preview('springbrunnen')}</span><b>Wiese wächst</b></div><div class="loop-arrow">←</div>
        <div class="loop-tile egg"><span class="loop-svg wobble">${A.egg('#00a5a0')}</span><b>Tier schlüpft</b></div></div>`,
      points: ['Trag gleich deine <mark>erste Aufgabe</mark> ein, gern auch eine ganz kleine.', 'Drei Haken, und dein erstes Babytier ist da. 🐾', 'Farben, Schriftgröße und Ruhemodus findest du unter <b>Einstellen</b>.'] },
  ];
  function showIntro(page = 0) {
    ui.introPage = Math.max(0, Math.min(INTRO.length - 1, page));
    const p = INTRO[ui.introPage], last = ui.introPage === INTRO.length - 1, el = $('#intro');
    el.hidden = false;
    el.innerHTML = `<div class="intro-wrap">
      <div class="intro-top"><span class="muted">${ui.introPage + 1} von ${INTRO.length}</span>
        ${last ? '' : '<button class="link" data-action="intro-done">Überspringen</button>'}</div>
      <article class="intro-page" aria-live="polite">
        <div class="intro-head"><h1>${p.title}</h1><div class="checker"></div></div>
        ${p.art()}
        <ul class="intro-points">${p.points.map(x => `<li>${x}</li>`).join('')}</ul>
      </article>
      <div class="intro-dots" aria-hidden="true">${INTRO.map((_, i) => `<span class="${i === ui.introPage ? 'on' : ''}"></span>`).join('')}</div>
      <div class="intro-nav">
        ${ui.introPage ? '<button class="big-btn" data-action="intro-prev">← Zurück</button>' : '<span></span>'}
        <button class="big-btn primary" data-action="${last ? 'intro-done' : 'intro-next'}">${last ? 'Los geht\'s! 🐾' : 'Weiter →'}</button>
      </div></div>`;
  }
  function closeIntro() {
    state.settings.introSeen = true; state.settings.newsSeen = NEWS_LATEST; save();
    const el = $('#intro'); el.hidden = true; el.innerHTML = '';
    render();
    setTimeout(() => { if (pendingHatches().length) showNextHatch(); else checkDaily(); }, 250);
  }
  // Wischen in der Einführung
  let introX = null;
  document.addEventListener('touchstart', ev => { if (ev.target.closest('#intro')) introX = ev.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', ev => {
    if (introX == null || $('#intro').hidden) return;
    const dx = ev.changedTouches[0].clientX - introX; introX = null;
    if (Math.abs(dx) > 60) showIntro(ui.introPage + (dx < 0 ? 1 : -1));
  });

  // ---------- Neuigkeiten nach einem Update ----------
  /* Nach jedem Update einmal zeigen, was neu ist (kleine Folien mit Animationen). settings.newsSeen = höchste gesehene Nummer.
     Neues Update: unten einen Eintrag mit der nächsten Nummer anhängen (ver: Versionsnummern beider Editionen). Im Debug-Bereich
     lassen sich alle Einträge nochmal abspielen. Wer die App ganz neu hat, sieht stattdessen die Einführung. */
  const myCritters = n => {
    const list = state.animals.slice(-n);
    const kinds = Object.keys(A.KINDS);
    while (list.length < n) list.push({ kind: kinds[list.length % kinds.length], look: { fur: 0, acc: 'keins' } });
    return list;
  };
  const NEWS = [
    { n: 1, ver: { tiere: 21, feen: 23 }, slides: () => {
      const feen = EDITION_ID === 'feen', notice = ui.newsNotice;
      const homeG = feen ? 'tuermchen' : 'chalet', [c1, c2, c3] = myCritters(3);
      const furKind = c1.kind, furs = (A.KINDS[furKind]?.furs || []).slice(-4);
      return [
        { title: `Mehr Platz auf der ${TX.meadow} 🌿`, art: () => `<div class="news-art meadow-art"><div class="news-hill"></div>${[c1, c2, c3].map((a, i) => `<span class="news-hop" style="--d:${i * .25}s">${A.draw(a.kind, a.look)}</span>`).join('')}</div>`,
          text: `Jedes Gebiet hat jetzt <b>8 Plätze</b> (mit Wasser 6). So wird es übersichtlicher.<br><b>Niemand ist verloren gegangen!</b> Wer seinen Platz verloren hat, wohnt jetzt woanders auf der ${TX.meadow}, in einem Haus oder im ${TX.home}.${notice ? ` <small>(${notice.moved.length} sind in Häuser gezogen, ${notice.hidden.length} kuscheln im ${TX.home}.)</small>` : ''}<br>Unter <b>„Deine ${TX.babies}“</b> steht jetzt bei jedem, wo es wohnt – und du kannst filtern: <b>auf der Karte</b>, <b>im Haus</b> oder <b>im ${TX.home}</b> (nicht auf der Karte).` },
        { title: 'Wohnen im Haus 🏰', art: () => `<div class="news-art house-art"><div class="news-house">${Wd.preview(homeG)}</div><span class="news-peek">${A.draw(c2.kind, c2.look)}</span></div>`,
          text: `In ${TX.homesDat} können jetzt ${TX.creatures} wohnen, <b>3 pro Fenster</b>. Ein paar schauen raus, jeden Tag andere.<br>Tippe ein <b>Köpfchen im Fenster</b> an: Dann siehst du alle, die im Haus wohnen.` },
        { title: 'So ziehst du um 📍', art: () => `<div class="news-art steps-art"><span class="news-step" style="--d:0s">${A.draw(c3.kind, c3.look)}<b>antippen</b></span><span class="news-arrow">→</span><span class="news-step" style="--d:1s"><i>📍</i><b>Umziehen</b></span><span class="news-arrow">→</span><span class="news-step" style="--d:2s"><i>🏠</i><b>3 frei</b></span></div>`,
          text: `Tippe unter „Deine ${TX.babies}“ ein ${TX.creature} an und wähle <b>📍 Umziehen</b>. Dann tippst du einen ${TX.spotIcon}-Platz auf der ${TX.meadow} oder ein <b>🏠 mit freien Plätzen</b> an.` },
        { title: 'Eine Fahne in deiner Farbe 🚩', art: () => `<div class="news-art flag-art"><svg viewBox="0 0 120 100" aria-hidden="true"><path d="M30 96 V14" stroke="#6a5444" stroke-width="3.4" stroke-linecap="round"/><circle cx="30" cy="12" r="5" fill="#f4c24f" stroke="#c48f22" stroke-width="1.4"/><g class="news-flag"><path d="M31 18 C50 12 68 26 96 18 L84 36 L96 54 C68 62 50 48 31 54 Z"/><text x="56" y="42" font-size="18" text-anchor="middle" fill="#fff">${feen ? '✦' : '🐾'}</text></g></svg></div>`,
          text: 'Auf jedem bewohnten Haus weht eine Fahne. Die Farbe kannst du im Haus selbst aussuchen. Sonst nimmt sie die Farbe der Kategorie von dem, der zuerst eingezogen ist.' },
        feen
          ? { title: 'Echte Rosen 🌹', art: () => `<div class="news-art shop-art"><span class="news-pop" style="--d:0s">${Wd.preview('rosenbusch')}</span><span class="news-pop" style="--d:.3s">${Wd.preview('rosenbogen')}</span></div>`,
              text: 'Statt Punkten blühen jetzt richtige kleine Rosen: im Rosengarten, an der Dornröschenhecke, am Rosenschloss und bei allen Rosen im Laden.<br>Neue Häuser im Laden: Pilzhaus, Feen-Baumhaus, Mühlen und mehr.' }
          : { title: 'Neu im Laden 🏔️', art: () => `<div class="news-art shop-art"><span class="news-pop" style="--d:0s">${Wd.preview('chalet')}</span><span class="news-pop" style="--d:.3s">${Wd.preview('alphuette')}</span></div>`,
              text: 'Unter <b>Berge</b>: ein <b>Schweizer Chalet</b> und eine gemütliche <b>Alphütte</b>, in beiden können Tiere wohnen.<br>Die Gletscher sehen jetzt viel natürlicher aus.' },
        { title: 'Neue Farben & mehr ✨', art: () => `<div class="news-art fur-art">${furs.map((_, i) => `<span class="news-fur" style="--i:${i};--n:${furs.length}">${A.draw(furKind, { ...c1.look, fur: (A.KINDS[furKind].furs.length - furs.length) + i })}</span>`).join('')}</div>`,
          text: `<b>${feen ? 34 : 30} neue Fellfarben</b>, die alten sind alle noch da.<br>Hübschere Fenster und Fahnen. Im Vollbild zeigt eine kleine Sprechblase, wen du angetippt hast.` },
      ];
    } },
    { n: 2, ver: { tiere: 22, feen: 24 }, slides: () => {
      const [c1, c2, c3] = myCritters(3);
      return [
        { title: `${TX.creatures} umziehen 🔀`, art: () => `<div class="news-art steps-art"><span class="news-step" style="--d:0s"><i>🔀</i><b>Umziehen</b></span><span class="news-arrow">→</span><span class="news-step" style="--d:1s">${A.draw(c1.kind, c1.look)}<b>antippen</b></span><span class="news-arrow">→</span><span class="news-step" style="--d:2s"><i>📍</i><b>neuer Platz</b></span></div>`,
          text: `Neben <b>✏️ Gestalten</b> gibt es jetzt den Knopf <b>🔀 ${TX.creatures} umziehen</b>. Tippe ein ${TX.creature} auf der Karte an und wähle: <b>woanders hinsetzen</b> oder <b>ins ${TX.home}</b>.<br>Der Modus bleibt an, bis du „Fertig“ tippst. So kannst du ganz schnell alles neu ordnen.` },
        { title: 'Platz besetzt? Tauschen! 🔄', art: () => `<div class="news-art swap-news"><div class="news-hill"></div><span class="news-swap a">${A.draw(c2.kind, c2.look)}</span><span class="news-swap b">${A.draw(c3.kind, c3.look)}</span></div>`,
          text: `Sitzt auf dem neuen Platz schon jemand, fragt die App: <b>Platz tauschen</b> oder das andere ${TX.creature} <b>ins ${TX.home} setzen</b>.` },
        { title: `Ab ins ${TX.home} 🏡`, art: () => `<div class="news-art house-art"><span class="news-home-ico">🏡</span><span class="news-into">${A.draw(c1.kind, c1.look)}</span></div>`,
          text: `Im ${TX.home} sind ${TX.creatures}, die gerade nicht auf der Karte stehen. Sie warten dort, bis du sie wieder umziehst.<br>Unter „Deine ${TX.babies}“ zeigt der Filter <b>🏡 Im ${TX.home}</b>, wer dort ist.` },
      ];
    } },
  ];
  const NEWS_LATEST = NEWS[NEWS.length - 1].n;
  const newsPending = () => state.settings.introSeen && (state.settings.newsSeen || 0) < NEWS_LATEST;
  function showNews(from, page = 0, replay = false) {
    const list = NEWS.filter(x => x.n > from);
    if (!list.length) return false;
    const slides = list.flatMap(x => x.slides().map(sl => ({ ...sl, ver: x.ver[EDITION_ID] })));
    ui.news = { from, page: Math.max(0, Math.min(slides.length - 1, page)), replay, slides };
    let el = $('#news');
    if (!el) { el = document.createElement('div'); el.id = 'news'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Neuigkeiten'); document.body.append(el); }
    el.hidden = false;
    const p = slides[ui.news.page], last = ui.news.page === slides.length - 1;
    el.innerHTML = `<div class="news-sparkles" aria-hidden="true">${'✨💛⭐✨💛✨'.match(/./gu).map((c, i) => `<span style="--x:${8 + i * 16}%;--d:${(i * .7).toFixed(1)}s">${c}</span>`).join('')}</div>
      <div class="news-card">
        <div class="news-top"><b>✨ Neu in Version ${p.ver}</b><span class="muted">${ui.news.page + 1} von ${slides.length}</span></div>
        <div class="news-slide" aria-live="polite">${p.art()}<h2>${p.title}</h2><p>${p.text}</p></div>
        <div class="intro-dots" aria-hidden="true">${slides.map((_, i) => `<span class="${i === ui.news.page ? 'on' : ''}"></span>`).join('')}</div>
        <div class="intro-nav">
          ${ui.news.page ? '<button class="big-btn" data-action="news-prev">← Zurück</button>' : '<button class="big-btn" data-action="news-done">Überspringen</button>'}
          <button class="big-btn primary" data-action="${last ? 'news-done' : 'news-next'}">${last ? `Los geht's! ${TX.paw}` : 'Weiter →'}</button>
        </div>
      </div>`;
    return true;
  }
  function closeNews() {
    const replay = ui.news?.replay;
    ui.news = null; ui.newsNotice = null;
    const el = $('#news'); if (el) { el.hidden = true; el.innerHTML = ''; }
    if (replay) return;
    state.settings.newsSeen = NEWS_LATEST; save();
    render();
    setTimeout(() => { if (pendingHatches().length) showNextHatch(); else checkDaily(); }, 250);
  }
  let newsX = null;
  document.addEventListener('touchstart', ev => { if (ev.target.closest('#news')) newsX = ev.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', ev => {
    if (newsX == null || !ui.news) return;
    const dx = ev.changedTouches[0].clientX - newsX; newsX = null;
    if (Math.abs(dx) > 60) showNews(ui.news.from, ui.news.page + (dx < 0 ? 1 : -1), ui.news.replay);
  });

  // ---------- Tagesgeschenk & Schatztruhe ----------
  // Ein „Geschenk-Tag“ beginnt um 6 Uhr – nach Mitternacht zählt noch der alte Tag.
  const GIFT_AMOUNTS = [2, 2, 3, 3, 4, 4];             // Tag 1–6, Tag 7 = Truhe
  // Eigene kleine Symbole statt Emojis (die sind auf dem iPhone rot/rosa)
  const ICON_CHEST = `<svg class="ico" viewBox="-44 -40 88 68" aria-hidden="true"><rect x="-40" y="-12" width="80" height="36" rx="5" fill="#a0694a"/><rect x="-40" y="-12" width="8" height="36" fill="#f2b01e"/><rect x="32" y="-12" width="8" height="36" fill="#f2b01e"/><path d="M-42 -12 Q0 -44 42 -12 Z" fill="#8a5236"/><path d="M-42 -12 Q0 -44 42 -12" stroke="#f2b01e" stroke-width="5" fill="none"/><rect x="-7" y="-18" width="14" height="16" rx="3" fill="#f2b01e"/></svg>`;
  const ICON_TICKET = `<svg class="ico" viewBox="0 0 40 26" aria-hidden="true"><path d="M3 3 H37 V9 a4 4 0 0 0 0 8 V23 H3 V17 a4 4 0 0 0 0 -8 Z" fill="#f2b01e"/><path d="M27 4 V22" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.4 2"/><path d="M10 13 l2.4 -5 l2.4 5 l-2.4 5 Z" fill="#fff"/></svg>`;
  const giftDay = () => dayKey(Date.now() - 6 * 3600e3);
  function checkDaily() {
    if (state.daily.last === giftDay()) return;
    if (!$('#intro').hidden || !state.settings.introSeen || ui.news) return;
    if (!$('#hatch').hidden || pendingHatches().length || !$('#gift').hidden) return;
    showGift();
  }
  function showGift(opened) {
    const d = state.daily, n = d.days % 7, isChest = n === 6, el = $('#gift');
    el.hidden = false;
    if (opened) {
      const free = Wd.GADGETS.filter(g => g.premium && !state.inv[g.id]);
      if (!ui.giftPrem || !free.some(g => g.id === ui.giftPrem)) ui.giftPrem = free.length ? pick(free).id : null;
      const prem = ui.giftPrem && Wd.byId[ui.giftPrem];
      el.innerHTML = `<div class="ov-inner gift">
        <div class="chest-box open">${Wd.chest(true)}</div>
        <h2 class="center">Die Schatztruhe ist offen! ✨</h2>
        <p class="center muted">Such dir aus, was du möchtest:</p>
        <button class="gift-choice" data-action="gift-pick" data-k="voucher">
          <span class="gc-icon">${ICON_TICKET}</span><span><b>Wunsch-Gutschein</b><small>Ein Teil oder ein neues Gebiet aus dem Laden – gratis, egal wie teuer.</small></span></button>
        ${prem ? `<button class="gift-choice" data-action="gift-pick" data-k="premium">
          <span class="gc-sky">${Wd.preview(prem.id)}</span><span><b>${esc(prem.name)}</b><small>Exklusiv – gibt es nur in der Schatztruhe. Für deinen Himmel.</small></span></button>` : ''}
      </div>`;
      return;
    }
    const cells = [...Array(7)].map((_, i) => `<div class="gift-cell ${i < n ? 'done' : ''} ${i === n ? 'today' : ''}">
      <span>${i === 6 ? ICON_CHEST : TX.curIcon}</span><b>${i === 6 ? 'Truhe' : '+' + GIFT_AMOUNTS[i]}</b><small>Tag ${i + 1}</small></div>`).join('');
    el.innerHTML = `<div class="ov-inner gift">
      <h2 class="center">${isChest ? 'Heute gibt es die Schatztruhe! ✨' : 'Dein Tagesgeschenk 🎁'}</h2>
      <p class="center muted">Schön, dass du da bist. 💛</p>
      <div class="gift-row">${cells}</div>
      <div class="gift-big">${isChest ? `<div class="chest-box">${Wd.chest(false)}</div>` : `<span class="pebble-pop">${TX.curIcon} +${GIFT_AMOUNTS[n]}</span>`}</div>
      <p class="hint center">Komm an 7 Tagen vorbei – egal ob hintereinander oder mit Pausen. Dann öffnest du eine Schatztruhe.</p>
      <button class="big-btn primary" data-action="gift-claim">${isChest ? 'Schatztruhe öffnen' : 'Einsammeln'}</button>
    </div>`;
  }
  function closeGift() { const el = $('#gift'); el.hidden = true; el.innerHTML = ''; render(); }

  function startPlacing(gid) {
    ui.placing = gid; ui.edit = true;
    if (ui.sheet) { ui.sheet = null; $('#sheet-layer').hidden = true; }
    ui.view = 'tiere';
    render();
  }
  // Zu einem Gebiet scrollen (über die Kachel-Position, nicht über feste Pixel)
  // (SVG-Elemente haben kein offsetLeft – deshalb über getBoundingClientRect)
  // Alle Kacheln sind gleich breit → Position über den Index (klappt auch, wenn die Karte im Vollbild gedreht ist)
  const tileInfo = wrap => { const tiles = [...wrap.querySelectorAll('.w-region')]; return { tiles, tw: tiles.length ? wrap.querySelector('.world-row').scrollWidth / tiles.length : 0 }; };
  function scrollWorldTo(regionId, smooth) {
    const wrap = $('#world-wrap');
    if (!wrap) return;
    const { tiles, tw } = tileInfo(wrap), idx = tiles.findIndex(t => t.dataset.r === regionId);
    if (idx < 0 || !tw) return;
    const x = Math.max(0, idx * tw - (wrap.clientWidth - tw) / 2);
    wrap.scrollTo({ left: x, behavior: smooth && !state.settings.calm ? 'smooth' : 'auto' });
    ui.worldX = x;
    markRegionChip(regionId);
  }
  // Knopf des Gebiets hervorheben, das gerade in der Mitte der Karte ist
  function markRegionChip(id) {
    document.querySelectorAll('.rchip').forEach(b => b.classList.toggle('on', b.dataset.r === id));
    const on = document.querySelector('.rchip.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function regionInView() {
    const wrap = $('#world-wrap');
    if (!wrap) return null;
    const { tiles, tw } = tileInfo(wrap);
    if (!tw) return null;
    const idx = Math.min(tiles.length - 1, Math.floor((wrap.scrollLeft + wrap.clientWidth / 2) / tw));
    return tiles[idx]?.dataset.r || null;
  }

  /* ---------- Karte im Vollbild (Querformat) ----------
     Echtes Vollbild + Querformat, wo der Browser es kann (Android). Sonst (iPhone, App im Hochformat)
     wird die Karte selbst um 90° gedreht – dann einfach das Handy quer halten. */
  // Im Vollbild: kleine Sprechblase direkt über dem angetippten Tier statt der Meldung unten,
  // die sonst über der Karte liegt (bei gedrehter Karte sogar quer). Sitzt im SVG und dreht deshalb mit.
  function mapBubble(el, text) {
    const svg = el && el.ownerSVGElement, vb = svg && svg.viewBox.baseVal;
    if (!svg || !vb || !vb.width) return false;
    svg.querySelectorAll('.w-bubble').forEach(b => b.remove());
    const NS = 'http://www.w3.org/2000/svg', mk = (t, at) => { const e = document.createElementNS(NS, t); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    const b0 = el.getBBox(), m = el.transform?.baseVal?.consolidate?.()?.matrix;
    const bb = m ? { x: b0.x * m.a + m.e, y: b0.y * m.d + m.f, width: b0.width * m.a, height: b0.height * m.d } : b0;
    const g = mk('g', { class: 'w-bubble', 'pointer-events': 'none' });
    const box = mk('rect', { rx: 6, fill: '#2a2440', opacity: .92 }), tip = mk('path', { fill: '#2a2440', opacity: .92 });
    const t = mk('text', { 'font-size': 7, 'font-weight': 700, 'text-anchor': 'middle', fill: '#fff', 'font-family': 'inherit' });
    t.textContent = text; g.append(box, tip, t); svg.append(g);
    const w = Math.min(vb.width - 8, t.getComputedTextLength() + 11), h = 12.5, ax = bb.x + bb.width / 2;
    const cx = Math.max(vb.x + w / 2 + 4, Math.min(vb.x + vb.width - w / 2 - 4, ax));
    let top = bb.y - h - 5, below = false;
    if (top < vb.y + 4) { top = bb.y + bb.height + 5; below = true; }
    Object.entries({ x: cx - w / 2, y: top, width: w, height: h }).forEach(([k, v]) => box.setAttribute(k, v.toFixed(1)));
    t.setAttribute('x', cx.toFixed(1)); t.setAttribute('y', (top + h / 2 + 2.5).toFixed(1));
    tip.setAttribute('d', below ? `M${(ax - 4).toFixed(1)} ${top.toFixed(1)} L${ax.toFixed(1)} ${(top - 4).toFixed(1)} L${(ax + 4).toFixed(1)} ${top.toFixed(1)} Z`
      : `M${(ax - 4).toFixed(1)} ${(top + h).toFixed(1)} L${ax.toFixed(1)} ${(top + h + 4).toFixed(1)} L${(ax + 4).toFixed(1)} ${(top + h).toFixed(1)} Z`);
    clearTimeout(mapBubble.t1); clearTimeout(mapBubble.t2);
    mapBubble.t1 = setTimeout(() => g.classList.add('out'), 2600);
    mapBubble.t2 = setTimeout(() => g.remove(), 3000);
    return true;
  }
  const mapSay = (el, text) => { if (!(ui.full && mapBubble(el, text))) toast(text); };
  function fitFull() {
    const box = $('#world-box');
    if (!box) return;
    if (!ui.full) { box.removeAttribute('style'); box.classList.remove('rot'); return; }
    const vw = window.visualViewport?.width || innerWidth, vh = window.visualViewport?.height || innerHeight;
    const rot = vh > vw;
    box.classList.toggle('rot', rot);
    box.style.width = (rot ? vh : vw) + 'px';
    box.style.height = (rot ? vw : vh) + 'px';
    box.style.transform = rot ? `translateX(${vw}px) rotate(90deg)` : '';
    const frame = box.querySelector('.world-frame');
    box.style.setProperty('--fh', (frame ? frame.clientHeight : (rot ? vw : vh)) + 'px');
  }
  function setFull(on, quiet) {
    const id = regionInView();
    ui.full = !!on;
    const de = document.documentElement;
    if (on) {
      try {
        const p = de.requestFullscreen && de.requestFullscreen({ navigationUI: 'hide' });
        if (p && p.then) p.then(() => { ui.fsReal = true; return screen.orientation?.lock?.('landscape'); }).catch(() => {});
      } catch (e) { /* kein Vollbild möglich → gedrehte Karte */ }
    } else {
      ui.fsReal = false;
      try { screen.orientation?.unlock?.(); } catch (e) { /* egal */ }
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
    if (quiet) return;
    render();
    if (id) scrollWorldTo(id);
  }
  function refitFull() {
    if (!ui.full) return;
    const id = regionInView();
    fitFull();
    if (id) scrollWorldTo(id);
  }
  addEventListener('resize', refitFull);
  window.visualViewport?.addEventListener('resize', refitFull);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && ui.full && ui.fsReal) setFull(false); });

  /* ---------- Belohnungen ----------
     Absicherung (wichtig!):
     - Jede Aufgabe / jeder Mini-Schritt gibt nur beim ERSTEN Abhaken einen Punkt (Merker „rewarded“).
       Ent-abhaken nimmt nichts weg, erneutes Abhaken gibt nichts doppelt.
     - „Rückgängig“ stellt den alten Stand her, aber ein schon geschlüpftes Tier wird NIE entfernt.
     - Kaputte Zählerstände werden beim Laden repariert (sanitizeRewards). */
  function restore(snap) {
    const keep = state.animals.filter(a => !snap.animals.some(b => b.id === a.id));
    state = snap;
    if (keep.length) state.animals.push(...keep);
    save(); refresh();
  }
  function award(catId, kind = 'normal') {
    const cat = catById(catId);
    if (!cat) return null;
    const rw = REWARDS[kind] || REWARDS.normal;
    state.checks = (state.checks || 0) + 1;
    state.pebbles = (state.pebbles || 0) + rw.cur;
    if (kind === 'heavy') {
      state.brave = (state.brave || 0) + 1;
      ui.unlock = `${pick(rw.cheers)} +${rw.cur} ${TX.curIcon}`;
    }
    // Ab und zu ein Fundstück auf der Wiese
    if (Math.random() < .12) {
      const f = Wd.randomFind(curMap().unlocked);
      curMap().finds.push({ id: uid(), type: f.type, region: f.region, x: f.x, y: f.y });
      const msg = `Fundstück! ${f.name.charAt(0).toUpperCase() + f.name.slice(1)} liegt jetzt auf deiner ${TX.meadow} 🔍`;
      ui.unlock = ui.unlock ? `${ui.unlock} · ${msg}` : msg;
    }
    const per = state.settings.perBaby;
    state.progress[catId] = (state.progress[catId] || 0) + rw.paws;
    if (state.progress[catId] >= per) {
      state.progress[catId] = Math.min(per - 1, state.progress[catId] - per); // Rest bleibt erhalten
      const a = { id: uid(), kind: cat.animal, look: A.randomLook(cat.animal), name: A.randomName(cat.animal), catName: cat.name, bornAt: Date.now() };
      state.animals.push(a);
      a.welcomed = false;    // → Schlüpf-Fenster ist fällig
      return a;
    }
    return null;
  }

  function completeTask(t) {
    t.done = true; t.doneAt = Date.now();
    let hatched = null;
    if (!t.rewarded) { t.rewarded = true; hatched = award(t.catId, rewardOf(t)); }
    spawnRepeat(t);
    return hatched;
  }
  // Wiederkehrende Aufgabe: beim Abhaken kommt eine frische Kopie mit dem nächsten Datum (ab heute gerechnet).
  // Die erledigte bleibt unter „geschafft“. Pro Runde gibt es nur eine Kopie (Merker repeatNext).
  function spawnRepeat(t) {
    const r = validRepeat(t.repeat);
    if (!r || (t.repeatNext && taskById(t.repeatNext))) return null;
    const n = { id: uid(), catId: t.catId, title: t.title, note: t.note || '', important: !!t.important, today: false, done: false, rewarded: false,
      subtasks: (t.subtasks || []).map(s => ({ id: uid(), title: s.title, done: false })), createdAt: Date.now(),
      due: nextRepeat(r), repeat: { ...r }, ...(t.heavy ? { heavy: true } : {}) };
    state.tasks.push(n);
    t.repeatNext = n.id;
    return n;
  }

  function toggleTask(id, ev) {
    const t = taskById(id); if (!t) return;
    const snap = clone(state);
    if (t.done) {
      t.done = false; t.doneAt = null;
      // Wiederkehrend: die schon eingetragene nächste Runde wieder wegnehmen, solange sie noch unberührt ist
      const nx = t.repeatNext && taskById(t.repeatNext);
      if (nx && !nx.done && !nx.rewarded && !nx.subtasks.some(s => s.done)) { state.tasks = state.tasks.filter(x => x !== nx); delete t.repeatNext; }
      save(); refresh();
      toast('Wieder offen – kein Problem.');
      return;
    }
    const before = t.repeatNext;
    const hatched = completeTask(t);
    const again = t.repeatNext !== before && taskById(t.repeatNext);
    save(); refresh();
    celebrate(ev, t.heavy);
    if (hatched) showNextHatch();
    else toast(cheer() + (again ? ` · 🔁 Wieder dran: ${dueLabel(again.due)}` : ''), () => { restore(snap); });
  }

  function cheer(fallback) {
    if (ui.unlock) { const n = ui.unlock; ui.unlock = null; return n; }
    return fallback || pick(CHEERS);
  }

  function toggleSub(taskId, subId, ev) {
    const t = taskById(taskId); if (!t) return;
    const s = t.subtasks.find(x => x.id === subId); if (!s) return;
    const snap = clone(state);
    s.done = !s.done;
    let hatched = null, autoDone = false;
    if (s.done) {
      s.doneAt = Date.now();
      if (!s.rewarded) { s.rewarded = true; hatched = award(t.catId); }
      if (!t.done && t.subtasks.every(x => x.done)) { hatched = completeTask(t) || hatched; autoDone = true; }
      celebrate(ev);
    }
    save(); refresh();
    if (hatched) showNextHatch();
    else if (s.done) toast(cheer(autoDone ? 'Alle Schritte geschafft – Aufgabe erledigt! 🎉' : `Mini-Schritt geschafft ${TX.paw}`),() => { restore(snap); });
  }

  // ---------- Rendering ----------
  function applySettings() {
    const s = state.settings, root = document.documentElement;
    root.dataset.theme = s.theme;
    root.dataset.edition = EDITION_ID;
    root.dataset.size = s.size;
    document.body.classList.toggle('calm', !!s.calm);
    Wd.setSeason(s.season);   // leer = Jahreszeit folgt dem Datum
    const th = THEMES.find(t => t.id === s.theme) || THEMES[0];
    document.querySelector('meta[name="theme-color"]').setAttribute('content', th.meta);
    document.title = s.appName || 'AnimalFarmingToDoList';
  }

  // Langer App-Name: nur an sinnvollen Stellen umbrechen (AnimalFarming | ToDoList), nie mitten in „ToDo“
  function breakName(name) {
    if (name === 'AnimalFarmingToDoList') return 'AnimalFarming<wbr>ToDoList';
    if (name === APP_NAME && ED.nameHtml) return ED.nameHtml;
    return esc(name).replace(/([a-zäöüß])([A-ZÄÖÜ])/g, '$1<wbr>$2');
  }
  function renderTop() {
    const date = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#top').innerHTML = `<span class="brand-name">${breakName(state.settings.appName || 'AnimalFarmingToDoList')}</span><span class="brand-date">${esc(date)}</span>`;
    let ch = document.querySelector('.checker');
    if (!ch) { ch = document.createElement('div'); ch.className = 'checker'; $('#top').after(ch); }
  }

  function taskRow(t, opts = {}) {
    const cat = catById(t.catId) || {};
    const subs = t.subtasks || [];
    const sd = subs.filter(s => s.done).length;
    return `<div class="task ${t.done ? 'is-done' : ''} ${t.important ? 'is-imp' : ''}" style="--cat:${cat.color}">
      <button class="check" data-action="toggle" data-id="${t.id}" aria-label="${t.done ? 'Wieder öffnen' : 'Abhaken'}: ${esc(t.title)}">${CHECK}</button>
      <button class="task-main" data-action="open-task" data-id="${t.id}">
        <span class="task-title"><span class="hl">${esc(t.title)}</span></span>
        ${opts.showCat ? `<span class="task-cat">${esc(cat.name)}</span>` : ''}
        ${opts.found ? `<span class="task-found">${opts.found}</span>` : ''}
        ${subs.length ? `<span class="task-sub"><span class="mini-bar"><i style="width:${Math.round(sd / subs.length * 100)}%"></i></span>${sd}/${subs.length} Schritte</span>` : ''}
        ${!t.done && (validDue(t.due) || validRepeat(t.repeat)) ? `<span class="task-due ${validDue(t.due) && t.due < isoDay() ? 'late' : ''}">${[
          validDue(t.due) ? `📅 ${esc(dueLabel(t.due))}` : '', validRepeat(t.repeat) ? `🔁 ${esc(repeatLabel(t.repeat))}` : ''].filter(Boolean).join(' · ')}</span>` : ''}
        ${t.wait && !t.done ? `<span class="task-wait ${waitBack(t) ? 'back' : ''}">${waitBack(t)
          ? `⏸ Nachschauen${t.wait.for ? ': ' + esc(t.wait.for) : ''}`
          : `⏸ Wartet${t.wait.for ? ' auf ' + esc(t.wait.for) : ''}${validDue(t.wait.until) ? ' · bis ' + esc(dueLabel(t.wait.until)) : ''}`}</span>` : ''}
      </button>
      ${t.heavy ? `<span class="heavy-mark" title="${esc(REWARDS.heavy.label)}">${heavyIcon()}</span>` : ''}
      ${t.today && !t.done && !opts.showCat ? '<span class="sun" title="Für heute">☀️</span>' : ''}
      ${opts.showCat ? `<span class="row-animal" title="${esc(kindOf(cat).baby)}">${mini(cat.animal, latestOfKind(cat.animal)?.look)}</span>` : ''}
    </div>`;
  }

  function paws(catId) {
    const n = state.settings.perBaby, p = state.progress[catId] || 0;
    let h = '';
    for (let i = 0; i < n; i++) h += `<span class="paw ${i < p ? 'on' : ''}"></span>`;
    return h;
  }

  function nextBabyText(cat) {
    const left = state.settings.perBaby - (state.progress[cat.id] || 0);
    return `noch ${left}× abhaken bis zum nächsten ${kindOf(cat).baby}`;
  }

  function viewHeute() {
    const h = new Date().getHours();
    const greet = h < 5 ? 'Hallo, Nachteule' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Hallo du' : h < 22 ? 'Guten Abend' : 'Hallo, Nachteule';
    const last = state.animals[state.animals.length - 1];
    const mascot = last ? A.draw(last.kind, last.look) : A.draw('pinguin', { fur: 0, acc: 'muetze', color: '#00a5a0' });
    const tk = dayKey();
    const doneToday = state.tasks.reduce((n, t) => n + (t.done && t.doneAt && dayKey(t.doneAt) === tk ? 1 : 0)
      + (t.subtasks || []).filter(s => s.done && s.doneAt && dayKey(s.doneAt) === tk).length, 0);
    // „Für heute“: selbst ausgewählt oder für heute (bzw. früher) geplant
    // (wartende Aufgaben nicht – außer ihr Nachschau-Tag ist da)
    const todayOpen = state.tasks.filter(t => (t.today || isDue(t) || waitBack(t)) && !t.done && !isWaiting(t));
    const todayDone = state.tasks.filter(t => (t.today || validDue(t.due)) && t.done && t.doneAt && dayKey(t.doneAt) === tk).length;
    const imp = state.tasks.filter(t => t.important && !t.done && !t.today && !isDue(t) && !t.wait);
    const impOpen = !!state.settings.impOpen;
    const iso = isoDay(), soon = state.tasks.filter(t => !t.done && !isWaiting(t) && validDue(t.due) && t.due > iso && t.due <= addDays(iso, 7)).sort((a, b) => a.due.localeCompare(b.due));
    const planOpen = state.settings.planOpen !== false;
    // Spruch wechselt nur einmal am Tag, nicht bei jedem Antippen
    const dayNum = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
    const tagline = TAGLINES[dayNum % TAGLINES.length];

    // Kategorie, die dem nächsten Tier am nächsten ist
    let best = null;
    state.categories.forEach(c => {
      const p = state.progress[c.id] || 0;
      if (!best || p > (state.progress[best.id] || 0)) best = c;
    });

    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;

    return `
      ${isIOS && !standalone && !state.settings.tipClosed ? `<div class="card install-tip">
        <b>Tipp:</b> Tippe unten in Safari auf <b>Teilen</b> (□↑) und dann auf <b>„Zum Home-Bildschirm“</b> – dann ist die App wie eine richtige App da. 📲
        <button class="x" data-action="close-tip" aria-label="Tipp schließen">✕</button></div>` : ''}
      <section class="hello">
        <div class="mascot">${mascot}</div>
        <div><h1>${greet}</h1><p class="muted">${esc(tagline)}</p></div>
      </section>

      <div class="sec-head"><h2>☀️ Für heute</h2>${todayOpen.length ? '<button class="link" data-action="pick-today">ändern</button>' : ''}</div>
      ${todayOpen.length ? `<div class="card list-card">${todayOpen.map(t => taskRow(t, { showCat: true })).join('')}</div>`
        : `<div class="card empty">
            <p>${todayDone ? 'Alles für heute geschafft. 🎉<br>Du darfst jetzt Pause machen.' : 'Such dir 1–3 Sachen für heute aus.<br>Mehr musst du nicht.'}</p>
            <button class="big-btn soft" data-action="pick-today">${todayDone ? '☀️ Noch etwas aussuchen' : '☀️ Für heute aussuchen'}</button>
            ${!todayDone && state.tasks.some(t => !t.done && !isWaiting(t)) ? '<button class="link" data-action="focus">Oder: 🎯 Gib mir einfach eine Sache</button>' : ''}</div>`}
      ${todayOpen.length ? '<button class="big-btn primary" data-action="focus">🎯 Mit einer Sache anfangen</button>' : ''}

      <div class="quiet-line">
        <span>✓ <b>${doneToday}</b> heute geschafft</span>
        ${state.brave ? `<span title="${esc(REWARDS.heavy.label)}: geschafft">${heavyIcon()} <b>${state.brave}</b> mutig</span>` : ''}
        ${best ? `<span class="quiet-paws" style="--cat:${best.color}" title="${esc(nextBabyText(best))}">${mini(best.animal)}${paws(best.id)}</span>` : ''}
      </div>

      ${imp.length ? `<button class="fold-btn" data-action="imp-open" aria-expanded="${impOpen}">
          <span>💛 Wichtig</span><span class="muted">${imp.length} ${impOpen ? '▾' : '▸'}</span></button>
        ${impOpen ? `<div class="card list-card">${imp.slice(0, state.settings.impAll ? imp.length : MAX_VISIBLE).map(t => taskRow(t, { showCat: true })).join('')}
          ${imp.length > MAX_VISIBLE ? `<button class="more-btn" data-action="imp-all">
            ${state.settings.impAll ? 'Weniger anzeigen ▴' : `${imp.length - MAX_VISIBLE} weitere anzeigen ▾`}</button>` : ''}</div>` : ''}` : ''}
      ${soon.length ? `<button class="fold-btn" data-action="plan-open" aria-expanded="${planOpen}">
          <span>📅 Demnächst geplant</span><span class="muted">${soon.length} ${planOpen ? '▾' : '▸'}</span></button>
        ${planOpen ? `<div class="card list-card">${soon.map(t => taskRow(t, { showCat: true })).join('')}</div>` : ''}` : ''}
    `;
  }

  /* ---------- Suche ----------
     Sucht in Titel, Mini-Schritten, Notiz und „Worauf?“ aller Listen. Groß/klein und Akzente egal (über = uber).
     Beim Tippen wird nur die Trefferliste neu gezeichnet, damit das Eingabefeld den Fokus behält. */
  const fold = v => String(v || '').toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  function markHit(text, q) {
    const f = fold(text), i = f.indexOf(q);
    if (i < 0) return esc(text);
    // fold() ändert die Länge nur bei ß → ss; dann einfach ohne Markierung
    if (f.length !== String(text).length) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function searchResults() {
    const raw = (ui.search || '').trim();
    if (!raw) return '';
    const words = fold(raw).split(/\s+/).filter(Boolean);
    const hits = [];
    state.tasks.forEach(t => {
      const parts = [['', t.title], ...(t.subtasks || []).map(x => ['Schritt', x.title]), ['Notiz', t.note], ['Wartet auf', t.wait?.for], ['Liste', catById(t.catId)?.name]];
      const all = fold(parts.map(p => p[1] || '').join(' \n '));
      if (!words.every(w => all.includes(w))) return;
      const titleHit = words.some(w => fold(t.title).includes(w));
      let found = '';
      if (!titleHit) {
        const p = parts.find(([k, v]) => k && v && words.some(w => fold(v).includes(w)));
        if (p) { const w = words.find(w => fold(p[1]).includes(w)); found = `🔎 ${p[0]}: ${markHit(p[1].length > 60 ? p[1].slice(0, 60) + ' …' : p[1], w)}`; }
      }
      hits.push({ t, found, rank: (t.done ? 2 : isWaiting(t) ? 1 : 0) * 2 + (titleHit ? 0 : 1) });
    });
    hits.sort((a, b) => a.rank - b.rank || (b.t.doneAt || 0) - (a.t.doneAt || 0));
    if (!hits.length) return `<div class="card empty"><p>Nichts gefunden für „${esc(raw)}“.<br><small class="muted">Gesucht wird in Aufgaben, Mini-Schritten, Notizen und Listennamen.</small></p></div>`;
    const open = hits.filter(h => !h.t.done), done = hits.filter(h => h.t.done);
    const row = h => taskRow(h.t, { showCat: true, found: h.found });
    return `<p class="search-count muted">${hits.length} Treffer${done.length ? ` · davon ${done.length} geschafft` : ''}</p>
      ${open.length ? `<div class="card list-card">${open.map(row).join('')}</div>` : ''}
      ${done.length ? `<div class="sec-head"><h2>✓ Schon geschafft</h2></div><div class="card list-card">${done.map(row).join('')}</div>` : ''}`;
  }
  function updateSearch() {
    const out = $('#search-out'), cats = $('#list-cats');
    if (!out || !cats) return;
    out.innerHTML = searchResults();
    cats.hidden = !!(ui.search || '').trim();
    $('.search-clear')?.toggleAttribute('hidden', !ui.search);
  }

  function viewListen() {
    const s = state.settings;
    const searching = !!(ui.search || '').trim();
    return `
      <div class="search-box">
        <span class="search-ico" aria-hidden="true">🔍</span>
        <input type="search" class="field search-in" data-input="search" data-key="search" value="${esc(ui.search || '')}" placeholder="Aufgabe suchen …" enterkeyhint="search" autocomplete="off" aria-label="Aufgaben suchen">
        <button class="search-clear" data-action="search-clear" aria-label="Suche löschen" ${ui.search ? '' : 'hidden'}>✕</button>
      </div>
      <div id="search-out">${searchResults()}</div>
      <div id="list-cats" ${searching ? 'hidden' : ''}>
      <button class="big-btn primary" data-action="add">＋ Aufgaben eintragen</button>
      ${state.categories.map(c => {
        const open = state.tasks.filter(t => t.catId === c.id && !t.done && !isWaiting(t));
        const waiting = state.tasks.filter(t => t.catId === c.id && isWaiting(t));
        const done = state.tasks.filter(t => t.catId === c.id && t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
        const col = s.collapsed[c.id];
        const last = latestOfKind(c.animal);
        return `<section class="cat ${col ? 'collapsed' : ''}" style="--cat:${c.color}">
          <div class="cat-head">
            <button class="cat-toggle" data-action="collapse" data-cat="${c.id}" aria-expanded="${!col}">
              <span class="cat-animal">${mini(c.animal, last?.look)}</span>
              <span class="cat-name">${esc(c.name)}</span>
              <span class="cat-count">${open.length} offen</span><span class="chev">▾</span>
            </button>
            <button class="cat-gear" data-action="edit-cat" data-id="${c.id}" aria-label="Einstellungen für ${esc(c.name)}">⚙️</button>
          </div>
          ${col ? '' : `<div class="cat-body">
            <div class="paws">${paws(c.id)} <span>${esc(nextBabyText(c))}</span></div>
            ${open.slice(0, s.showMore[c.id] ? open.length : MAX_VISIBLE).map(t => taskRow(t)).join('')}
            ${open.length > MAX_VISIBLE ? `<button class="more-btn" data-action="show-more" data-cat="${c.id}">
              ${s.showMore[c.id] ? 'Weniger anzeigen ▴' : `${open.length - MAX_VISIBLE} weitere anzeigen ▾`}</button>` : ''}
            <form class="quick" data-form="quick" data-cat="${c.id}">
              <input type="text" name="t" data-key="quick-${c.id}" placeholder="+ Aufgabe hinzufügen" enterkeyhint="done" autocomplete="off" aria-label="Neue Aufgabe in ${esc(c.name)}">
              <button type="button" class="quick-tpl" data-action="tpl-pick" data-cat="${c.id}" aria-label="Aufgabe aus Vorlage in ${esc(c.name)}">📋</button>
            </form>
            ${waiting.length ? `<button class="done-toggle" data-action="show-wait" data-cat="${c.id}" aria-expanded="${!!s.showWait[c.id]}">⏸ ${waiting.length} ${waiting.length === 1 ? 'wartet' : 'warten'} ${s.showWait[c.id] ? '▾' : '▸'}</button>
              ${s.showWait[c.id] ? waiting.map(t => taskRow(t)).join('') : ''}` : ''}
            ${done.length ? `<button class="done-toggle" data-action="show-done" data-cat="${c.id}">✓ ${done.length} geschafft ${s.showDone[c.id] ? '▾' : '▸'}</button>
              ${s.showDone[c.id] ? done.map(t => taskRow(t)).join('') : ''}` : ''}
          </div>`}
        </section>`;
      }).join('')}
      <button class="ghost-btn" data-action="new-cat">＋ Neue Kategorie</button>
      </div>`;
  }

  function viewTiere() {
    const kinds = Object.keys(A.KINDS);
    const counts = {};
    state.animals.forEach(a => counts[a.kind] = (counts[a.kind] || 0) + 1);
    const animals = [...state.animals].reverse();
    return `
      <h1 class="view-title">${TX.world} ${TX.worldIcon}</h1>
      <div class="world-bar">
        <span class="pebbles" aria-label="${state.pebbles || 0} ${TX.curN}">${TX.curIcon} <b>${state.pebbles || 0}</b></span>
        <button class="pebbles" data-action="gift-info" aria-label="Tage bis zur Schatztruhe">🎁 <b>${state.daily.days % 7}/7</b></button>
        ${state.vouchers > 0 ? `<span class="pebbles" aria-label="${state.vouchers} Wunsch-Gutscheine">${ICON_TICKET} <b>${state.vouchers}</b></span>` : ''}
        <button class="pill" data-action="shop">🛍️ Laden</button>
        <button class="pill ${ui.edit ? 'on' : ''}" data-action="w-edit">${ui.edit ? '✓ Fertig' : '✏️ Gestalten'}</button>
        <button class="pill ${ui.arrange ? 'on' : ''}" data-action="w-arrange" aria-pressed="${!!ui.arrange}">${ui.arrange ? '✓ Fertig' : `🔀 ${TX.creatures} umziehen`}</button>
      </div>
      <div class="world-box ${ui.full ? 'full' : ''} ${ui.arrange && !ui.moving ? 'arranging' : ''}" id="world-box">
      ${ui.arrange && !ui.moving ? `<div class="place-banner move arrange">
          <div><b>Tippe ein ${TX.creature} an, das umziehen soll.</b><br>
          <small>Geht auch mit Köpfchen im Fenster und ${TX.creatures} im ${TX.home}.</small></div>
          <button class="link" data-action="w-arrange">Fertig</button></div>` : ''}
      ${ui.moving ? (() => {
        const ma = state.animals.find(x => x.id === ui.moving);
        return `<div class="place-banner move">
          <div><b>${ui.movingHomes ? `Tippe auf ein 🏠-Haus mit freiem Platz für ${esc(ma?.name || '')}.` : `Tippe auf einen ${TX.spotIcon}-Platz oder ein 🏠-Haus für ${esc(ma?.name || '')}.`}</b><br>
          <small>${ui.movingHomes ? `Die Zahl sagt, wie viele Plätze dort noch frei sind.` : `Ist der Platz besetzt, kannst du tauschen. Beim 🏠 steht, wie viele Plätze frei sind.`} Wischen zeigt weitere Gebiete.</small></div>
          <button class="link" data-action="move-cancel">Abbrechen</button></div>`;
      })() : ''}
      ${ui.placing ? `<div class="place-banner">Tippe auf einen ${Wd.byId[ui.placing]?.sky ? '✨ Himmelsplatz' : 'freien Platz'} für <b>${esc(Wd.byId[ui.placing]?.name || '')}</b>
        <button class="link" data-action="place-cancel">Abbrechen</button></div>` : ''}
      <div class="world-frame">
        <div class="world-wrap" id="world-wrap">${Wd.world({
          map: curMap(), owned: ownedLand(),
          edit: ui.edit, placing: ui.placing, moving: ui.moving, homesOnly: ui.movingHomes, flagOf, animals: state.animals.map(a => ({ id: a.id, svg: A.draw(a.kind, a.look), paw: A.KINDS[a.kind]?.furs?.[a.look?.fur]?.main })),
        })}</div>
        <button class="w-full-btn" data-action="w-full" aria-label="${ui.full ? 'Vollbild beenden' : 'Karte im Vollbild zeigen'}">${ui.full ? '✕' : '⛶'}</button>
      </div></div>
      <div class="region-chips">${shownRegions().map(g => {
        const locked = !curMap().unlocked.includes(g.id);
        return `<button class="rchip ${locked ? 'locked' : ''}" data-action="w-go" data-r="${g.id}">${locked ? (Wd.canUnlock(curMap().unlocked, g.id) ? '＋ ' : '🔒 ') : ''}${esc(g.name)}</button>`;
      }).join('')}${Wd.lockedRegions(curMap().unlocked).length ? `<button class="rchip locked" data-action="shop-regions">🗺️ Alle Gebiete</button>` : ''}</div>
      <p class="hint" style="margin:6px 4px 12px">← Wischen zum Erkunden · ${TX.creatures} antippen · ${openCount()}/${Wd.REGIONS.length} Gebiete offen</p>
      ${(() => {
        const housed = Wd.housedAnimals(curMap(), state.animals), hidden = inTierhaus(), free = Wd.freeWindows(curMap(), state.animals).length;
        let h = '';
        if (housed.length || free) h += `<p class="hint" style="margin:-6px 4px 8px">🏰 ${housed.length ? `${housed.length} ${housed.length > 1 ? TX.babies + ' wohnen' : TX.baby + ' wohnt'} in ${TX.homesDat}` : `In ${TX.homesDat} können ${TX.creatures} wohnen`}${free ? ` · noch ${free} ${free > 1 ? 'Plätze' : 'Platz'} frei` : ''}. Tippe ein Köpfchen im Fenster an, um zu sehen, wer alles im Haus wohnt.</p>`;
        if (hidden.length) h += `<div class="card tierhaus"><p class="hint" style="margin:0 0 8px">🏡 ${hidden.length} ${hidden.length > 1 ? TX.babies + ' kuscheln' : TX.baby + ' kuschelt'} gerade im ${TX.home}. ${ui.arrange ? `🔀 Tippe eins an und dann seinen neuen Platz auf der Karte.` : `Tippe eins an und such ihm mit „Umziehen“ einen Platz auf der ${TX.meadow} oder in einem Haus.`}</p>
          <div class="tierhaus-row">${hidden.map(a => `<button class="tierhaus-chip" data-action="${ui.arrange ? 'move-animal' : 'open-animal'}" data-id="${a.id}">${mini(a.kind, a.look)}<span>${esc(a.name)}</span></button>`).join('')}</div></div>`;
        return h;
      })()}
      <p class="muted" style="margin:0 4px 14px">${state.animals.length ? `${state.animals.length} ${state.animals.length === 1 ? TX.baby + ' wohnt' : TX.babies + ' wohnen'} schon hier.` : `Noch ist die ${TX.meadow} leer – hak etwas ab, dann kommt das erste ${TX.baby}!`}</p>
      <div class="card">
        ${state.categories.map(c => `<div class="prog-row" style="--cat:${c.color}">${mini(c.animal)}
          <div><b>${esc(c.name)}</b> <span class="muted">→ ${esc(kindOf(c).baby)}</span>
          <div class="paws">${paws(c.id)}<span>${esc(nextBabyText(c).replace(/ bis zum.*/, ''))}</span></div></div></div>`).join('')}
      </div>
      ${animals.length ? (() => {
        // Wo wohnt wer? Gebiet auf der Wiese, Haus oder Tierhaus – damit niemand „verloren“ wirkt
        const m = curMap(), at = {}, grp = {};
        Wd.placeAnimals(m, state.animals).forEach(p => { at[p.id] = `📍 ${Wd.regionById[p.reg]?.name || ''}`; grp[p.id] = 'map'; });
        Wd.housedAnimals(m, state.animals).forEach(h => { at[h.id] = `🏰 ${h.win.name}`; grp[h.id] = 'house'; });
        const g = a => grp[a.id] || 'home', n = k => animals.filter(a => g(a) === k).length;
        const opts = [['all', `Alle ${animals.length}`], ['map', `📍 Auf der Karte ${n('map')}`], ['house', `🏰 Im Haus ${n('house')}`], ['home', `🏡 Im ${TX.home} ${n('home')}`]];
        const f = opts.some(o => o[0] === ui.critterFilter) ? ui.critterFilter : 'all';
        const shown = f === 'all' ? animals : animals.filter(a => g(a) === f);
        return `<div class="sec-head"><h2>Deine ${TX.babies}</h2><span class="muted">${animals.length}</span></div>
        <div class="chips critter-filter">${opts.map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-action="critter-filter" data-id="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div>
        <p class="hint" style="margin:4px 4px 8px">${f === 'home' ? `Diese ${TX.babies} sind gerade nicht auf der Karte, sie warten im ${TX.home}. Antippen → „Umziehen“, dann bekommen sie einen Platz.` : 'Unter jedem Namen steht, wo es gerade wohnt. Antippen → „Auf der Karte zeigen“ oder „Umziehen“.'}</p>
        ${shown.length ? `<div class="meadow">${shown.map(a => `<button class="critter ${g(a) === 'home' ? 'at-home' : ''}" data-action="open-animal" data-id="${a.id}">
          ${A.draw(a.kind, a.look)}<span>${esc(a.name)}</span><small>${esc(A.KINDS[a.kind]?.baby || '')}</small><small class="where">${esc(at[a.id] || `🏡 ${TX.home} · nicht auf der Karte`)}</small></button>`).join('')}</div>`
          : `<p class="muted" style="margin:0 4px 14px">Hier ist gerade niemand.</p>`}`;
      })() : ''}
      <div class="sec-head"><h2>Sammelalbum</h2><span class="muted">${kinds.filter(k => counts[k]).length}/${kinds.length}</span></div>
      <div class="card"><div class="album">${kinds.map(k => `<div class="album-item ${counts[k] ? '' : 'missing'}">
        ${mini(k, latestOfKind(k)?.look)}<b>${esc(A.KINDS[k].baby)}</b><small>${counts[k] ? counts[k] + '×' : 'noch nicht da'}</small></div>`).join('')}</div>
        <p class="hint" style="margin-top:12px">Andere ${TX.creatures} bekommst du, indem du in <b>Einstellen → Kategorien</b> einer Liste ein anderes ${TX.creature} gibst.</p>
      </div>`;
  }

  const SEASON_OPTS = [['', 'Auto', 'Automatisch nach Datum'], ['fruehling', '🌷', 'Frühling'], ['sommer', '☀️', 'Sommer'], ['herbst', '🍂', 'Herbst'], ['winter', '❄️', 'Winter']];
  function viewEinstellungen() {
    const s = state.settings;
    return `
      <h1 class="view-title">Einstellen ⚙️</h1>
      <div class="card">
        <h3 style="margin-bottom:8px">Name der App</h3>
        <input class="field" type="text" data-input="appName" value="${esc(s.appName)}" maxlength="24" aria-label="Name der App">
      </div>
      <div class="card">
        <h3 style="margin-bottom:10px">Farbthema</h3>
        <div class="themes" style="--tcols:${THEMES.length % 3 === 0 ? 3 : 4}">${THEMES.map(t => `<button class="theme-btn ${s.theme === t.id ? 'on' : ''}" data-action="theme" data-id="${t.id}" style="--a:${t.a};--b:${t.b}"><i></i>${t.name}</button>`).join('')}</div>
      </div>
      <div class="card">
        <div class="set-row"><div><b>Ruhemodus</b><p>Keine Animationen, kein Konfetti, kein wackelndes Ei.</p></div>
          <button class="switch ${s.calm ? 'on' : ''}" data-action="calm" role="switch" aria-checked="${!!s.calm}" aria-label="Ruhemodus"></button></div>
        <div class="set-row"><div><b>Textgröße</b></div>
          <div class="seg">${[['s', 'A'], ['m', 'A'], ['l', 'A']].map(([k, l], i) => `<button class="${s.size === k ? 'on' : ''}" data-action="size" data-id="${k}" style="font-size:${.8 + i * .2}rem" aria-label="Text ${k === 's' ? 'klein' : k === 'm' ? 'mittel' : 'groß'}">${l}</button>`).join('')}</div></div>
        <div class="set-row stack"><div><b>Jahreszeit</b><p>${s.season ? 'Von dir gewählt. „Auto“ folgt wieder dem Kalender.' : 'Folgt dem Kalender. Du kannst sie auch selbst wählen.'}</p></div>
          <div class="seg season-seg">${SEASON_OPTS.map(([k, l, n]) => `<button class="${(s.season || '') === k ? 'on' : ''}" data-action="season" data-id="${k}" aria-label="${n}" title="${n}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><div><b>${TX.baby} nach …</b><p>So oft abhaken, bis ein neues ${TX.baby} kommt.</p></div>
          <div class="stepper"><button data-action="per" data-d="-1" aria-label="weniger">−</button><b>${s.perBaby}</b><button data-action="per" data-d="1" aria-label="mehr">+</button></div></div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:4px">Kategorien</h3>
        <p class="hint">Antippen, um Name, Farbe und ${TX.creature} zu ändern. Mit ▲ ▼ änderst du die Reihenfolge.</p>
        ${state.categories.map((c, i) => `<div class="cat-row"><button class="cat-line" data-action="edit-cat" data-id="${c.id}" style="--cat:${c.color}">${mini(c.animal)}<b>${esc(c.name)}</b><span class="dot"></span></button>
          <span class="cat-move">${catMoveBtns(c.id, i)}</span></div>`).join('')}
        <button class="ghost-btn" data-action="new-cat">＋ Neue Kategorie</button>
      </div>
      <div class="card">
        <h3 style="margin-bottom:4px">📋 Vorlagen</h3>
        <p class="hint">Für Dinge, die immer wieder mit denselben Mini-Schritten kommen. Antippen zum Bearbeiten.
          Benutzen: in <b>Listen</b> das 📋 neben „+ Aufgabe hinzufügen“, unter <b>＋ Aufgaben eintragen</b> oder in einer Aufgabe „Schritte aus Vorlage einfügen“.</p>
        ${state.templates.map(p => tplRow(p, 'tpl-edit')).join('')}
        <button class="ghost-btn" data-action="tpl-new">＋ Neue Vorlage</button>
        <p class="hint">Eine fertige Aufgabe geht auch: Aufgabe öffnen → „📋 Als Vorlage speichern“.</p>
      </div>
      <div class="card">
        <h3 style="margin-bottom:4px">Daten</h3>
        <p class="hint">Alles bleibt nur auf diesem Gerät gespeichert – ohne Account, ohne Cloud. Mach ab und zu ein Backup. 💾</p>
        <button class="big-btn soft" data-action="export">💾 Backup speichern (Aufgaben + ${state.animals.length} ${TX.creatures})</button>
        <button class="big-btn soft" data-action="import">📥 Backup oder Liste laden</button>
        <p class="hint"><b>Neues Handy?</b> Hier „Backup speichern“ → Datei in iCloud Drive sichern oder per AirDrop schicken → auf dem neuen Handy die App öffnen und „Backup laden“. Alle ${TX.creatures} ziehen mit um. ${TX.paw}</p>
        <button class="big-btn danger-soft" data-action="clear-done">🧹 Erledigte Aufgaben aufräumen</button>
      </div>
      ${ui.debug ? `<div class="card debug-card">
        <h3 style="margin-bottom:4px">🛠️ Debug</h3>
        <button class="big-btn soft" data-action="intro-open">📖 Einführung jetzt zeigen</button>
        <button class="big-btn soft" data-action="intro-reset">🔁 Einführung beim nächsten Start wieder zeigen</button>
        ${NEWS.slice().reverse().map(x => `<button class="big-btn soft" data-action="news-open" data-n="${x.n}">✨ Neuigkeiten von Version ${x.ver[EDITION_ID]} zeigen</button>`).join('')}
        <button class="big-btn soft" data-action="news-reset">🔁 Neuigkeiten beim nächsten Start wieder zeigen</button>
        <p class="hint">Nur zum Testen. Vor dem Löschen wird automatisch ein Backup gespeichert.</p>
        ${ui.debugBackedUp
          ? `<p><b>✓ Backup gespeichert.</b> Jetzt wirklich alles löschen? Aufgaben, ${TX.creatures}, ${TX.curN}, ${TX.meadow} und Einstellungen sind dann weg.</p>
             <button class="big-btn danger" data-action="debug-wipe">Ja, jetzt alles löschen</button>
             <button class="big-btn" data-action="debug-cancel">Abbrechen</button>`
          : `<button class="big-btn danger-soft" data-action="debug-backup">🗑️ Daten löschen (mit Backup)</button>`}
      </div>` : ''}
      <p class="footer-note" data-action="secret-tap">Mit 💛 gemacht</p>`;
  }

  const VIEWS = { heute: viewHeute, listen: viewListen, tiere: viewTiere, einstellungen: viewEinstellungen };

  function render() {
    applySettings();
    renderTop();
    $('#view').innerHTML = VIEWS[ui.view]();
    document.querySelectorAll('#nav button').forEach(b => {
      const on = b.dataset.view === ui.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
    // Wiese: Scrollposition nach dem Neuzeichnen beibehalten
    document.body.classList.toggle('world-full-open', !!ui.full && ui.view === 'tiere');
    fitFull();
    const wrap = $('#world-wrap');
    if (wrap) {
      wrap.scrollLeft = ui.worldX || 0;
      let raf = 0;
      wrap.addEventListener('scroll', () => {
        ui.worldX = wrap.scrollLeft;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; const id = regionInView(); if (id) document.querySelectorAll('.rchip').forEach(b => b.classList.toggle('on', b.dataset.r === id)); });
      }, { passive: true });
      const id = regionInView();
      if (id) document.querySelectorAll('.rchip').forEach(b => b.classList.toggle('on', b.dataset.r === id));
    }
    restoreFocus($('#view'));
  }

  // Setzt den Cursor nach dem Neuzeichnen zurück ins passende Eingabefeld
  function restoreFocus(scope) {
    if (!ui.refocus || !scope) return;
    const el = scope.querySelector(`[data-key="${ui.refocus}"]`);
    if (el) { ui.refocus = null; el.focus(); }
  }

  function refresh({ sheet = true } = {}) {
    render();
    if (sheet && ui.sheet) renderSheet();
    if (ui.overlay) renderOverlay();
  }

  // ---------- Sheets ----------
  function openSheet(name, arg) {
    if (name !== 'cat' || arg !== ui.catDraft) ui.catDraft = null;
    if (name !== 'tpl') { ui.tplDraft = null; ui.tplBack = null; dropEmptyTemplates(); }
    ui.sheet = { name, arg }; ui.confirm = null;
    $('#sheet-layer').hidden = false;
    renderSheet();
    $('.sheet').scrollTop = 0;
  }
  function closeSheet() {
    const wasFull = ui.sheet?.name === 'full';
    ui.sheet = null; ui.confirm = null; ui.catDraft = null; ui.tplDraft = null; ui.tplBack = null;
    dropEmptyTemplates();
    $('#sheet-layer').hidden = true;
    render();
    if (wasFull) afterHatch();
  }
  /* Mini-Vorschauen der Gebiete: jede ist ein ganzes Landschaftsbild → nicht alle auf einmal, sondern in kleinen
     Häppchen von oben nach unten zeichnen (das Fenster bleibt flüssig). Fertige Bilder werden zwischengespeichert. */
  const previewCache = {};
  function lazyRegionPreviews(scope) {
    const els = [...scope.querySelectorAll('[data-lazy-region]')];
    const owned = ownedLand(), key = owned.join(',');
    const next = () => {
      for (let n = 0; n < 3 && els.length; n++) {
        const el = els.shift();
        if (!el.isConnected) { els.length = 0; return; }   // Fenster wurde inzwischen neu gezeichnet
        const id = el.dataset.lazyRegion, k = id + '|' + key + '|' + Wd.curSeason();
        el.innerHTML = previewCache[k] || (previewCache[k] = Wd.regionPreview(id, owned));
        el.removeAttribute('data-lazy-region');
      }
      if (els.length) setTimeout(next, 16);
    };
    if (els.length) setTimeout(next, 0);
  }
  function renderSheet() {
    const fn = SHEETS[ui.sheet.name];
    const html = fn && fn(ui.sheet.arg);
    if (html == null) return closeSheet();
    $('#sheet-body').innerHTML = html;
    lazyRegionPreviews($('#sheet-body'));
    restoreFocus($('#sheet-body'));
  }

  const catMoveBtns = (id, i) => `<button class="icon-btn" data-action="cat-move" data-id="${id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">▲</button>
    <button class="icon-btn" data-action="cat-move" data-id="${id}" data-d="1" ${i === state.categories.length - 1 ? 'disabled' : ''} aria-label="Nach unten">▼</button>`;
  const heavyHint = () => `Gibt beim Abhaken ${REWARDS.heavy.cur} ${TX.curIcon} statt ${REWARDS.normal.cur} und zählt ${REWARDS.heavy.paws}× fürs nächste ${TX.baby}.`;
  const catChips = (sel, action) => state.categories.map(c =>
    `<button class="chip ${c.id === sel ? 'on' : ''}" style="--cat:${c.color}" data-action="${action}" data-cat="${c.id}">${mini(c.animal)}${esc(c.name)}</button>`).join('');

  // Auswahl „Wiederholen“: Nie / Täglich / Wöchentlich / Monatlich / Alle … Tage (mit − +)
  function repeatPicker(rep, action, id = '') {
    const r = validRepeat(rep);
    const k = !r ? 'none' : r.every === 1 ? r.unit : r.unit === 'day' ? 'dn' : '';
    const opts = [['none', 'Nie'], ['day', 'Täglich'], ['week', 'Wöchentlich'], ['month', 'Monatlich'], ['dn', 'Alle … Tage']];
    return `<div class="chips">${opts.map(([v, l]) => `<button class="chip rep-chip ${k === v ? 'on' : ''}" data-action="${action}" data-id="${id}" data-k="${v}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>
      ${k === 'dn' ? `<div class="set-row rep-days"><div><b>Alle ${r.every} Tage</b></div><div class="stepper">
        <button data-action="${action}" data-id="${id}" data-k="dn" data-d="-1" aria-label="weniger Tage">−</button><b>${r.every}</b>
        <button data-action="${action}" data-id="${id}" data-k="dn" data-d="1" aria-label="mehr Tage">+</button></div></div>` : ''}`;
  }
  function pickRepeat(cur, el) {
    const k = el.dataset.k;
    if (k === 'none') return null;
    if (k === 'dn') {
      const n = cur?.unit === 'day' && cur.every > 1 ? cur.every + (+el.dataset.d || 0) : 2;
      return { unit: 'day', every: Math.min(365, Math.max(2, n)) };
    }
    return REPEAT_UNITS.includes(k) ? { unit: k, every: 1 } : validRepeat(cur);
  }
  const tplInfo = p => [`${p.subtasks.length} ${p.subtasks.length === 1 ? 'Mini-Schritt' : 'Mini-Schritte'}`, catById(p.catId)?.name || '',
    validRepeat(p.repeat) ? '🔁 ' + repeatLabel(p.repeat) : ''].filter(Boolean).map(esc).join(' · ');
  const tplOf = t => state.templates.find(p => norm(p.title) === norm(t.title));
  const tplById = id => state.templates.find(p => p.id === id);
  const tplRow = (p, action) => `<button class="tpl-row" style="--cat:${catById(p.catId)?.color || 'var(--line)'}" data-action="${action}" data-id="${p.id}">
    <span class="dot"></span><span class="tpl-main"><b>${esc(p.title || 'Ohne Namen')}</b><small class="muted">${tplInfo(p)}</small></span><span class="chev">›</span></button>`;
  // ▲ ▼ für Mini-Schritte (Aufgaben und Vorlagen)
  const moveBtns = (action, attrs, i, n) => `<span class="sub-move">
    <button class="mv" data-action="${action}" ${attrs} data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Schritt nach oben">▲</button>
    <button class="mv" data-action="${action}" ${attrs} data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Schritt nach unten">▼</button></span>`;
  const swap = (arr, i, d) => { const j = i + d; if (i < 0 || j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  // Leere, nie ausgefüllte Vorlagen (z. B. „Neue Vorlage“ gleich wieder zu) nicht aufheben
  function dropEmptyTemplates() {
    const n = state.templates.length;
    state.templates = state.templates.filter(p => String(p.title || '').trim() || p.subtasks.length);
    if (state.templates.length !== n) save();
  }
  // Neue Aufgabe aus einer Vorlage (Schritte frisch, Kategorie wählbar) → gleich zum Anpassen öffnen
  function taskFromTemplate(p, catId) {
    const t = { id: uid(), catId: catById(catId) ? catId : catById(p.catId) ? p.catId : state.categories[0]?.id, title: p.title || 'Neue Aufgabe', note: p.note || '',
      important: !!p.important, today: false, done: false, createdAt: Date.now(),
      subtasks: p.subtasks.map(s => String(s).trim()).filter(Boolean).map(s => ({ id: uid(), title: s, done: false })),
      ...(p.heavy ? { heavy: true } : {}), ...(validRepeat(p.repeat) ? { repeat: { ...p.repeat } } : {}) };
    state.tasks.push(t);
    save(); render();
    openSheet('task', t.id);
    toast(`„${t.title}“ eingetragen 📋 Hier kannst du sie noch anpassen.`);
  }

  const SHEETS = {
    task(id) {
      const t = taskById(id); if (!t) return null;
      return `
        <h2>Aufgabe</h2>
        <textarea class="title-input" data-input="title" data-id="${t.id}" rows="2" aria-label="Titel">${esc(t.title)}</textarea>
        <div class="toggles">
          <button class="pill ${t.done ? 'on done' : ''}" data-action="toggle" data-id="${t.id}">✓ ${t.done ? 'Erledigt' : 'Abhaken'}</button>
          <button class="pill ${t.important ? 'on imp' : ''}" data-action="t-imp" data-id="${t.id}">💛 Wichtig</button>
          <button class="pill ${t.today ? 'on' : ''}" data-action="t-today" data-id="${t.id}">☀️ Für heute</button>
          <button class="pill ${t.heavy ? 'on heavy' : ''}" data-action="t-heavy" data-id="${t.id}" aria-pressed="${!!t.heavy}">${heavyIcon()} ${esc(REWARDS.heavy.label)}</button>
          ${!t.done ? `<button class="pill ${t.wait ? 'on wait' : ''}" data-action="t-wait" data-id="${t.id}" aria-pressed="${!!t.wait}">⏸ Wartet auf etwas</button>` : ''}
        </div>
        ${t.heavy ? `<p class="hint">${heavyHint()} Das hast du dir verdient. 💜</p>` : ''}
        ${t.wait && !t.done ? `<div class="wait-box">
          <h3>⏸ Worauf wartest du?</h3>
          <input class="field" type="text" data-input="wait-for" data-key="wait-for" data-id="${t.id}" value="${esc(t.wait.for || '')}" maxlength="80" placeholder="z. B. Antwort vom Amt, Paket, Rückruf" aria-label="Worauf wartest du?">
          <h3>Wieder zeigen am <span class="muted" style="font-weight:600">(optional)</span></h3>
          <div class="due-row"><input class="field" type="date" data-input="wait-until" data-id="${t.id}" value="${esc(validDue(t.wait.until) || '')}" aria-label="Wieder zeigen am">
            ${validDue(t.wait.until) ? `<button class="link" data-action="t-wait-clear" data-id="${t.id}">Entfernen</button>` : ''}</div>
          <p class="hint">Bis dahin steht die Aufgabe eingeklappt unter „⏸ wartet“ und taucht nicht in ☀️ Für heute oder 🎯 Eine Sache auf.${validDue(t.wait.until) ? ` Ab ${waitBack(t) ? 'jetzt' : esc(dueLabel(t.wait.until))} steht sie zum Nachschauen unter ☀️ Für heute.` : ''}</p>
          <button class="big-btn soft" data-action="t-wait" data-id="${t.id}">▶︎ Es geht weiter</button>
        </div>` : ''}
        <h3>📅 Planen</h3>
        <div class="due-row"><input class="field" type="date" data-input="due" data-id="${t.id}" value="${esc(validDue(t.due) || '')}" aria-label="Geplant für">
          ${validDue(t.due) ? `<button class="link" data-action="t-due-clear" data-id="${t.id}">Entfernen</button>` : ''}</div>
        <p class="hint">An diesem Tag steht die Aufgabe von selbst unter ☀️ Für heute.</p>
        <h3>🔁 Wiederholen</h3>
        ${repeatPicker(t.repeat, 't-rep', t.id)}
        <p class="hint">${!validRepeat(t.repeat) ? 'Für Dinge, die immer wieder dran sind, z. B. Pflanzen gießen.'
          : t.done && t.repeatNext && taskById(t.repeatNext) ? 'Die nächste Runde ist schon eingetragen.'
          : (l => `Hakst du sie heute ab, kommt sie als neue Aufgabe wieder und steht ${l === 'morgen' ? 'morgen' : 'am ' + esc(l)} unter ☀️ Für heute. Die Mini-Schritte fangen dann von vorn an.`)(dueLabel(nextRepeat(t.repeat)))}</p>
        <h3>Kleine Schritte</h3>
        <p class="hint" style="margin-top:-4px">Zu groß? Teil es in Mini-Schritte. Jeder Schritt zählt fürs ${TX.baby}. ${TX.paw}</p>
        <div style="--cat:${catById(t.catId)?.color}">
        ${t.subtasks.map((s, i) => `<div class="sub ${s.done ? 'is-done' : ''}">
          <button class="check sm" data-action="sub-toggle" data-id="${t.id}" data-sub="${s.id}" aria-label="Schritt abhaken">${CHECK}</button>
          <input type="text" value="${esc(s.title)}" data-input="sub-title" data-id="${t.id}" data-sub="${s.id}" aria-label="Schritt">
          ${t.subtasks.length > 1 ? moveBtns('sub-move', `data-id="${t.id}" data-sub="${s.id}"`, i, t.subtasks.length) : ''}
          <button class="icon-btn" data-action="sub-del" data-id="${t.id}" data-sub="${s.id}" aria-label="Schritt löschen">✕</button>
        </div>`).join('')}</div>
        <form data-form="sub-add" data-id="${t.id}" style="margin-top:6px">
          <input type="text" name="t" data-key="sub-add" placeholder="+ Mini-Schritt hinzufügen" enterkeyhint="done" autocomplete="off">
        </form>
        <button class="big-btn soft tpl-insert" data-action="tpl-pick" data-into="${t.id}">📋 Schritte aus einer Vorlage einfügen</button>
        <h3>Kategorie</h3>
        <div class="chips">${catChips(t.catId, 't-cat')}</div>
        <h3>Notiz</h3>
        <textarea data-input="note" data-id="${t.id}" rows="3" placeholder="Telefonnummer, Link, was dir hilft …">${esc(t.note)}</textarea>
        <div class="sheet-actions">
          ${!t.done ? `<button class="big-btn soft" data-action="timer" data-id="${t.id}">⏳ Nur 5 Minuten anfangen</button>` : ''}
          <button class="big-btn soft" data-action="tpl-save" data-id="${t.id}">📋 ${tplOf(t) ? 'Vorlage aktualisieren' : 'Als Vorlage speichern'}</button>
          <button class="big-btn danger-soft" data-action="t-del" data-id="${t.id}">Aufgabe löschen</button>
        </div>`;
    },

    add() {
      if (!ui.addCat || !catById(ui.addCat)) ui.addCat = state.categories[0]?.id;
      return `
        <h2>Aufgaben eintragen</h2>
        ${state.templates.length ? `<h3 style="margin-top:4px">📋 Aus einer Vorlage</h3>
          <div class="chips">${state.templates.map(p => `<button class="chip tpl-chip" style="--cat:${catById(p.catId)?.color || 'var(--line)'}" data-action="tpl-apply" data-id="${p.id}">
            <span class="dot"></span><span>${esc(p.title || 'Ohne Namen')}${p.subtasks.length ? ` <small class="muted">${p.subtasks.length} Schritte</small>` : ''}</span></button>`).join('')}</div>
          <p class="hint">Antippen legt die Aufgabe gleich mit allen Mini-Schritten an (in der Liste der Vorlage).</p>
          <h3>Oder selbst aufschreiben</h3>` : ''}
        <p class="hint">Schreib einfach alles auf, was im Kopf rumschwirrt. <b>Jede Zeile wird eine Aufgabe.</b></p>
        <textarea data-input="dump" data-key="dump" rows="6" placeholder="Mail an …&#10;Wäsche waschen&#10;Oma anrufen">${esc(ui.addDraft)}</textarea>
        <h3>In welche Liste?</h3>
        <div class="chips">${catChips(ui.addCat, 'add-cat')}</div>
        <div class="toggles" style="margin-top:14px">
          <button class="pill ${ui.addImp ? 'on imp' : ''}" data-action="add-imp">💛 Wichtig</button>
          <button class="pill ${ui.addToday ? 'on' : ''}" data-action="add-today">☀️ Für heute</button>
          <button class="pill ${ui.addHeavy ? 'on heavy' : ''}" data-action="add-heavy">${heavyIcon()} ${esc(REWARDS.heavy.label)}</button>
        </div>
        <h3>📅 Planen <span class="muted" style="font-weight:600">(optional)</span></h3>
        <div class="due-row"><input class="field" type="date" data-input="add-due" value="${esc(ui.addDue || '')}" aria-label="Geplant für"></div>
        <h3>🔁 Wiederholen <span class="muted" style="font-weight:600">(optional)</span></h3>
        ${repeatPicker(ui.addRep, 'add-rep')}
        <div class="sheet-actions"><button class="big-btn primary" data-action="add-save">Hinzufügen</button></div>`;
    },

    // Vorlage auswählen: arg.cat = neue Aufgabe in dieser Liste, arg.into = Schritte in diese Aufgabe einfügen
    tplPick(arg = {}) {
      const into = arg.into && taskById(arg.into), cat = arg.cat && catById(arg.cat);
      if (arg.into && !into) return null;
      return `
        <h2>📋 ${into ? 'Schritte aus Vorlage' : 'Aus Vorlage eintragen'}</h2>
        <p class="hint">${into ? `Die Mini-Schritte der Vorlage kommen unten an „${esc(into.title)}“ dran. Schritte, die es schon gibt, werden übersprungen.`
          : `Antippen trägt die Aufgabe mit allen Mini-Schritten in <b>${esc(cat?.name || 'die Liste der Vorlage')}</b> ein.`}</p>
        ${state.templates.length ? state.templates.map(p => tplRow(p, 'tpl-apply')).join('')
          : '<p class="muted">Noch keine Vorlagen. Leg gleich eine an, zum Beispiel „Wäsche waschen“ mit den Schritten Sortieren, Waschen, Aufhängen.</p>'}
        <button class="ghost-btn" data-action="tpl-new">＋ Neue Vorlage</button>
        <div class="sheet-actions"><button class="big-btn" data-action="${into ? 'tpl-back' : 'close-sheet'}">${into ? '← Zurück zur Aufgabe' : 'Abbrechen'}</button></div>`;
    },

    // Vorlage bearbeiten (alles wird sofort gespeichert)
    tpl(id) {
      const p = tplById(id); if (!p) return null;
      const draft = ui.tplDraft === id, back = ui.tplBack;
      return `
        <h2>${draft ? 'Neue Vorlage' : 'Vorlage'}</h2>
        <input class="field" type="text" data-input="tpl-title" data-key="tpl-title" data-id="${p.id}" value="${esc(p.title)}" maxlength="80" placeholder="Name, z. B. Wäsche waschen" aria-label="Name der Vorlage">
        <h3>Mini-Schritte</h3>
        <div style="--cat:${catById(p.catId)?.color || 'var(--accent)'}">
        ${p.subtasks.map((s, i) => `<div class="sub">
          <span class="step-no">${i + 1}.</span>
          <input type="text" value="${esc(s)}" data-input="tpl-sub" data-id="${p.id}" data-i="${i}" aria-label="Schritt ${i + 1}">
          ${p.subtasks.length > 1 ? moveBtns('tpl-sub-move', `data-id="${p.id}" data-i="${i}"`, i, p.subtasks.length) : ''}
          <button class="icon-btn" data-action="tpl-sub-del" data-id="${p.id}" data-i="${i}" aria-label="Schritt löschen">✕</button>
        </div>`).join('')}</div>
        <form data-form="tpl-sub-add" data-id="${p.id}" style="margin-top:6px">
          <input type="text" name="t" data-key="tpl-sub-add" placeholder="+ Mini-Schritt hinzufügen" enterkeyhint="done" autocomplete="off">
        </form>
        <p class="hint">Enter fügt den Schritt hinzu, das Feld bleibt offen für den nächsten. Mit ▲ ▼ änderst du die Reihenfolge.</p>
        <h3>Liste</h3>
        <div class="chips">${catChips(p.catId, 'tpl-cat')}</div>
        <div class="toggles" style="margin-top:14px">
          <button class="pill ${p.important ? 'on imp' : ''}" data-action="tpl-imp" data-id="${p.id}">💛 Wichtig</button>
          <button class="pill ${p.heavy ? 'on heavy' : ''}" data-action="tpl-heavy" data-id="${p.id}">${heavyIcon()} ${esc(REWARDS.heavy.label)}</button>
        </div>
        <h3>🔁 Wiederholen</h3>
        ${repeatPicker(p.repeat, 'tpl-rep', p.id)}
        <h3>Notiz</h3>
        <textarea data-input="tpl-note" data-id="${p.id}" rows="2" placeholder="Was dir dabei hilft …">${esc(p.note || '')}</textarea>
        <div class="sheet-actions">
          ${back?.name === 'tplPick' ? '' : `<button class="big-btn soft" data-action="tpl-apply" data-id="${p.id}">＋ Jetzt als Aufgabe eintragen</button>`}
          <button class="big-btn primary" data-action="tpl-done">${back ? '✓ Fertig, zurück zur Auswahl' : draft ? '✓ Vorlage speichern' : '✓ Fertig'}</button>
          <button class="big-btn danger-soft" data-action="tpl-del" data-id="${p.id}">${draft ? 'Verwerfen' : 'Vorlage löschen'}</button>
        </div>`;
    },

    pickToday() {
      const n = state.tasks.filter(t => t.today && !t.done).length;
      const groups = state.categories.map(c => {
        const ts = state.tasks.filter(t => t.catId === c.id && !t.done && !isWaiting(t)).sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0));
        if (!ts.length) return '';
        return `<div class="pick-group" style="--cat:${c.color}">${esc(c.name)}</div>` + ts.map(t =>
          `<button class="pick ${t.today ? 'on' : ''}" data-action="pick" data-id="${t.id}" aria-pressed="${!!t.today}">
            <span class="sunbox">☀️</span><span class="${t.important ? 'is-imp' : ''}"><span class="hl">${esc(t.title)}</span></span></button>`).join('');
      }).join('');
      return `
        <h2>Was ist heute dran?</h2>
        <p class="hint">1–3 Sachen reichen völlig. ${n > 3 ? '<b>Mehr geht auch – aber weniger ist oft leichter. 💛</b>' : ''}</p>
        <p><b>☀️ ${n} ausgewählt</b></p>
        ${groups || '<p class="muted">Gerade gibt es keine offenen Aufgaben. 🎉</p>'}
        <div class="sticky-bottom"><button class="big-btn primary" data-action="close-sheet">Fertig</button></div>`;
    },

    cat(id) {
      const c = catById(id); if (!c) return null;
      const count = state.tasks.filter(t => t.catId === id).length;
      const confirming = ui.confirm === 'cat-' + id, draft = ui.catDraft === id;
      const i = state.categories.indexOf(c);
      return `
        <h2>${draft ? 'Neue Kategorie' : 'Kategorie'}</h2>
        <input class="field" type="text" value="${esc(c.name)}" data-input="cat-name" data-id="${c.id}" maxlength="30" aria-label="Name der Kategorie">
        <h3>Farbe</h3>
        <div class="swatches">${COLORS.map(col => `<button class="swatch ${c.color === col ? 'on' : ''}" style="--c:${col}" data-action="cat-color" data-id="${c.id}" data-color="${col}" aria-label="Farbe ${col}"></button>`).join('')}</div>
        <h3>Welches ${TX.baby} kommt hier?</h3>
        <div class="animal-grid">${Object.entries(A.KINDS).map(([k, v]) => `<button class="animal-pick ${c.animal === k ? 'on' : ''}" data-action="cat-animal" data-id="${c.id}" data-kind="${k}">${mini(k)}${esc(v.baby)}</button>`).join('')}</div>
        <p class="hint" style="margin-top:10px">Schon gesammelte ${TX.creatures} bleiben natürlich auf der ${TX.meadow}.</p>
        ${state.categories.length > 1 ? `<h3>Reihenfolge</h3><div class="cat-move">${catMoveBtns(c.id, i)}<span class="muted">Platz ${i + 1} von ${state.categories.length}</span></div>` : ''}
        <div class="sheet-actions">
          ${state.categories.length > 1 ? `<button class="big-btn danger-soft" data-action="cat-del" data-id="${c.id}">
            ${draft ? 'Verwerfen' : confirming ? `Wirklich löschen? ${count ? `(${count} Aufgaben werden mitgelöscht)` : ''}` : 'Kategorie löschen'}</button>` : ''}
          ${draft ? `<button class="big-btn primary" data-action="cat-create" data-id="${c.id}">✓ Kategorie erstellen</button>` : ''}
        </div>`;
    },

    animal(id) {
      const a = state.animals.find(x => x.id === id); if (!a) return null;
      const k = A.KINDS[a.kind];
      return `
        <div class="center" data-action="hop" style="cursor:pointer">${A.draw(a.kind, a.look, { cls: 'big-animal' })}</div>
        <input class="field" type="text" value="${esc(a.name)}" data-input="animal-name" data-id="${a.id}" maxlength="24" style="text-align:center;font-weight:800;font-size:1.2rem" aria-label="Name">
        <div class="row2" style="margin-top:10px">
          <button class="big-btn soft" data-action="show-on-map" data-id="${a.id}">🗺️ Auf der Karte zeigen</button>
          <button class="big-btn soft" data-action="move-animal" data-id="${a.id}">📍 Umziehen</button>
        </div>
        ${(() => {
          const wh = whereIs(a.id);
          if (!wh) return `<p class="center hint">🏡 Kuschelt gerade im ${TX.home}. Mit „Umziehen“ bekommt ${esc(a.name)} einen Platz auf der ${TX.meadow} oder in einem Haus.</p>`;
          if (wh.type !== 'home') return `<p class="center hint">${TX.spotIcon} Wohnt auf der ${TX.meadow} · ${esc(Wd.regionById[wh.reg]?.name || '')}</p>`;
          return `<p class="center hint">🏰 Wohnt im Haus: <b>${esc(wh.win.name)}</b> · ${esc(Wd.regionById[wh.win.reg]?.name || '')}</p>
            <button class="big-btn soft" data-action="open-house" data-b="${wh.win.b}">🏰 Alle Bewohner &amp; Fahne</button>`;
        })()}
        ${whereIs(a.id) ? `<button class="big-btn soft" style="margin-top:8px" data-action="send-away" data-id="${a.id}">🏡 Ins ${TX.home} setzen</button>` : ''}
        <p class="center muted">${esc(k?.baby || '')} · ${esc(k?.furs[a.look.fur]?.name || '')}<br>da seit ${new Date(a.bornAt).toLocaleDateString('de-DE')} · aus „${esc(a.catName || '')}“</p>
        <h3>Fell</h3>
        <div class="chips">${(k?.furs || []).map((f, i) => `<button class="chip ${a.look.fur === i ? 'on' : ''}" style="padding:6px 14px" data-action="a-fur" data-id="${a.id}" data-i="${i}">${esc(f.name)}</button>`).join('')}</div>
        ${a.kind === 'otter' ? `<h3>Lieblingsstein</h3>
        <div class="chips">${A.STONES.map((st, i) => `<button class="chip ${(a.look.stone || 0) === i ? 'on' : ''}" style="padding:6px 14px" data-action="a-stone" data-id="${a.id}" data-i="${i}"><span class="stone-dot" style="background:${st.c}"></span>${esc(st.name)}</button>`).join('')}</div>` : ''}
        <h3>Anziehen</h3>
        <div class="chips">${Object.entries(A.ACCS).map(([key, v]) => `<button class="chip ${a.look.acc === key ? 'on' : ''}" style="padding:6px 14px" data-action="a-acc" data-id="${a.id}" data-acc="${key}">${v.crochet ? '🧶 ' : ''}${esc(v.label)}</button>`).join('')}</div>
        ${a.look.acc !== 'keins' && a.look.acc !== 'bluemchen' ? `<h3>Farbe</h3>
        <div class="swatches">${A.ACC_COLORS.map(col => `<button class="swatch ${a.look.color === col ? 'on' : ''}" style="--c:${col}" data-action="a-color" data-id="${a.id}" data-color="${col}" aria-label="Farbe"></button>`).join('')}</div>` : ''}
        <div class="sheet-actions"><button class="big-btn primary" data-action="close-sheet">Fertig</button></div>`;
    },

    shop() {
      const m = curMap(), price = Wd.regionPrice(openCount());
      // Gebiete sind eine eigene Laden-Kategorie (wie Bäume oder Wasser), vor den Kategorien der Edition
      const tabs = [['gebiete', '🗺️ Gebiete'], ...Object.entries(Wd.GROUPS)];
      if (!tabs.some(([k]) => k === ui.shopGroup)) ui.shopGroup = tabs[1]?.[0] || 'gebiete';
      const items = Wd.GADGETS.filter(g => g.group === ui.shopGroup);
      const regionTile = r => {
        const open = m.unlocked.includes(r.id), can = !open && Wd.canUnlock(m.unlocked, r.id);
        return `<${open ? 'div' : 'button'} class="shop-item region-item ${open ? 'is-open' : can ? '' : 'is-locked'}" ${open ? '' : `data-action="w-unlock" data-r="${r.id}"`}>
          <span class="region-mini" data-lazy-region="${r.id}"></span>
          <b>${esc(r.name)}</b>
          ${open ? '<span class="owned">✓ auf der Karte</span>'
            : can ? `<span class="buy ${state.pebbles >= price ? '' : 'off'}">${TX.curIcon} ${price}</span>`
            : `<span class="buy off">🔒 ab ${Wd.regionNeed(r)} Gebieten</span>`}
        </${open ? 'div' : 'button'}>`;
      };
      return `
        <h2>${TX.shop} 🛍️</h2>
        <p class="pebble-big">${TX.curIcon} <b>${state.pebbles || 0}</b> ${TX.curN} <span class="muted">· jeder Haken = 1 ${TX.cur}</span>
          ${state.vouchers > 0 ? `<br>${ICON_TICKET} <b>${state.vouchers}</b> Wunsch-Gutschein${state.vouchers > 1 ? 'e' : ''} <span class="muted">· bei jedem Kauf einlösbar</span>` : ''}</p>
        <div class="shop-tabs">${tabs.map(([k, v]) => `<button class="chip ${ui.shopGroup === k ? 'on' : ''}" style="padding:6px 12px" data-action="shop-group" data-g="${k}">${v}</button>`).join('')}</div>
        ${ui.shopGroup === 'gebiete' ? `<p class="hint" style="margin-top:-4px">${openCount()}/${Wd.REGIONS.length} Gebiete offen. Such dir frei aus, welches als Nächstes kommt – jedes kostet gerade ${TX.curIcon} ${price}. 🔒 Besondere Gebiete werden frei, wenn genug Gebiete offen sind. Antippen zeigt die große Vorschau.</p>
        <div class="shop-grid">${Wd.REGIONS.map(regionTile).join('')}</div>` : ''}
        <div class="shop-grid">${items.map(g => {
          const own = state.inv[g.id] || 0, free = available(g.id), land = g.group === 'land';
          const can = state.pebbles >= g.price && !(land && own);
          return `<div class="shop-item">
            <div class="shop-prev">${Wd.preview(g.id)}</div>
            <b>${esc(g.name)}</b>
            <small class="muted">${land ? esc(g.info || '') : g.premium ? (free ? `${free} in der Kiste` : own ? 'steht am Himmel' : 'golden & exklusiv') : own ? `${own}× gekauft${free ? ` · ${free} in der Kiste` : ''}` : g.sky ? 'für den Himmel' : '&nbsp;'}</small>
            ${g.premium ? `<span class="owned">${own ? '🌟 aus deiner Truhe' : ICON_CHEST + ' nur aus der Truhe'}</span>`
              : land && own ? `<span class="owned">${landHidden(g.id) ? '🙈 ausgeblendet' : '✓ auf der Karte'}</span>
                <button class="link" data-action="land-toggle" data-id="${g.id}">${landHidden(g.id) ? 'Wieder zeigen' : 'Ausblenden'}</button>`
              : `<button class="buy ${can ? '' : 'off'}" data-action="buy" data-id="${g.id}">${TX.curIcon} ${g.price}</button>`}
            ${land ? `<button class="link" data-action="buy" data-id="${g.id}">👁 Vorschau</button>` : ''}
            ${!land && free ? `<button class="link" data-action="place" data-id="${g.id}">Platzieren</button>` : ''}
          </div>`;
        }).join('')}</div>`;
    },

    // Kauf-Bestätigung: Vorschau, Preis, Kiesel vorher/nachher – erst dann wird bezahlt
    confirmBuy(arg) {
      const have = state.pebbles || 0;
      let title, prev, price, info, okLabel;
      if (arg.kind === 'region') {
        const m = curMap(), next = Wd.regionById[arg.id] || Wd.nextRegion(m.unlocked);
        if (!next || m.unlocked.includes(next.id)) return null;
        prev = `<div class="buy-prev region">${Wd.regionPreview(next.id, ownedLand())}</div>`;
        if (!Wd.canUnlock(m.unlocked, next.id)) {
          const need = Wd.regionNeed(next), miss = need - openCount();
          return `<h2>🔒 ${esc(next.name)}</h2>${prev}
            <p class="center muted" style="margin:6px 0 12px">So wird es aussehen. Ein besonderes Gebiet ✨</p>
            <p class="center"><b>Wird frei, sobald ${need} Gebiete offen sind.</b><br><span class="muted">Noch ${miss} ${miss === 1 ? 'Gebiet' : 'Gebiete'}.</span></p>
            <button class="big-btn" data-action="buy-cancel">Zurück</button>`;
        }
        price = Wd.regionPrice(openCount());
        title = `Neues Gebiet: ${next.name}`;
        info = '11 neue Plätze: 8 am Boden und 3 am Himmel ✨';
        okLabel = 'freischalten';
      } else {
        const g = Wd.byId[arg.id];
        if (!g) return null;
        price = g.price; title = g.name;
        prev = `<div class="buy-prev">${Wd.preview(g.id)}</div>`;
        if (g.group === 'land') {
          // echte Vorschau: ein Gebiet, in dem man das Ding sieht (bei Bedarf nachts)
          const lp = Wd.landPreview(g.id, curMap().unlocked, ownedLand());
          if (lp) prev = `<div class="buy-prev region">${lp.svg}</div>
            <p class="center hint" style="margin:4px 0 0">Vorschau: ${esc(Wd.regionById[lp.region]?.name || '')}${lp.tod === 'nacht' ? ' bei Nacht' : ''}</p>`;
          if (ownsLand(g.id)) return `<h2>${esc(g.name)}</h2>${prev}
            <p class="center muted" style="margin:6px 0 12px">${esc(g.info || '')}</p>
            <button class="big-btn primary" data-action="land-toggle" data-id="${g.id}">${landHidden(g.id) ? '👁 Wieder zeigen' : '🙈 Ausblenden'}</button>
            <p class="hint center">Es bleibt deins. Du kannst es jederzeit wieder einschalten.</p>
            <button class="big-btn" data-action="buy-cancel">Zurück</button>`;
        }
        info = g.group === 'land' ? `Erscheint automatisch: ${g.info || ''}` : g.sky ? 'Kommt an einen Himmelsplatz ✨' : `Kommt auf einen freien Platz auf deiner ${TX.meadow}`;
        okLabel = 'kaufen';
      }
      const left = have - price, ok = left >= 0;
      return `
        <h2>${esc(title)}</h2>
        ${prev}
        <p class="center muted" style="margin:6px 0 12px">${esc(info)}</p>
        <div class="price-box">
          <div><span>Kostet</span><b>${TX.curIcon} ${price}</b></div>
          <div><span>Du hast</span><b>${TX.curIcon} ${have}</b></div>
          <div><span>Danach</span><b class="${ok ? '' : 'neg'}">${ok ? TX.curIcon + ' ' + left : '–'}</b></div>
        </div>
        ${ok ? `<button class="big-btn primary" data-action="buy-ok">Ja, für ${price} ${TX.curIcon} ${okLabel}</button>`
          : `<p class="center"><b>Dir fehlen noch ${-left} ${-left === 1 ? TX.cur : TX.curN}</b> – das sind ${-left} Haken. Du schaffst das! ${TX.paw}</p>`}
        ${state.vouchers > 0 ? `<button class="big-btn gold" data-action="buy-voucher">${ICON_TICKET} Mit Gutschein gratis holen (${state.vouchers} übrig)</button>` : ''}
        <button class="big-btn" data-action="buy-cancel">${ok ? 'Abbrechen' : 'Zurück'}</button>`;
    },

    // Wiese voll beim Schlüpfen: wer zieht in ein Schloss, einen Turm oder eine Hütte?
    full(id) {
      const a = state.animals.find(x => x.id === id); if (!a) return null;
      const m = curMap(), free = Wd.freeWindows(m, state.animals).length;
      const meadow = Wd.placeAnimals(m, state.animals).map(p => state.animals.find(x => x.id === p.id)).filter(Boolean).reverse();
      const pickBtn = x => `<button class="tierhaus-chip ${x.id === id ? 'new' : ''}" data-action="full-pick" data-id="${x.id}">${mini(x.kind, x.look)}<span>${esc(x.name)}${x.id === id ? ' (neu)' : ''}</span></button>`;
      return `<h2>Die ${TX.meadow} ist voll 🏡</h2>
        ${free ? `<p>${esc(a.name)} braucht ein Zuhause. <b>Wer zieht in ein Haus?</b> Danach tippst du ein 🏠 mit freien Plätzen an.<br><small class="muted">In ${TX.homesDat} ${free > 1 ? `sind noch ${free} Plätze` : 'ist noch 1 Platz'} frei. Zieht ein anderes ${TX.creature} um, bekommt ${esc(a.name)} seinen Platz auf der ${TX.meadow}.</small></p>
          <div class="tierhaus-row wrap">${pickBtn(a)}${meadow.map(pickBtn).join('')}</div>`
        : `<p>${esc(a.name)} braucht ein Zuhause, aber gerade sind alle Plätze auf der ${TX.meadow} und in den Häusern belegt. ${esc(a.name)} kuschelt so lange im ${TX.home}; sobald ein Platz frei wird, kannst du es mit „Umziehen“ hinsetzen.</p>`}
        <div class="sheet-actions"><button class="big-btn" data-action="close-sheet">Erst mal im ${TX.home} kuscheln lassen</button></div>`;
    },

    // Ein Haus: wer wohnt alles drin (auch wer heute nicht aus dem Fenster schaut), freie Plätze, Fahnenfarbe
    house(b) {
      const B = Wd.buildingsWith(curMap(), state.animals).find(x => x.b === b); if (!B) return null;
      const own = curMap().flags?.[b], peek = new Set(B.peek.map(h => h.id));
      const res = B.residents.map(h => state.animals.find(x => x.id === h.id)).filter(Boolean);
      const first = res[0];
      return `<h2>🏰 ${esc(B.name)}</h2>
        <p class="muted" style="margin-top:-6px">${esc(Wd.regionById[B.reg]?.name || '')} · ${res.length} von ${B.cap} Plätzen belegt${B.free > 0 ? ` · ${B.free} frei` : ' · voll'}</p>
        ${ui.arrange && res.length ? `<p class="hint" style="margin:0 0 6px">🔀 Tippe an, wer umziehen soll.</p>` : ''}
        ${res.length ? `<div class="tierhaus-row wrap">${res.map(x => `<button class="tierhaus-chip ${peek.has(x.id) ? 'new' : ''}" data-action="${ui.arrange ? 'arrange-pick' : 'open-animal'}" data-id="${x.id}">${mini(x.kind, x.look)}<span>${esc(x.name)}${peek.has(x.id) ? ' 👀' : ''}</span></button>`).join('')}</div>
          <p class="hint" style="margin-top:6px">👀 = schaut heute aus dem Fenster. Wer rausschaut, wechselt jeden Tag.</p>`
        : `<p>Hier wohnt noch niemand. Tippe ein ${TX.creature} an und wähle „Umziehen“, dann das 🏠 von diesem Haus.</p>`}
        ${res.length ? `<h3>Fahne</h3>
        <div class="swatches"><button class="swatch auto ${own ? '' : 'on'}" style="--c:${catColorOf(first)}" data-action="flag-color" data-b="${b}" data-color="" aria-label="Automatisch">A</button>
          ${COLORS.map(col => `<button class="swatch ${own === col ? 'on' : ''}" style="--c:${col}" data-action="flag-color" data-b="${b}" data-color="${col}" aria-label="Fahnenfarbe"></button>`).join('')}</div>
        <p class="hint" style="margin-top:6px">„A“ = Farbe der Kategorie von ${esc(first?.name || '')}, das zuerst eingezogen ist.</p>` : ''}
        <div class="sheet-actions"><button class="big-btn" data-action="close-sheet">Schließen</button></div>`;
    },

    // Umzieh-Modus: ein Wesen wurde angetippt → woanders hinsetzen oder ins Tierhaus/Feenhaus
    arrange(id) {
      const a = state.animals.find(x => x.id === id); if (!a) return null;
      const wh = whereIs(id);
      const where = !wh ? `🏡 im ${TX.home}` : wh.type === 'home' ? `🏰 im Haus ${esc(wh.win.name)}` : `${TX.spotIcon} ${esc(Wd.regionById[wh.reg]?.name || '')}`;
      return `<div class="center">${A.draw(a.kind, a.look, { cls: 'big-animal' })}</div>
        <h2 class="center" style="margin-top:0">${esc(a.name)}</h2>
        <p class="center muted" style="margin-top:-6px">Wohnt gerade: ${where}</p>
        <div class="choice-stack">
          <button class="big-btn primary" data-action="move-animal" data-id="${a.id}">📍 Woanders hinsetzen</button>
          ${wh ? `<button class="big-btn soft" data-action="send-away" data-id="${a.id}">🏡 Ins ${TX.home} setzen</button>` : ''}
          <button class="big-btn" data-action="close-sheet">Abbrechen</button>
        </div>`;
    },

    // Zielplatz ist besetzt: tauschen oder das andere Wesen ins Tierhaus/Feenhaus
    swapAsk(o) {
      const a = state.animals.find(x => x.id === o?.id), b = state.animals.find(x => x.id === o?.occ);
      if (!a || !b) return null;
      const mine = whereIs(a.id);
      const goes = !mine ? '' : mine.type === 'home' ? `ins Haus ${esc(mine.win.name)}` : `auf den Platz von ${esc(a.name)} (${esc(Wd.regionById[mine.reg]?.name || '')})`;
      return `<h2 class="center">Hier sitzt schon ${esc(b.name)}</h2>
        <div class="swap-art" aria-hidden="true"><span>${A.draw(a.kind, a.look)}</span><i>⇄</i><span>${A.draw(b.kind, b.look)}</span></div>
        <p class="center muted">Was soll mit ${esc(b.name)} passieren?</p>
        <div class="choice-stack">
          ${mine ? `<button class="big-btn primary" data-action="swap-do" data-mode="swap">🔄 Platz tauschen<small>${esc(b.name)} zieht ${goes}</small></button>` : ''}
          <button class="big-btn ${mine ? 'soft' : 'primary'}" data-action="swap-do" data-mode="away">🏡 ${esc(b.name)} ins ${TX.home} setzen</button>
          <button class="big-btn" data-action="close-sheet">Abbrechen</button>
        </div>`;
    },

    slot(id) {
      const sl = Wd.slotById[id]; if (!sl) return null;
      const cur = curMap().slots[id];
      const options = Wd.GADGETS.filter(g => g.group !== 'land' && !!g.sky === sl.sky && available(g.id) > 0);
      return `
        <h2>${sl.sky ? '✨ Himmelsplatz' : '📍 Platz'} · ${esc(Wd.regionById[sl.region]?.name || '')}</h2>
        ${cur ? `<div class="slot-cur"><div class="shop-prev">${Wd.preview(cur)}</div><div><b>${esc(Wd.byId[cur]?.name || '')}</b><br>
          <button class="big-btn" data-action="slot-clear" data-slot="${id}" style="margin-top:8px">↩︎ Zurück in die Kiste</button></div></div>` : '<p class="muted">Dieser Platz ist noch frei.</p>'}
        <h3>${options.length ? 'Aus deiner Kiste hierhin stellen' : 'Deine Kiste ist leer'}</h3>
        <div class="shop-grid">${options.map(g => `<button class="shop-item pick-item" data-action="slot-put" data-slot="${id}" data-id="${g.id}">
          <div class="shop-prev">${Wd.preview(g.id)}</div><b>${esc(g.name)}</b><small class="muted">${available(g.id)}× in der Kiste</small></button>`).join('')}</div>
        <div class="sheet-actions"><button class="big-btn soft" data-action="shop">🛍️ Zum Laden</button></div>`;
    },

    confirmImport() {
      const b = pendingImport || {};
      return `<h2>Backup laden</h2>
        <p>Im Backup: <b>${(b.tasks || []).length} Aufgaben</b> und <b>${(b.animals || []).length} ${TX.babies}</b>.</p>
        ${(b.schema || 1) > SCHEMA ? '<p class="hint"><b>Hinweis:</b> Das Backup stammt aus einer neueren App-Version. Es geht nichts verloren, aber manche neuen Sachen siehst du erst nach einem App-Update.</p>' : ''}
        <button class="big-btn primary" data-action="import-replace">Alles übernehmen</button>
        <p class="hint" style="margin-top:-4px">Ersetzt, was gerade hier ist (${state.tasks.length} Aufgaben, ${state.animals.length} ${TX.creatures}). Perfekt fürs neue Handy.</p>
        <button class="big-btn soft" data-action="import-animals">${TX.paw} Nur die ${TX.creatures} dazuholen</button>
        <p class="hint" style="margin-top:-4px">Deine Aufgaben bleiben, die ${TX.creatures} aus dem Backup ziehen zusätzlich ein.</p>
        <button class="big-btn soft" data-action="import-spots">🏡 Nur die Plätze zurückholen</button>
        <p class="hint" style="margin-top:-4px">Ändert nichts außer den Plätzen: Jedes ${TX.creature} auf der ${TX.meadow} oder im ${TX.home} zieht zurück in das Gebiet, in dem es im Backup gewohnt hat (wenn dort Platz ist).</p>
        <button class="big-btn" data-action="close-sheet">Abbrechen</button>`;
    },
  };

  // ---------- Fokus, Timer, Schlüpfen ----------
  function focusPool() {
    const open = state.tasks.filter(t => !t.done && !isWaiting(t) && !(ui.focus?.skipped || []).includes(t.id));
    const pools = [open.filter(t => t.today || isDue(t) || waitBack(t)),open.filter(t => t.important), open];
    return pools.find(p => p.length) || [];
  }
  function startFocus() {
    ui.focus = { skipped: [], id: null };
    const p = focusPool();
    ui.focus.id = p.length ? pick(p).id : null;
    ui.overlay = 'focus';
    renderOverlay();
  }
  function renderOverlay() {
    drawOverlay();
    restoreFocus($('#overlay'));
  }
  function drawOverlay() {
    const el = $('#overlay');
    if (!ui.overlay) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (ui.overlay === 'focus') {
      const t = ui.focus.id && taskById(ui.focus.id);
      if (!t || t.done) {
        const p = focusPool();
        if (t && t.done) { ui.focus.id = p.length ? pick(p).id : null; return renderOverlay(); }
        el.innerHTML = `<div class="ov-inner"><button class="ov-close" data-action="ov-close" aria-label="Schließen">✕</button>
          <div class="focus-card center">${A.draw('katze', { fur: 0, acc: 'muetze', color: '#a8d8c8' }, { cls: 'big' })}
          <h1>Nichts mehr offen! 🎉</h1><p class="muted">Zeit für eine Pause. Du hast sie dir verdient.</p></div>
          <button class="big-btn primary" data-action="ov-close">Schön!</button></div>`;
        return;
      }
      const cat = catById(t.catId) || {};
      const next = t.subtasks.find(s => !s.done);
      const look = latestOfKind(cat.animal)?.look;
      el.innerHTML = `<div class="ov-inner">
        <button class="ov-close" data-action="ov-close" aria-label="Schließen">✕</button>
        <div class="focus-card" style="--cat:${cat.color}">
          ${A.draw(cat.animal, look, { cls: 'big' })}
          <div><span class="task-cat" style="--cat:${cat.color}">${esc(cat.name)}</span></div>
          <h1 class="${t.important ? 'is-imp' : ''}"><span class="hl">${esc(t.title)}</span></h1>
          ${next && !ui.focus.split ? `<div class="next-step">Nächster Mini-Schritt:<b>${esc(next.title)}</b>
            <button class="pill" data-action="focus-sub" data-id="${t.id}" data-sub="${next.id}">✓ Schritt geschafft</button></div>` : ''}
          ${ui.focus.split ? `<div class="split-box">
            <p><b>Was wäre der allerkleinste erste Schritt?</b><br>
            <span class="muted">z. B. „Datei öffnen“, „Nummer raussuchen“, „Kiste holen“</span></p>
            ${t.subtasks.length ? `<ol class="split-list">${t.subtasks.map(s => `<li class="${s.done ? 'is-done' : ''}">${esc(s.title)}</li>`).join('')}</ol>` : ''}
            <form data-form="sub-add" data-id="${t.id}">
              <input type="text" name="t" data-key="focus-sub-add" placeholder="${t.subtasks.length ? 'Und danach …?' : 'Erster Mini-Schritt …'}" enterkeyhint="done" autocomplete="off" aria-label="Mini-Schritt">
            </form>
            <button class="big-btn primary" data-action="focus-split-done" style="margin-top:10px">Fertig – los geht's</button>
          </div>` : ''}
        </div>
        <button class="big-btn primary" data-action="toggle" data-id="${t.id}">✓ Geschafft!</button>
        <button class="big-btn soft" data-action="timer" data-id="${t.id}">⏳ Nur 5 Minuten anfangen</button>
        <div class="row2">
          <button class="big-btn" data-action="focus-smaller" data-id="${t.id}">✂️ Kleiner machen</button>
          <button class="big-btn" data-action="focus-skip">↻ Was anderes</button>
        </div></div>`;
      return;
    }
    if (ui.overlay === 'timer') {
      const tm = ui.timer, t = taskById(tm.id);
      const left = timerLeft();
      const C = 2 * Math.PI * 92;
      const finished = left <= 0;
      el.innerHTML = `<div class="ov-inner">
        <button class="ov-close" data-action="timer-close" aria-label="Schließen">✕</button>
        <div class="center"><p class="muted">Nur kurz anfangen mit:</p><h2>${esc(t?.title || '')}</h2></div>
        <div class="timer-ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="none" stroke="var(--line)" stroke-width="12"/>
          <circle id="ring" cx="100" cy="100" r="92" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - left / tm.total)}"/></svg><div class="t" id="tleft">${fmt(left)}</div></div>
        ${finished ? `<div class="center"><h2>Du hast angefangen! 🎉</h2><p>Das war der schwerste Teil. Weitermachen oder Pause – beides ist okay.</p></div>
          <button class="big-btn primary" data-action="toggle" data-id="${tm.id}">✓ Aufgabe ist fertig</button>
          <button class="big-btn soft" data-action="timer-again">⏳ Noch 5 Minuten</button>
          <button class="big-btn" data-action="timer-close">Pause machen</button>`
        : `<div class="chips" style="justify-content:center;margin-bottom:14px">${[2, 5, 10, 15].map(m => `<button class="chip ${tm.total === m * 60000 ? 'on' : ''}" style="padding:6px 16px" data-action="timer-set" data-m="${m}">${m} Min</button>`).join('')}</div>
          <button class="big-btn soft" data-action="timer-pause">${tm.pausedLeft != null ? '▶︎ Weiter' : '⏸ Pause'}</button>
          <button class="big-btn" data-action="timer-close">Aufhören</button>`}
      </div>`;
    }
  }
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const timerLeft = () => ui.timer.pausedLeft != null ? ui.timer.pausedLeft : ui.timer.end - Date.now();

  let tick = null;
  function startTimer(id, min = 5) {
    ui.timer = { id, total: min * 60000, end: Date.now() + min * 60000, pausedLeft: null, from: ui.overlay };
    ui.overlay = 'timer';
    clearInterval(tick);
    tick = setInterval(() => {
      if (ui.overlay !== 'timer' || !ui.timer) return clearInterval(tick);
      const left = timerLeft();
      if (left <= 0) { clearInterval(tick); renderOverlay(); return; }
      const r = $('#ring'), tl = $('#tleft');
      if (r) r.setAttribute('stroke-dashoffset', 2 * Math.PI * 92 * (1 - left / ui.timer.total));
      if (tl) tl.textContent = fmt(left);
    }, 500);
    renderOverlay();
  }
  function closeTimer() {
    clearInterval(tick);
    const back = ui.timer?.from === 'focus' ? 'focus' : null;
    ui.timer = null; ui.overlay = back;
    renderOverlay(); render();
  }

  /* Schlüpf-Warteschlange steckt im Speicherstand: jedes neue Tier hat welcomed:false,
     bis sein Schlüpf-Fenster bestätigt wurde. Übersteht Neuladen, schnelles Tippen und „Rückgängig“. */
  const pendingHatches = () => state.animals.filter(a => a.welcomed === false);
  function showNextHatch() {
    if (!$('#hatch').hidden || ui.moving) return;
    const a = pendingHatches()[0];
    if (!a) return;
    const cat = state.categories.find(c => c.name === a.catName);
    const el = $('#hatch');
    // Kein „Rückgängig“ während des Schlüpfens
    $('#toast').classList.remove('show'); ui.undo = null;
    const egg = A.egg(cat?.color);
    el.hidden = false;
    el.dataset.id = a.id;
    el.innerHTML = `<div class="ov-inner">
      <div class="hatch-stage">
        <div class="hatch-ground"></div>
        <div class="born-clip"><div class="born">${A.draw(a.kind, a.look)}</div></div>
        <div class="shell shell-bot left">${egg}</div>
        <div class="shell shell-bot right">${egg}</div>
        <div class="shell shell-top">${egg}</div>
        <div class="burst"><span>✨</span><span>⭐</span><span>✨</span><span>💛</span><span>⭐</span></div>
      </div>
      <div class="hatch-text"><h2>${TX.hatchHead}</h2>
        <p>Ein <b>${esc(A.KINDS[a.kind]?.baby)}</b> ist da! 💛<br><span class="muted">${esc(A.ACCS[a.look.acc]?.crochet ? 'Es trägt sogar etwas Gehäkeltes 🧶' : 'Es freut sich riesig über dich.')}</span></p>
        <label for="hatch-name"><b>Wie soll es heißen?</b></label>
        <div class="name-row"><input id="hatch-name" type="text" value="${esc(a.name)}" maxlength="24"><button data-action="hatch-dice" aria-label="Anderer Name">🎲</button></div>
        <p class="where-q"><b>Wo soll es wohnen?</b></p>
        <button class="big-btn primary choice" data-action="hatch-pick">📍 Ich suche einen Platz aus
          <small>Danach tippst du auf der Karte auf einen freien ${TX.spot}.</small></button>
        <button class="big-btn soft choice" data-action="hatch-ok">🎲 Die App sucht einen Platz aus
          <small>Du kannst den Platz später jederzeit ändern.</small></button>
      </div></div>`;
    // Knöpfe erst antippbar, wenn sie sichtbar sind (nach der Animation bzw. sofort im Ruhemodus)
    el.classList.remove('ready');
    const calm = state.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearTimeout(ui.readyT);
    ui.readyT = setTimeout(() => el.classList.add('ready'), calm ? 150 : 2400);
  }
  // mode 'pick' = selbst einen Platz aussuchen, sonst setzt die App das Tier automatisch hin
  function closeHatch(mode) {
    const el = $('#hatch');
    if (!el.classList.contains('ready')) return;   // Knöpfe erst nach der Animation (kein versehentliches Antippen)
    const a = state.animals.find(x => x.id === el.dataset.id);
    const name = $('#hatch-name')?.value.trim();
    if (a && name) a.name = name;
    if (a) a.welcomed = true;
    save();
    el.hidden = true; el.innerHTML = ''; el.classList.remove('ready');
    if (mode === 'pick' && a) { startMoving(a.id, true); return; } // nächstes Tier kommt nach dem Platzieren
    if (a && !whereIs(a.id)) { openSheet('full', a.id); return; }  // Wiese voll: fragen, wer in ein Gebäude zieht
    afterHatch();
  }
  function afterHatch() {
    refresh();
    if (pendingHatches().length) setTimeout(showNextHatch, 250);
    else { if (ui.unlock) toast(cheer()); setTimeout(checkDaily, 400); }
  }
  // Tier-Versetzen-Modus: zeigt nur die Pfoten-Plätze
  function startMoving(id, fresh, homesOnly = false) {
    ui.moving = id; ui.movingFresh = !!fresh; ui.movingHomes = !!homesOnly;
    ui.edit = false; ui.placing = null;
    if (ui.sheet) { ui.sheet = null; $('#sheet-layer').hidden = true; }
    ui.view = 'tiere';
    render();
    const m = curMap();
    const cur = whereIs(id);
    const curReg = cur?.type === 'home' ? cur.win.reg : cur?.reg;
    const target = homesOnly ? (Wd.freeWindows(m, state.animals)[0]?.reg || curReg) : fresh ? (Wd.freeAnimalSpot(m, state.animals)?.reg || curReg) : curReg;
    if (target) scrollWorldTo(target);
    $('#world-wrap')?.scrollIntoView({ block: 'center' });
  }
  function endMoving() {
    const fresh = ui.movingFresh;
    ui.moving = null; ui.movingFresh = false; ui.movingHomes = false;
    if (fresh) afterHatch(); else render();
  }
  // Wesen auf einen Wiesenplatz setzen. Sitzt dort schon jemand: mode 'swap' = bekommt meinen bisherigen Platz
  // (hatte ich keinen: Tierhaus), mode 'away' = zieht ins Tierhaus/Feenhaus.
  function moveToSpot(id, target, mode = 'swap') {
    const m = curMap(), a = state.animals.find(x => x.id === id);
    m.homes ||= {}; m.animalSpots ||= {};
    const mine = whereIs(id), occ = Wd.placeAnimals(m, state.animals).find(p => p.spot === target);
    const other = occ && occ.id !== id ? state.animals.find(x => x.id === occ.id) : null;
    if (other) {
      if (mode === 'swap' && mine?.type === 'home') { m.homes[other.id] = { w: mine.win.id, at: Date.now() }; delete m.animalSpots[other.id]; }
      else if (mode === 'swap' && mine?.type === 'spot') { m.animalSpots[other.id] = mine.spot; delete m.homes[other.id]; }
      else { delete m.animalSpots[other.id]; delete m.homes[other.id]; (m.away ||= {})[other.id] = Date.now(); }
    }
    m.animalSpots[id] = target; delete m.homes[id]; delete m.away?.[id];
    save();
    endMoving();
    const g = document.querySelector(`.w-anim[data-id="${id}"]`);
    if (g) { g.classList.add('spot'); setTimeout(() => g.classList.remove('spot'), 2500); }
    const wo = other && whereIs(other.id);
    const gone = !other ? '' : !wo ? ` ${other.name} kuschelt jetzt im ${TX.home}.` : wo.type === 'home' ? ` ${other.name} zieht dafür ins Haus.` : ` ${other.name} sitzt jetzt auf dem alten Platz.`;
    toast(`${a?.name || 'Dein ' + TX.creature} wohnt jetzt hier 🏡${gone}`);
  }

  // ---------- Toast & Effekte ----------
  let toastT = null;
  function toast(msg, undo) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-action="undo">Rückgängig</button>' : ''}`;
    ui.undo = undo || null;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.classList.remove('show'); ui.undo = null; }, undo ? 5000 : 2600);
  }
  function celebrate(ev, heavy) {
    if (state.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = ev?.clientX || innerWidth / 2, y = ev?.clientY || innerHeight / 2;
    const fx = $('#fx');
    const sparks = heavy ? (ED.heavySparks || ['💜', '✨', '🌟', '💛', '💎']) : (ED.sparks || ['💛', '✨', '🍀', '⭐', '🐾', '🍫', '💧', '🌲']);
    for (let i = 0; i < (heavy ? 14 : 7); i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = pick(sparks);
      s.style.left = (x - 11 + (Math.random() * 40 - 20)) + 'px';
      s.style.top = (y - 11) + 'px';
      s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      s.style.animationDelay = (i * 40) + 'ms';
      fx.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  // ---------- Import / Export ----------
  // Gibt true zurück, wenn das Backup gespeichert/geteilt wurde (false = abgebrochen)
  async function exportData(prefix = ED.backupPrefix || 'animalfarming-backup') {
    const data = JSON.stringify({ type: 'pfoetchenplan-backup', edition: EDITION_ID, exportedAt: new Date().toISOString(), state }, null, 1);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const name = `${prefix}-${stamp}.json`;
    const file = new File([data], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'AnimalFarmingToDoList-Backup' });
        return true;
      }
    } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return true;
  }

  let pendingImport = null;
  function handleImport(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { toast('Die Datei konnte ich nicht lesen 😕'); return; }
    if (data.type === 'pfoetchenplan-backup' && data.state) {
      // Backup aus der anderen Edition (Tiere ↔ Feen) passt nicht zusammen → lieber nicht laden
      const from = data.edition || data.state.edition || 'tiere';
      if (from !== EDITION_ID) { toast(`Dieses Backup gehört zur anderen App-Version (${from === 'tiere' ? 'AnimalFarming' : 'Feenwald'}).`); return; }
      pendingImport = data.state;
      openSheet('confirmImport');
      return;
    }
    // Listen-Import: fügt NUR hinzu – löscht oder überschreibt nie etwas.
    if (data.type === 'pfoetchenplan-liste' && Array.isArray(data.lists)) {
      let n = 0, skipped = 0, newCats = 0;
      data.lists.forEach(l => {
        if (!l || !String(l.name || '').trim()) return;
        let c = state.categories.find(x => norm(x.name) === norm(l.name));
        if (!c) {
          // neue Kategorie: noch freies Tier und freie Farbe wählen (sofern die Datei keine vorgibt)
          const usedA = state.categories.map(x => x.animal), usedC = state.categories.map(x => x.color);
          const freeA = Object.keys(A.KINDS).filter(k => !usedA.includes(k)), freeC = COLORS.filter(x => !usedC.includes(x));
          c = { id: uid(), name: String(l.name).trim(), color: l.color || (freeC[0] || pick(COLORS)),
            animal: A.KINDS[l.animal] ? l.animal : (freeA[0] || 'pinguin') };
          state.categories.push(c);
          newCats++;
        }
        (l.tasks || []).forEach(t => {
          if (!t || !String(t.title || '').trim()) return;
          // gleiche Aufgabe in derselben Kategorie gibt es schon → nicht doppelt anlegen
          if (state.tasks.some(x => x.catId === c.id && norm(x.title) === norm(t.title))) { skipped++; return; }
          const task = {
            id: uid(), catId: c.id, title: t.title, note: t.note || '', important: !!t.important, today: false,
            ...(validDue(t.due) ? { due: t.due } : {}), ...(t.heavy ? { heavy: true } : {}),
            ...(validRepeat(t.repeat) ? { repeat: { unit: t.repeat.unit, every: t.repeat.every } } : {}),
            done: false, rewarded: false, createdAt: Date.now(),
            subtasks: (t.subtasks || []).map(s => ({ id: uid(), title: s.title || s, done: !!s.done, rewarded: !!s.done, doneAt: s.done ? Date.now() : null })),
          };
          state.tasks.push(task);
          if (t.done) { completeTask(task); task.doneAt = 0; } // zählt nicht als "heute"
          n++;
        });
      });
      save(); refresh();
      ui.unlock = null;
      toast(`${n} Aufgaben neu${newCats ? `, ${newCats} neue Kategorie${newCats > 1 ? 'n' : ''}` : ''}${skipped ? ` · ${skipped} waren schon da` : ''} 📋`);
      showNextHatch();
      return;
    }
    toast('Das ist kein Backup und keine Liste für diese App 🤔');
  }

  // ---------- Aktionen ----------
  const act = {
    nav: el => {
      if (ui.full) setFull(false, true);
      // Wer beim Versetzen die Ansicht wechselt, bricht ab – das Tier behält seinen Platz,
      // und wartende Schlüpf-Fenster kommen trotzdem.
      if (ui.moving) { ui.moving = null; const fresh = ui.movingFresh; ui.movingFresh = false; if (fresh) setTimeout(showNextHatch, 250); }
      if (el.dataset.view !== 'tiere') ui.arrange = false;
      ui.view = el.dataset.view; closeAllForNav(); render(); scrollTo(0, 0);
    },
    toggle: (el, ev) => toggleTask(el.dataset.id, ev),
    'open-task': el => openSheet('task', el.dataset.id),
    'close-sheet': () => closeSheet(),
    collapse: el => { const c = state.settings.collapsed; c[el.dataset.cat] = !c[el.dataset.cat]; save(); render(); },
    'show-more': el => { const s = state.settings.showMore; s[el.dataset.cat] = !s[el.dataset.cat]; save(); render(); },
    'imp-all': () => { state.settings.impAll = !state.settings.impAll; save(); render(); },
    'imp-open': () => { state.settings.impOpen = !state.settings.impOpen; save(); render(); },
    'show-done': el => { const s = state.settings.showDone; s[el.dataset.cat] = !s[el.dataset.cat]; save(); render(); },
    'close-tip': () => { state.settings.tipClosed = true; save(); render(); },
    add: () => { ui.addDraft = ''; ui.addImp = false; ui.addToday = false; ui.addHeavy = false; ui.addDue = ''; ui.addRep = null; openSheet('add'); setTimeout(() => $('[data-key="dump"]')?.focus(), 50); },
    'add-cat': el => { ui.addCat = el.dataset.cat; renderSheet(); },
    'add-imp': () => { ui.addImp = !ui.addImp; renderSheet(); },
    'add-today': () => { ui.addToday = !ui.addToday; renderSheet(); },
    'add-heavy': () => { ui.addHeavy = !ui.addHeavy; renderSheet(); },
    'add-save': () => {
      const lines = ui.addDraft.split('\n').map(l => l.replace(/^\s*[-•*·]\s*/, '').trim()).filter(Boolean);
      if (!lines.length) { toast('Schreib erst etwas auf ✏️'); return; }
      const extra = () => ({ ...(validDue(ui.addDue) ? { due: ui.addDue } : {}), ...(ui.addHeavy ? { heavy: true } : {}), ...(validRepeat(ui.addRep) ? { repeat: { ...ui.addRep } } : {}) });
      lines.forEach(title => state.tasks.push({ id: uid(), catId: ui.addCat, title, note: '', important: ui.addImp, today: ui.addToday, done: false, subtasks: [], createdAt: Date.now(), ...extra() }));
      ui.addDraft = '';
      save(); closeSheet();
      toast(lines.length === 1 ? 'Aufgabe eingetragen 📝' : `${lines.length} Aufgaben eingetragen 📝`);
    },
    'pick-today': () => openSheet('pickToday'),
    pick: el => { const t = taskById(el.dataset.id); if (t) { t.today = !t.today; save(); refresh(); } },
    't-imp': el => { const t = taskById(el.dataset.id); t.important = !t.important; save(); refresh(); },
    't-today': el => { const t = taskById(el.dataset.id); t.today = !t.today; save(); refresh(); },
    't-heavy': el => { const t = taskById(el.dataset.id); if (!t) return; if (t.heavy) delete t.heavy; else t.heavy = true; save(); refresh(); },
    't-due-clear': el => { const t = taskById(el.dataset.id); if (t) { delete t.due; save(); refresh(); } },
    // --- Wiederholen, Warten, Vorlagen ---
    't-rep': el => { const t = taskById(el.dataset.id); if (!t) return; const r = pickRepeat(t.repeat, el); if (r) t.repeat = r; else delete t.repeat; save(); refresh(); },
    'add-rep': el => { ui.addRep = pickRepeat(ui.addRep, el); renderSheet(); },
    't-wait': el => {
      const t = taskById(el.dataset.id); if (!t || t.done) return;
      if (t.wait) { delete t.wait; save(); refresh(); toast('Es geht weiter ▶︎'); return; }
      t.wait = { for: '', until: null };
      ui.refocus = 'wait-for';
      save(); refresh();
    },
    't-wait-clear': el => { const t = taskById(el.dataset.id); if (t?.wait) { t.wait.until = null; save(); refresh(); } },
    'show-wait': el => { const s = state.settings.showWait; s[el.dataset.cat] = !s[el.dataset.cat]; save(); render(); },
    'tpl-save': el => {
      const t = taskById(el.dataset.id); if (!t) return;
      const old = tplOf(t);
      const p = { id: old?.id || uid(), title: t.title.trim() || 'Vorlage', catId: t.catId, important: !!t.important, note: t.note || '',
        subtasks: t.subtasks.map(s => s.title.trim()).filter(Boolean),
        ...(t.heavy ? { heavy: true } : {}), ...(validRepeat(t.repeat) ? { repeat: { ...t.repeat } } : {}) };
      if (old) state.templates[state.templates.indexOf(old)] = p; else state.templates.push(p);
      save(); refresh();
      toast(old ? `Vorlage „${p.title}“ aktualisiert 📋` : 'Als Vorlage gespeichert 📋 Benutzen: in Listen über das 📋 neben „+ Aufgabe hinzufügen“.');
    },
    // Vorlagen-Auswahl öffnen: data-cat = neue Aufgabe in dieser Liste, data-into = Schritte in diese Aufgabe
    'tpl-pick': el => openSheet('tplPick', el.dataset.into ? { into: el.dataset.into } : { cat: el.dataset.cat }),
    'tpl-back': () => { const a = ui.sheet?.arg; if (a?.into && taskById(a.into)) openSheet('task', a.into); else closeSheet(); },
    // Vorlage benutzen – je nachdem, woher man kommt
    'tpl-apply': el => {
      const p = tplById(el.dataset.id); if (!p) return;
      const arg = ui.sheet?.name === 'tplPick' ? ui.sheet.arg || {} : {};
      const into = arg.into && taskById(arg.into);
      if (into) {
        const have = new Set(into.subtasks.map(s => norm(s.title)));
        const add = p.subtasks.map(s => String(s).trim()).filter(s => s && !have.has(norm(s)));
        add.forEach(title => into.subtasks.push({ id: uid(), title, done: false }));
        if (add.length && into.done) { into.done = false; into.doneAt = null; }   // neue offene Schritte → Aufgabe wieder offen
        save(); render();
        openSheet('task', into.id);
        toast(add.length ? `${add.length} ${add.length === 1 ? 'Schritt' : 'Schritte'} aus „${p.title}“ eingefügt 📋` : 'Diese Schritte sind alle schon da 🙂');
        return;
      }
      taskFromTemplate(p, arg.cat || p.catId);
    },
    'tpl-new': () => {
      const back = ui.sheet?.name === 'tplPick' ? ui.sheet : null;
      const cat = back?.arg?.cat || (back?.arg?.into && taskById(back.arg.into)?.catId) || state.categories[0]?.id;
      const p = { id: uid(), title: '', catId: cat, important: false, note: '', subtasks: [] };
      state.templates.push(p);
      openSheet('tpl', p.id);   // (räumt nichts auf, weil es die Vorlage selbst ist)
      ui.tplDraft = p.id; ui.tplBack = back;
      renderSheet();
      setTimeout(() => $('[data-key="tpl-title"]')?.focus(), 60);
    },
    'tpl-edit': el => { if (!tplById(el.dataset.id)) return; ui.tplBack = null; ui.tplDraft = null; openSheet('tpl', el.dataset.id); },
    'tpl-done': () => {
      const back = ui.tplBack;
      if (back) { ui.tplDraft = null; ui.tplBack = null; openSheet(back.name, back.arg); return; }
      const p = tplById(ui.sheet?.arg), draft = ui.tplDraft === p?.id;
      closeSheet();
      if (p && draft && tplById(p.id)) toast(`Vorlage „${p.title || 'Ohne Namen'}“ gespeichert 📋`);
    },
    'tpl-del': el => {
      const p = tplById(el.dataset.id); if (!p) return;
      const snap = clone(state), back = ui.tplBack, draft = ui.tplDraft === p.id;
      state.templates = state.templates.filter(x => x !== p);
      save();
      if (back) openSheet(back.name, back.arg); else closeSheet();
      if (draft) toast('Neue Vorlage verworfen');
      else toast('Vorlage gelöscht', () => { restore(snap); });
    },
    'tpl-cat': el => { const p = tplById(ui.sheet?.arg); if (p) { p.catId = el.dataset.cat; save(); refresh(); } },
    'tpl-imp': el => { const p = tplById(el.dataset.id); if (p) { p.important = !p.important; save(); refresh(); } },
    'tpl-heavy': el => { const p = tplById(el.dataset.id); if (!p) return; if (p.heavy) delete p.heavy; else p.heavy = true; save(); refresh(); },
    'tpl-rep': el => { const p = tplById(el.dataset.id); if (!p) return; const r = pickRepeat(p.repeat, el); if (r) p.repeat = r; else delete p.repeat; save(); refresh(); },
    'tpl-sub-move': el => { const p = tplById(el.dataset.id); if (p && swap(p.subtasks, +el.dataset.i, +el.dataset.d)) { save(); refresh(); } },
    'tpl-sub-del': el => { const p = tplById(el.dataset.id); if (p) { p.subtasks.splice(+el.dataset.i, 1); save(); refresh(); } },
    'sub-move': el => {
      const t = taskById(el.dataset.id); if (!t) return;
      if (swap(t.subtasks, t.subtasks.findIndex(s => s.id === el.dataset.sub), +el.dataset.d)) { save(); refresh(); }
    },
    'plan-open': () => { state.settings.planOpen = state.settings.planOpen === false; save(); render(); },
    'cat-move': el => {
      const a = state.categories, i = a.findIndex(c => c.id === el.dataset.id), j = i + +el.dataset.d;
      if (i < 0 || j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
      save(); refresh();
    },
    'cat-create': el => {
      const c = catById(el.dataset.id);
      closeSheet();
      if (c) toast(`Kategorie „${c.name}“ erstellt ${TX.paw}`);
    },
    'land-toggle': el => {
      const id = el.dataset.id, m = curMap();
      if (!ownsLand(id)) return;
      m.landOff = landHidden(id) ? m.landOff.filter(x => x !== id) : [...(m.landOff || []), id];
      save(); refresh();
      toast(landHidden(id) ? `${Wd.byId[id].name} ist ausgeblendet. Du kannst es jederzeit wieder zeigen.` : `${Wd.byId[id].name} ist wieder da ✨`);
    },
    'shop-regions': () => { ui.shopGroup = 'gebiete'; openSheet('shop'); },
    'w-full': () => setFull(!ui.full),
    't-cat': el => { const t = taskById(ui.sheet.arg); t.catId = el.dataset.cat; save(); refresh(); },
    't-del': el => {
      const snap = clone(state);
      state.tasks = state.tasks.filter(t => t.id !== el.dataset.id);
      save(); closeSheet();
      toast('Aufgabe gelöscht', () => { restore(snap); });
    },
    'sub-toggle': (el, ev) => toggleSub(el.dataset.id, el.dataset.sub, ev),
    'sub-del': el => { const t = taskById(el.dataset.id); t.subtasks = t.subtasks.filter(s => s.id !== el.dataset.sub); save(); refresh(); },
    focus: () => startFocus(),
    'focus-skip': () => {
      ui.focus.split = false;
      ui.focus.skipped.push(ui.focus.id);
      let p = focusPool();
      if (!p.length) { ui.focus.skipped = [ui.focus.id]; p = focusPool(); }
      if (!p.length) { toast('Das ist gerade die einzige offene Aufgabe 🙂'); ui.focus.skipped = []; return; }
      ui.focus.id = pick(p).id; renderOverlay();
    },
    'focus-sub': (el, ev) => toggleSub(el.dataset.id, el.dataset.sub, ev),
    'focus-smaller': () => { ui.focus.split = true; ui.refocus = 'focus-sub-add'; renderOverlay(); },
    'focus-split-done': () => { ui.focus.split = false; renderOverlay(); },
    'ov-close': () => { ui.overlay = null; ui.focus = null; renderOverlay(); render(); },
    timer: el => { if (ui.sheet) { ui.sheet = null; $('#sheet-layer').hidden = true; } startTimer(el.dataset.id); },
    'timer-set': el => startTimer(ui.timer.id, +el.dataset.m),
    'timer-again': () => startTimer(ui.timer.id, 5),
    'timer-pause': () => {
      const tm = ui.timer;
      if (tm.pausedLeft != null) { tm.end = Date.now() + tm.pausedLeft; tm.pausedLeft = null; }
      else tm.pausedLeft = tm.end - Date.now();
      renderOverlay();
    },
    'timer-close': () => closeTimer(),
    'hatch-dice': () => { const a = state.animals.find(x => x.id === $('#hatch')?.dataset.id); $('#hatch-name').value = A.randomName(a?.kind); },
    'hatch-ok': () => closeHatch(),
    undo: () => { if (ui.undo) { ui.undo(); ui.undo = null; $('#toast').classList.remove('show'); } },
    'open-animal': el => openSheet('animal', el.dataset.id),
    hop: el => { const s = el.querySelector('svg'); s.classList.remove('hop-now'); void s.offsetWidth; s.classList.add('hop-now'); },
    'a-fur': el => { const a = state.animals.find(x => x.id === el.dataset.id); a.look.fur = +el.dataset.i; save(); refresh(); },
    // --- Wiese & Laden ---
    shop: () => { if (ui.sheet?.name === 'shop') return; openSheet('shop'); },
    'shop-group': el => { ui.shopGroup = el.dataset.g; renderSheet(); },
    // Kaufen & Freischalten öffnen immer erst die Bestätigung
    buy: el => { ui.buyFrom = ui.sheet?.name || null; openSheet('confirmBuy', { kind: 'gadget', id: el.dataset.id }); },
    'buy-cancel': () => { if (ui.buyFrom === 'shop') openSheet('shop'); else closeSheet(); },
    'buy-ok': () => purchase(false),
    'buy-voucher': () => purchase(true),
    'gift-claim': () => {
      const d = state.daily, n = d.days % 7;
      if (n === 6) { showGift(true); return; }
      const amt = GIFT_AMOUNTS[n];
      state.pebbles = (state.pebbles || 0) + amt;
      d.days = n + 1; d.last = giftDay();
      save(); closeGift();
      toast(`+${amt} ${amt === 1 ? TX.cur : TX.curN} ${TX.curIcon} – noch ${6 - n} ${6 - n === 1 ? 'Tag' : 'Tage'} bis zur ${TX.chest}`);
    },
    'gift-pick': el => {
      const d = state.daily;
      d.days = 0; d.last = giftDay(); d.chests = (d.chests || 0) + 1;
      if (el.dataset.k === 'premium' && ui.giftPrem) {
        const id = ui.giftPrem;
        state.inv[id] = (state.inv[id] || 0) + 1;
        ui.giftPrem = null;
        save(); $('#gift').hidden = true; $('#gift').innerHTML = '';
        startPlacing(id);
        toast(`${Wd.byId[id].name} gehört dir! Tippe auf einen ✨ Himmelsplatz.`);
        return;
      }
      state.vouchers = (state.vouchers || 0) + 1;
      save(); closeGift();
      toast('Wunsch-Gutschein erhalten! ✨ Im Laden kannst du ihn bei jedem Kauf einlösen.');
    },
    'gift-info': () => toast(`🎁 ${state.daily.days % 7}/7 Tage gesammelt – noch ${7 - state.daily.days % 7} bis zur Schatztruhe`),
    place: el => startPlacing(el.dataset.id),
    'place-cancel': () => { ui.placing = null; render(); },
    'w-unlock': el => {
      const id = Wd.regionById[el.dataset.r] ? el.dataset.r : Wd.nextRegion(curMap().unlocked)?.id;
      if (!id || curMap().unlocked.includes(id)) return;
      ui.buyFrom = ui.sheet?.name || null;
      openSheet('confirmBuy', { kind: 'region', id });
    },
    'w-edit': () => { ui.edit = !ui.edit; ui.arrange = false; if (!ui.edit) ui.placing = null; render(); },
    // Umzieh-Modus: Wesen antippen → woanders hinsetzen oder ins Tierhaus/Feenhaus (bleibt an, bis „Fertig“)
    'w-arrange': () => {
      ui.arrange = !ui.arrange; ui.edit = false; ui.placing = null;
      if (ui.moving && !ui.movingFresh) { ui.moving = null; ui.movingHomes = false; }
      render();
      if (ui.arrange) $('#world-box')?.scrollIntoView({ block: 'center', behavior: state.settings.calm ? 'auto' : 'smooth' });
    },
    'arrange-pick': el => openSheet('arrange', el.dataset.id),
    'send-away': el => {
      const id = el.dataset.id, a = state.animals.find(x => x.id === id), m = curMap();
      if (!a) return;
      m.away ||= {}; m.away[id] = Date.now();
      delete m.animalSpots?.[id]; delete m.homes?.[id];
      save(); closeSheet();
      toast(`${a.name} kuschelt jetzt im ${TX.home} 🏡`);
    },
    'swap-do': el => {
      const o = ui.sheet?.arg; if (!o) return;
      ui.sheet = null; $('#sheet-layer').hidden = true;
      moveToSpot(o.id, o.target, el.dataset.mode);
    },
    'w-go': el => {
      const r = el.dataset.r;
      if (!curMap().unlocked.includes(r)) { act['w-unlock'](el); return; }
      scrollWorldTo(r, true);
    },
    'w-slot': el => {
      const id = el.dataset.slot;
      if (ui.placing) {
        const sl = Wd.slotById[id], g = Wd.byId[ui.placing];
        if (!sl || !g || !!g.sky !== sl.sky) return;
        if (curMap().slots[id]) { toast('Der Platz ist schon belegt – such dir einen freien aus.'); return; }
        curMap().slots[id] = ui.placing;
        ui.placing = null;
        save(); render();
        toast(`${g.name} steht jetzt auf deiner ${TX.meadow} ✨`);
        return;
      }
      openSheet('slot', id);
    },
    'w-gadget': el => {
      if (ui.edit || ui.placing) { act['w-slot'](el); return; }
      const g = Wd.byId[curMap().slots[el.dataset.slot]];
      if (g) toast(g.name);
    },
    'w-animal': el => {
      const a = state.animals.find(x => x.id === el.dataset.id);
      if (!a) return;
      if (ui.arrange && !ui.moving) { openSheet('arrange', a.id); return; }
      el.classList.remove('hop-now'); void getComputedStyle(el).animationName; el.classList.add('hop-now');
      const wh = whereIs(a.id);
      mapSay(el, `${a.name} · ${A.KINDS[a.kind]?.baby || ''}${wh?.type === 'home' ? ' · 🏰 ' + wh.win.name : ''} 💛`);
    },
    'w-find': el => {
      const f = curMap().finds.find(x => x.id === el.dataset.id);
      const d = f && Wd.findById[f.type];
      if (d) mapSay(el, `Fundstück: ${d.name} 🔍`);
    },
    'slot-clear': el => { const out = moveOutOf(el.dataset.slot); delete curMap().slots[el.dataset.slot]; save(); refresh(); movedOutToast(out); },
    'slot-put': el => { let out = []; if (available(el.dataset.id) > 0) { out = moveOutOf(el.dataset.slot); curMap().slots[el.dataset.slot] = el.dataset.id; save(); } closeSheet(); movedOutToast(out); },
    'a-stone': el => { const a = state.animals.find(x => x.id === el.dataset.id); a.look.stone = +el.dataset.i; save(); refresh(); },
    'a-acc': el => { const a = state.animals.find(x => x.id === el.dataset.id); a.look.acc = el.dataset.acc; save(); refresh(); },
    // Tier auf der Karte suchen: zur Wiese, zum Gebiet scrollen, Tier mittig zeigen und aufleuchten lassen
    'show-on-map': el => {
      const a = state.animals.find(x => x.id === el.dataset.id);
      if (!a) return;
      ui.sheet = null; $('#sheet-layer').hidden = true;
      ui.edit = false; ui.placing = null; ui.view = 'tiere';
      render();
      const g = document.querySelector(`.w-anim[data-id="${a.id}"]`), wrap = $('#world-wrap');
      if (!wrap) return;
      const wh0 = whereIs(a.id);
      if (!g && wh0?.type === 'home') {
        const h = document.querySelector(`.w-home[data-b="${wh0.win.b}"]`);
        if (h) { scrollWorldTo(h.closest('.w-region').dataset.r); h.classList.add('spot'); setTimeout(() => h.classList.remove('spot'), 4200); }
        toast(`${a.name} wohnt im Haus: ${wh0.win.name} 🏰 (schaut heute nicht aus dem Fenster)`); return;
      }
      if (!g) { toast(`${a.name} kuschelt gerade im ${TX.home} 🏡 – über „Umziehen“ findest du einen Platz auf der ${TX.meadow} oder in einem Haus.`); return; }
      scrollWorldTo(g.closest('.w-region').dataset.r);
      requestAnimationFrame(() => {
        const ar = g.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
        if (ar.width) wrap.scrollLeft += (ar.left + ar.width / 2) - (wr.left + wr.width / 2);
        ui.worldX = wrap.scrollLeft;
        wrap.scrollIntoView({ block: 'center', behavior: state.settings.calm ? 'auto' : 'smooth' });
        g.classList.add('spot');
        setTimeout(() => g.classList.remove('spot'), 4200);
      });
      toast(`Hier ist ${a.name}! 💛`);
    },
    'a-color': el => { const a = state.animals.find(x => x.id === el.dataset.id); a.look.color = el.dataset.color; save(); refresh(); },
    theme: el => { state.settings.theme = el.dataset.id; save(); render(); },
    calm: () => { state.settings.calm = !state.settings.calm; save(); render(); },
    size: el => { state.settings.size = el.dataset.id; save(); render(); },
    'critter-filter': el => { ui.critterFilter = el.dataset.id; render(); },
    'search-clear': () => { ui.search = ''; updateSearch(); const i = $('[data-key="search"]'); if (i) { i.value = ''; i.focus(); } },
    season: el => {
      const id = el.dataset.id || '';
      if (id) state.settings.season = id; else delete state.settings.season;
      save(); render();
      const o = SEASON_OPTS.find(x => x[0] === id);
      toast(id ? `${o[1]} Jetzt ist ${o[2]} – auf der ganzen Karte.` : 'Die Jahreszeit folgt wieder dem Kalender.');
    },
    per: el => { const s = state.settings; s.perBaby = Math.min(5, Math.max(1, s.perBaby + +el.dataset.d)); save(); render(); },
    'edit-cat': el => openSheet('cat', el.dataset.id),
    'new-cat': () => {
      const used = state.categories.map(c => c.animal);
      const free = Object.keys(A.KINDS).filter(k => !used.includes(k));
      const c = { id: uid(), name: 'Neue Liste', color: pick(COLORS), animal: free.length ? pick(free) : Object.keys(A.KINDS)[0] };
      state.categories.push(c); save(); render();
      ui.catDraft = c.id;            // noch „neu“: unten steht „Kategorie erstellen“
      openSheet('cat', c.id);
      setTimeout(() => { const i = $('[data-input="cat-name"]'); i?.focus(); i?.select(); }, 60);
    },
    'cat-color': el => { catById(el.dataset.id).color = el.dataset.color; save(); refresh(); },
    'cat-animal': el => { catById(el.dataset.id).animal = el.dataset.kind; save(); refresh(); },
    'cat-del': el => {
      const id = el.dataset.id;
      if (ui.catDraft === id && !state.tasks.some(t => t.catId === id)) {   // neue, leere Kategorie: einfach verwerfen
        state.categories = state.categories.filter(c => c.id !== id);
        save(); closeSheet(); toast('Neue Kategorie verworfen');
        return;
      }
      if (ui.confirm !== 'cat-' + id) { ui.confirm = 'cat-' + id; renderSheet(); return; }
      const snap = clone(state);
      state.categories = state.categories.filter(c => c.id !== id);
      state.tasks = state.tasks.filter(t => t.catId !== id);
      save(); closeSheet();
      toast('Kategorie gelöscht', () => { restore(snap); });
    },
    export: () => exportData(),
    import: () => $('#file-in').click(),
    'import-replace': () => { if (pendingImport) { state = sanitizeRewards(migrate(pendingImport)); pendingImport = null; ui.homesNotice = null; migrateHomes(); save(); } closeSheet(); toast(ui.homesNotice ? `Backup geladen 💾 ${ui.homesNotice.moved.length} ${TX.creatures} wohnen jetzt in Gebäuden, ${ui.homesNotice.hidden.length} im ${TX.home}. Niemand ist verloren gegangen.` : 'Backup geladen 💾'); ui.homesNotice = null; },
    // Nur Plätze aus einem Backup übernehmen: Wesen ziehen zurück in ihr altes Gebiet (Häuser bleiben, wie sie sind)
    'import-spots': () => {
      const m = curMap(), old = pendingImport?.world?.maps?.[0]?.animalSpots || {};
      m.animalSpots ||= {};
      let back = 0, full = 0;
      state.animals.forEach(a => {
        const pin = old[a.id], reg = pin && String(pin).split(':')[0];
        if (!reg || !m.unlocked?.includes(reg)) return;
        const wh = whereIs(a.id);
        if (wh?.type === 'home' || (wh?.type === 'spot' && wh.reg === reg)) return;
        const free = Wd.freeSpotsIn(m, state.animals, reg);
        const sp = free.find(x => x.id === pin) || free[0];
        if (!sp) { full++; return; }
        m.animalSpots[a.id] = sp.id; delete m.homes?.[a.id]; delete m.away?.[a.id]; back++;
      });
      pendingImport = null; save(); closeSheet();
      toast(back ? `${back} ${back > 1 ? TX.creatures + ' sind' : TX.creature + ' ist'} zurück in ${back > 1 ? 'ihrem' : 'seinem'} alten Gebiet 🏡${full ? ` · ${full} ${full > 1 ? 'haben' : 'hat'} dort keinen Platz mehr gefunden` : ''}` : `Alle ${TX.creatures} wohnen schon da, wo sie im Backup waren 🙂`);
    },
    'import-animals': () => {
      const have = new Set(state.animals.map(a => a.id));
      const neu = (pendingImport?.animals || []).filter(a => a && A.KINDS[a.kind] && !have.has(a.id));
      state.animals.push(...neu);
      state.animals.sort((a, b) => (a.bornAt || 0) - (b.bornAt || 0));
      pendingImport = null; save(); closeSheet();
      toast(neu.length ? `${neu.length} ${TX.creatures} sind umgezogen ${TX.paw}` : `Diese ${TX.creatures} wohnen schon alle hier 🙂`);
    },
    // --- Einführung ---
    'intro-next': () => showIntro(ui.introPage + 1),
    'intro-prev': () => showIntro(ui.introPage - 1),
    'intro-done': () => closeIntro(),
    'intro-open': () => showIntro(0),
    'news-next': () => showNews(ui.news.from, ui.news.page + 1, ui.news.replay),
    'news-prev': () => showNews(ui.news.from, ui.news.page - 1, ui.news.replay),
    'news-done': () => closeNews(),
    'news-open': el => showNews(+el.dataset.n - 1, 0, true),
    'news-reset': () => { state.settings.newsSeen = 0; save(); toast('Beim nächsten Öffnen der App kommen die Neuigkeiten wieder.'); },
    'intro-reset': () => { state.settings.introSeen = false; save(); toast('Beim nächsten Öffnen der App kommt die Einführung wieder.'); },
    // --- Tiere versetzen ---
    'hatch-pick': () => closeHatch('pick'),
    'move-animal': el => startMoving(el.dataset.id, false),
    'move-cancel': () => endMoving(),
    'w-aspot': el => {
      if (!ui.moving) return;
      const m = curMap(), id = ui.moving, target = el.dataset.spot, isHouse = /^[rs]:/.test(target);
      m.homes ||= {};
      const mine = whereIs(id), a = state.animals.find(x => x.id === id);
      if (isHouse) {
        // Haus: nächster freier Platz; wohnt das Wesen schon hier, bleibt alles, wie es ist
        const B = Wd.buildingsWith(m, state.animals).find(x => x.b === target);
        if (!B) return;
        if (!B.residents.some(h => h.id === id)) {
          const used = new Set(B.residents.map(h => h.w));
          let n = 0; while (used.has(`${target}:${n}`) && n < B.cap) n++;
          if (n >= B.cap) { toast(`${B.name} ist voll (${B.cap} von ${B.cap}). Probier ein anderes 🏠.`); return; }
          m.homes[id] = { w: `${target}:${n}`, at: Date.now() }; delete m.animalSpots[id]; delete m.away?.[id];
        }
        save(); endMoving();
        toast(`${a?.name || 'Dein ' + TX.creature} wohnt jetzt im Haus: ${B.name} 🏰`);
        return;
      }
      const occ = Wd.placeAnimals(m, state.animals).find(p => p.spot === target);
      // Platz besetzt: erst fragen – tauschen oder das andere Wesen ins Tierhaus/Feenhaus
      if (occ && occ.id !== id) { openSheet('swapAsk', { id, occ: occ.id, target }); return; }
      moveToSpot(id, target);
    },
    'w-house': el => { el.classList.remove('hop-now'); void getComputedStyle(el).animationName; el.classList.add('hop-now'); openSheet('house', el.dataset.b); },
    'open-house': el => openSheet('house', el.dataset.b),
    'full-pick': el => {
      const id = el.dataset.id;
      if (!Wd.freeWindows(curMap(), state.animals).length) return;
      ui.sheet = null; $('#sheet-layer').hidden = true;
      startMoving(id, true, true);
    },
    'full-shop': () => {
      ui.sheet = null; $('#sheet-layer').hidden = true;
      afterHatch();
      ui.shopGroup = homeShopGroup() || ui.shopGroup;
      openSheet('shop');
    },
    'flag-color': el => {
      const m = curMap(); m.flags ||= {};
      if (el.dataset.color) m.flags[el.dataset.b] = el.dataset.color; else delete m.flags[el.dataset.b];
      save(); refresh();
    },
    // Versteckt: 5× schnell auf „Mit 💛 gemacht“ tippen
    'secret-tap': () => {
      const now = Date.now();
      ui.taps = (ui.taps || []).filter(t => now - t < 3000).concat(now);
      if (ui.taps.length >= 5 && !ui.debug) { ui.debug = true; ui.taps = []; render(); toast('Debug-Bereich freigeschaltet 🛠️'); }
    },
    'debug-backup': async () => {
      const ok = await exportData((ED.backupPrefix || 'animalfarming-backup') + '-vor-loeschen');
      if (!ok) { toast('Backup abgebrochen – es wurde nichts gelöscht.'); return; }
      ui.debugBackedUp = true; render();
    },
    'debug-cancel': () => { ui.debugBackedUp = false; render(); },
    'debug-wipe': () => {
      if (!ui.debugBackedUp) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* egal */ }
      location.reload();
    },
    'clear-done': () => {
      const n = state.tasks.filter(t => t.done).length;
      if (!n) { toast('Es gibt nichts aufzuräumen ✨'); return; }
      const snap = clone(state);
      state.tasks = state.tasks.filter(t => !t.done);
      save(); render();
      toast(`${n} erledigte Aufgaben aufgeräumt 🧹`, () => { restore(snap); });
    },
  };

  function closeAllForNav() {
    if (ui.sheet) { ui.sheet = null; $('#sheet-layer').hidden = true; }
  }

  // Am PC: Mausrad scrollt die Gebietsleiste seitwärts …
  document.addEventListener('wheel', ev => {
    const row = ev.target.closest('.region-chips');
    if (row && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { row.scrollLeft += ev.deltaY; ev.preventDefault(); }
  }, { passive: false });
  // … und die Karte lässt sich mit gedrückter Maus ziehen (am Handy wischt man ohnehin)
  let drag = null, dragMoved = false;
  document.addEventListener('mousedown', ev => {
    const w = ev.target.closest('#world-wrap');
    if (w && ev.button === 0) { drag = { w, x: ev.clientX, y: ev.clientY, rot: !!w.closest('.world-box.rot'), left: w.scrollLeft }; dragMoved = false; }
  });
  document.addEventListener('mousemove', ev => {
    if (!drag) return;
    const dx = drag.rot ? ev.clientY - drag.y : ev.clientX - drag.x;
    if (Math.abs(dx) > 5) dragMoved = true;
    if (dragMoved) drag.w.scrollLeft = drag.left - dx;
  });
  document.addEventListener('mouseup', () => { drag = null; });
  // Gedrehte Karte im Vollbild: Wischen „nach unten“ auf dem Bildschirm = seitwärts auf der Karte
  let pan = null;
  document.addEventListener('touchstart', ev => {
    const w = ev.touches.length === 1 && ev.target.closest('.world-box.rot .world-wrap');
    pan = w ? { w, y: ev.touches[0].clientY, left: w.scrollLeft, moved: false } : null;
  }, { passive: true });
  document.addEventListener('touchmove', ev => {
    if (!pan) return;
    const dy = ev.touches[0].clientY - pan.y;
    if (Math.abs(dy) > 6) pan.moved = true;
    if (pan.moved) { pan.w.scrollLeft = pan.left - dy; ev.preventDefault(); }
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (pan?.moved) { dragMoved = true; setTimeout(() => { dragMoved = false; }, 350); }
    pan = null;
  });

  document.addEventListener('click', ev => {
    if (dragMoved && ev.target.closest('#world-wrap')) { dragMoved = false; return; } // Ziehen ist kein Antippen
    const el = ev.target.closest('[data-action]');
    if (!el) return;
    const fn = act[el.dataset.action];
    if (fn) { ev.preventDefault(); fn(el, ev); }
  });

  document.addEventListener('submit', ev => {
    const f = ev.target.closest('[data-form]');
    if (!f) return;
    ev.preventDefault();
    const input = f.querySelector('input[name="t"]');
    const title = input.value.trim();
    if (!title) return;
    if (f.dataset.form === 'quick') {
      state.tasks.push({ id: uid(), catId: f.dataset.cat, title, note: '', important: false, today: false, done: false, subtasks: [], createdAt: Date.now() });
      ui.refocus = 'quick-' + f.dataset.cat;
      save(); render();
    } else if (f.dataset.form === 'tpl-sub-add') {
      const p = tplById(f.dataset.id); if (!p) return;
      p.subtasks.push(title);
      ui.refocus = 'tpl-sub-add';
      save(); refresh();
    } else if (f.dataset.form === 'sub-add') {
      const t = taskById(f.dataset.id);
      t.subtasks.push({ id: uid(), title, done: false });
      ui.refocus = ui.overlay === 'focus' && !ui.sheet ? 'focus-sub-add' : 'sub-add';
      save(); refresh();
    }
  });

  // Live-Eingaben: speichern, ohne das Sheet neu zu zeichnen (Fokus bleibt)
  document.addEventListener('input', ev => {
    const el = ev.target;
    const k = el.dataset.input;
    if (!k) return;
    const v = el.value;
    if (k === 'dump') { ui.addDraft = v; return; }
    if (k === 'search') { ui.search = v; updateSearch(); return; }
    if (k === 'due' || k === 'add-due' || k === 'wait-until') return; // Datum: erst bei „change“ übernehmen (siehe unten)
    if (k === 'tpl-title' || k === 'tpl-note') { const p = tplById(el.dataset.id); if (p) p[k === 'tpl-title' ? 'title' : 'note'] = v; }
    if (k === 'tpl-sub') { const p = tplById(el.dataset.id), i = +el.dataset.i; if (p && i < p.subtasks.length) p.subtasks[i] = v; }
    if (k === 'wait-for') { const t = taskById(el.dataset.id); if (t?.wait) t.wait.for = v; }
    if (k === 'appName') { state.settings.appName = v; save(); applySettings(); renderTop(); return; }
    if (k === 'title') { const t = taskById(el.dataset.id); if (t) t.title = v.replace(/\n/g, ' '); }
    if (k === 'note') { const t = taskById(el.dataset.id); if (t) t.note = v; }
    if (k === 'sub-title') { const s = taskById(el.dataset.id)?.subtasks.find(x => x.id === el.dataset.sub); if (s) s.title = v; }
    if (k === 'cat-name') { const c = catById(el.dataset.id); if (c) c.name = v; }
    if (k === 'animal-name') { const a = state.animals.find(x => x.id === el.dataset.id); if (a) a.name = v; }
    save(); render();
  });

  document.addEventListener('change', ev => {
    const el = ev.target, k = el.dataset?.input;
    if (k === 'add-due') { ui.addDue = validDue(el.value) || ''; return; }
    if (k === 'wait-until') {
      const t = taskById(el.dataset.id); if (!t?.wait) return;
      t.wait.until = validDue(el.value) || null;
      save(); refresh();
    }
    if (k === 'due') {
      const t = taskById(el.dataset.id); if (!t) return;
      if (validDue(el.value)) t.due = el.value; else delete t.due;
      save(); refresh();
    }
  });

  // Enter im Titel = fertig (kein Zeilenumbruch)
  document.addEventListener('keydown', ev => {
    if (!$('#intro').hidden) {
      if (ev.key === 'ArrowRight') showIntro(ui.introPage + 1);
      if (ev.key === 'ArrowLeft') showIntro(ui.introPage - 1);
      if (ev.key === 'Escape') closeIntro();
      return;
    }
    if (ev.key === 'Enter' && ev.target.dataset?.input === 'title') { ev.preventDefault(); ev.target.blur(); }
    if (ev.key === 'Enter' && ev.target.id === 'hatch-name') { ev.preventDefault(); closeHatch(); }
    if (ev.key === 'Escape' && ev.target.dataset?.input === 'search' && ui.search) { ev.preventDefault(); act['search-clear'](); return; }
    if (ev.key === 'Escape') {
      if (!$('#hatch').hidden) closeHatch();
      else if (ui.full && !ui.sheet) setFull(false);
      else if (ui.sheet) closeSheet();
      else if (ui.overlay === 'timer') closeTimer();
      else if (ui.overlay) act['ov-close']();
    }
  });

  $('#file-in').addEventListener('change', ev => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    f.text().then(handleImport);
  });

  // Nach Mitternacht oder beim Zurückkommen: Datum & Zählung aktualisieren
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (!ui.sheet) render();
    checkDaily(); // neuer Tag (ab 6 Uhr) → Tagesgeschenk
  });

  // ---------- Start ----------
  // Einmalig (Feen v22 / Tiere v20): weniger Plätze pro Gebiet. Wer keinen Platz mehr hat, zieht in ein freies Fenster
  // oder kuschelt im Tierhaus. Niemand wird gelöscht.
  function migrateHomes() {
    if (state.settings.homesV) return;
    const r = settleAnimals(true);
    state.settings.homesV = 1; save();
    if (r.moved.length || r.hidden.length) ui.homesNotice = r;
  }
  migrateHomes();
  render();
  if (newsPending() && ui.homesNotice) { ui.newsNotice = ui.homesNotice; ui.homesNotice = null; }  // steht dann in den Neuigkeiten
  if (ui.homesNotice) setTimeout(() => {
    if (!ui.homesNotice) return;
    const { moved, hidden } = ui.homesNotice; ui.homesNotice = null;
    toast(`Die ${TX.meadow} ist jetzt luftiger 🌿 ${moved.length ? `${moved.length} ${moved.length > 1 ? TX.babies + ' wohnen' : TX.baby + ' wohnt'} jetzt in ${TX.homesDat}. ` : ''}${hidden.length ? `${hidden.length} ${hidden.length > 1 ? 'kuscheln' : 'kuschelt'} im ${TX.home} (siehe unter der Karte). ` : ''}Niemand ist verloren gegangen.`);
  }, 1200);
  // Beim Start: zuerst noch nicht begrüßte Babytiere zeigen, dann das Tagesgeschenk
  setTimeout(() => {
    if (!state.settings.introSeen) showIntro(0);       // allererstes Öffnen: Einführung
    else if (newsPending()) showNews(state.settings.newsSeen || 0);   // nach einem Update: was ist neu?
    else if (pendingHatches().length) showNextHatch();
    else checkDaily();
  }, 300);
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    /* Updates zuverlässig ankommen lassen: Installierte Apps (vor allem auf dem iPhone) prüfen selten von selbst.
       Deshalb bei jedem Zurückkommen in die App nachsehen; ist eine neue Version aktiv, einmal neu laden.
       Alle Daten sind da schon gespeichert (save() nach jeder Änderung). Nicht neu laden, solange ein Fenster offen ist. */
    const hadSW = !!navigator.serviceWorker.controller;
    let updateReady = false;
    const reloadIfIdle = () => { if (updateReady && !ui.sheet && !ui.overlay && $('#hatch').hidden && $('#gift').hidden && $('#intro').hidden && !ui.news) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadSW || updateReady) return; updateReady = true; reloadIfIdle(); });
    navigator.serviceWorker.register(ED.swPath || 'sw.js').then(reg => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { reloadIfIdle(); reg.update().catch(() => {}); } });
    }).catch(() => {});
  }
})();
