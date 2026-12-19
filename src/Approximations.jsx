import { useEffect, useState } from 'react';
import { getJson } from './api.js';
import Filters from './Filters.jsx';
import ApproximationPlot from './ApproximationPlot.jsx';
import { formatCount, formatScore } from './format.js';

const defaults = { module: '', presentation: '', outcome: '', age: '' };

// Cohort filters select the enrollments used for regression.
export default function Approximations() {
  const [filters, setFilters] = useState(defaults);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
  function build(event) {
    event.preventDefault();
    setRequest({ query: new URLSearchParams(filters).toString() });
  }
  return (
    <main className="container">
      <section className="hero">
        <div className="eyebrow">Polynomial regression · Lab 3</div>
        <h1>Approximations</h1>
        <p>Predict mean assessment score from total VLE clicks using polynomial degrees 1–5.</p>
      </section>
      {options && <Filters options={options} filters={filters} onChange={changeFilters}
        onReset={() => changeFilters(defaults)} />}
      {optionsError && <p className="notice error" role="alert">Could not load filters.
        <button className="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</button>
      </p>}
      <form className="panel graphic-controls" onSubmit={build}>
        <button className="secondary" type="submit">Build models</button>
      </form>
      <p>Each point represents one enrollment with a recorded mean assessment score.
        X is total VLE clicks and Y is mean assessment score. At least six distinct click totals are required.</p>
      {request && !current && <p role="status" className="notice">Calculating five models…</p>}
      {current?.error && <p role="alert" className="notice error">{current.error}</p>}
      {current?.data && <Results data={current.data} />}
    </main>
  );
}

function Results({ data }) {
  return <div className="graphics-stack">
    <p>{formatCount(data.count)} enrollments with recorded scores</p>
    <section className="panel"><h2>Mean score by VLE clicks</h2><ApproximationPlot data={data} /></section>
    <section className="panel table-wrap"><h2>Model quality on training data</h2>
      <table><thead><tr><th>Degree</th><th>RMSE (score points)</th><th>R²</th></tr></thead>
        <tbody>{data.models.map(model => <tr key={model.degree}><td>{model.degree}</td>
          <td>{formatScore(model.rmse)}</td><td>{model.r2 === null ? '—' : model.r2.toFixed(4)}</td></tr>)}</tbody></table>
      <p>RMSE and R² describe the fit on the enrollments used to train each model.
        R² is undefined when all observed scores are equal. Predictions are shown without clipping to 0–100.</p>
      <details><summary>Polynomial coefficients</summary>
        <p>score = c₀ + c₁z + … + cₙzⁿ, where z = (clicks − center) / scale.</p>
        {data.models.map(model => <p key={model.degree}>Degree {model.degree} · center {formatScore(model.center)}
          {' · '}scale {formatScore(model.scale)}{' · '}coefficients [ {model.coefficients.map(c => c.toPrecision(6)).join(', ')} ]</p>)}
      </details>
    </section>
    <section className="panel table-wrap"><h2>Predicted mean scores</h2><table>
      <thead><tr><th>VLE clicks</th>{data.models.map(model => <th key={model.degree}>Degree {model.degree}</th>)}</tr></thead>
      <tbody>{data.curve_clicks.filter((_, i) => i % 10 === 0).map((clicks, row) => <tr key={row}>
        <td>{formatScore(clicks)}</td>{data.models.map(model => <td key={model.degree}>{formatScore(model.curve[row * 10])}</td>)}</tr>)}</tbody>
    </table></section>
  </div>;
}
