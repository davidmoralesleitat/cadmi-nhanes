"use strict";

const smoking = {
  all: { name: "Tots els adults", short: "Total", color: "#546963" },
  current: { name: "Fumadors actuals", short: "Actuals", color: "#8a4828" },
  former: { name: "Exfumadors", short: "Exfumadors", color: "#116457" },
  under100: { name: "Menys de 100 cigarretes", short: "<100 cig.", color: "#365984" },
};
const smokingKeys = ["current", "former", "under100"];
const pir = { lt1: "PIR < 1", "1to2": "1 ≤ PIR < 2", "2to4": "2 ≤ PIR < 4", ge4: "PIR ≥ 4" };
const pirKeys = Object.keys(pir);
const outcomes = { at_or_below: "Fins al P90", above: "Sobre el P90", unsplit: "Sense desglossar" };
const outcomesKeys = Object.keys(outcomes);
const unavailable = {
  empty_domain: "Sense observacions",
  small_sample: "Mostra petita",
  small_effective_sample: "Mostra efectiva petita",
  low_df: "Poca cobertura mostral",
  all_or_no_events: "Tots o cap dels casos supera el llindar",
  wide_ci: "Interval molt ampli",
  invalid_variance: "Variància no estimable",
};
const state = { highlight: null, cell: null, pinned: null };
const get = (id) => document.getElementById(id);
const number = (value, decimals = 0) => new Intl.NumberFormat("ca-ES", {
  minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: "always",
}).format(value);
const signed = (value, decimals = 1) => {
  const magnitude = number(Math.abs(value), decimals);
  return (value > 0 ? "+" : value < 0 ? "−" : "") + magnitude + "%";
};
const percent = (value) => number(value, 1) + "%";
const concentration = (value) => number(value, 2) + " µg/L";
const interval = (low, high, format) => format(low) + " a " + format(high);

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function svgNode(parent, attributes) {
  const svg = d3.select(parent).append("svg").attr("aria-hidden", "true").attr("focusable", "false");
  for (const [key, val] of Object.entries(attributes)) svg.attr(key, val);
  return svg;
}

function table(container, headers, rows) {
  const result = node("table", "detail-table");
  const head = result.createTHead().insertRow();
  for (const title of headers) {
    const th = node("th", "", title);
    th.scope = "col";
    head.append(th);
  }
  const body = result.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const [i, value] of values.entries()) {
      const cell = node(i === 0 ? "th" : "td", "", value);
      if (i === 0) cell.scope = "row";
      row.append(cell);
    }
  }
  container.replaceChildren(result);
}

function axis(scale, ticks, format, columnClass) {
  const row = node("div", columnClass);
  row.setAttribute("aria-hidden", "true");
  row.append(node("span"));
  const track = node("div", "axis-track");
  for (const tick of ticks) {
    const label = node("span", "", format(tick));
    label.style.left = scale(tick) + "%";
    track.append(label);
  }
  row.append(track);
  return row;
}

function intervalMark(container, scale, ticks, color, mid, low, high, overall = false) {
  const svg = svgNode(container, { height: 39 });
  const position = (value) => scale(value) + "%";
  for (const tick of ticks) {
    svg.append("line").attr("x1", position(tick)).attr("x2", position(tick))
      .attr("y1", 1).attr("y2", 38).attr("stroke", tick === 0 ? "#738780" : "#e0e8e0")
      .attr("stroke-width", tick === 0 ? 1.5 : 1);
  }
  if (mid === null) return;
  svg.append("line").attr("x1", position(low)).attr("x2", position(high))
    .attr("y1", 20).attr("y2", 20).attr("stroke", color).attr("stroke-width", 3);
  for (const bound of [low, high]) {
    svg.append("line").attr("x1", position(bound)).attr("x2", position(bound))
      .attr("y1", 14).attr("y2", 26).attr("stroke", color).attr("stroke-width", 2);
  }
  if (overall) {
    svg.append("g").append("circle").attr("cx", position(mid)).attr("cy", 20).attr("r", 5.5)
      .attr("fill", "#fffefa").attr("stroke", color).attr("stroke-width", 2.5);
  } else {
    svg.append("circle").attr("cx", position(mid)).attr("cy", 20).attr("r", 6).attr("fill", color);
  }
}

function rowsForProfile(rows) {
  const chosen = get("profile").value;
  const bySex = chosen === "male" || chosen === "female";
  return rows.filter((row) => row.age === (bySex ? "all" : chosen) && row.sex === (bySex ? chosen : "all"));
}

