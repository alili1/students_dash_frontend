import { formatScore } from './format.js';

const colors = ['#3152a0', '#197563', '#a54436', '#8050a1', '#91640a'];

// Общий график показывает данные, пять полиномов и продолжение моделей.
export default function ApproximationPlot({ data, forecastOnly = false }) {
  const left = 85, top = 20, width = 710, height = 230;
  const first = forecastOnly ? data.days.at(-1) : data.days[0];
  const last = data.future_days.at(-1);
  const observed = forecastOnly ? [data.values.at(-1)] : data.values;
  const predictions = data.models.flatMap(model => forecastOnly
    ? [model.fit.at(-1), ...model.forecast] : [...model.fit, ...model.forecast]);
  const actuals = data.actual_future.filter(value => value !== null);
  const low = Math.min(0, ...observed, ...predictions, ...actuals);
  const high = Math.max(1, ...observed, ...predictions, ...actuals);
  const x = day => left + (day - first) / (last - first) * width;
  const y = value => top + height - (value - low) / (high - low) * height;
  const path = (days, values) => days.map((day, i) => `${x(day)},${y(values[i])}`).join(' ');
  const trainDays = forecastOnly ? [data.days.at(-1)] : data.days;
  return (
    <figure className="graphic-figure">
      <div className="plot-scroll">
        <svg className="graphic-plot" viewBox="0 0 850 310" role="img"
          aria-label={forecastOnly ? 'Short-term daily click forecast' : 'Polynomial approximations of daily VLE clicks'}>
          {[0, .25, .5, .75, 1].map(fraction => {
            const value = low + fraction * (high - low);
            const day = first + fraction * (last - first);
            return <g key={fraction}>
              <line x1={left} x2={left + width} y1={y(value)} y2={y(value)} className="plot-grid" />
              <text x={left - 8} y={y(value)} textAnchor="end" dominantBaseline="middle">{formatScore(value)}</text>
              <text x={x(day)} y={top + height + 20} textAnchor="middle">{formatScore(day)}</text>
            </g>;
          })}
          <line x1={x(data.days.at(-1))} x2={x(data.days.at(-1))} y1={top} y2={top + height}
            stroke="#67748a" strokeDasharray="3 4" />
          {data.models.map((model, i) => <g key={model.degree} stroke={colors[i]} fill="none" strokeWidth="2">
            {!forecastOnly && <polyline points={path(data.days, model.fit)} />}
            <polyline strokeDasharray="7 4" points={path(
              [data.days.at(-1), ...data.future_days], [model.fit.at(-1), ...model.forecast])} />
          </g>)}
          <polyline points={path(trainDays, observed)} fill="none" stroke="#152139" strokeWidth="1.3" />
          {trainDays.map((day, i) => <circle key={day} cx={x(day)} cy={y(observed[i])} r="2" fill="#152139" />)}
          {data.future_days.map((day, i) => data.actual_future[i] !== null && (
            <circle key={day} cx={x(day)} cy={y(data.actual_future[i])} r="3" fill="#152139">
              <title>Recorded clicks on day {day}: {data.actual_future[i]}</title>
            </circle>
          ))}
          <text x="440" y="297" textAnchor="middle">Day relative to presentation start</text>
          <text transform="translate(16 135) rotate(-90)" textAnchor="middle">Daily VLE clicks</text>
        </svg>
      </div>
      <figcaption>
        <div className="approx-legend">
          <span>● Recorded clicks</span>
          {data.models.map((model, i) => <span key={model.degree} style={{ color: colors[i] }}>
            ━ Degree {model.degree}
          </span>)}
        </div>
        Solid lines: training fit. Dashed lines: forecast. Vertical marker: training cutoff.
      </figcaption>
    </figure>
  );
}

