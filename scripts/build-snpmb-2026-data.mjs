import fs from "fs";
import path from "path";
import crypto from "crypto";

const ROOT = process.cwd();
const TEMP = process.env.TEMP || "/tmp";

const existingUnivsPath = path.join(ROOT, "src/data/universities.json");
const existingKeketatanPath = path.join(ROOT, "src/data/keketatan-snpmb.json");
const mentahSnbpPath = path.join(TEMP, "mentah_snbp.json");
const ghalySnbtPath = path.join(TEMP, "ghaly_snpmb.csv");

function normalizeName(s) {
  return String(s || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function titleCaseUniv(s) {
  const small = new Set(["DAN", "DI", "KE", "DARI", "YANG"]);
  const acronyms = new Set([
    "UIN", "IAIN", "STAIN", "UPN", "ITB", "ITS", "IPB", "ISI", "ISBI",
    "PENS", "PPNS", "PNJ", "PNB", "PNM", "PNK", "PNU", "PNP", "PNL", "PNC",
    "POLINES", "POLINEMA", "POLBAN", "POLMAN", "POLMED", "POLSRI", "POLIJE",
    "POLIWANGI", "POLINDRA", "POLSUB", "POLIBATAM", "POLNEP", "POLIBAN",
    "POLNES", "POLITANI", "POLIMDO", "POLNAM", "POLIKUPANG", "POLTEK",
    "K.H.", "KH.", "H.", "SYEKH", "SUNAN", "SULTAN", "RADEN", "PROF.", "DR.",
    "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII",
  ]);
  return String(s || "")
    .trim()
    .split(/\s+/)
    .map((w, idx) => {
      const upper = w.toUpperCase();
      if (acronyms.has(upper)) return upper;
      if (idx > 0 && small.has(upper)) return upper.toLowerCase();
      return upper.charAt(0) + upper.slice(1).toLowerCase();
    })
    .join(" ");
}

function normalizeJenjang(j) {
  const u = String(j || "").trim().toUpperCase();
  if (u === "S1" || u === "SARJANA") return "Sarjana";
  if (u === "D4" || u === "SARJANA TERAPAN" || u === "DIPLOMA EMPAT") return "Sarjana Terapan";
  if (u === "D3" || u === "DIPLOMA TIGA") return "Diploma Tiga";
  if (u === "D2" || u === "DIPLOMA DUA") return "Diploma Dua";
  if (u === "D1" || u === "DIPLOMA SATU") return "Diploma Satu";
  return String(j || "Sarjana").trim();
}

function parseCsvLine(line) {
  const cols = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        cols.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
  }
  cols.push(cur);
  return cols;
}

function calcKeketatan(dt, peminat) {
  if (!dt || dt <= 0) return 0;
  if (!peminat || peminat <= 0) return 100;
  return Number(Math.min(100, (dt / peminat) * 100).toFixed(2));
}

function makeShortCode(nama) {
  const words = String(nama || "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !["DAN", "DI", "NEGERI", "REPUBLIK"].includes(w));
  if (words.length <= 1) return (words[0] || "PTN").slice(0, 8);
  return words.map((w) => w[0]).join("").slice(0, 8);
}

// 1. Load all inputs
const existingUnivs = JSON.parse(fs.readFileSync(existingUnivsPath, "utf8"));
const existingKeketatan = JSON.parse(fs.readFileSync(existingKeketatanPath, "utf8"));
const mentahSnbp = JSON.parse(fs.readFileSync(mentahSnbpPath, "utf8"));
const ghalyLines = fs.readFileSync(ghalySnbtPath, "utf8").trim().split(/\r?\n/);

// Index existing 143 universities by normalized name
const existingByNorm = new Map();
for (const u of existingUnivs) {
  existingByNorm.set(normalizeName(u.name), u);
}

// Index existing 37 keketatan SNBT histories by (univNorm + prodiNorm)
const oldSnbtHistoryByKey = new Map();
const oldSingkatanByNorm = new Map();
for (const u of existingKeketatan.universitas || []) {
  const uNorm = normalizeName(u.nama);
  oldSingkatanByNorm.set(uNorm, u.singkatan);
  for (const p of u.prodi?.snbt || []) {
    oldSnbtHistoryByKey.set(`${uNorm}|${normalizeName(p.nama)}`, p.history || {});
  }
}

// Parse ghaly_snpmb.csv (SNBT 2026) grouped by kode_ptn
const snbtByKodePtn = new Map();
const snbtPtnMetaByKode = new Map();
for (let i = 1; i < ghalyLines.length; i++) {
  const cols = parseCsvLine(ghalyLines[i]);
  if (cols.length < 10) continue;
  const [jenisPtn, kodePtn, namaPtn, , kodeProdi, namaProdi, jenjang, dt2026Str, pem2025Str, portofolio] = cols;
  const kp = String(kodePtn).trim();
  const dt2026 = Number(dt2026Str) || 0;
  const pem2025 = Number(pem2025Str) || 0;
  if (!snbtByKodePtn.has(kp)) snbtByKodePtn.set(kp, []);
  if (!snbtPtnMetaByKode.has(kp)) {
    snbtPtnMetaByKode.set(kp, { jenisPtn: jenisPtn.trim(), namaPtn: namaPtn.trim() });
  }
  snbtByKodePtn.get(kp).push({
    kode_prodi: String(kodeProdi).trim(),
    nama: String(namaProdi).trim(),
    jenjang: normalizeJenjang(jenjang),
    portofolio: String(portofolio || "Tidak Ada").trim() || "Tidak Ada",
    daya_tampung: dt2026,
    peminat: pem2025,
    keketatan: calcKeketatan(dt2026, pem2025),
  });
}

// Build unified 146 PTN list + upgraded universities.json + keketatan-snpmb.json
const updatedUniversities = [...existingUnivs];
const updatedByNorm = new Map(existingUnivs.map((u) => [normalizeName(u.name), u]));

const keketatanUniversitas = [];
let totalSnbpProdi = 0;
let totalSnbtProdi = 0;
let addedPtnCount = 0;

for (const ptn of mentahSnbp.ptn) {
  const kodePtnStr = String(ptn.kode_ptn);
  const idPtnStr = String(ptn.id_ptn);
  const prov = ptn.provinsi?.[0]?.nama_prov1 || "Indonesia";
  const kota = ptn.provinsi?.[0]?.nama_kota || prov;
  const displayName = titleCaseUniv(ptn.nama);
  const normName = normalizeName(ptn.nama);

  const jenis = ptn.is_ptkin ? "PTKIN" : ptn.is_vokasi ? "VOKASI" : "AKADEMIK";

  // Match or add to universities.json
  let matchedUniv = updatedByNorm.get(normName);
  if (!matchedUniv) {
    // Try looser match (e.g. "INSTITUT PERTANIAN BOGOR" vs "IPB University")
    for (const [k, v] of updatedByNorm.entries()) {
      if (k.includes(normName) || normName.includes(k)) {
        matchedUniv = v;
        break;
      }
    }
  }

  const singkatan =
    matchedUniv?.code ||
    oldSingkatanByNorm.get(normName) ||
    makeShortCode(ptn.nama);

  // Build SNBP prodi array
  const rawSnbpList = mentahSnbp.prodi_per_ptn[idPtnStr] || [];
  const snbpProdi = rawSnbpList.map((p) => {
    const history = {};
    let latestPeminat = 0;
    let latestDt = Number(p.daya_tampung_snbp) || 0;
    const sortedHist = [...(p.history_daya_tampung || [])].sort((a, b) => a.tahun - b.tahun);
    for (const h of sortedHist) {
      if (h.tahun >= 2023) {
        history[String(h.tahun)] = {
          daya_tampung: Number(h.daya_tampung) || 0,
          peminat: Number(h.peminat) || 0,
          keketatan: calcKeketatan(Number(h.daya_tampung) || 0, Number(h.peminat) || 0),
        };
      }
      if (h.tahun === 2025) {
        latestPeminat = Number(h.peminat) || 0;
        if (!latestDt) latestDt = Number(h.daya_tampung) || 0;
      }
    }
    if (!latestPeminat && sortedHist.length > 0) {
      latestPeminat = Number(sortedHist[sortedHist.length - 1].peminat) || 0;
    }
    const keketatan = calcKeketatan(latestDt, latestPeminat);
    // Record 2026 SNBP quota reference
    history["2026"] = {
      daya_tampung: latestDt,
      peminat: latestPeminat,
      keketatan,
    };

    return {
      kode_prodi: String(p.kode_prodi || ""),
      nama: String(p.nama || "").trim(),
      jenjang: normalizeJenjang(p.jenjang),
      portofolio: String(p.nama_portofolio || "Tidak Ada").trim() || "Tidak Ada",
      daya_tampung: latestDt,
      peminat: latestPeminat,
      keketatan,
      history,
    };
  });

  // Build SNBT 2026 prodi array
  const rawSnbtList = snbtByKodePtn.get(kodePtnStr) || [];
  const snbtProdi = rawSnbtList.map((p) => {
    const oldHist = oldSnbtHistoryByKey.get(`${normName}|${normalizeName(p.nama)}`) || {};
    const history = {
      ...oldHist,
      "2026": {
        daya_tampung: p.daya_tampung,
        peminat: p.peminat,
        keketatan: p.keketatan,
      },
    };
    return {
      ...p,
      history,
    };
  });

  totalSnbpProdi += snbpProdi.length;
  totalSnbtProdi += snbtProdi.length;

  // Compute aggregate stats for universities.json
  const totalQuota = snbpProdi.reduce((s, p) => s + p.daya_tampung, 0) + snbtProdi.reduce((s, p) => s + p.daya_tampung, 0);
  const totalApplicants = snbpProdi.reduce((s, p) => s + p.peminat, 0) + snbtProdi.reduce((s, p) => s + p.peminat, 0);
  const totalMajors = Math.max(snbpProdi.length, snbtProdi.length);

  if (!matchedUniv) {
    const newId = crypto.randomUUID();
    const newUniv = {
      id: newId,
      name: displayName,
      code: singkatan,
      city: kota,
      region: prov,
      type: "Negeri",
      logoUrl: null,
      totalMajors,
      totalQuota,
      totalApplicants,
    };
    updatedUniversities.push(newUniv);
    updatedByNorm.set(normName, newUniv);
    matchedUniv = newUniv;
    addedPtnCount++;
  } else {
    matchedUniv.totalMajors = totalMajors || matchedUniv.totalMajors;
    if (totalQuota > 0) matchedUniv.totalQuota = totalQuota;
    if (totalApplicants > 0) matchedUniv.totalApplicants = totalApplicants;
  }

  keketatanUniversitas.push({
    id: `ptn-${kodePtnStr}`,
    kode_ptn: kodePtnStr,
    dataset_id: matchedUniv.id,
    nama: matchedUniv.name,
    singkatan,
    wilayah: prov,
    kota,
    jenis,
    web: ptn.web || null,
    logo_url: matchedUniv.logoUrl || null,
    jumlah_prodi_snbp: snbpProdi.length,
    jumlah_prodi_snbt: snbtProdi.length,
    prodi: {
      snbp: snbpProdi,
      snbt: snbtProdi,
    },
  });
}

// Sort cleanly by name
updatedUniversities.sort((a, b) => a.name.localeCompare(b.name, "id"));
keketatanUniversitas.sort((a, b) => a.nama.localeCompare(b.nama, "id"));

const outputKeketatan = {
  meta: {
    tahun_tersedia: ["2026", "2025", "2024", "2023"],
    tahun_aktif: "2026",
    sumber: "SNPMB Resmi (snpmb.id) · SNBP & SNBT 2026",
    terakhir_diperbarui: "2026-12-09",
    total_universitas: keketatanUniversitas.length,
    total_prodi_snbp: totalSnbpProdi,
    total_prodi_snbt: totalSnbtProdi,
    total_prodi: totalSnbpProdi,
    disclaimer:
      "Data dikonsolidasi dari direktori publik SNPMB (SNBP 2021–2026 & Daya Tampung SNBT 2026) sebagai acuan analisis peluang siswa.",
  },
  universitas: keketatanUniversitas,
};

fs.writeFileSync(existingUnivsPath, JSON.stringify(updatedUniversities, null, 2), "utf8");
fs.writeFileSync(existingKeketatanPath, JSON.stringify(outputKeketatan), "utf8");

console.log(
  JSON.stringify(
    {
      universitiesJsonCount: updatedUniversities.length,
      addedNewPtnsToUniversitiesJson: addedPtnCount,
      keketatanUniversitiesCount: keketatanUniversitas.length,
      totalSnbpProdi,
      totalSnbtProdi,
      keketatanFileSizeKB: Math.round(fs.statSync(existingKeketatanPath).size / 1024),
    },
    null,
    2
  )
);
