const $ = (id) => document.getElementById(id),
  markets = atlas.markets;
const cash = (x) =>
    x.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }),
  pct = (x) => x.toFixed(2) + "%",
  num = (x) => x.toFixed(1);
const month = (offset) => {
  let d = new Date(atlas.month + "-01T00:00Z");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toLocaleString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};
$("date").textContent = month(0).toUpperCase();
for (const m of markets) {
  [m.value, m.rent] = m.history.at(-1);
  for (const id of ["city", "simCity"]) $(id).add(new Option(m.name, m.name));
}
let current = markets.find((m) => m.name === "Chicago, IL"),
  span = 48,
  sort = "score",
  direction = -1,
  page = 0;
function drawMap() {
  const metric = $("metric").value;
  const cuts = {
    gross: [4, 5, 6, 7],
    growth: [-2, 0, 2, 4],
    score: [20, 40, 60, 80],
  }[metric];
  const unit = metric === "score" ? "" : "%",
    colors = ["#ab6344", "#ebac70", "#87beb4", "#349389", "#075554"];
  const group = (v) => cuts.filter((c) => v >= c).length;
  $("legend").innerHTML = colors
    .map(
      (color, i) =>
        '<i style="background:' +
        color +
        '"></i>' +
        (i === 0
          ? "&lt;" + cuts[0]
          : i === 4
            ? cuts[3] + "+"
            : cuts[i - 1] + "–" + cuts[i]) +
        unit,
    )
    .join("");
  const ordered = markets.filter((m) => m !== current).concat(current);
  $("map").innerHTML = ordered
    .map(
      (m) =>
        `<circle cx="${m.x}" cy="${m.y}" r="${m === current ? 10 : 6}" fill="${colors[group(m[metric])]}" stroke="${m === current ? "#fb7638" : "white"}" stroke-width="${m === current ? 4 : 1.5}"><title>${m.name} · ${m[metric].toFixed(2) + unit}</title></circle>`,
    )
    .join("");
  $("map")
    .querySelectorAll("circle")
    .forEach((c, i) => (c.onclick = () => choose(ordered[i])));
}
function chart() {
  const values = current.history.slice(-span - 1).map((r) => r[0]),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const points = values
    .map((v, i) =>
      [3 + (i * 282) / span, 87 - (75 * (v - lo)) / (hi - lo || 1)].join(","),
    )
    .join(" ");
  $("trend").innerHTML =
    `<defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#62e0be" stop-opacity=".32"/><stop offset="1" stop-color="#62e0be" stop-opacity="0"/></linearGradient></defs>
 <path d="M3 12H285M3 50H285M3 87H285" stroke="#35585b" stroke-dasharray="3 3"/>
 <polygon points="3,90 ${points} 285,90" fill="url(#shade)"/><polyline fill="none" stroke="#76e1c0" stroke-width="2.5" points="${points}"/>
 <g fill="#bcd5d1" font-size="11"><text x="295" y="16">${cash(hi / 1000)}k</text><text x="295" y="89">${cash(lo / 1000)}k</text><text x="3" y="110">${month(-span)}</text><text x="285" y="110" text-anchor="end">${month(0)}</text></g>`;
  $("one").classList.toggle("active", span === 12);
  $("four").classList.toggle("active", span === 48);
}
$("one").onclick = () => {
  span = 12;
  chart();
};
$("four").onclick = () => {
  span = 48;
  chart();
};
$("metric").onchange = drawMap;
function choose(m) {
  current = m;
  $("simCity").value = $("city").value = m.name;
  $("profile").innerHTML = [
    ["Typical value", cash(m.value)],
    ["Monthly rent", cash(m.rent)],
    ["Gross yield", pct(m.gross)],
    ["Value YoY", pct(m.growth)],
  ]
    .map(([k, v]) => `<div>${k}<b>${v}</b></div>`)
    .join("");
  drawMap();
  chart();
  table();
  defaults();
}
$("city").onchange = $("simCity").onchange = (e) =>
  choose(markets.find((m) => m.name === e.target.value));
