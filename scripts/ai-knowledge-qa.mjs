import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const failures = [];
const knowledge = JSON.parse(fs.readFileSync(path.join(ROOT, "ease-ai-knowledge.json"), "utf8"));
const source = fs.readFileSync(path.join(ROOT, "ease-ai-knowledge.js"), "utf8");
const assignment = "window.EASE_AI_RESPONSE_LIBRARY = ";
const start = source.indexOf(assignment) + assignment.length;
const end = source.indexOf("window.EASE_AI_CONVERSATION_INTENTS", start);
if (start < assignment.length || end < 0) throw new Error("Response library assignment not found.");
const raw = source.slice(start, end).trim().replace(/;\s*$/, "");
const responseLibrary = JSON.parse(raw);
const metaMatch = source.match(/window\.EASE_AI_RESPONSE_LIBRARY_META\s*=\s*(\{[^;]+\})/);
if (!metaMatch) throw new Error("Response library metadata not found.");
const meta = JSON.parse(metaMatch[1]);

function parseCsv(input) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  if (quoted) throw new Error("Question library CSV has an unclosed quoted field.");
  return rows;
}

const csv = parseCsv(fs.readFileSync(path.join(ROOT, "ease-ai-question-library.csv"), "utf8").replace(/^\uFEFF/, ""));
if (csv[0]?.join(",") !== "language,question,page_title,page_url") failures.push("Question library CSV header is invalid.");
const rows = csv.slice(1);
const pageByUrl = new Map(knowledge.map(page => [page.url, page]));
const languageCounts = { English: 0, Hinglish: 0, Hindi: 0 };
const seen = new Set();
for (const row of rows) {
  const [language, question, title, url] = row;
  if (!Object.prototype.hasOwnProperty.call(languageCounts, language)) failures.push("Unknown question language: " + language);
  else languageCounts[language]++;
  if (!question || !title || !url) failures.push("Question library contains an incomplete row.");
  if (!pageByUrl.has(url)) failures.push("Question maps to missing knowledge page: " + url);
  if (pageByUrl.has(url) && pageByUrl.get(url).title !== title) failures.push("Question title does not match knowledge page: " + url);
  const key = url + "\0" + String(question).toLowerCase();
  if (seen.has(key)) failures.push("Duplicate question pattern: " + question);
  seen.add(key);
  if (!(responseLibrary[url] || []).some(pattern => pattern.toLowerCase() === String(question).toLowerCase())) {
    failures.push("CSV question is missing from response patterns: " + question);
  }
}
for (const [url, questions] of Object.entries(responseLibrary)) {
  if (!pageByUrl.has(url)) failures.push("Response patterns point to missing knowledge page: " + url);
  if (!Array.isArray(questions) || !questions.length) failures.push("Empty response pattern group: " + url);
  for (const question of questions || []) {
    const key = url + "\0" + String(question).toLowerCase();
    if (!seen.has(key)) failures.push("Response pattern missing from CSV: " + question);
  }
}
for (const [url] of pageByUrl) {
  if (!Object.prototype.hasOwnProperty.call(responseLibrary, url)) failures.push("Knowledge page has no response patterns: " + url);
  if (!fs.existsSync(path.join(ROOT, url))) failures.push("Knowledge page URL does not resolve to a repository file: " + url);
}
if (rows.length !== meta.questionAnswerMappings) failures.push("Metadata question count " + meta.questionAnswerMappings + " does not match CSV row count " + rows.length);
if (Object.keys(responseLibrary).length !== knowledge.length) failures.push("Response mapping page count does not match knowledge page count.");
if (meta.indexedPages !== knowledge.length) failures.push("Metadata indexed page count does not match knowledge index.");
for (const [url, phrases] of [
  ["gst-registration-return-filing.html", ["Do I need to file NIL GSTR-3B if there are no sales or purchases?", "बिक्री और खरीद शून्य हो तो क्या NIL GSTR-3B भरना होगा?"]],
  ["income-tax-return-filing-itr.html", ["Can I file ITR-1 if I have salary and freelance income?", "वेतन और फ्रीलांस आय होने पर क्या ITR-1 भर सकते हैं?"]],
  ["tds-returns-filing.html", ["Do you prepare Form 24Q and Form 26Q TDS returns?", "क्या आप Form 24Q और Form 26Q की TDS return filing करते हैं?"]],
  ["loan-assistance.html", ["Does FOIR below 50 percent guarantee loan approval?", "क्या 50% से कम FOIR होने पर लोन मंजूर होना तय है?"]]
]) {
  for (const phrase of phrases) if (!(responseLibrary[url] || []).includes(phrase)) failures.push("Missing targeted question pattern: " + phrase);
}

if (failures.length) {
  console.error("AI knowledge QA failures:");
  failures.forEach(failure => console.error("- " + failure));
  process.exitCode = 1;
} else {
  console.log("PASS AI knowledge index:", knowledge.length, "pages");
  console.log("PASS response mappings:", rows.length, "questions", JSON.stringify(languageCounts));
  console.log("PASS all page links, titles, language rows, duplicate checks and targeted question patterns");
}
