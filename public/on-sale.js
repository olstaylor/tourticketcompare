// /on-sale: counts down to the next general sale. The server prints the days
// left, so the line is right without this script.
(() => {
  const line = document.querySelector("[data-countdown]");
  const target = Number(line?.dataset.countdown);
  if (!line || !Number.isFinite(target)) return;
  const unit = (count, name) => `${count} ${name}${count === 1 ? "" : "s"}`;
  const tick = () => {
    const minutes = Math.floor((target - Date.now()) / 60000);
    if (minutes < 0) {
      line.textContent = "The listed sale time has passed";
      return;
    }
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    line.textContent = `${days ? `${unit(days, "day")} ` : ""}${unit(hours, "hour")} ${unit(minutes % 60, "minute")} to go`;
    setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  };
  tick();
})();
