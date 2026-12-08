(function () {
  "use strict";

  var cfg = window.TEMU_KAIN_CONFIG;
  if (!cfg) return;

  function cleanUrl(val) {
    if (typeof val !== "string") return "";
    var trimmed = val.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function makeLink(href, className, label, rightHint) {
    var a = document.createElement("a");
    a.href = href;
    a.className = className;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (rightHint) {
      a.appendChild(el("span", "", label));
      a.appendChild(el("span", "", rightHint));
    } else {
      a.textContent = label;
    }
    return a;
  }

  // Brand identity
  document.getElementById("brand-name").textContent = cfg.brand.name;
  document.getElementById("brand-tagline").textContent = cfg.brand.tagline;
  document.getElementById("sales-tagline").textContent = cfg.brand.salesTagline;
  document.getElementById("brand-location").textContent = cfg.brand.location;
  document.getElementById("workshop-address").textContent = cfg.brand.location;
  document.getElementById("footer-brand").textContent = cfg.brand.name;
  document.getElementById("footer-location").textContent = cfg.brand.location;

  // Primary Contact: WhatsApp ONLY when whatsappVerified === true; else Instagram DM
  var contactSlot = document.getElementById("primary-contact-slot");
  var waUrl = cfg.contacts.whatsappVerified ? cleanUrl(cfg.contacts.whatsappUrl) : "";
  var igDmUrl = cleanUrl(cfg.contacts.instagramDmUrl);

  if (waUrl) {
    contactSlot.appendChild(
      makeLink(waUrl, "cta-primary", "Konsultasi Gratis via WhatsApp")
    );
  } else if (igDmUrl) {
    contactSlot.appendChild(
      makeLink(
        igDmUrl,
        "cta-primary",
        "Konsultasi Gratis via Instagram (" + (cfg.contacts.instagramHandle || "DM") + ")"
      )
    );
  } else {
    contactSlot.appendChild(
      el(
        "div",
        "notice-box",
        "Kontak Instagram DM & WhatsApp sedang disiapkan. Kunjungi workshop kami di Wonosari, Gunungkidul."
      )
    );
  }

  // Secondary Links (auto-hide unavailable)
  var secondarySlot = document.getElementById("secondary-links-slot");
  var catalogueUrl = cleanUrl(cfg.links.catalogueUrl);
  if (catalogueUrl) {
    secondarySlot.appendChild(
      makeLink(catalogueUrl, "cta-secondary", "Katalog Produk", "Buka ↗")
    );
  }
  if (waUrl && igDmUrl) {
    secondarySlot.appendChild(
      makeLink(igDmUrl, "cta-secondary", "Instagram (" + (cfg.contacts.instagramHandle || "DM") + ")", "Buka ↗")
    );
  }

  // Categories & V3 Prices
  var catSlot = document.getElementById("categories-slot");
  if (catSlot && Array.isArray(cfg.categories)) {
    cfg.categories.forEach(function (c) {
      var row = el("div", "cat-row");
      var left = el("div");
      left.appendChild(el("div", "cat-name", c.name));
      if (c.note) left.appendChild(el("div", "cat-note", c.note));
      row.appendChild(left);
      row.appendChild(el("div", "cat-price", c.priceText));
      catSlot.appendChild(row);
    });
  }

  // CFD Event (auto-hide after endAtIso)
  var cfdSection = document.getElementById("cfd-section");
  var nowMs = Date.now();
  var endMs = cfg.cfdEvent && cfg.cfdEvent.endAtIso ? Date.parse(cfg.cfdEvent.endAtIso) : NaN;
  var cfdStillActive = cfg.cfdEvent && cfg.cfdEvent.enabled && (Number.isNaN(endMs) || nowMs <= endMs);

  if (cfdStillActive) {
    cfdSection.classList.remove("hidden");
    document.getElementById("cfd-title").textContent = cfg.cfdEvent.title;
    document.getElementById("cfd-datetime").textContent =
      cfg.cfdEvent.dateText + " • " + cfg.cfdEvent.timeText;
    document.getElementById("cfd-location").textContent = cfg.cfdEvent.locationNote;
    document.getElementById("cfd-highlight").textContent = cfg.cfdEvent.highlight;
  }

  // Tailoring Services
  var servicesSlot = document.getElementById("services-slot");
  (cfg.services || []).forEach(function (svc) {
    var card = el("article", "card");
    if (svc.badge) card.appendChild(el("span", "badge-gold", svc.badge));
    card.appendChild(el("h3", "card-title", svc.title));
    card.appendChild(el("p", "card-body", svc.description));
    servicesSlot.appendChild(card);
  });

  // Google Maps (only if verified URL is set)
  var mapsSlot = document.getElementById("maps-slot");
  var mapsUrl = cleanUrl(cfg.links.googleMapsUrl);
  if (mapsUrl) {
    mapsSlot.appendChild(
      makeLink(mapsUrl, "cta-secondary", "Buka Lokasi di Google Maps", "Peta ↗")
    );
  } else {
    mapsSlot.appendChild(
      el("p", "card-body", "Pin Google Maps sedang diverifikasi. Hubungi kami untuk arahan lokasi workshop.")
    );
  }

  // Social Links (auto-hide empty)
  var socialSlot = document.getElementById("social-slot");
  var socials = [
    { name: "Instagram (" + (cfg.contacts.instagramHandle || "@temukain_") + ")", url: cleanUrl(cfg.links.instagramUrl) },
    { name: "Facebook", url: cleanUrl(cfg.links.facebookUrl) },
    { name: "TikTok", url: cleanUrl(cfg.links.tiktokUrl) },
  ].filter(function (s) {
    return Boolean(s.url);
  });

  if (socials.length > 0) {
    document.getElementById("social-section").classList.remove("hidden");
    socials.forEach(function (s) {
      socialSlot.appendChild(makeLink(s.url, "social-chip", s.name));
    });
  }
})();
