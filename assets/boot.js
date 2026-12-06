// Starts a demo's WebAssembly bundle, or explains why it cannot start.
//
// The bundles (js-example0/, js-example1/, js-example2/, js-studio/) are build
// output: `swift package … js --product <Name>` writes them locally, and the
// GitHub Pages workflow builds them on deploy. If one is missing, or the
// browser lacks WebGPU or cross-origin isolation, or the demo fails to start,
// the page says so instead of showing an empty canvas.
//
//   <script type="module">
//     import { boot } from "./assets/boot.js";
//     boot("js-example1", "Example1", document.getElementById("scene-host"));
//   </script>

function notice(host, title, body) {
  // One centred stack per page, so a second notice sits below the first
  // however tall the first one is.
  const parent = host ?? document.body;
  let stack = parent.querySelector(":scope > .boot-notices");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "boot-notices";
    parent.append(stack);
  }
  const box = document.createElement("div");
  box.className = "boot-notice";
  box.setAttribute("role", "status");
  const heading = document.createElement("strong");
  heading.textContent = title;
  const text = document.createElement("p");
  text.innerHTML = body;
  box.append(heading, text);
  stack.append(box);
  return box;
}

// navigator.gpu alone is not enough: many browsers expose it but return no
// adapter (Chrome on Linux, blocklisted graphics drivers).
async function hasWebGPU() {
  try {
    return Boolean(await navigator.gpu?.requestAdapter());
  } catch {
    return false;
  }
}

export async function boot(bundle, product, host) {
  const webgpu = await hasWebGPU();
  if (!webgpu) {
    notice(host, "This demo needs WebGPU",
      "This browser or its graphics hardware does not provide it. Try a recent Chrome, Edge or Safari " +
      "(Chrome and Edge 113 or later, Safari 18 or later).");
  }
  if (!window.crossOriginIsolated) {
    // coi-serviceworker.js reloads the page once to fix this; if it is still
    // false, the browser refused the service worker (for example in a private window).
    notice(host, "This demo needs a cross-origin isolated page",
      "Reload once. If this message stays, the browser blocked the service worker that provides the isolation; a private window is a common cause.");
    return;
  }
  let module;
  try {
    module = await import(new URL(`../${bundle}/index.js`, import.meta.url).href);
  } catch (error) {
    console.error(error);
    notice(host, "This demo has not been built yet",
      `Its WebAssembly bundle (<code>${bundle}/</code>) is missing. Build it with ` +
      `<code>swift package … js --output ${bundle} --product ${product}</code> (see the README), ` +
      "or wait for the site’s deploy to finish.");
    return;
  }
  try {
    await module.init({ getImports() { return {}; } });
  } catch (error) {
    console.error(error);
    // Without WebGPU the notice above already explains the failure.
    if (webgpu) notice(host, "This demo stopped with an error", "Reload the page to try again; the browser console has the details.");
  }
}
