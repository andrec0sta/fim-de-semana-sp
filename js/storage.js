const key = "sp-dois-2026-v1";
const blank = () => ({
  choices: { ...defaults },
  suggestions: {},
  cuisines: {},
  favorites: [],
  notes: "",
});
const migrate = {
  dom: "franca",
  journal: "gourmet",
  bardega: "gourmet",
  nico: "ital",
  vista: "gourmet",
};
const legacy = { medcafe: "med", quick: "cook" };
function validate(x) {
  const s = blank();
  for (const [id, , ids] of slots) {
    let v = x?.choices?.[id];
    v = legacy[v] || v;
    if (id === "f2" && v === "light") v = "nearhome";
    if (id === "s4" && v === "rest") v = "nightgames";
    if (v === null || v === "custom" || ids.includes(v)) s.choices[id] = v;
    else if (
      ids.includes("typical") &&
      (cuisine.includes(v) || cuisine.includes(migrate[v]))
    ) {
      s.choices[id] = "typical";
      s.cuisines[id] = categories.find(
        ([code]) => code === v || code === migrate[v],
      )[1];
    } else if (ids.includes("typical") && ["ukiyo", "jardim"].includes(v)) {
      s.choices[id] = "custom";
      s.suggestions[id] = options[v].name;
    }
    if (typeof x?.suggestions?.[id] === "string" && x.suggestions[id].trim())
      s.suggestions[id] = x.suggestions[id].slice(0, 300);
    if (typeof x?.cuisines?.[id] === "string")
      s.cuisines[id] = x.cuisines[id].slice(0, 150);
  }
  s.favorites = Array.isArray(x?.favorites)
    ? [
        ...new Set(
          x.favorites.map((i) => legacy[i] || i).filter((i) => favIds.has(i)),
        ),
      ]
    : [];
  s.notes = typeof x?.notes === "string" ? x.notes.slice(0, 3000) : "";
  return s;
}
let state = blank();
try {
  const raw = localStorage.getItem(key);
  if (raw) state = validate(JSON.parse(raw));
} catch {}

let saveTimer;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => showSaved(persist()), 200);
}
window.addEventListener("pagehide", () => {
  if (saveTimer) persist();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && saveTimer) persist();
});
