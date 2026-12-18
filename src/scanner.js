const RULES = [
  { id:"fee", weight:28, words:["registration fee","processing fee","security deposit","pay to apply","training fee","joining fee","refundable fee","கட்டணம்","రిజిస్ట్రేషన్ ఫీజు","पंजीकरण शुल्क"], reason:"Requests money before a job, prize or service is delivered." },
  { id:"otp", weight:42, words:["share otp","send otp","tell me the otp","otp to receive","verification code","one time password","otp share","ఓటిపి చెప్పండి","ओटीपी बताएं"], reason:"Requests a one-time password or verification code." },
  { id:"urgency", weight:18, words:["act now","urgent","within 10 minutes","limited time","immediately","last chance","account blocked","आज ही","వెంటనే"], reason:"Uses pressure or urgency to stop careful checking." },
  { id:"prize", weight:22, words:["you won","lottery winner","claim your prize","cash reward","free gift","guaranteed job","100% selection"], reason:"Promises an unusually large reward or guaranteed outcome." },
  { id:"credential", weight:30, words:["password","upi pin","cvv","card number","bank details","net banking","remote access"], reason:"Asks for sensitive banking or account credentials." },
  { id:"impersonation", weight:24, words:["customs officer","police officer","courier department","bank kyc","government officer","your account will be frozen"], reason:"May impersonate a trusted organisation or authority." },
  { id:"job", weight:15, words:["work from home","daily income","no interview","earn per day","telegram job","investment task"], reason:"Contains job or income claims that need independent verification." }
];

export function analyzeText(input = "") {
  const text = String(input).toLowerCase();
  const flags = [];
  let score = 0;
  RULES.forEach(rule => {
    const found = rule.words.filter(word => text.includes(word));
    if (found.length) { score += rule.weight; flags.push({ id:rule.id, reason:rule.reason, matches:found.slice(0,3) }); }
  });
  const urls = text.match(/https?:\/\/[^\s]+|www\.[^\s]+/g) || [];
  urls.forEach(url => {
    const result = analyzeUrl(url.replace(/[),.!?]+$/,""));
    score += Math.min(20, Math.round(result.score * 0.2));
    if (result.score >= 31) flags.push({ id:"url", reason:"A link in this message has suspicious URL characteristics.", matches:[url] });
  });
  score = Math.min(100, score);
  return { score, flags, status: score >= 70 ? "high" : score >= 31 ? "suspicious" : "safe", scannedAt: new Date().toISOString() };
}

export function analyzeUrl(raw = "") {
  let parsed;
  try {
    const normalized = /^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`;
    parsed = new URL(normalized);
  } catch { return { score:65, status:"suspicious", flags:[{reason:"The URL could not be parsed safely."}] }; }
  const host = parsed.hostname.toLowerCase();
  const flags = [];
  let score = 0;
  if (parsed.protocol !== "https:") { score += 18; flags.push("The link does not use HTTPS."); }
  if (/^(bit\.ly|tinyurl\.com|t\.co|is\.gd|cutt\.ly|rb\.gy|shorturl\.at)$/.test(host)) { score += 30; flags.push("URL shortener hides the final destination."); }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { score += 35; flags.push("The address uses a raw IP address instead of a domain."); }
  if (host.includes("xn--")) { score += 25; flags.push("Internationalized domain may disguise similar-looking characters."); }
  if (host.split(".").length > 4) { score += 12; flags.push("Unusually long subdomain structure."); }
  if (host.includes("-") && /(bank|gov|pay|secure|login|support)/.test(host)) { score += 18; flags.push("Hyphenated trusted-brand wording may be misleading."); }
  if (/@/.test(raw)) { score += 35; flags.push("The URL contains an @ symbol that can disguise its real host."); }
  if (parsed.username || parsed.password) { score += 35; flags.push("The URL embeds credentials."); }
  if (parsed.port && !["80","443"].includes(parsed.port)) { score += 12; flags.push("The URL uses an unusual port."); }
  if (host.length > 45) { score += 8; flags.push("The domain is unusually long."); }
  score = Math.min(100, score);
  return { score, status:score >= 70 ? "high" : score >= 31 ? "suspicious" : "safe", flags:flags.map(reason=>({reason})), host };
}

export function analyzeEvidenceText(text) {
  const result = analyzeText(text);
  return { ...result, evidenceMode:true };
}