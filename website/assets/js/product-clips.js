const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const saveData = navigator.connection && navigator.connection.saveData;
const clips = document.querySelectorAll(".fl-clip video");

if (!reduced && !saveData && "IntersectionObserver" in window) {
  const watch = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const video = entry.target;
      if (!entry.isIntersecting) {
        video.pause();
        return;
      }
      if (!video.querySelector("source")) {
        const webm = document.createElement("source");
        webm.src = video.dataset.webm;
        webm.type = "video/webm";
        const mp4 = document.createElement("source");
        mp4.src = video.dataset.mp4;
        mp4.type = "video/mp4";
        video.append(webm, mp4);
        video.load();
      }
      video.play().catch(function () {});
    });
  }, { rootMargin: "180px" });
  clips.forEach((video) => watch.observe(video));
}

const open = document.getElementById("watchOverview");
const dialog = document.getElementById("overviewDialog");
const overview = document.getElementById("overviewVideo");
if (open && dialog && overview) {
  open.addEventListener("click", () => {
    if (!overview.getAttribute("src")) overview.src = "assets/video/sanket-ptt-overview.mp4";
    dialog.showModal();
    overview.play().catch(function () {});
  });
  function shut() {
    overview.pause();
    if (dialog.open) dialog.close();
  }
  document.getElementById("overviewClose").addEventListener("click", shut);
  dialog.addEventListener("close", () => overview.pause());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) shut();
  });
}
