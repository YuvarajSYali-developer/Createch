const el = (id) => document.getElementById(id);

const CITY_PRESETS = {
  mumbai: { region: "coastal", ambient: 31, humidity: 82, rainfall: 6, currentTemp: 30 },
  delhi: { region: "hot_dry", ambient: 38, humidity: 42, rainfall: 1, currentTemp: 35 },
  chennai: { region: "hot_humid", ambient: 34, humidity: 84, rainfall: 5, currentTemp: 33 },
  bengaluru: { region: "temperate", ambient: 27, humidity: 65, rainfall: 3, currentTemp: 27 },
  ahmedabad: { region: "hot_dry", ambient: 40, humidity: 36, rainfall: 0, currentTemp: 38 },
  kolkata: { region: "hot_humid", ambient: 33, humidity: 85, rainfall: 6, currentTemp: 32 },
  shimla: { region: "cold", ambient: 12, humidity: 55, rainfall: 2, currentTemp: 14 },
};

function val(id) {
  return Number(el(id).value);
}

function payload() {
  return {
    mix: {
      cement: val("cement"),
      blast_furnace_slag: val("slag"),
      fly_ash: val("flyash"),
      water: val("water"),
      superplasticizer: val("sp"),
      coarse_aggregate: val("coarse"),
      fine_aggregate: val("fine"),
    },
    target_strength_mpa: val("target"),
    num_moulds: val("moulds"),
    element_type: el("elementType").value,
    project_type: el("projectType").value,
    region: el("region").value,
    ambient_temp_c: val("ambient"),
    relative_humidity_pct: val("humidity"),
    rainfall_mm_day: val("rainfall"),
    current_condition: {
      curing_temp_c: val("currentTemp"),
      curing_method: Number(el("currentMethod").value),
      automation_level: Number(el("currentAuto").value),
    },
  };
}

function livePlace() {
  return (el("livePlace").value || "").trim();
}

