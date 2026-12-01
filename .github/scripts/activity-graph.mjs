// Draws the last 31 days of GitHub contributions as an SVG line chart.
// Replaces github-readme-activity-graph.vercel.app, which stopped serving (402 DEPLOYMENT_DISABLED).
// Usage: GITHUB_TOKEN=... node activity-graph.mjs <username> <out.svg>
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const [username, out] = process.argv.slice(2);
const DAYS = 31;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `query($login: String!) { user(login: $login) { contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`,
    variables: { login: username },
  }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json));

const days = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .slice(-DAYS);

// react-dark palette of the original service
const C = { bg: "#20232a", title: "#61dafb", text: "#61dafb", line: "#61dafb", point: "#ffffff", grid: "#3a3f4b" };
const W = 1200, H = 420, L = 70, R = 30, T = 70, B = 70;
const pw = W - L - R, ph = H - T - B;
const max = Math.max(4, ...days.map((d) => d.contributionCount));
const step = Math.ceil(max / 4);
const top = step * 4;
const x = (i) => L + (pw * i) / (days.length - 1);
const y = (v) => T + ph - (ph * v) / top;

const pts = days.map((d, i) => [x(i), y(d.contributionCount)]);
const path = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
const area = `${path} L${x(days.length - 1).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`;

const yTicks = [0, 1, 2, 3, 4].map((k) => {
  const v = k * step;
  return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}" stroke-dasharray="${k ? "4 4" : "0"}"/>
  <text x="${L - 12}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
});
const xTicks = days.map((d, i) => `<text x="${x(i)}" y="${T + ph + 22}" text-anchor="middle">${Number(d.date.slice(8))}</text>`);
const dots = days.map((d, i) =>
  `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="4" fill="${C.point}"><title>${d.date}: ${d.contributionCount}</title></circle>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${username}'s contribution graph">
<rect width="${W}" height="${H}" rx="6" fill="${C.bg}"/>
<g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif" font-size="12" fill="${C.text}">
  <text x="${W / 2}" y="40" text-anchor="middle" font-size="22" fill="${C.title}">${username}'s Contribution Graph</text>
  ${yTicks.join("\n  ")}
  ${xTicks.join("\n  ")}
  <text x="${W / 2}" y="${H - 18}" text-anchor="middle" font-size="14">Days (${days[0].date} ~ ${days.at(-1).date})</text>
  <text transform="translate(22 ${T + ph / 2}) rotate(-90)" text-anchor="middle" font-size="14">Contributions</text>
</g>
<path d="${area}" fill="${C.line}" fill-opacity="0.12"/>
<path d="${path}" fill="none" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
${dots.join("\n")}
</svg>
`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg);
console.log(`wrote ${out}: ${days.length} days, max ${max}`);
