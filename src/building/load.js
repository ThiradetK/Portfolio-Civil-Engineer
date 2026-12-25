// Starts building the model as soon as the page's code runs, next to everything else that is loading.
// Two threads side by side: one for the building, one for the look of its surfaces.
// Started inside the promise: where the browser refuses workers only the model fails, not the page.
const run = (start) => new Promise((resolve, reject) => {
  const worker = start();
  worker.onmessage = ({ data }) => {
    worker.terminate();
    resolve(data);
  };
  worker.onerror = (event) => reject(new Error(event.message || "worker failed to start"));
});

export const model = Promise.all([
  run(() => new Worker(new URL("./worker.js", import.meta.url), { type: "module" })),
  run(() => new Worker(new URL("./surfacesWorker.js", import.meta.url), { type: "module" })),
]).then(([building, surfaces]) => ({ ...building, surfaces }));
model.catch(() => {}); // the stage reports it, if there is one