function profileLabel() {
  return get("profile").selectedOptions[0].textContent;
}

function contrastDescription(row) {
  if (row.status === "suppressed") return unavailable[row.reason];
  return signed(row.relative_diff_pct) + " (IC del 95%: " + interval(row.ci_low_pct, row.ci_high_pct, signed) + ")";
}

function valueCell(point, range, status, reason) {
  const value = node("div", "forest-value");
  value.append(node("strong", "", status === "suppressed" ? "No disponible" : point));
  value.append(node("span", "", status === "suppressed" ? unavailable[reason] : range));
  if (status === "caution") value.append(node("span", "", unavailable[reason]));
  return value;
}

function renderForest() {
  const container = get("forest");
  container.replaceChildren(axis(contrastScale, contrastTicks, (x) => signed(x, 0), "forest-axis"));
  const reference = contrasts.find((row) => row.smoking === "all");
  const rows = rowsForProfile(contrasts).filter((row) => row.smoking !== "all");
  if (get("show-overall").checked) rows.unshift(reference);
  for (const row of rows) {
    const line = node("div", "forest-row");
    const group = smoking[row.smoking];
    line.dataset.group = row.smoking;
    const label = node("button", "forest-label", group.name);
    label.type = "button";
    label.dataset.forest = row.smoking;
    label.setAttribute("aria-controls", "contrast-detail");
    label.setAttribute("aria-label", group.name + ": " + contrastDescription(row) + ". Mostra el detall.");
    label.append(node("span", "", "PIR < 1: " + number(row.n_low) + " / PIR ≥ 4: " + number(row.n_high)));
    line.addEventListener("click", () => {
      label.focus({ preventScroll: true });
      selectContrast(row);
    });
    const mark = node("div", "forest-mark");
    intervalMark(mark, contrastScale, contrastTicks, group.color,
      row.relative_diff_pct, row.ci_low_pct, row.ci_high_pct, row.smoking === "all");
    const estimate = row.status === "suppressed" ? "" : signed(row.relative_diff_pct);
    const range = row.status === "suppressed" ? "" : interval(row.ci_low_pct, row.ci_high_pct, signed);
    line.append(label, mark, valueCell(estimate, range, row.status, row.reason));
    container.append(line);
  }
  get("forest-note").textContent = get("show-overall").checked
    ? "El cercle buit mostra el contrast de tots els adults sense estratificar per tabaquisme. Aquesta referència es manté quan canvies el perfil."
    : "Cada fila compara els extrems d’ingressos dins d’una mateixa categoria de tabaquisme.";
  updateForestDetail(rows.find((row) => row.smoking === state.pinned));
  table(get("contrast-table"), ["Tabaquisme", "n PIR < 1", "n PIR ≥ 4", "Diferència i IC 95%"], rows.map((row) => [
    smoking[row.smoking].name, number(row.n_low), number(row.n_high), contrastDescription(row),
  ]));
}

function updateForestDetail(row) {
  const detail = get("contrast-detail");
  detail.hidden = !row;
  get("general-reading").hidden = !!row;
  detail.replaceChildren();
  for (const button of get("forest").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.forest === state.pinned));
  }
  if (!row) return;
  detail.append(node("p", "", row.smoking === "all"
    ? "Referència de tots els adults"
    : smoking[row.smoking].name + " (" + profileLabel().toLowerCase() + ")"));
  detail.append(node("p", "", row.status === "suppressed"
    ? unavailable[row.reason] + ". L’estimació queda fora dels criteris de presentació."
    : "La mitjana geomètrica és de " + concentration(row.gm_low) + " amb PIR < 1 i de " +
      concentration(row.gm_high) + " amb PIR ≥ 4. La diferència és de " + contrastDescription(row) +
      ". L’interval es calcula amb " + number(row.df) + " graus de llibertat."));
}

function selectContrast(row) {
  const alreadySelected = state.pinned === row.smoking;
  state.pinned = alreadySelected ? null : row.smoking;
  state.highlight = !alreadySelected && row.smoking !== "all" ? row.smoking : null;
  state.cell = null;
  if (state.highlight) get("high-smoking").value = state.highlight;
  updateForestDetail(alreadySelected ? null : row);
  updateHeatDetail();
  renderHigh();
  updateHighlights();
  get("selection-status").textContent = alreadySelected
    ? "Selecció eliminada."
    : smoking[row.smoking].name + ". " + contrastDescription(row) + ".";
}

