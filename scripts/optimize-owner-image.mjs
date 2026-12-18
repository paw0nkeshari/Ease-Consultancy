// One-time production asset optimisation; original JPEG remains the fallback.
import fs from "node:fs";
import sharp from "sharp";

const input = "owner.jpeg";
const htmlPath = "archive/Owner Profile Page.html.txt";
if (!fs.existsSync(input) || !fs.existsSync(htmlPath)) {
  throw new Error("Required owner portrait source or profile page is missing.");
}

const sourceStats = fs.statSync(input);
const metadata = await sharp(input).metadata();
if (!metadata.width || !metadata.height) {
  throw new Error("Could not read source portrait dimensions.");
}
const swapDimensions = [5, 6, 7, 8].includes(metadata.orientation || 1);
const displayWidth = swapDimensions ? metadata.height : metadata.width;
const displayHeight = swapDimensions ? metadata.width : metadata.height;
const widths = [...new Set([Math.min(480, displayWidth), Math.min(960, displayWidth)])].filter(Boolean).sort((a, b) => a - b);

const variants = [];
for (const width of widths) {
  const filename = `owner-${width}.webp`;
  await sharp(input)
    .rotate()
    .resize({ width, withoutEnlargement: true, fit: "inside" })
    .webp({ quality: 84, effort: 6, smartSubsample: true })
    .toFile(filename);
  const stats = fs.statSync(filename);
  variants.push({ filename, width, bytes: stats.size });
}

let html = fs.readFileSync(htmlPath, "utf8");
const originalImg = '<img alt="Ease Consultancy services and business dashboard overview graphic" src="owner.jpeg"/>';
const legacyOriginalImg = '<img alt="Pawan Keshari, Founder and Financial Consultant" src="owner.jpeg"/>';
const srcset = variants.map(item => `${item.filename} ${item.width}w`).join(", ");
const picture = `<picture><source type="image/webp" srcset="${srcset}" sizes="(max-width: 768px) 80vw, 320px"/><img alt="Ease Consultancy services and business dashboard overview graphic" src="owner.jpeg" width="${displayWidth}" height="${displayHeight}" decoding="async" fetchpriority="high"/></picture>`;
if (html.includes(originalImg)) {
  html = html.replace(originalImg, picture);
} else if (html.includes(legacyOriginalImg)) {
  html = html.replace(legacyOriginalImg, picture);
} else if (!html.includes("owner-") || !html.includes("<picture>")) {
  throw new Error("Expected owner portrait markup was not found; refusing to rewrite the page.");
}
const pictureCss = ".portrait-card picture{display:block;width:100%}";
if (!html.includes(pictureCss)) html = html.replace("</style>", " " + pictureCss + "\n</style>");
html = html.replace('alt="Pawan Keshari, Founder and Financial Consultant"', 'alt="Ease Consultancy services and business dashboard overview graphic"');
fs.writeFileSync(htmlPath, html);

const best = variants.reduce((min, item) => item.bytes < min.bytes ? item : min, variants[0]);
const reduction = ((1 - best.bytes / sourceStats.size) * 100).toFixed(1);
const report = [
  "# Owner page image optimisation",
  "",
  "Generated from the original `owner.jpeg` brand graphic; the original JPEG is retained as the fallback.",
  "",
  `- Original: ${sourceStats.size.toLocaleString("en-IN")} bytes (${displayWidth} × ${displayHeight} display pixels).`,
  ...variants.map(item => `- ${item.filename}: ${item.bytes.toLocaleString("en-IN")} bytes (${item.width}px wide).`),
  `- Smallest WebP reduction versus original: ${reduction}%.`,
  "- Delivery: responsive WebP srcset with original JPEG fallback, explicit intrinsic dimensions, asynchronous decoding and high fetch priority.",
  "- Encoding: WebP quality 84, effort 6; image orientation normalised from EXIF."
].join("\n") + "\n";
fs.writeFileSync("OWNER-IMAGE-OPTIMIZATION.md", report);
console.log(JSON.stringify({ originalBytes: sourceStats.size, displayWidth, displayHeight, variants, reductionPercent: reduction }, null, 2));
