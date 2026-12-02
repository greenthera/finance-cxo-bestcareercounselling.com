// Start analytics (GTM loads after page load, as on the main site)
if (window.__startAnalytics) window.__startAnalytics();

/* ============================================================
   SETTINGS
   ============================================================ */
// Google Form that stores enquiries (responses go to the linked Google Sheet)
const GOOGLE_FORM_ACTION = "https://docs.google.com/forms/d/e/1FAIpQLSdeHtSa1dDO3fapfchMUq6XVxKsQa4Ff5GdcJeGifSQxUf0Yw/formResponse";
const FORM_FIELDS = {
  name:          "entry.1441401525", // Full Name
  mobile:        "entry.717950109",  // Mobile Number
  email:         "entry.36885217",   // Email
  qualification: "entry.938079321",  // Graduation
  source:        "entry.1115791751", // Source
  page:          "entry.1933392499", // Page URL
  // Optional: add a "Consent" short-answer question to the Google Form and
  // paste its entry ID here (e.g. "entry.123456789") to record consent in the sheet.
  consent:       ""
};
// WhatsApp number with country code, digits only
const WHATSAPP_NUMBER = "918758175187";
const THANK_YOU_PAGE  = "thank-you.html";

/* ---------- Where did the visitor come from? ---------- */
function getSource() {
  const p = new URLSearchParams(location.search);
  const utm = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
    .filter(k => p.get(k))
    .map(k => k + "=" + p.get(k));
  if (utm.length) return utm.join(" | ");
  if (p.get("fbclid")) return "Facebook / Instagram (fbclid)";
  if (p.get("gclid"))  return "Google Ads (gclid)";
  if (document.referrer) {
    try { return "Referrer: " + new URL(document.referrer).hostname; } catch (_) {}
  }
  return "Direct";
}

function waLink(text) {
  return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
}

/* ---------- Floating WhatsApp ---------- */
const waFloat = document.getElementById("waFloat");
waFloat.href = waLink("Hi, I want details about the Finance CXO, PGDM + SAP programme.");
waFloat.hidden = false;
waFloat.addEventListener("click", () => {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: "whatsapp_click", click_location: "floating_button" });
  if (typeof fbq === "function") fbq("track", "Contact");
});

/* ---------- Enquiry form ---------- */
const form  = document.getElementById("enqForm");
const btn   = document.getElementById("submitBtn");
const msg   = document.getElementById("formMsg");
const phone = document.getElementById("whatsapp");
const label = btn.querySelector(".label");
const BTN_TEXT = label.textContent;
const consent = document.getElementById("consent");
let sending = false;

// The button only works once the T&C box is ticked
const syncButton = () => { if (!sending) btn.disabled = !consent.checked; };
consent.addEventListener("change", syncButton);
syncButton(); // also covers a browser that restores the tick on reload

phone.addEventListener("input", () => { phone.value = phone.value.replace(/\D/g, "").slice(0, 10); });

const checks = {
  name:          el => el.value.trim().length >= 2,
  whatsapp:      el => /^[6-9]\d{9}$/.test(el.value.trim()),
  email:         el => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()),
  qualification: el => el.value !== "",
  consent:       el => el.checked
};

function validate() {
  let ok = true;
  for (const id in checks) {
    const input = document.getElementById(id);
    const valid = checks[id](input);
    input.classList.toggle("bad", !valid);
    input.closest(".field").classList.toggle("show-err", !valid);
    if (!valid && ok) { input.focus(); ok = false; }
  }
  return ok;
}

// Clear an error as soon as the field becomes valid
Object.keys(checks).forEach(id => {
  const input = document.getElementById(id);
  const evt = (input.tagName === "SELECT" || input.type === "checkbox") ? "change" : "input";
  input.addEventListener(evt, () => {
    if (checks[id](input)) {
      input.classList.remove("bad");
      input.closest(".field").classList.remove("show-err");
    }
  });
});

