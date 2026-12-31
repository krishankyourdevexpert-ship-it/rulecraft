// three.js is loaded from the CDN at runtime so it stays out of the app bundle.
// Keep the version in step with `@types/three` in package.json.
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js";

export async function loadThree(): Promise<typeof import("three")> {
  return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ THREE_URL);
}