function updateHighlights() {
  const selection = get("active-selection");
  selection.hidden = !state.highlight;
  selection.textContent = state.highlight ? "Selecció: " + smoking[state.highlight].name.toLowerCase() : "";
  for (const el of document.querySelectorAll(".forest-row, .dist-row")) {
    el.dataset.active = String(el.dataset.group === state.highlight);
  }
  for (const row of get("heat").querySelectorAll("tbody tr")) {
    row.classList.toggle("heat-selected", row.dataset.group === state.highlight);
  }
  updateFlows();
}

function heatTextColor(fill) {
  const { r, g, b } = d3.rgb(fill);
  const linear = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.179 ? "#000" : "#fff";
}

function renderHeat() {
  const scoped = rowsForProfile(groups);
  get("heat-subtitle").textContent = "Mitjana geomètrica en µg/L. Perfil: " + profileLabel().toLowerCase() + ".";
  const heat = node("table", "heat-table");
  const heading = heat.createTHead().insertRow();
  for (const label of ["Tabaquisme", ...Object.values(pir)]) {
    const th = node("th", "", label);
    th.scope = "col";
    heading.append(th);
  }
  const body = heat.createTBody();
  for (const key of smokingKeys) {
    const row = body.insertRow();
    row.dataset.group = key;
    const label = node("th", "", smoking[key].short);
    label.scope = "row";
    row.append(label);
    for (const bracket of pirKeys) {
      const result = scoped.find((item) => item.smoking === key && item.pir === bracket);
      const missing = result.gm === null;
      const cell = node("button", "heat-cell" + (missing ? " heat-missing" : ""),
        missing ? "—" : number(result.gm, 2) + (result.gm_status === "caution" ? " *" : ""));
      cell.type = "button";
      cell.setAttribute("aria-pressed", "false");
      cell.setAttribute("aria-controls", "heat-detail");
      cell.setAttribute("aria-label", smoking[key].name + ", " + pir[bracket] + ": " +
        (missing ? unavailable[result.gm_reason] : concentration(result.gm)));
      if (!missing) {
        const fill = heatScale(result.gm);
        cell.style.backgroundColor = fill;
        cell.style.color = heatTextColor(fill);
      }
      cell.dataset.cell = key + "-" + bracket;
      cell.addEventListener("click", () => {
        state.cell = result;
        updateHeatDetail();
      });
      row.insertCell().append(cell);
    }
  }
  const legend = node("div", "heat-legend");
  const ends = heatScale.domain();
  const ramp = node("span", "heat-gradient");
  ramp.style.background = "linear-gradient(to right, " + heatScale(ends[0]) + ", " + heatScale(ends[1]) + ")";
  ramp.setAttribute("aria-hidden", "true");
  legend.append(node("span", "", number(ends[0], 2)), ramp, node("span", "", concentration(ends[1])));
  get("heat").replaceChildren(heat, legend);
  updateHeatDetail();
}

function updateHeatDetail() {
  const result = state.cell;
  for (const button of get("heat").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(!!result && button.dataset.cell === result.smoking + "-" + result.pir));
  }
  if (!result) {
    get("heat-detail").textContent = "Tria una casella per veure quants casos hi ha i quin interval s’ha estimat. El guió indica una estimació omesa. L’asterisc marca un interval ampli.";
    return;
  }
  get("heat-detail").textContent = smoking[result.smoking].name + " amb " + pir[result.pir] + " (" +
    number(result.n) + " casos). " + (result.gm === null ? unavailable[result.gm_reason] + "."
      : concentration(result.gm) + " (IC del 95%: " + interval(result.gm_ci_low, result.gm_ci_high, concentration) + ")." +
        (result.gm_status === "caution" ? " L’interval és molt ampli." : ""));
}