const columns = [
  ["rank", "Rank"],
  ["name", "Metro"],
  ["value", "Home value", cash],
  ["rent", "Rent / mo", cash],
  ["gross", "Gross yield", pct],
  ["growth", "Value YoY", pct],
  ["rg", "Rent YoY", pct],
  ["score", "Atlas score", num],
];
function filtered() {
  return markets
    .filter((m) =>
      m.name.toLowerCase().includes($("search").value.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        direction *
          (sort === "name"
            ? a.name.localeCompare(b.name)
            : a[sort] - b[sort]) || a.rank - b.rank,
    );
}
function table() {
  const data = filtered(),
    first = page * 10;
  $("cols").replaceChildren();
  for (const [key, label] of columns) {
    const th = document.createElement("th"),
      btn = document.createElement("button");
    btn.textContent =
      label + (sort === key ? (direction === 1 ? " ↑" : " ↓") : "");
    btn.onclick = () => {
      direction =
        sort === key ? -direction : ["name", "rank"].includes(key) ? 1 : -1;
      sort = key;
      page = 0;
      table();
    };
    th.append(btn);
    $("cols").append(th);
  }
  $("rows").replaceChildren();
  for (const m of data.slice(first, first + 10)) {
    const row = $("rows").insertRow();
    if (m === current) row.className = "chosen";
    for (const [key, label, format] of columns) {
      const cell = row.insertCell();
      if (key === "name") {
        const b = document.createElement("button");
        b.textContent = m.name;
        b.onclick = () => {
          choose(m);
          $("overview").scrollIntoView();
        };
        cell.append(b);
      } else cell.textContent = format ? format(m[key]) : m[key];
      if (["growth", "rg"].includes(key))
        cell.className = m[key] >= 0 ? "positive" : "negative";
    }
  }
  $("count").textContent = data.length
    ? `${first + 1}–${Math.min(first + 10, data.length)} of ${data.length} markets`
    : "No matches";
  $("prev").disabled = !page;
  $("next").disabled = first + 10 >= data.length;
}
$("search").oninput = () => {
  page = 0;
  table();
};
$("next").onclick = () => {
  page++;
  table();
};
$("prev").onclick = () => {
  page--;
  table();
};
$("export").onclick = () => {
  const csv = [
    ["month", ...columns.map((c) => c[1])],
    ...filtered().map((m) => [atlas.month, ...columns.map(([k]) => m[k])]),
  ]
    .map((row) => row.map((v) => JSON.stringify(v)).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "atlas-" + atlas.month + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
function defaults() {
  const fields = [
    ["Price ($)", current.value, 1e8],
    ["Monthly rent ($)", current.rent, 1e6],
    ["Down payment (%)", 20, 100],
    ["Interest rate (%)", atlas.rate, 30],
    ["Vacancy (%)", 5, 100],
    ["Monthly expenses ($)", 500, 1e6],
  ];
  $("fields").innerHTML = fields
    .map(
      ([name, v, max], i) =>
        `<label>${name}<input required type="number" step="any" min="${i === 0 ? 1 : 0}" max="${max}" value="${v}"></label>`,
    )
    .join("");
  $("note").textContent =
    "The starting rate is the national Freddie Mac average for " +
    atlas.day +
    ". Vacancy and expenses are examples. Enter taxes, insurance, maintenance and other operating costs in monthly expenses. Excludes closing costs, income taxes and appreciation. Changing markets resets inputs.";
  simulate();
}
function simulate() {
  const inputs = [...$("fields").querySelectorAll("input")];
  if (inputs.some((i) => !i.validity.valid)) {
    $("result").textContent = "Enter a valid number in each field.";
    $("coverage").textContent = "";
    return;
  }
  const [price, rent, down, rate, vacancy, expenses] = inputs.map(
    (i) => i.valueAsNumber,
  );
  const loan = price * (1 - down / 100),
    r = rate / 1200,
    payment = r ? (loan * r) / -Math.expm1(-360 * Math.log1p(r)) : loan / 360;
  const income = rent * (1 - vacancy / 100),
    net = income - expenses - payment;
  const factor =
    (1 - down / 100) * (r ? r / -Math.expm1(-360 * Math.log1p(r)) : 1 / 360);
  const passing = markets.filter(
    (m) => m.rent * (1 - vacancy / 100) >= expenses + m.value * factor,
  );
  $("coverage").textContent =
    passing.length +
    " of " +
    markets.length +
    " markets break even using each metro’s typical price and rent with the financing, vacancy and expenses above.";
  $("result").innerHTML =
    `Monthly cash flow<strong class="${net >= 0 ? "positive" : "negative"}">${cash(net)}</strong>` +
    [
      ["Effective rent", income],
      ["Principal & interest", payment],
      ["Operating expenses", expenses],
      ["Annual cash flow", net * 12],
    ]
      .map(([k, v]) => `<div class="row">${k}<b>${cash(v)}</b></div>`)
      .join("");
}
$("fields").oninput = simulate;
$("reset").onclick = defaults;
choose(current);

function reviewHistory() {
  const key = $("strategy").value;
  const rows = atlas.review.map((r) => ({
    ...r,
    spread: r[key] - r.benchmark,
  }));
  const wins = rows.filter((r) => r.spread > 0).length;
  const gap = rows.reduce((sum, r) => sum + r.spread, 0) / rows.length;
  const signed = (n) => (n > 0 ? "+" : "") + n.toFixed(2);
  $("summary").textContent =
    `The top 10 grew faster than the full sample in ${wins} of ${rows.length} periods. The average gap was ${signed(gap)} percentage points.`;
  const scale = Math.max(10, ...rows.map((r) => Math.abs(r.spread)));
  $("comparison").innerHTML =
    '<div class="period"><b>Period</b><b>Top 10</b><b>All 99</b><b>Growth gap</b><b>Gap (pp)</b></div>' +
    rows
      .map((r) => {
        const y = Number(r.month.slice(0, 4)),
          width = (Math.abs(r.spread) * 50) / scale;
        return `<div class="period"><span>${y}–${String(y + 1).slice(-2)}</span><span>${pct(r[key])}</span><span>${pct(r.benchmark)}</span><div class="track"><div style="width:${width}%;margin-left:${r.spread < 0 ? 50 - width : 50}%;background:${r.spread < 0 ? "#bd562e" : "#107a69"}"></div></div><b class="${r.spread < 0 ? "negative" : "positive"}">${signed(r.spread)}</b></div>`;
      })
      .join("");
}
$("strategy").onchange = reviewHistory;
reviewHistory();
