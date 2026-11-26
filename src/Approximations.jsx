import { useEffect, useState } from 'react';
import { getJson } from './api.js';
import Filters from './Filters.jsx';
import ApproximationPlot from './ApproximationPlot.jsx';
import { formatCount, formatScore } from './format.js';

const defaults = { module: '', presentation: '', outcome: '', age: '' };

// Страница хранит фильтры выборки и период обучения моделей.
export default function Approximations() {
  const [filters, setFilters] = useState(defaults);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [settings, setSettings] = useState({ start: '0', end: '55', horizon: '7' });
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setOptionsError(false);
    getJson('api/options/', controller.signal).then(setOptions).catch(() => {
      if (!controller.signal.aborted) setOptionsError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL + 'api/approximations/?' + request.query, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not calculate models.');
        return data;
      })
      .then(data => {
        if (!controller.signal.aborted) setResult({ request, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ request, error: error.message });
      });
    return () => controller.abort();
  }, [request]);

  const current = result?.request === request ? result : null;
  function invalidate() { setRequest(null); setResult(null); }
  function changeFilters(next) { setFilters(next); invalidate(); }
  function changeSetting(event) {
    setSettings(current => ({ ...current, [event.target.name]: event.target.value }));
    invalidate();
  }
  function build(event) {
    event.preventDefault();
    setRequest({ query: new URLSearchParams({ ...filters, ...settings }).toString() });
  }
  return (
    <main className="container">
      <section className="hero">
        <div className="eyebrow">Polynomial regression · Lab 3</div>
        <h1>Approximations</h1>
        <p>Fit daily VLE activity with polynomials of degrees 1–5 and forecast the following days.</p>
      </section>
      {options && <Filters options={options} filters={filters} onChange={changeFilters}
        onReset={() => changeFilters(defaults)} />}
      {optionsError && <p className="notice error" role="alert">Could not load filters.
        <button className="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</button>
      </p>}
      <form className="panel graphic-controls" onSubmit={build}>
        <label>First training day<input required type="number" name="start" min="-365" max="359"
          value={settings.start} onChange={changeSetting} /></label>
        <label>Last training day<input required type="number" name="end" min="-359" max="365"
          value={settings.end} onChange={changeSetting} /></label>
        <label>Forecast days<input required type="number" name="horizon" min="1" max="14"
          value={settings.horizon} onChange={changeSetting} /></label>
        <button className="secondary" type="submit">Build models</button>
      </form>
      <p>Each point is the total number of recorded clicks in the selected cohort on one relative day.
        Days without activity in the training interval count as zero. Choose at least 7 training days.
        Use a single module presentation for a cohort with the same course calendar.</p>
      {request && !current && <p role="status" className="notice">Calculating five models…</p>}
      {current?.error && <p role="alert" className="notice error">{current.error}</p>}
      {current?.data && <Results data={current.data} />}
    </main>
  );
}

// Таблицы сохраняют исходные прогнозы, включая возможные отрицательные значения.
function Results({ data }) {
  return <div className="graphics-stack">
    <p>{formatCount(data.count)} enrollments · {data.days.length} training days · {data.future_days.length} forecast days</p>
    <section className="panel"><h2>Data and polynomial fits</h2><ApproximationPlot data={data} /></section>
    <section className="panel"><h2>Short-term forecast</h2><ApproximationPlot data={data} forecastOnly />
      <p>Future recorded points, when available, are shown for comparison and are excluded from fitting.
        Polynomial extrapolation can grow rapidly or predict negative clicks.</p>
    </section>
    <section className="panel table-wrap"><h2>Model quality on training data</h2>
      <table><thead><tr><th>Degree</th><th>RMSE (clicks)</th><th>R²</th></tr></thead>
        <tbody>{data.models.map(model => <tr key={model.degree}><td>{model.degree}</td>
          <td>{formatScore(model.rmse)}</td><td>{model.r2 === null ? '—' : model.r2.toFixed(4)}</td></tr>)}</tbody></table>
      <p>RMSE and R² describe the training fit. Compare the forecast with recorded future points separately.</p>
      <details><summary>Polynomial coefficients</summary>
        <p>y = c₀ + c₁z + … + cₙzⁿ, where z = (day − center) / scale.</p>
        {data.models.map(model => <p key={model.degree}>Degree {model.degree} · center {formatScore(model.center)}
          {' · '}scale {formatScore(model.scale)}{' · '}coefficients [ {model.coefficients.map(c => c.toPrecision(6)).join(', ')} ]</p>)}
      </details>
    </section>
    <section className="panel table-wrap"><h2>Forecast values</h2><table>
      <thead><tr><th>Day</th><th>Recorded</th>{data.models.map(model => <th key={model.degree}>Degree {model.degree}</th>)}</tr></thead>
      <tbody>{data.future_days.map((day, i) => <tr key={day}><td>{day}</td><td>{formatScore(data.actual_future[i])}</td>
        {data.models.map(model => <td key={model.degree}>{formatScore(model.forecast[i])}</td>)}</tr>)}</tbody>
    </table></section>
  </div>;
}