function renderDistribution() {
  const container = get("distribution");
  const [left, right] = [21, 480];
  const x = d3.scaleLog([0.04, d3.max(distributions, (row) => row.cadmium)], [left, right]);
  const spread = d3.scaleLinear([0, d3.max(distributions, (row) => row.density)], [0, 29]);
  const center = 34;
  const summaryTable = [];
  for (const key of smokingKeys) {
    const row = node("div", "dist-row");
    row.dataset.group = key;
    const values = distributions.filter((value) => value.smoking === key);
    const summary = distributionSummary.find((value) => value.smoking === key);
    const avg = groups.find((value) => value.smoking === key && value.age === "all" &&
      value.sex === "all" && value.pir === "all");
    const label = node("div", "dist-label");
    label.append(node("strong", "", smoking[key].name), node("span", "", "MG " + concentration(avg.gm)));
    row.append(label);
    const svg = svgNode(row, { viewBox: "0 0 500 68" });
    for (const tick of [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].filter((value) => value <= x.domain()[1])) {
      svg.append("line").attr("x1", x(tick)).attr("x2", x(tick)).attr("y1", 4).attr("y2", 64)
        .attr("stroke", "#dce6dd");
    }
    const shape = d3.area().x((value) => x(value.cadmium))
      .y0((value) => center - spread(value.density)).y1((value) => center + spread(value.density))
      .curve(d3.curveMonotoneX);
    svg.append("path").datum(values).attr("d", shape).attr("fill", smoking[key].color)
      .attr("fill-opacity", 0.3).attr("stroke", smoking[key].color).attr("stroke-width", 1.4);
    svg.append("line").attr("x1", x(metadata.p90_ug_l)).attr("x2", x(metadata.p90_ug_l))
      .attr("y1", 3).attr("y2", 65).attr("stroke", "#334942").attr("stroke-dasharray", "4 3");
    svg.append("line").attr("x1", x(summary.q25)).attr("x2", x(summary.q75))
      .attr("y1", center).attr("y2", center).attr("stroke", smoking[key].color)
      .attr("stroke-width", 3).attr("stroke-linecap", "round");
    svg.append("circle").attr("cx", x(avg.gm)).attr("cy", center).attr("r", 4.8)
      .attr("fill", "#fffefa").attr("stroke", smoking[key].color).attr("stroke-width", 2);
    container.append(row);
    summaryTable.push([smoking[key].name, concentration(avg.gm), concentration(summary.median),
      interval(summary.q25, summary.q75, concentration), percent(summary.lod_pct)]);
  }
  const scale = svgNode(container, { viewBox: "0 0 500 28", class: "dist-axis" });
  for (const tick of [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].filter((value) => value <= x.domain()[1])) {
    scale.append("text").attr("x", x(tick)).attr("y", 16).attr("text-anchor", "middle")
      .attr("fill", "#4c605a").attr("font-size", "14").text(number(tick, tick === 0.05 ? 2 : tick < 1 ? 1 : 0));
  }
  table(get("distribution-table"), ["Tabaquisme", "Mitjana geomètrica", "Mediana", "50% central", "Sota el límit de detecció"], summaryTable);
}

function renderHigh() {
  const container = get("high");
  const key = get("high-smoking").value;
  const color = smoking[key].color;
  const rows = rowsForProfile(groups).filter((row) => row.smoking === key && row.pir !== "all");
  const scale = d3.scaleLinear([0, 100], [5, 95]);
  const ticks = [0, 25, 50, 75, 100];
  container.replaceChildren(axis(scale, ticks, (val) => number(val) + "%", "forest-axis"));
  get("high-profile").textContent = profileLabel() + " (intervals del 95%)";
  for (const row of rows) {
    const line = node("div", "high-row");
    const label = node("div", "high-row-label", pir[row.pir]);
    label.append(node("span", "", "n = " + number(row.n)));
    const mark = node("div", "high-mark");
    intervalMark(mark, scale, ticks, color, row.high_pct, row.high_ci_low_pct, row.high_ci_high_pct);
    const estimate = row.high_pct === null ? "" : percent(row.high_pct);
    const range = row.high_pct === null ? "" : interval(row.high_ci_low_pct, row.high_ci_high_pct, percent);
    line.append(label, mark, valueCell(estimate, range, row.high_status, row.high_reason));
    container.append(line);
  }
  table(get("high-table"), ["Tram PIR", "n", "Percentatge i IC 95%"], rows.map((row) => [
    pir[row.pir], number(row.n), row.high_pct === null ? unavailable[row.high_reason]
      : percent(row.high_pct) + " (" + interval(row.high_ci_low_pct, row.high_ci_high_pct, percent) + ")",
  ]));
}

function flowKey(row) {
  return row.pir + "-" + row.smoking;
}

function flowLayout(key, categories, pixelPerPercent) {
  let cursor = 12;
  const locations = new Map();
  const labels = [];
  for (const category of categories) {
    const top = cursor;
    for (const row of flows.filter((item) => item[key] === category)) {
      const bottom = cursor + row.share_pct * pixelPerPercent;
      locations.set(row, [cursor, bottom]);
      cursor = bottom;
    }
    labels.push({ key: category, top, bottom: cursor });
    cursor += 12;
  }
  return { locations, labels };
}