function inr(v) {
  return `INR ${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmt(v) {
  return Number(v).toFixed(2);
}

function barRows(recs) {
  const maxCycle = Math.max(...recs.map((r) => r.cycle_time_days));
  return recs
    .map((r, i) => {
      const w = Math.max(8, (r.cycle_time_days / maxCycle) * 100);
      return `<div class="hbar-row"><span>Rank ${i + 1}</span><div class="hbar"><i style="width:${w}%"></i></div><em>${fmt(r.cycle_time_days)} d</em></div>`;
    })
    .join("");
}

function renderCharts(data) {
  const recs = data.recommendations;
  const comp = data.comparison;

  let waterfall = "<div class='note'>Provide current condition to see cost waterfall.</div>";
  let gauge = "<div class='note'>Climate risk gauge unavailable.</div>";

  if (comp) {
    const c = comp.current;
    const i = comp.ideal;
    const maxPart = Math.max(c.mould_cost_inr, c.energy_cost_inr, c.labor_cost_inr, c.risk_penalty_inr, 1);
    const row = (label, cur, ide) => {
      const wCur = (cur / maxPart) * 100;
      const wIde = (ide / maxPart) * 100;
      return `<div class="wf-row"><span>${label}</span><div class="wf-bars"><i class="cur" style="width:${wCur}%"></i><i class="ide" style="width:${wIde}%"></i></div><em>${inr(cur - ide)} save</em></div>`;
    };
    waterfall = `
      ${row("Mould", c.mould_cost_inr, i.mould_cost_inr)}
      ${row("Energy", c.energy_cost_inr, i.energy_cost_inr)}
      ${row("Labor", c.labor_cost_inr, i.labor_cost_inr)}
      ${row("Risk", c.risk_penalty_inr, i.risk_penalty_inr)}
    `;

    const delay = c.climate_delay_days;
    const pct = Math.min(100, (delay / 0.6) * 100);
    const risk = pct < 35 ? "Low" : pct < 70 ? "Medium" : "High";
    gauge = `
      <div class="gauge" style="--pct:${pct}%"></div>
      <p>Current climate delay: <strong>${fmt(delay)} days</strong> (${risk} risk)</p>
    `;
  }

  el("chartCards").innerHTML = `
    <div class="card">
      <h3>Cycle Time Bar (Top Strategies)</h3>
      <div class="hbar-wrap">${barRows(recs)}</div>
    </div>
    <div class="card">
      <h3>Cost Waterfall (Given vs Ideal)</h3>
      <div class="wf-wrap">${waterfall}</div>
    </div>
    <div class="card">
      <h3>Climate Impact Gauge</h3>
      <div class="gauge-wrap">${gauge}</div>
    </div>`;
}

function render(data) {
  if (!data.recommendations || data.recommendations.length === 0) {
    const d = data.diagnostic || {};
    el("idealCard").innerHTML = `
      <div class="card">
        <h3>No Feasible Strategy Under Current Inputs</h3>
        <p>Try reducing target strength slightly, switching curing method, or increasing curing temperature window.</p>
        <div class="metrics">
          <div class="metric"><strong>Target</strong><br>${fmt(d.target_strength_mpa || 0)} MPa</div>
          <div class="metric"><strong>Max Predicted</strong><br>${fmt(d.max_predicted_strength_mpa || 0)} MPa</div>
          <div class="metric"><strong>Best Temp</strong><br>${fmt(d.best_temp_c || 0)} C</div>
          <div class="metric"><strong>Best Method</strong><br>${d.best_curing_method ?? "-"}</div>
        </div>
      </div>`;
    el("comparison").innerHTML = "";
    el("tips").innerHTML = "";
    el("chartCards").innerHTML = "";
    el("topTable").innerHTML = "";
    return;
  }

  const ideal = data.recommendations[0];
  el("idealCard").innerHTML = `
    <div class="card">
      <h3>Ideal Strategy</h3>
      <div class="metrics">
        <div class="metric"><strong>Cycle Time</strong><br>${fmt(ideal.cycle_time_days)} days</div>
        <div class="metric"><strong>Demould Time</strong><br>${fmt(ideal.demould_time_days)} days</div>
        <div class="metric"><strong>Total Cost</strong><br>${inr(ideal.total_cost_inr)}</div>
        <div class="metric"><strong>Elements/Week</strong><br>${fmt(ideal.elements_per_week)}</div>
      </div>
      <p>Curing Method: ${ideal.curing_method} | Temp: ${ideal.curing_temp_c} C | Automation: ${ideal.automation_level}</p>
    </div>`;

  if (data.comparison) {
    const c = data.comparison;
    el("comparison").innerHTML = `
      <div class="card">
        <h3>Given vs Ideal Comparison</h3>
        <table>
          <tr><th>Metric</th><th>Given</th><th>Ideal</th><th>Improvement</th></tr>
          <tr><td>Cycle Time (days)</td><td>${fmt(c.current.cycle_time_days)}</td><td>${fmt(c.ideal.cycle_time_days)}</td><td>${fmt(c.cycle_time_gain_days)}</td></tr>
          <tr><td>Total Cost</td><td>${inr(c.current.total_cost_inr)}</td><td>${inr(c.ideal.total_cost_inr)}</td><td>${inr(c.cost_saving_inr)}</td></tr>
          <tr><td>Climate Delay (days)</td><td>${fmt(c.current.climate_delay_days)}</td><td>${fmt(c.ideal.climate_delay_days)}</td><td>-</td></tr>
        </table>
      </div>`;

    el("tips").innerHTML = `
      <div class="card">
        <h3>Personalized Consultation</h3>
        <ul>${c.personalized_consultation.map((x) => `<li>${x}</li>`).join("")}</ul>
      </div>`;
  } else {
    el("comparison").innerHTML = "";
    el("tips").innerHTML = "";
  }

  renderCharts(data);

  const rows = data.recommendations
    .map((r, i) => `<tr><td>${i + 1}</td><td>${r.curing_method}</td><td>${r.curing_temp_c}</td><td>${r.automation_level}</td><td>${fmt(r.cycle_time_days)}</td><td>${inr(r.total_cost_inr)}</td></tr>`)
    .join("");
  el("topTable").innerHTML = `
    <div class="card">
      <h3>Top Recommended Strategies</h3>
      <table>
        <tr><th>Rank</th><th>Method</th><th>Temp (C)</th><th>Automation</th><th>Cycle (days)</th><th>Total Cost</th></tr>
        ${rows}
      </table>
    </div>`;
}

function applyCityPreset() {
  const city = el("cityPreset").value;
  if (city === "custom") {
    return;
  }
  const p = CITY_PRESETS[city];
  if (!p) {
    return;
  }
  el("region").value = p.region;
  el("ambient").value = p.ambient;
  el("humidity").value = p.humidity;
  el("rainfall").value = p.rainfall;
  el("currentTemp").value = p.currentTemp;
}

async function runOptimize() {
  el("status").textContent = "Running optimization...";
  try {
    const res = await fetch("/optimize_plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload()),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(t);
    }
    const data = await res.json();
    render(data);
    const warnings = (data.warnings || []).join(" | ");
    el("status").textContent = warnings ? `Recommendation generated with note: ${warnings}` : "Recommendation generated.";
  } catch (err) {
    el("status").textContent = `Failed: ${err.message}`;
  }
}

async function fetchAndApplyLiveConditions() {
  const place = livePlace();
  if (!place) {
    el("status").textContent = "Enter a city name for live conditions.";
    return null;
  }
  el("status").textContent = `Fetching live weather for ${place}...`;
  const res = await fetch(`/live_conditions?place=${encodeURIComponent(place)}`);
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t);
  }
  const live = await res.json();
  el("ambient").value = live.ambient_temp_c;
  el("humidity").value = live.relative_humidity_pct;
  el("rainfall").value = live.rainfall_mm_day;
  el("region").value = live.region_suggested;
  el("status").textContent = `Live conditions set for ${live.place}.`;
  return live;
}

async function runLiveOptimize() {
  const place = livePlace();
  if (!place) {
    el("status").textContent = "Enter a city name for live optimization.";
    return;
  }
  el("status").textContent = `Running live optimization for ${place}...`;
  try {
    const res = await fetch("/optimize_live_plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ place, optimize: payload() }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(t);
    }
    const data = await res.json();
    if (data.live_conditions) {
      el("ambient").value = data.live_conditions.ambient_temp_c;
      el("humidity").value = data.live_conditions.relative_humidity_pct;
      el("rainfall").value = data.live_conditions.rainfall_mm_day;
      el("region").value = data.live_conditions.region_suggested;
    }
    render(data);
    const warnings = (data.warnings || []).join(" | ");
    el("status").textContent = warnings ? `Live recommendation generated with note: ${warnings}` : "Live recommendation generated.";
  } catch (err) {
    el("status").textContent = `Failed: ${err.message}`;
  }
}

el("runBtn").addEventListener("click", runOptimize);
el("liveBtn").addEventListener("click", async () => {
  try {
    await fetchAndApplyLiveConditions();
  } catch (err) {
    el("status").textContent = `Failed: ${err.message}`;
  }
});
el("liveRunBtn").addEventListener("click", runLiveOptimize);
el("pdfBtn").addEventListener("click", () => window.print());
el("cityPreset").addEventListener("change", applyCityPreset);
