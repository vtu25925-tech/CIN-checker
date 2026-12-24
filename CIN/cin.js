/* cin.js: the rules. No page code here, so it can be tested with `node test.js`. */
(function (root) {
  "use strict";

  const STATES = {
    AN: "Andaman and Nicobar Islands", AP: "Andhra Pradesh", AR: "Arunachal Pradesh",
    AS: "Assam", BR: "Bihar", CH: "Chandigarh", CT: "Chhattisgarh", CG: "Chhattisgarh",
    DD: "Daman and Diu", DN: "Dadra and Nagar Haveli", DL: "Delhi", GA: "Goa",
    GJ: "Gujarat", HP: "Himachal Pradesh", HR: "Haryana", JH: "Jharkhand",
    JK: "Jammu and Kashmir", KA: "Karnataka", KL: "Kerala", LA: "Ladakh", LH: "Ladakh",
    LD: "Lakshadweep", MH: "Maharashtra", ML: "Meghalaya", MN: "Manipur",
    MP: "Madhya Pradesh", MZ: "Mizoram", NL: "Nagaland", OR: "Odisha", OD: "Odisha",
    PB: "Punjab", PY: "Puducherry", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu",
    TG: "Telangana", TS: "Telangana", TR: "Tripura", UP: "Uttar Pradesh",
    UR: "Uttarakhand", UT: "Uttarakhand", WB: "West Bengal",
    // Codes that name a Registrar office inside a state
    PN: "Maharashtra", TZ: "Tamil Nadu",
    // New Registrar offices from 16 Feb 2026
    DC: "Delhi", MR: "Maharashtra", ME: "Maharashtra", UW: "Uttar Pradesh", WR: "West Bengal"
  };

  const OFFICE_NOTES = {
    PN: "PN is the Pune Registrar's code.",
    TZ: "TZ is the Coimbatore Registrar's code.",
    DC: "DC is a new 2026 code (Registrar, Delhi-II). Confirm on MCA.",
    MR: "MR is a new 2026 code (Registrar, Mumbai-II). Confirm on MCA.",
    ME: "ME is a new 2026 code (Registrar, Nagpur). Confirm on MCA.",
    UW: "UW is a new 2026 code (Registrar, Uttar Pradesh-II). Confirm on MCA.",
    WR: "WR is a new 2026 code (Registrar, Kolkata-II). Confirm on MCA."
  };

  const TYPES = {
    PLC: "Public limited company",
    PTC: "Private limited company",
    OPC: "One-person company",
    GOI: "Central government company",
    SGC: "State government company",
    NPL: "Not-for-profit (Section 8) company",
    FTC: "Private subsidiary of a foreign company",
    FLC: "Public financial lease company",
    GAP: "General association (public)",
    GAT: "General association (private)",
    ULL: "Public company, unlimited liability",
    ULT: "Private company, unlimited liability"
  };

  // The six parts of a CIN: [key, label, start, end]
  const PARTS = [
    ["listing", "Listing", 0, 1],
    ["industry", "Industry", 1, 6],
    ["state", "State", 6, 8],
    ["year", "Year", 8, 12],
    ["type", "Type", 12, 15],
    ["number", "Reg. no.", 15, 21]
  ];

  // What each CIN position must be: A = letter, 9 = digit
  const SHAPE = "A99999AA9999AAA999999";
  const TO_DIGIT = { O: "0", Q: "0", I: "1", L: "1", Z: "2", S: "5", B: "8" };
  const TO_LETTER = { "0": "O", "1": "I", "2": "Z", "5": "S", "8": "B" };

  /* Remove copy-paste noise: list numbers, quotes, commas, spaces, hyphens. */
  function tidy(raw) {
    const trimmed = String(raw).trim();
    let s = trimmed
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/^(\d{1,4}[.)]|[•*\-])\s+/, "")
      .replace(/^["'\s]+|["',;.\s]+$/g, "")
      .toUpperCase()
      .replace(/[\u2010-\u2015\u2212]/g, "-");
    s = s.replace(/[\s\-]+/g, "");
    return { value: s, changed: s !== trimmed.toUpperCase() };
  }

  /* One per line, but also cope with "CIN1, CIN2" pasted on a single line. */
  function splitInput(text) {
    const out = [];
    const whole = /^([LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}|[A-Z]{3}-?\d{4})$/i;
    String(text).split(/\r\n|\r|\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      const bits = line.split(/[,;\t ]+/).filter(Boolean);
      const many = bits.length > 1 && bits.every(function (b) { return whole.test(b); });
      (many ? bits : [line]).forEach(function (b) { out.push({ raw: b.trim(), line: i + 1 }); });
    });
    return out;
  }

  function checkCIN(v, thisYear) {
    const errors = [], notes = [], bad = new Set();
    let suggestion = null;
    const mark = function (a, b) { for (let i = a; i < b; i++) bad.add(i); };

    if (v.length !== 21) {
      const d = 21 - v.length;
      errors.push("A CIN has 21 characters. This has " + v.length + ", so " +
        Math.abs(d) + (d > 0 ? " missing." : " extra."));
      for (let i = 0; i < Math.min(v.length, 21); i++) {
        const ok = SHAPE[i] === "A" ? /[A-Z]/.test(v[i]) : /\d/.test(v[i]);
        if (!ok) {
          errors.push("The pattern first breaks at character " + (i + 1) + ".");
          mark(i, i + 1);
          break;
        }
      }
      return { kind: "Company", errors: errors, notes: notes, bad: bad, suggestion: null, fields: {} };
    }

    let fixed = "", swapped = false;
    for (let i = 0; i < 21; i++) {
      const c = v[i], wantLetter = SHAPE[i] === "A";
      const ok = wantLetter ? /[A-Z]/.test(c) : /\d/.test(c);
      if (ok) { fixed += c; continue; }
      const swap = wantLetter ? TO_LETTER[c] : TO_DIGIT[c];
      fixed += swap || c;
      swapped = swapped || !!swap;
      mark(i, i + 1);
      errors.push("Character " + (i + 1) + " is “" + c + "” but must be a " +
        (wantLetter ? "letter" : "digit") + (swap ? ". Did you mean “" + swap + "”?" : "."));
    }

    const listing = v[0], industry = v.slice(1, 6), st = v.slice(6, 8),
      year = v.slice(8, 12), type = v.slice(12, 15), num = v.slice(15);
    const fields = {};

    if (listing === "L") fields.listing = "Listed";
    else if (listing === "U") fields.listing = "Unlisted";
    else if (/[A-Z]/.test(listing)) {
      errors.push("Character 1 must be L (listed) or U (unlisted), not “" + listing + "”.");
      mark(0, 1);
    }

    if (/^[A-Z]{2}$/.test(st)) {
      if (STATES[st]) {
        fields.state = STATES[st];
        if (OFFICE_NOTES[st]) notes.push(OFFICE_NOTES[st]);
      } else {
        errors.push("“" + st + "” (characters 7–8) is not a known state code.");
        mark(6, 8);
      }
    }

    if (/^\d{4}$/.test(year)) {
      const y = Number(year);
      if (y > thisYear) {
        errors.push("Year " + year + " (characters 9–12) is in the future.");
        mark(8, 12);
      } else if (y < 1850) {
        errors.push("Year " + year + " (characters 9–12) is before company registration began in India.");
        mark(8, 12);
      } else fields.year = year;
    }

    if (/^[A-Z]{3}$/.test(type)) {
      if (TYPES[type]) fields.type = TYPES[type];
      else {
        errors.push("“" + type + "” (characters 13–15) is not a known company type.");
        mark(12, 15);
      }
    }

    if (num === "000000") {
      errors.push("Registration number (characters 16–21) cannot be all zeros.");
      mark(15, 21);
    }

    if (listing === "L" && ["PTC", "OPC", "FTC", "ULT", "GAT"].indexOf(type) > -1) {
      notes.push("Unusual: marked listed, but the type is a private company. Check this on MCA.");
    }
    if (/^\d{5}$/.test(industry)) fields.industry = industry;
    fields.number = num;

    if (swapped && fixed !== v && !checkCIN(fixed, thisYear).errors.length) suggestion = fixed;
    return { kind: "Company", errors: errors, notes: notes, bad: bad, suggestion: suggestion, fields: fields };
  }

  function checkLLPIN(v) {
    const errors = [], notes = [];
    let suggestion = null;
    if (!/^[A-Z]{3}\d{4}$/.test(v)) {
      const head = v.slice(0, 3), tail = v.slice(3);
      errors.push("An LLPIN is 3 letters then 4 digits, like AAA-1234.");
      if (v.length !== 7) errors.push("This has " + v.length + " letters and digits instead of 7.");
      else {
        const fix = head.replace(/\d/g, function (c) { return TO_LETTER[c] || c; }) +
          tail.replace(/[A-Z]/g, function (c) { return TO_DIGIT[c] || c; });
        if (/^[A-Z]{3}\d{4}$/.test(fix) && fix.slice(3) !== "0000") {
          suggestion = fix.slice(0, 3) + "-" + fix.slice(3);
        }
      }
    } else if (v.slice(3) === "0000") {
      errors.push("The digits of an LLPIN cannot be 0000.");
    }
    return { kind: "LLP", errors: errors, notes: notes, bad: new Set(), suggestion: suggestion, fields: {} };
  }

  function unknown(message) {
    return { kind: null, errors: [message], notes: [], bad: new Set(), suggestion: null, fields: {} };
  }

  function check(raw, thisYear) {
    thisYear = thisYear || new Date().getFullYear();
    const t = tidy(raw), v = t.value;
    let r, display = v;

    if (/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(v)) r = unknown("This looks like a GSTIN, not a CIN or LLPIN.");
    else if (/^[A-Z]{5}\d{4}[A-Z]$/.test(v)) r = unknown("This looks like a PAN, not a CIN or LLPIN.");
    else if (/^F\d{5}$/.test(v)) r = unknown("This looks like an FCRN (foreign company number), which this tool does not decode.");
    else if (v.length >= 15 && /^[A-Z0-9]+$/.test(v)) r = checkCIN(v, thisYear);
    else if (v.length >= 5 && v.length <= 9 && /^[A-Z0-9]{3}[A-Z0-9]*\d[A-Z0-9]*$/.test(v)) {
      r = checkLLPIN(v);
      if (v.length === 7) display = v.slice(0, 3) + "-" + v.slice(3);
    } else r = unknown("Not recognised. Paste a 21-character CIN or an LLPIN like AAA-1234.");

    // A hyphen in an LLPIN is normal, so do not report it as cleaning.
    const normal = r.kind === "LLP" && String(raw).trim().toUpperCase() === display;
    if (t.changed && !normal && !r.errors.length) notes(r, "Tidied spacing, punctuation or the hyphen before checking.");

    r.raw = String(raw).trim();
    r.value = display || r.raw;
    r.valid = r.errors.length === 0;
    return r;
  }

  function notes(r, text) { r.notes.push(text); }

  function checkAll(text, thisYear) {
    const seen = new Map();
    return splitInput(text).map(function (item) {
      const r = check(item.raw, thisYear);
      r.line = item.line;
      if (seen.has(r.value)) r.duplicateOf = seen.get(r.value);
      else seen.set(r.value, r.line);
      return r;
    });
  }

  const api = { check: check, checkAll: checkAll, splitInput: splitInput, PARTS: PARTS, STATES: STATES, TYPES: TYPES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CIN = api;
})(this);