function ribbon(left, right, start, end) {
  const middle = (left + right) / 2;
  return "M" + left + "," + start[0] + " C" + middle + "," + start[0] + " " + middle +
    "," + end[0] + " " + right + "," + end[0] + " L" + right + "," + end[1] + " C" +
    middle + "," + end[1] + " " + middle + "," + start[1] + " " + left + "," + start[1] + " Z";
}

function renderFlows() {
  const container = get("flows");
  if (!container.clientWidth) return;
  const width = Math.max(270, container.clientWidth);
  const height = width < 500 ? 325 : 370;
  const bands = (height - 66) / 100;
  const positions = [9, width / 2, width - 9];
  const layouts = [
    flowLayout("pir", pirKeys, bands),
    flowLayout("smoking", smokingKeys, bands),
    flowLayout("outcome", outcomesKeys, bands),
  ];
  container.replaceChildren();
  const svg = svgNode(container, { viewBox: "0 0 " + width + " " + height, class: "flow-chart" });
  const layer = svg.append("g");
  for (const row of flows) {
    const color = row.outcome === "unsplit" ? "#879591" : smoking[row.smoking].color;
    const title = pir[row.pir] + ", " + smoking[row.smoking].name.toLowerCase() + ", " +
      outcomes[row.outcome].toLowerCase() + ": " + percent(row.share_pct) + " del pes total";
    for (const [left, right] of [[0, 1], [1, 2]]) {
      const path = layer.append("path").datum(row).attr("class", "flow-ribbon").attr("fill", color)
        .attr("d", ribbon(positions[left] + 4, positions[right] - 4,
          layouts[left].locations.get(row), layouts[right].locations.get(row)))
        .on("click", () => {
          get("flow-profile").value = flowKey(row);
          updateFlows();
        });
      path.append("title").text(title);
    }
  }

  const names = [pir, Object.fromEntries(smokingKeys.map((key) => [key, smoking[key].short])), outcomes];
  for (const [i, layout] of layouts.entries()) {
    for (const label of layout.labels) {
      if (label.bottom <= label.top) continue;
      svg.append("rect").attr("x", positions[i] - 4).attr("width", 8).attr("y", label.top)
        .attr("height", label.bottom - label.top).attr("rx", 2)
        .attr("fill", i === 1 ? smoking[label.key].color : "#445d53");
      const dx = i === 0 ? 9 : i === 2 ? -9 : 0;
      const anchor = i === 0 ? "start" : i === 2 ? "end" : "middle";
      svg.append("text").attr("class", "flow-label").attr("x", positions[i] + dx)
        .attr("y", (label.top + label.bottom) / 2).attr("dominant-baseline", "middle")
        .attr("text-anchor", anchor).text(names[i][label.key]);
    }
  }
  updateFlows();
}

function updateFlows() {
  const chosen = get("flow-profile").value;
  const paths = d3.select("#flows").selectAll(".flow-ribbon");
  const detail = get("flow-detail");
  if (chosen === "all") {
    paths.attr("opacity", (row) => state.highlight && row.smoking !== state.highlight ? 0.19 : 0.59);
    detail.textContent = state.highlight
      ? "La selecció del gràfic principal ressalta " + smoking[state.highlight].name.toLowerCase() + "."
      : "Tria una banda o un perfil per veure com es reparteix. El diagrama mostra perfils simultanis.";
    return;
  }
  paths.attr("opacity", (row) => flowKey(row) === chosen ? 0.85 : 0.13);
  const picked = flows.filter((row) => flowKey(row) === chosen);
  const [first] = picked;
  const total = d3.sum(picked, (row) => row.share_pct);
  const above = picked.find((row) => row.outcome === "above");
  detail.textContent = pir[first.pir] + " i " + smoking[first.smoking].name.toLowerCase() +
    " sumen un " + percent(total) + " del pes de tota la mostra. " + (above
      ? "Dins d’aquest perfil, el " + percent(100 * above.share_pct / total) + " supera el P90."
      : "La proporció per sobre del P90 es manté agrupada per la seva poca precisió.");
}

function prepareFlows() {
  const select = get("flow-profile");
  for (const bracket of pirKeys) {
    const options = node("optgroup");
    options.label = pir[bracket];
    for (const key of smokingKeys) {
      const option = node("option", "", pir[bracket] + ", " + smoking[key].name.toLowerCase());
      option.value = flowKey({ pir: bracket, smoking: key });
      options.append(option);
    }
    select.append(options);
  }
  select.addEventListener("change", updateFlows);
  table(get("flow-table"), ["Ingressos", "Tabaquisme", "Cadmi en sang", "% del pes total"], flows.map((row) => [
    pir[row.pir], smoking[row.smoking].name, outcomes[row.outcome], percent(row.share_pct),
  ]));
}

