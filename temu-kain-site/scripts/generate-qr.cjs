#!/usr/bin/env node
/**
 * Generate static SVG and PNG QR codes for Temu Kain from the verified production URL.
 * Usage:
 *   node scripts/generate-qr.cjs https://your-verified-url.pages.dev
 */
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const assetsDir = path.resolve(__dirname, "../assets");
const url = process.argv[2]?.trim();

if (!url || !/^https?:\/\//i.test(url)) {
  console.error("Error: Berikan URL produksi terverifikasi (diawali http:// atau https://).");
  console.error("Contoh: node scripts/generate-qr.cjs https://temu-kain.pages.dev");
  process.exit(1);
}

const svgPath = path.join(assetsDir, "qr-temukain.svg");
const pngPath = path.join(assetsDir, "qr-temukain.png");

execFileSync("npx", ["-y", "qrcode", "-t", "svg", "-w", "512", "-m", "2", "-d", "#293E35", "-l", "#F3EBDD", "-o", svgPath, url], { stdio: "inherit" });
execFileSync("npx", ["-y", "qrcode", "-t", "png", "-w", "1024", "-m", "2", "-d", "#293E35", "-l", "#F3EBDD", "-o", pngPath, url], { stdio: "inherit" });

console.log(`Generated QR codes for: ${url}`);
console.log(`- SVG: ${svgPath}`);
console.log(`- PNG: ${pngPath}`);
