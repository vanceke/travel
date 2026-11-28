(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TravelSearch = api;
})(globalThis, function () {
  const SKIP_KEYS = new Set([
    "src",
    "booking",
    "id",
    "countrySlug",
    "baseDir",
    "path",
    "placeholder"
  ]);

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/\s+/g, "");
  }

  function collectStrings(value, key, out) {
    if (typeof key === "string" && (key.charAt(0) === "_" || SKIP_KEYS.has(key))) {
      return;
    }
    if (typeof value === "string") {
      out.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(function (item) {
        collectStrings(item, key, out);
      });
      return;
    }
    if (value && typeof value === "object") {
      Object.keys(value).forEach(function (childKey) {
        collectStrings(value[childKey], childKey, out);
      });
    }
  }

  function buildSearchDocument(trip) {
    const parts = [];
    collectStrings(trip, "", parts);
    return {
      trip: trip,
      text: normalize(parts.join("\n")),
      parts: parts
    };
  }

  function trimExcerpt(source, terms) {
    const clean = String(source || "").replace(/\s+/g, " ").trim();
    if (clean.length <= 92) {
      return clean;
    }
    const probe = String(terms[0] || "").toLowerCase();
    const at = probe ? clean.toLowerCase().indexOf(probe) : 0;
    const start = Math.max(0, (at < 0 ? 0 : at) - 28);
    const excerpt = clean.slice(start, start + 92).trim();
    return (start > 0 ? "…" : "") + excerpt + (start + 92 < clean.length ? "…" : "");
  }

  function snippetFor(trip, terms) {
    const parts = [];
    collectStrings(trip, "", parts);
    const normalizedTerms = terms.map(normalize).filter(Boolean);
    const hits = parts.filter(function (part) {
      const normalized = normalize(part);
      return part.trim().length >= 8 && normalizedTerms.every(function (term) {
        return normalized.includes(term);
      });
    });
    hits.sort(function (a, b) {
      return a.length - b.length;
    });
    return trimExcerpt(hits[0] || trip.summary || trip.title || "", terms);
  }

  function searchTrips(trips, query) {
    const raw = String(query || "").trim();
    if (!raw) {
      return [];
    }
    const terms = raw.split(/\s+/).filter(Boolean);
    const normalizedTerms = terms.map(normalize).filter(Boolean);
    if (!normalizedTerms.length) {
      return [];
    }
    return trips.reduce(function (found, trip) {
      const text = trip._searchText || buildSearchDocument(trip).text;
      const matched = normalizedTerms.every(function (term) {
        return text.includes(term);
      });
      if (matched) {
        found.push({
          trip: trip,
          snippet: snippetFor(trip, terms)
        });
      }
      return found;
    }, []);
  }

  return {
    normalize: normalize,
    buildSearchDocument: buildSearchDocument,
    searchTrips: searchTrips,
    snippetFor: snippetFor
  };
});
