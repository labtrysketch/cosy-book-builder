/* Import Tangent (or any) template pages from PDF or PNG/JPG/WEBP. */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const DPI = 300;
  let workerReady = false;

  function setupWorker() {
    const lib = window.pdfjsLib;
    if (!lib) return Promise.reject(new Error("PDF library missing"));
    if (workerReady) return Promise.resolve(lib);
    const src = "vendor/pdf.worker.min.js";
    lib.GlobalWorkerOptions.workerSrc = src;
    workerReady = true;
    return Promise.resolve(lib);
  }

  function dataUrlFromFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read " + file.name));
      r.readAsDataURL(file);
    });
  }

  function arrayBufferFromFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read " + file.name));
      r.readAsArrayBuffer(file);
    });
  }

  async function rasterizePdf(file, onProgress) {
    const lib = await setupWorker();
    const buf = await arrayBufferFromFile(file);
    const loading = lib.getDocument({ data: new Uint8Array(buf) });
    const doc = await loading.promise;
    const out = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (onProgress) onProgress(file.name, i, doc.numPages);
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: DPI / 72 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport, intent: "print" }).promise;
      out.push({
        image: canvas.toDataURL("image/jpeg", 0.92),
        imageName: file.name.replace(/\.pdf$/i, "") + "-p" + String(i).padStart(2, "0") + ".jpg",
        kind: "pdf"
      });
    }
    return out;
  }

  async function filesToPages(fileList, onProgress) {
    const files = Array.from(fileList || []).filter(Boolean);
    const pages = [];
    for (const file of files) {
      const name = file.name || "page";
      const type = (file.type || "").toLowerCase();
      const isPdf = type === "application/pdf" || /\.pdf$/i.test(name);
      const isImg = /^image\/(png|jpeg|jpg|webp)$/i.test(type) || /\.(png|jpe?g|webp)$/i.test(name);
      if (isPdf) {
        try { pages.push.apply(pages, await rasterizePdf(file, onProgress)); }
        catch (e) { throw new Error("Could not read PDF “" + name + "”. " + (e.message || "")); }
      } else if (isImg) {
        if (onProgress) onProgress(name, 1, 1);
        pages.push({ image: await dataUrlFromFile(file), imageName: name, kind: "image" });
      } else {
        throw new Error("Please import a PDF, PNG, JPG or WEBP file (got " + name + ").");
      }
    }
    return pages;
  }

  function toSections(pages) {
    return pages.map(pg => {
      const sec = CBB.Builder.newSection("imported", 1, { image: pg.image, imageName: pg.imageName });
      sec.kind = pg.kind;
      return sec;
    });
  }

  CBB.Import = { filesToPages, toSections, DPI };
})();
