/* app.js: the page. All rules live in cin.js. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PAGE = 50, LIMIT = 5000;
  let results = [], filter = "all", shown = PAGE, timer;

  const SAMPLE = [
    "L17110MH1973PLC019786",
    "U72900KA2015PTC082345",
    "AAA-1234",
    "L17110MH1973PLCO19786",
    "U62011UW2026PTC200001",
    "U74999DL2019OPC34567",
    "AAACR5055K"
  ].join("\n");

  // Build elements with textContent only, so pasted text is never run as HTML.
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function drawAnatomy() {
    const example = "L17110MH1973PLC019786";
    CIN.PARTS.forEach(([key, label, a, b]) => {
      const li = el("li");
      li.style.setProperty("--c", "var(--" + key + ")");
      li.append(el("code", "", example.slice(a, b)), el("span", "", label));
      $("anatomy").append(li);
    });
  }

  function codeBlock(r) {
    const box = el("div", "code");
    box.setAttribute("aria-label", r.value);
    const chars = (parent, a, b) => {
      for (let i = a; i < b && i < r.value.length; i++) {
        parent.append(el("span", r.bad.has(i) ? "ch wrong" : "ch", r.value[i]));
      }
    };
    if (r.kind === "Company" && r.value.length === 21) {
      CIN.PARTS.forEach(([key, label, a, b]) => {
        const seg = el("span", "seg");
        seg.style.setProperty("--c", "var(--" + key + ")");
        seg.title = label;
        chars(seg, a, b);
        box.append(seg);
      });
    } else {
      const text = r.value.length > 60 ? r.value.slice(0, 60) + "…" : r.value;
      const seg = el("span", "seg plain");
      if (r.bad.size) chars(seg, 0, r.value.length);
      else seg.textContent = text;
      box.append(seg);
    }
    return box;
  }

  function sentence(r) {
    if (r.kind === "LLP") return "A limited liability partnership. An LLPIN does not record the state, year or listing.";
    const f = r.fields;
    const listing = f.listing === "Listed" ? "A listed " : "An unlisted ";
    const type = f.type.charAt(0).toLowerCase() + f.type.slice(1);
    return listing + type + ", incorporated in " + f.year + " and registered in " + f.state + ".";
  }

  function facts(r) {
    if (r.kind === "LLP") return [["Entity", "LLP"]];
    const f = r.fields;
    return [["Entity", "Company"], ["Listing", f.listing], ["State", f.state], ["Year", f.year],
      ["Company type", f.type], ["Industry code", f.industry], ["Registration no.", f.number]];
  }

  function row(r) {
    const li = el("li", "item" + (r.valid ? "" : " invalid"));
    const top = el("div", "top");
    const status = r.valid ? "Valid " + (r.kind === "LLP" ? "LLPIN" : "CIN") : "Not valid";
    let where = "Line " + r.line;
    if (r.duplicateOf) where += ", repeats line " + r.duplicateOf;
    top.append(el("span", "status", status), el("span", "where", where));
    li.append(top, codeBlock(r));

    if (r.valid) {
      li.append(el("p", "meaning", sentence(r)));
      const dl = el("dl");
      facts(r).forEach(([k, v]) => {
        const d = el("div");
        d.append(el("dt", "", k), el("dd", "", v));
        dl.append(d);
      });
      li.append(dl);
    } else {
      const ul = el("ul", "errors");
      r.errors.forEach((e) => ul.append(el("li", "", e)));
      li.append(ul);
      if (r.suggestion) {
        const fix = el("button", "fix", "Replace with " + r.suggestion);
        fix.type = "button";
        fix.onclick = () => replaceLine(r, r.suggestion);
        li.append(fix);
      }
    }
    r.notes.forEach((n) => li.append(el("p", "note", n)));
    return li;
  }

  function replaceLine(r, value) {
    const lines = $("input").value.split(/\r\n|\r|\n/);
    lines[r.line - 1] = lines[r.line - 1].replace(r.raw, () => value);
    $("input").value = lines.join("\n");
    run(true);
  }

  function visible() {
    return results.filter((r) => filter === "all" || (filter === "valid") === r.valid);
  }

  function render() {
    const rows = visible();
    $("list").replaceChildren(...rows.slice(0, shown).map(row));
    $("list").hidden = !rows.length;
    $("none").hidden = !!rows.length;
    $("none").textContent = filter === "bad" ? "No problems found. Every number is valid." : "No valid numbers yet. Choose All to see what is wrong.";
    const left = rows.length - shown;
    $("moreBtn").hidden = left <= 0;
    $("moreBtn").textContent = "Show " + Math.min(PAGE, left) + " more (" + left + " left)";
  }

  function run(keepPlace) {
    clearTimeout(timer);
    const text = $("input").value;
    const all = CIN.splitInput(text);
    $("message").hidden = true;
    $("count").textContent = all.length ? all.length + (all.length === 1 ? " number" : " numbers") : "";

    if (!all.length) { results = []; $("results").hidden = true; return; }

    let input = text;
    if (all.length > LIMIT) {
      input = all.slice(0, LIMIT).map((x) => x.raw).join("\n");
      $("message").textContent = "That is " + all.length + " numbers. Showing the first " + LIMIT + ". Check the rest in a second batch.";
      $("message").hidden = false;
    }
    results = CIN.checkAll(input);
    if (keepPlace !== true) shown = PAGE;

    const good = results.filter((r) => r.valid).length, bad = results.length - good;
    $("summary").textContent = good + " valid, " + bad + (bad === 1 ? " with a problem" : " with problems");
    $("results").hidden = false;
    render();
  }

  // Quote every cell, and stop spreadsheets reading pasted text as a formula.
  function cell(v) {
    let s = String(v === undefined ? "" : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function downloadCSV() {
    const head = ["Line", "Input", "Number", "Valid", "Entity", "Listing", "State", "Year", "Company type", "Problems", "Notes"];
    const body = results.map((r) => [r.line, r.raw, r.value, r.valid ? "Yes" : "No", r.kind,
      r.valid ? r.fields.listing : "", r.valid ? r.fields.state : "", r.valid ? r.fields.year : "",
      r.valid ? r.fields.type : "", r.errors.join(" "), r.notes.join(" ")]);
    const csv = [head, ...body].map((x) => x.map(cell).join(",")).join("\r\n");
    const a = el("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = "cin-check.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $("checkBtn").onclick = () => {
    run();
    if (!results.length) {
      $("message").textContent = "Paste at least one CIN or LLPIN first, or try an example.";
      $("message").hidden = false;
      $("input").focus();
    } else $("results").scrollIntoView({ block: "start" });
  };
  $("sampleBtn").onclick = () => { $("input").value = SAMPLE; run(); };
  $("clearBtn").onclick = () => { $("input").value = ""; run(); $("input").focus(); };
  $("input").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 500); });
  $("input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("checkBtn").click(); });
  $("moreBtn").onclick = () => { shown += PAGE; render(); };
  $("csvBtn").onclick = downloadCSV;
  document.querySelectorAll("[data-filter]").forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.filter;
      shown = PAGE;
      document.querySelectorAll("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    };
  });

  drawAnatomy();
})();
