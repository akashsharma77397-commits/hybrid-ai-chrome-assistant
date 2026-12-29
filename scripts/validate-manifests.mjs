import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifests = ["versions/v2/extension/manifest.json", "versions/v3/extension/manifest.json"];

for (const relative of manifests) {
    const manifestPath = path.join(root, relative);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const base = path.dirname(manifestPath);
    const files = [manifest.background?.service_worker, manifest.options_page];
    for (const script of manifest.content_scripts ?? []) files.push(...(script.js ?? []));
    for (const resource of manifest.web_accessible_resources ?? []) files.push(...(resource.resources ?? []));
    const missing = files.filter(file => file && !fs.existsSync(path.join(base, file)));
    if (missing.length) throw new Error(`${relative}: missing ${missing.join(", ")}`);
    console.log(`OK ${relative}`);
}