// Send the enquiry to the Google Form. Google doesn't allow reading the reply
// from another site ("no-cors"), so success = the request reached Google.
function sendToGoogleForm(lead) {
  const body = new URLSearchParams();
  body.append(FORM_FIELDS.name, lead.name);
  body.append(FORM_FIELDS.mobile, lead.mobile);
  body.append(FORM_FIELDS.email, lead.email);
  body.append(FORM_FIELDS.qualification, lead.qualification);
  body.append(FORM_FIELDS.source, lead.source);
  body.append(FORM_FIELDS.page, lead.page);
  if (FORM_FIELDS.consent) body.append(FORM_FIELDS.consent, lead.consent);
  const request = fetch(GOOGLE_FORM_ACTION, { method: "POST", mode: "no-cors", body });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 12000));
  return Promise.race([request, timeout]);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  msg.className = "form-msg"; msg.textContent = "";
  if (form.company.value) return; // bot trap
  if (!validate()) return;

  const lead = {
    name: form.name.value.trim(),
    mobile: "+91" + form.whatsapp.value.trim(),
    email: form.email.value.trim(),
    qualification: form.qualification.value,
    source: getSource(),
    page: location.origin + location.pathname,
    consent: "Agreed to T&C and marketing contact on " + new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
  };
  const waText =
    "Hi, I want details about the Finance CXO, PGDM + SAP programme.\n" +
    "Name: " + lead.name + "\n" +
    "Mobile: " + lead.mobile + "\n" +
    "Email: " + lead.email + "\n" +
    "Graduation: " + lead.qualification;

  // Open the WhatsApp tab right away (inside the click) so browsers don't block it.
  // It shows a short "opening" note until the enquiry is saved.
  let waWin = null;
  try {
    waWin = window.open("", "_blank");
    if (waWin) {
      waWin.document.write('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Opening WhatsApp…</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#0E1A2B"><p>Opening WhatsApp…</p></body>');
      waWin.document.close();
    }
  } catch (_) { waWin = null; }

  sending = true;
  btn.disabled = true; btn.classList.add("loading");
  label.textContent = "Sending…";

  try {
    await sendToGoogleForm(lead);

    // Details for the thank-you page
    try {
      sessionStorage.setItem("enquiry", JSON.stringify({ first: lead.name.split(" ")[0], waText }));
      sessionStorage.removeItem("enquiry_tracked");
    } catch (_) {}

    if (typeof fbq === "function") fbq("track", "Lead", { content_name: "PGDM + SAP" });
    // GTM lead conversion fires on the thank-you page (generate_lead)

    if (waWin && !waWin.closed) {
      waWin.location.href = waLink(waText);
    }
    window.location.href = THANK_YOU_PAGE;
  } catch (err) {
    if (waWin && !waWin.closed) waWin.close();
    sending = false;
    msg.className = "form-msg fail";
    msg.textContent = "We couldn't send your details. Check your internet connection and tap the button again.";
    btn.classList.remove("loading");
    label.textContent = BTN_TEXT;
    syncButton();
  }
});

// Coming back with the Back button restores the old page: reset the button
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    sending = false;
    btn.classList.remove("loading");
    label.textContent = BTN_TEXT;
    syncButton();
  }
});

/* ---------- Sticky mobile CTA: show after hero, hide at form ---------- */
const sticky = document.getElementById("stickyCta");
const hero   = document.querySelector(".hero");
const enq    = document.getElementById("enquire");
let heroOut = false, enqIn = false, footIn = false;
const upd = () => {
  const on = heroOut && !enqIn && !footIn;
  sticky.classList.toggle("on", on);
  document.body.classList.toggle("sticky-on", on);
};
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => { heroOut = !e.isIntersecting; upd(); }).observe(hero);
  new IntersectionObserver(([e]) => { enqIn = e.isIntersecting; upd(); }, { threshold: .15 }).observe(enq);
  // hide the sticky bar over the footer so it never covers footer text
  new IntersectionObserver(([e]) => { footIn = e.isIntersecting; upd(); }).observe(document.querySelector("footer"));
}

/* ---------- Focus first field when jumping to the form ---------- */
document.querySelectorAll('a[href="#enquire"]').forEach(a => {
  a.addEventListener("click", () => setTimeout(() => document.getElementById("name").focus({ preventScroll: true }), 650));
});
