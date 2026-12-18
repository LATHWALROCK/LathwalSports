// Common formatting, sorting, poster fallback, and canonical era helpers

export const initials = (name) => {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
};

// Deterministic hash (Cover.jsx pattern) -> 0..5 poster palette index
export const hashTitle = (label = "") => {
  const str = String(label || "");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
};

export const posterTitleScale = (label = "") => {
  const len = String(label || "").length;
  if (len <= 12) return "1.02rem";
  if (len <= 24) return "0.9rem";
  if (len <= 40) return "0.8rem";
  return "0.72rem";
};

export const startYear = (season) => {
  const m = String(season || "").match(/\d{4}/);
  return m ? +m[0] : 0;
};

export const endYear = (season) => {
  const m = String(season || "").match(/(\d{4})(?:\s*[–-]\s*(\d{2,4}))?/);
  if (!m) return 0;
  if (!m[2]) return +m[1];
  return m[2].length === 4 ? +m[2] : +(m[1].slice(0, 2) + m[2]);
};

export const sizedUrl = (url, px) => {
  if (!url) return "";
  if (/Special:FilePath/.test(url)) {
    return /[?&]width=\d+/.test(url)
      ? url.replace(/([?&])width=\d+/, `$1width=${px}`)
      : url + (url.includes("?") ? "&" : "?") + "width=" + px;
  }
  if (/static\.wikia\.nocookie\.net/.test(url)) {
    return url.replace(/\/revision\/latest.*$/, `/revision/latest/scale-to-width-down/${px}`);
  }
  return url;
};

// Convert File to base64 Data URL for instant live preview
export const fileToDataUrl = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

// Format city and country without duplicate values (e.g. "Chennai, Chennai" -> "Chennai")
export const formatLocation = (city, country) => {
  const c = String(city || "").trim();
  const cntry = String(country || "").trim();

  if (c && cntry) {
    if (c.toLowerCase() === cntry.toLowerCase()) return c;
    if (cntry.toLowerCase().startsWith(c.toLowerCase())) return cntry;
    if (c.toLowerCase().endsWith(cntry.toLowerCase())) return c;
    return `${c}, ${cntry}`;
  }
  return c || cntry || "";
};

// Extract 4-digit calendar year from an edition
export const extractEditionYear = (edition) => {
  if (!edition) return 0;
  const num = Number(edition.year);
  if (!isNaN(num) && num > 0) return num;
  const str = String(edition.season || "");
  const m4 = str.match(/\d{4}/g);
  if (m4 && m4.length > 0) {
    let maxY = Math.max(...m4.map((y) => parseInt(y, 10)));
    const m2 = str.match(/\d{4}[-/](\d{2})\b/);
    if (m2 && m2[1]) {
      const century = Math.floor(maxY / 100) * 100;
      const endY = century + parseInt(m2[1], 10);
      if (endY > maxY) maxY = endY;
    }
    return maxY;
  }
  return 0;
};

// Build map of eraId -> latest tournament year participated in
export const buildEraMaxYearMap = (leagues = []) => {
  const map = new Map();
  if (!Array.isArray(leagues)) return map;

  leagues.forEach((l) => {
    if (!l || !Array.isArray(l.teams)) return;
    const yr = extractEditionYear(l);
    if (yr <= 0) return;

    l.teams.forEach((t) => {
      const tmId = String(t.team?._id || t.team || "");
      if (tmId) {
        const curr = map.get(tmId) || 0;
        if (yr > curr) map.set(tmId, yr);
      }
    });
  });

  return map;
};

export const getEraRecencyScore = (era, eraMaxYearMap) => {
  if (!era) return { maxYear: 0, createdTime: 0 };
  const eraId = String(era._id || "");
  const maxYear = eraMaxYearMap?.get(eraId) || 0;

  let createdTime = 0;
  if (era.createdAt) {
    createdTime = new Date(era.createdAt).getTime();
  } else if (eraId && eraId.length >= 8) {
    try {
      createdTime = parseInt(eraId.substring(0, 8), 16) * 1000;
    } catch {
      createdTime = 0;
    }
  }

  return { maxYear, createdTime };
};

// Sort eras preferring active era first, then latest by participation year & creation timestamp
export const sortErasByLatest = (eras = [], eraMaxYearMap) => {
  return [...eras].sort((a, b) => {
    const aCurrent = Boolean(a.isCurrent);
    const bCurrent = Boolean(b.isCurrent);
    if (aCurrent && !bCurrent) return -1;
    if (!aCurrent && bCurrent) return 1;

    const scoreA = getEraRecencyScore(a, eraMaxYearMap);
    const scoreB = getEraRecencyScore(b, eraMaxYearMap);

    if (scoreA.maxYear !== scoreB.maxYear) {
      return scoreB.maxYear - scoreA.maxYear;
    }
    if (scoreA.createdTime !== scoreB.createdTime) {
      return scoreB.createdTime - scoreA.createdTime;
    }
    return eras.indexOf(b) - eras.indexOf(a);
  });
};