function renderProfile() {
  renderForest();
  renderHeat();
  renderHigh();
  updateHighlights();
}

function showP90Panel(id) {
  for (const button of document.querySelectorAll("[data-p90-panel]")) {
    const active = button.dataset.p90Panel === id;
    button.setAttribute("aria-pressed", String(active));
    get(button.dataset.p90Panel).hidden = !active;
  }
  if (id === "high-composition") renderFlows();
}

function showView(focusHeading = false) {
  const requested = location.hash.slice(1);
  const views = [...document.querySelectorAll("[data-view]")];
  const current = views.find((view) => view.id === requested) || get("contrast");
  if (focusHeading && requested && requested !== current.id) return;
  for (const view of views) view.hidden = view !== current;
  for (const link of document.querySelectorAll("[data-view-link]")) {
    if (link.hash === "#" + current.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  get("workspace-tools").hidden = get("results").hidden || current.id === "metode";
  if (current.id === "llindar") renderFlows();
  if (focusHeading) {
    current.querySelector("h2").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function readData(name) {
  return d3.csv("data/" + name + ".csv", d3.autoType);
}

let contrasts, groups, distributions, distributionSummary, flows, metadata;
let contrastScale, contrastTicks, heatScale;

async function start() {
  [contrasts, groups, distributions, distributionSummary, flows, [metadata]] = await Promise.all(
    ["contrasts", "groups", "distributions", "distribution_summary", "flows", "metadata"].map(readData)
  );
  const available = contrasts.filter((row) => row.status !== "suppressed");
  const limits = [Math.min(0, d3.min(available, (row) => row.ci_low_pct)),
    Math.max(0, d3.max(available, (row) => row.ci_high_pct))];
  contrastScale = d3.scaleLinear(limits, [5, 95]).nice(5);
  contrastTicks = contrastScale.ticks(5);
  const upper = Math.ceil(d3.max(groups, (row) => row.gm) * 10) / 10;
  heatScale = d3.scaleLinear([0, upper], ["#e8eee1", "#19594e"]);
  get("sample-count").textContent = number(metadata.n_main);
  get("p90").textContent = concentration(metadata.p90_ug_l);
  const former = contrasts.find((row) => row.age === "all" && row.sex === "all" && row.smoking === "former");
  const aggregate = contrasts.find((row) => row.smoking === "all");
  get("main-reading").textContent = "Si mirem tots els adults junts, la diferència és de " + signed(aggregate.relative_diff_pct) +
    ". Quan fem la mateixa comparació dins de cada grup, només entre els exfumadors l’interval queda completament per sobre de zero (" +
    signed(former.relative_diff_pct) + ", IC 95% " + interval(former.ci_low_pct, former.ci_high_pct, signed) +
    "). És una comparació descriptiva amb incertesa.";
  renderDistribution();
  prepareFlows();
  for (const button of document.querySelectorAll("[data-p90-panel]")) {
    button.addEventListener("click", () => showP90Panel(button.dataset.p90Panel));
  }
  get("profile").addEventListener("change", () => {
    state.cell = null;
    renderProfile();
    get("selection-status").textContent = "Perfil actualitzat: " + profileLabel() + ".";
  });
  get("show-overall").addEventListener("change", () => {
    if (!get("show-overall").checked && state.pinned === "all") state.pinned = null;
    renderForest();
    updateHighlights();
  });
  get("high-smoking").addEventListener("change", renderHigh);
  get("reset").addEventListener("click", () => {
    get("profile").value = "all";
    get("show-overall").checked = true;
    get("high-smoking").value = "current";
    get("flow-profile").value = "all";
    state.highlight = state.cell = state.pinned = null;
    showP90Panel("high-within");
    renderProfile();
    get("selection-status").textContent = "Vista inicial restablerta.";
  });
  renderProfile();
  get("results").hidden = false;
  get("load-status").hidden = true;
  showView();
  new ResizeObserver(renderFlows).observe(get("flows"), { box: "border-box" });
}

showView();
window.addEventListener("hashchange", () => showView(true));

start().catch((error) => {
  console.error(error);
  get("load-status").textContent = "No s’han pogut carregar les estimacions. Torna a carregar la pàgina o consulta el mètode i les fonts.";
});
