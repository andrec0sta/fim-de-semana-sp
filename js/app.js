const $ = (id) => document.getElementById(id);
function setTheme(theme, remember = false) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const btn = $("theme-toggle");
  btn.textContent = dark ? "☀" : "☾";
  btn.title = dark ? "Usar tema claro" : "Usar tema escuro";
  btn.setAttribute("aria-pressed", String(dark));
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = dark ? "#17251f" : "#f8f5ee";
  if (remember)
    try {
      localStorage.setItem("sp-theme", dark ? "dark" : "light");
    } catch {}
}
setTheme(document.documentElement.dataset.theme);
$("theme-toggle").onclick = () =>
  setTheme(
    document.documentElement.dataset.theme === "dark" ? "light" : "dark",
    true,
  );

function node(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function ext(label, url) {
  const a = node("a", "", label);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

let feedbackTimer;
function showSaved(ok, notify = false) {
  const message = ok
    ? "Suas escolhas ficam salvas neste navegador."
    : "Não consegui salvar aqui. Copie o resumo antes de sair.";
  $("saveinfo").textContent = message;
  if (notify || !ok) {
    $("feedback").textContent = message;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => ($("feedback").textContent = ""), 3500);
  }
}
let notified = false;
function changed() {
  showSaved(persist(), !notified);
  notified = true;
}
function toggleFav(id) {
  state.favorites = state.favorites.includes(id)
    ? state.favorites.filter((x) => x !== id)
    : [...state.favorites, id];
  syncFavorites();
  changed();
}
function choose(slot, id) {
  state.choices[slot] = id;
  syncSlot(slot);
  changed();
}
function selection(id, slot, bank, name) {
  const label = node("label", "choice"),
    input = node("input", "sr pick"),
    title = node("span", "", name),
    check = node("span", "check", "✓");
  input.type = bank ? "checkbox" : "radio";
  input.name = bank ? "bank-" + id : slot;
  input.value = id;
  check.setAttribute("aria-hidden", "true");
  label.append(input, title, check);
  input.onchange = () => (bank ? toggleFav(id) : choose(slot, id));
  return label;
}
function cardClick(el, fn) {
  el.addEventListener("click", (e) => {
    if (
      e.target.closest("a,button,input,label,summary,details,select,textarea")
    )
      return;
    fn();
  });
}
function cuisineCard(slot) {
  const el = node("article", "card cuisine");
  el.dataset.slot = slot;
  el.dataset.id = "typical";
  const inside = node("div", "inside");
  inside.append(
    selection("typical", slot, false, options.typical.name),
    node("p", "location", options.typical.location),
  );
  const fields = node("div", "cuisinefields");
  const fl = node("label", "field-label", "Qual tipo de comida?");
  fl.htmlFor = "cuisine-" + slot;
  const sel = node("select");
  sel.id = "cuisine-" + slot;
  sel.append(new Option("Escolher…", ""));
  for (const [, name] of categories) sel.append(new Option(name, name));
  sel.append(new Option("Outra (escrever)", "__other"));
  const field = node("input");
  field.type = "text";
  field.maxLength = 150;
  field.placeholder = "Qual culinária?";
  field.setAttribute("aria-label", "Outra culinária");
  const current = state.cuisines[slot] || "";
  const known = categories.some((c) => c[1] === current);
  sel.value = current ? (known ? current : "__other") : "";
  field.value = known ? "" : current;
  field.hidden = sel.value !== "__other";
  sel.onchange = () => {
    field.hidden = sel.value !== "__other";
    state.cuisines[slot] = sel.value === "__other" ? field.value : sel.value;
    choose(slot, "typical");
    if (!field.hidden) field.focus();
  };
  field.oninput = () => {
    state.cuisines[slot] = field.value;
    scheduleSave();
  };
  fields.append(fl, sel, field);
  inside.append(fields);
  el.append(inside);
  cardClick(el, () => choose(slot, "typical"));
  return el;
}

function card(id, slot) {
  if (id === "typical") return cuisineCard(slot);
  const a = options[id],
    bank = slot === "bank",
    el = node("article", "card");
  el.dataset.slot = slot;
  el.dataset.id = id;
  if (a.photo) {
    const [url, credit, source] = a.photo,
      wrap = node("div", "picwrap"),
      image = node("img", "photo"),
      caption = node("small", "photo-label");
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.alt = "";
    image.onerror = () => {
      wrap.remove();
      el.classList.add("text-only");
    };
    image.src = url;
    caption.append(source ? ext(credit, source) : credit);
    wrap.append(image, caption);
    el.append(wrap);
  } else el.classList.add("text-only");
  const inside = node("div", "inside");
  inside.append(selection(id, slot, bank, a.name));
  if (a.location) inside.append(node("p", "location", a.location));
  if (a.tag) inside.append(node("p", "tag", a.tag));
  if (a.sensory) inside.append(node("p", "sensory", a.sensory));
  inside.append(node("p", "description", a.desc));
  const links = node("div", "links");
  if (a.link) links.append(ext("Mais informações ↗", a.link));
  if (a.place)
    links.append(
      ext(
        "Maps ↗",
        "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(a.place + " São Paulo"),
      ),
    );
  if (links.childNodes.length) inside.append(links);
  if (bank) {
    const save = node("span", "bank-action");
    save.setAttribute("aria-hidden", "true");
    inside.append(save);
  } else if (favIds.has(id)) {
    const fav = node("button", "fav");
    fav.dataset.fav = id;
    fav.setAttribute("aria-label", "Guardar para depois — " + a.name);
    fav.onclick = () => toggleFav(id);
    inside.append(fav);
  }
  el.append(inside);
  cardClick(el, () => (bank ? toggleFav(id) : choose(slot, id)));
  return el;
}
function group(parent, title, ids, slot) {
  if (title) parent.append(node("h4", "group-title", title));
  const g = node("div", "grid");
  for (const id of ids) g.append(card(id, slot));
  parent.append(g);
}
function weather(anchor) {
  const [symbol, temp, chance, detail] = forecast[anchor];
  const w = node("div", "weather");
  const icon = node("span", "symbol", symbol);
  icon.setAttribute("aria-hidden", "true");
  const d = node("div");
  d.append(
    node("strong", "", temp),
    node("p", "", chance),
    node("p", "", detail),
  );
  w.append(icon, d);
  return w;
}

function makeSlot([id, heading, ids, agreed]) {
  const sec = node("section", "slot"),
    [time, title] = heading.split(" · "),
    sh = node("div", "slothead"),
    h = node("h3", "", title);
  sec.id = id;
  h.id = "title-" + id;
  h.tabIndex = -1;
  sh.append(h, node("span", "time", time));
  sec.append(sh);
  if (id === "s1")
    sec.append(
      node(
        "p",
        "sub",
        "A gente pode passear no Ibirapuera antes ou depois do brunch. Se preferir a Roda Rico, trocamos o parque pela roda-gigante.",
      ),
    );
  if (id === "f2")
    sec.append(
      node(
        "p",
        "sub",
        "Se eu for cozinhar, já deixo tudo preparado pra gente ganhar tempo.",
      ),
    );
  const choices = node("div", "options");
  choices.setAttribute("role", "radiogroup");
  choices.setAttribute("aria-labelledby", h.id);
  const first = featured[id] || ids;
  group(choices, "", first, id);
  const extra = ids.filter((k) => !first.includes(k));
  if (extra.length) {
    const more = node("details", "more");
    more.id = "more-" + id;
    const toggle = node(
      "summary",
      "",
      "Ver mais " + extra.length + (extra.length === 1 ? " opção" : " opções"),
    );
    more.append(toggle);
    more.open = extra.includes(state.choices[id]);
    more.ontoggle = () => {
      toggle.textContent = more.open
        ? "Mostrar menos"
        : extra.includes(state.choices[id])
          ? "Ver escolha · " + chosen(id)
          : "Ver mais " +
            extra.length +
            (extra.length === 1 ? " opção" : " opções");
    };
    if (id === "s3") {
      for (const [name, list] of afternoonGroups) {
        const match = list.filter((k) => extra.includes(k));
        if (match.length) group(more, name, match, id);
      }
    } else group(more, "", extra, id);
    choices.append(more);
  }
  sec.append(choices);
  const custom = node("div", "custom"),
    b = node("button", "", "Dar sugestão"),
    open = node("button", "", "Deixar em aberto"),
    field = node("input");
  b.id = "custom-" + id;
  b.setAttribute("aria-controls", "idea-" + id);
  b.onclick = () => {
    choose(id, "custom");
    field.focus();
  };
  open.id = "open-" + id;
  open.onclick = () => choose(id, null);
  field.type = "text";
  field.id = "idea-" + id;
  field.setAttribute("aria-label", "Sugestão para " + heading);
  field.placeholder = "O que você prefere fazer?";
  field.maxLength = 300;
  field.value = state.suggestions[id] || "";
  field.oninput = () => {
    state.suggestions[id] = field.value;
    scheduleSave();
  };
  custom.append(b, open, field);
  if (agreed) {
    const change = node("details", "change");
    change.id = "change-" + id;
    change.open = state.choices[id] !== defaults[id];
    change.append(node("summary", "", "Sugerir mudança"), custom);
    sec.append(change);
  } else sec.append(custom);
  return sec;
}
function render() {
  for (const [index, [anchor, day, date, ss]] of days.entries()) {
    const section = node("section", "day panel");
    section.id = anchor;
    section.hidden = true;
    const header = node("header", "dayhead"),
      title = node("div");
    title.append(node("h2", "", day), node("p", "date", date + " · São Paulo"));
    header.append(title, weather(anchor));
    section.append(header);
    const f = node("p", "fine", "CGE · previsão de 17/12 às 18h02 · ");
    f.append(ext("Ver atualização", "https://www.cgesp.net/v3/noticias.jsp"));
    section.append(f);
    if (anchor === "sexta")
      section.append(
        node(
          "p",
          "daynote",
          "Trabalho de casa das 9h às 18h, mas a pausa do almoço é nossa.",
        ),
      );
    if (anchor === "sabado")
      section.append(
        node(
          "p",
          "daynote",
          "Se o tempo ajudar, queria começar o dia no parque com você. Se chover, a gente aproveita um lugar coberto.",
        ),
      );
    const jumps = node("nav", "jumps");
    jumps.setAttribute("aria-label", "Horários de " + day);
    for (const [id, heading] of ss) {
      const a = node(
        "a",
        "",
        heading.split(" · ")[0].split("–")[0].split(" ")[0],
      );
      a.href = "#" + id;
      a.setAttribute("aria-label", heading);
      jumps.append(a);
    }
    section.append(jumps);
    if (index === 0)
      section.append(
        node(
          "p",
          "sub",
          "Toque no cartão pra escolher. O coração guarda outras ideias pra depois, sem mudar o roteiro.",
        ),
      );
    for (const slot of ss) section.append(makeSlot(slot));
    const next = node("div", "nextline"),
      a = node("a", "next", index < 2 ? "Próximo dia →" : "Ver resumo →");
    a.href = "#" + (days[index + 1]?.[0] || "result");
    next.append(a);
    section.append(next);
    $("schedule").append(section);
  }
  for (const [title, ids] of bankGroups) group($("bank"), title, ids, "bank");
  $("notes").value = state.notes;
  for (const [id] of slots) syncSlot(id);
  syncFavorites();
  showPanel();
}
function mark(el, on) {
  el.classList.toggle("selected", on);
  el.querySelector(".pick").checked = on;
  const badge = el.querySelector(".check"),
    slot = el.dataset.slot;
  if (slot === "bank") {
    el.querySelector(".bank-action").textContent = on
      ? "♥ Guardado"
      : "♡ Guardar para depois";
    return;
  }
  badge.textContent = on
    ? defaults[slot]
      ? "✓ Já combinamos"
      : "✓ Escolhido"
    : defaults[slot]
      ? "Retomar combinado"
      : "Escolher";
  const cf = el.querySelector(".cuisinefields");
  if (cf) cf.hidden = !on;
}
function syncSlot(id) {
  const value = state.choices[id],
    custom = value === "custom";
  $(id)
    .querySelectorAll(".card")
    .forEach((el) => mark(el, value === el.dataset.id));
  $("custom-" + id).setAttribute("aria-pressed", String(custom));
  $("custom-" + id).setAttribute("aria-expanded", String(custom));
  $("idea-" + id).hidden = !custom;
  $("open-" + id).setAttribute("aria-pressed", String(value === null));
  const more = $("more-" + id);
  if (more) more.ontoggle();
  if ($("change-" + id))
    $("change-" + id).querySelector("summary").textContent =
      value === defaults[id]
        ? "Sugerir mudança"
        : custom
          ? "Minha sugestão"
          : "Deixamos em aberto";
}
function syncFavorites() {
  document.querySelectorAll("[data-fav]").forEach((el) => {
    const on = state.favorites.includes(el.dataset.fav);
    el.setAttribute("aria-pressed", String(on));
    el.textContent = on ? "♥ Guardado" : "♡ Guardar para depois";
  });
  $("bank")
    .querySelectorAll(".card")
    .forEach((el) => mark(el, state.favorites.includes(el.dataset.id)));
}
function chosen(id, reply = false) {
  const v = state.choices[id];
  if (v === "typical")
    return state.cuisines[id]?.trim() || "Tipo de comida a definir";
  if (v === "custom")
    return state.suggestions[id]?.trim() || "Sugestão a definir";
  const a = options[v];
  if (!a) return "Em aberto";
  if (id === "s1" && v !== "wheelbr") return "Ibirapuera + " + a.name;
  return (reply && a.reply) || a.name;
}
function report() {
  const parts = ["Escolhi o que mais gostei pra gente fazer em SP 💚"];
  let pending = false;
  for (const [, day, date, ss] of days) {
    const lines = [];
    for (const [id, title] of ss) {
      const v = state.choices[id];
      if (
        v === undefined ||
        v === null ||
        (v === "custom" && !state.suggestions[id]?.trim()) ||
        (v === "typical" && !state.cuisines[id]?.trim())
      ) {
        pending = true;
        if (v === null || defaults[id])
          lines.push(title.split(" · ")[0] + " — Em aberto");
        continue;
      }
      lines.push(
        title.split(" · ")[0] +
          " — " +
          chosen(id, true) +
          (defaults[id] === v ? " (já combinado)" : ""),
      );
    }
    if (lines.length)
      parts.push("*" + day + ", " + date + "*\n" + lines.join("\n"));
  }
  if (state.favorites.length)
    parts.push(
      "*Também gostei de*\n" +
        state.favorites.map((id) => "♡ " + (options[id].reply || options[id].name)).join("\n"),
    );
  if (state.notes.trim()) parts.push(state.notes.trim());
  if (pending) parts.push("O restante a gente decide junto!");
  return parts.join("\n\n");
}
function preview() {
  const message = report();
  $("message").textContent = message;
  $("long").hidden = encodeURIComponent(safeText(message)).length < 1900;
  $("status").textContent = "";
}
function recap() {
  const root = $("selected");
  root.replaceChildren();
  for (const [, day, date, ss] of days) {
    const d = node("div", "recap");
    d.append(node("h3", "", day + ", " + date));
    for (const [id, title] of ss) {
      const row = node("a", "recap-row"),
        time = node("span", "", title.split(" · ")[0]),
        detail = node("b", "", chosen(id));
      row.href = "#" + id;
      time.append(node("small", "", title.split(" · ")[1]));
      if (defaults[id] && defaults[id] === state.choices[id])
        detail.append(node("small", "", "✓ Já combinamos"));
      row.append(time, detail, node("span", "", "Editar"));
      d.append(row);
    }
    root.append(d);
  }
  if (state.favorites.length) {
    const f = node("div", "recap");
    f.append(node("h3", "", "Outras ideias que guardei"));
    for (const id of state.favorites)
      f.append(node("p", "", "♡ " + options[id].name));
    root.append(f);
  }
  showSaved(persist());
  preview();
}
const panels = ["sexta", "sabado", "domingo", "ideias", "result"];
const positions = {};
let active;
history.scrollRestoration = "manual";
function showPanel() {
  const hash = location.hash.slice(1),
    day = days.find((d) => d[3].some(([id]) => id === hash));
  if (active) positions[active] = window.scrollY;
  active = day?.[0] || (panels.includes(hash) ? hash : "sexta");
  for (const id of panels) $(id).hidden = id !== active;
  document.querySelectorAll(".nav a").forEach((a) => {
    if (a.hash === "#" + active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("footer").hidden = active !== "ideias";
  if (active === "result") recap();
  if (day) {
    const more = $("more-" + hash);
    if (more && more.querySelector(".selected")) more.open = true;
    const h = $("title-" + hash);
    h.focus({ preventScroll: true });
    $(hash).scrollIntoView({ block: "start", behavior: "instant" });
  } else {
    const h = $(active).querySelector("h2");
    h.tabIndex = -1;
    if (hash) h.focus({ preventScroll: true });
    window.scrollTo({ top: positions[active] || 0, behavior: "instant" });
  }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (a.hash !== location.hash) history.pushState(null, "", a.hash);
  showPanel();
});
window.addEventListener("popstate", showPanel);
$("notes").oninput = (e) => {
  state.notes = e.target.value;
  scheduleSave();
  preview();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(report());
    $("status").textContent = "Escolhas copiadas!";
  } catch {
    document.querySelector(".preview").open = true;
    const range = document.createRange();
    range.selectNodeContents($("message"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $("status").textContent =
      "Selecionei o texto da prévia. Use a opção Copiar do navegador.";
  }
};
$("send").onclick = () => {
  persist();
  window.open(
    "https://wa.me/?text=" + encodeURIComponent(safeText(report())),
    "_blank",
    "noopener,noreferrer",
  );
};
document
  .querySelector(".hero-photo img")
  .addEventListener(
    "error",
    () => (document.querySelector(".hero-photo").hidden = true),
  );
render();
function safeText(text) {
  return Array.from(text, (c) =>
    c.length === 1 && /[\uD800-\uDFFF]/.test(c) ? "�" : c,
  ).join("");
}
