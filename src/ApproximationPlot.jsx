import { formatScore } from './format.js';

const colors = ['#3152a0', '#197563', '#a54436', '#8050a1', '#91640a'];

export default function ApproximationPlot({ data }) {
  const left = 85, top = 20, width = 710, height = 230;
  const first = data.curve_clicks[0];
  const last = data.curve_clicks.at(-1);
  let low = 0, high = 100;
  for (const value of data.scores) { low = Math.min(low, value); high = Math.max(high, value); }
  for (const model of data.models) {
    for (const value of model.curve) { low = Math.min(low, value); high = Math.max(high, value); }
  }
  const x = clicks => left + (clicks - first) / (last - first) * width;
  const y = score => top + height - (score - low) / (high - low) * height;
  return <figure className="graphic-figure">
    <div className="plot-scroll">
      <svg className="graphic-plot" viewBox="0 0 850 310" role="img" aria-label="Mean assessment score by VLE clicks with polynomial degrees 1 through 5">
        {[0, .25, .5, .75, 1].map(fraction => {
          const score = low + fraction * (high - low);
          const clicks = first + fraction * (last - first);
          return <g key={fraction}>
            <line x1={left} x2={left + width} y1={y(score)} y2={y(score)} className="plot-grid" />
            <text x={left - 8} y={y(score)} textAnchor="end" dominantBaseline="middle">{formatScore(score)}</text>
            <text x={x(clicks)} y={top + height + 20} textAnchor="middle">{formatScore(clicks)}</text>
          </g>;
        })}
        {data.clicks.map((clicks, i) => <circle key={i} cx={x(clicks)} cy={y(data.scores[i])} r="2" fill="#152139" opacity="0.2">
          <title>{clicks} clicks · mean score {formatScore(data.scores[i])}</title>
        </circle>)}
        {data.models.map((model, i) => <polyline key={model.degree} fill="none" stroke={colors[i]} strokeWidth="2"
          points={data.curve_clicks.map((clicks, j) => `${x(clicks)},${y(model.curve[j])}`).join(' ')} />)}
        <text x="440" y="297" textAnchor="middle">Total VLE clicks per enrollment</text>
        <text transform="translate(16 135) rotate(-90)" textAnchor="middle">Mean assessment score</text>
      </svg>
    </div>
    <figcaption><div className="approx-legend">
      <span>● Recorded enrollment scores</span>
      {data.models.map((model, i) => <span key={model.degree} style={{ color: colors[i] }}>━ Degree {model.degree}</span>)}
    </div></figcaption>
  </figure>;
}
