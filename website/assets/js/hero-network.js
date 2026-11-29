/** Illustrated India network. City dots are a picture, not a list of live sites. */
const CITIES = [
  { id: "vadodara", name: "Vadodara", x: 82, y: 218, hub: true, lx: 92, ly: 206, anchor: "start" },
  { id: "delhi", name: "Delhi", x: 122, y: 124, lx: 132, ly: 116, anchor: "start" },
  { id: "jaipur", name: "Jaipur", x: 104, y: 150, lx: 96, ly: 142, anchor: "end" },
  { id: "ahmedabad", name: "Ahmedabad", x: 74, y: 198, lx: 66, ly: 186, anchor: "end" },
  { id: "mumbai", name: "Mumbai", x: 76, y: 252, lx: 68, ly: 268, anchor: "end" },
  { id: "pune", name: "Pune", x: 96, y: 258, lx: 106, ly: 270, anchor: "start" },
  { id: "hyderabad", name: "Hyderabad", x: 138, y: 274, lx: 148, ly: 266, anchor: "start" },
  { id: "bengaluru", name: "Bengaluru", x: 122, y: 332, lx: 112, ly: 352, anchor: "end" },
  { id: "chennai", name: "Chennai", x: 156, y: 328, lx: 166, ly: 336, anchor: "start" },
  { id: "kolkata", name: "Kolkata", x: 210, y: 204, lx: 220, ly: 196, anchor: "start" },
];

const LAND = "M86 42 L118 36 L132 58 L150 72 L168 96 L198 118 L236 138 L268 156 L286 178 L248 168 L214 156 L196 168 L188 196 L176 214 L168 248 L160 286 L152 328 L138 368 L118 396 L104 378 L96 348 L86 316 L74 286 L62 258 L48 228 L40 204 L52 186 L64 168 L58 142 L70 112 L78 78 Z";

function svgEl(name, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.keys(attrs).forEach((key) => node.setAttribute(key, attrs[key]));
  return node;
}

function control(from, to) {
  return { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 34 };
}

function arc(from, to) {
  const mid = control(from, to);
  return "M" + from.x + " " + from.y + " Q " + mid.x + " " + mid.y + " " + to.x + " " + to.y;
}

function pointOnArc(from, to, t) {
  const mid = control(from, to);
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * mid.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * mid.y + t * t * to.y,
  };
}

function mountHeroNetwork(root) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) document.documentElement.classList.add("is-reduced");
  const hub = CITIES[0];
  const svg = svgEl("svg", {
    viewBox: "0 16 310 400",
    role: "img",
    "aria-label": "Illustrated map of India. Vadodara is drawn as the hub, linked to other cities.",
  });
  svg.append(svgEl("path", { class: "net-land", d: LAND }));
  const packets = [];
  CITIES.slice(1).forEach((city, index) => {
    svg.append(svgEl("path", { class: "net-arc", d: arc(hub, city) }));
    const packet = svgEl("circle", { class: "net-packet", r: "3.1", cx: hub.x, cy: hub.y });
    svg.append(packet);
    packets.push({ node: packet, city: city, offset: index / 9 });
  });
  CITIES.forEach((city) => {
    const group = svgEl("g", {});
    if (!reduced) group.append(svgEl("circle", { class: "net-ring", cx: city.x, cy: city.y, r: city.hub ? "9" : "6" }));
    group.append(svgEl("circle", {
      class: city.hub ? "net-hub" : "net-city",
      cx: city.x,
      cy: city.y,
      r: city.hub ? "5.2" : "3.2",
    }));
    const label = svgEl("text", {
      class: "net-label",
      x: city.lx,
      y: city.ly,
      "text-anchor": city.anchor,
    });
    label.textContent = city.name;
    group.append(label);
    svg.append(group);
  });
  root.replaceChildren(svg);
  const card = document.createElement("aside");
  card.className = "net-card";
  card.innerHTML = "<span class='net-live'></span><b>Live channel</b><small>Virtual · talk burst</small>";
  root.append(card);
  if (reduced) return;

  let running = true;
  let frame = 0;
  const started = performance.now();
  function tick(now) {
    if (!running) return;
    frame = requestAnimationFrame(tick);
    const t = ((now - started) / 7000) % 1;
    packets.forEach((packet) => {
      const at = pointOnArc(hub, packet.city, (t + packet.offset) % 1);
      packet.node.setAttribute("cx", at.x.toFixed(1));
      packet.node.setAttribute("cy", at.y.toFixed(1));
    });
  }
  frame = requestAnimationFrame(tick);
  if (!("IntersectionObserver" in window)) return;
  const watch = new IntersectionObserver((entries) => {
    const seen = entries.some((entry) => entry.isIntersecting);
    root.classList.toggle("is-paused", !seen);
    running = seen;
    if (seen) frame = requestAnimationFrame(tick);
    else cancelAnimationFrame(frame);
  });
  watch.observe(root);
}

const stage = document.getElementById("heroNetwork");
if (stage) mountHeroNetwork(stage);
