const CACHE_MS = 30 * 60 * 1000;
const API_URLS = {
  geocode: "https://geocoding-api.open-meteo.com/v1/search",
  weather: "https://api.open-meteo.com/v1/forecast",
  flood: "https://flood-api.open-meteo.com/v1/flood"
};

const elements = {
  form: document.getElementById("search-form"),
  query: document.getElementById("place-query"),
  searchButton: document.getElementById("search-button"),
  resultsWrap: document.getElementById("results-wrap"),
  results: document.getElementById("place-results"),
  selectLocation: document.getElementById("select-location"),
  status: document.getElementById("status"),
  dashboard: document.getElementById("dashboard"),
  selectedPlace: document.getElementById("selected-place"),
  coordinates: document.getElementById("coordinates"),
  rainMetric: document.getElementById("rain-metric"),
  flowMetric: document.getElementById("flow-metric"),
  riskMetric: document.getElementById("risk-metric"),
  riskMessage: document.getElementById("risk-message"),
  forecastBody: document.getElementById("forecast-body"),
  rainChart: document.getElementById("rain-chart"),
  flowChart: document.getElementById("flow-chart"),
  percentileDetails: document.getElementById("percentile-details")
};

const locations = [];

function setStatus(message, isError) {
  elements.status.textContent = message;
  elements.status.className = isError ? "status error" : "status";
}

function cachedValue(key) {
  try {
    const item = JSON.parse(localStorage.getItem(key) || "null");
    if (item && Date.now() - item.savedAt < CACHE_MS) return item.data;
  } catch {
    return null;
  }
  return null;
}

async function getJson(url) {
  const cached = cachedValue(url);
  if (cached) return cached;

  const response = await fetch(url);
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Open-Meteo sedang membatasi permintaan dari jaringan ini (HTTP 429). Tunggu beberapa menit lalu coba lagi.");
    }
    throw new Error(`Layanan data membalas HTTP ${response.status}. Coba lagi nanti.`);
  }

  const data = await response.json();
  try {
    localStorage.setItem(url, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Continue if browser storage is unavailable or full.
  }
  return data;
}

function locationLabel(place) {
  return [place.name, place.admin1, place.country].filter(Boolean).join(", ");
}

function formatNumber(value, digits = 1) {
  const number = Number(value);
  return Number.isFinite(number)
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(number)
    : "—";
}

function percentile(reference, value) {
  const valid = reference.filter((item) => item != null).map(Number).filter(Number.isFinite);
  if (valid.length < 5 || value == null || !Number.isFinite(Number(value))) return null;
  return valid.filter((item) => item <= Number(value)).length / valid.length * 100;
}

function todayInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function createUrl(base, params) {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, item);
    } else {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function chartSvg(rows, key, color, unit) {
  const values = rows.map((row) => row[key] == null ? NaN : Number(row[key]));
  const valid = values.map((value, index) => ({ value, index })).filter((item) => Number.isFinite(item.value));
  if (!valid.length) return '<div class="chart-empty">Data tidak tersedia untuk lokasi ini.</div>';

  const width = 680;
  const height = 220;
  const pad = { top: 16, right: 12, bottom: 30, left: 44 };
  const min = Math.min(0, ...valid.map((point) => point.value));
  const max = Math.max(1, ...valid.map((point) => point.value));
  const x = (index) => pad.left + index * (width - pad.left - pad.right) / Math.max(1, rows.length - 1);
  const y = (value) => height - pad.bottom - (value - min) * (height - pad.top - pad.bottom) / (max - min);
  const points = valid.map((point) => `${x(point.index)},${y(point.value)}`).join(" ");
  const labels = [rows[0], rows[Math.floor((rows.length - 1) / 2)], rows[rows.length - 1]]
    .filter(Boolean)
    .map((row, index, list) => {
      const position = index === 0 ? pad.left : index === list.length - 1 ? width - pad.right : width / 2;
      return `<text x="${position}" y="${height - 7}" text-anchor="${index === 0 ? "start" : index === list.length - 1 ? "end" : "middle"}">${row.date.slice(5)}</text>`;
    }).join("");

  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik ${unit}">
    <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${height - pad.bottom}" stroke="#d7e2e9"/>
    <line x1="${pad.left}" y1="${height - pad.bottom}" x2="${width - pad.right}" y2="${height - pad.bottom}" stroke="#d7e2e9"/>
    <text x="5" y="${pad.top + 5}">${formatNumber(max, 0)}</text>
    <text x="5" y="${height - pad.bottom}">${formatNumber(min, 0)}</text>
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${valid.map((point) => `<circle cx="${x(point.index)}" cy="${y(point.value)}" r="3" fill="${color}"><title>${rows[point.index].date}: ${formatNumber(point.value)} ${unit}</title></circle>`).join("")}
    ${labels}
  </svg>`;
}

function renderForecast(rows, flowKey) {
  elements.forecastBody.replaceChildren();
  for (const row of rows) {
    const tr = document.createElement("tr");
    const date = new Date(`${row.date}T12:00:00+07:00`);
    const values = [
      new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(date),
      row.precipitation_sum,
      row.precipitation_probability_max,
      row[flowKey]
    ];
    for (const [index, value] of values.entries()) {
      const td = document.createElement("td");
      td.textContent = value == null ? "—" : index === 0 ? value : index === 3 ? formatNumber(value, 2) : formatNumber(value, 1);
      tr.appendChild(td);
    }
    elements.forecastBody.appendChild(tr);
  }
}

async function loadLocation(location) {
  elements.dashboard.hidden = true;
  elements.searchButton.disabled = true;
  elements.selectLocation.disabled = true;
  setStatus("Mengambil prakiraan cuaca dan debit sungai…");

  const weatherUrl = createUrl(API_URLS.weather, {
    latitude: location.latitude,
    longitude: location.longitude,
    daily: ["precipitation_sum", "rain_sum", "precipitation_probability_max", "temperature_2m_max", "temperature_2m_min"],
    timezone: "Asia/Jakarta",
    past_days: 30,
    forecast_days: 7
  });
  const floodUrl = createUrl(API_URLS.flood, {
    latitude: location.latitude,
    longitude: location.longitude,
    daily: ["river_discharge", "river_discharge_mean", "river_discharge_max"],
    timezone: "Asia/Jakarta",
    past_days: 90,
    forecast_days: 7,
    cell_selection: "nearest"
  });

  try {
    const [weatherPayload, floodPayload] = await Promise.all([getJson(weatherUrl), getJson(floodUrl)]);
    const weather = weatherPayload.daily;
    const flood = floodPayload.daily;
    const primaryFlowKey = flood.river_discharge && flood.river_discharge.some((value) => value != null)
      ? "river_discharge"
      : "river_discharge_mean";
    const floodByDate = new Map(flood.time.map((date, index) => [date, {
      river_discharge: flood.river_discharge?.[index] ?? null,
      river_discharge_mean: flood.river_discharge_mean?.[index] ?? null
    }]));
    const rows = weather.time.map((date, index) => ({
      date,
      precipitation_sum: weather.precipitation_sum?.[index] ?? null,
      precipitation_probability_max: weather.precipitation_probability_max?.[index] ?? null,
      ...(floodByDate.get(date) || {})
    })).filter((row) => floodByDate.has(row.date));
    if (!rows.length) throw new Error("Tanggal data cuaca dan debit tidak beririsan.");

    const today = todayInJakarta();
    let forecast = rows.filter((row) => row.date >= today).slice(0, 7);
    const history = rows.filter((row) => row.date < today).slice(-30);
    if (!forecast.length) forecast = rows.slice(-7);

    const nextDay = forecast[0];
    const rainPct = percentile(history.map((row) => row.precipitation_sum), nextDay.precipitation_sum);
    const flowPct = percentile(history.map((row) => row[primaryFlowKey]), nextDay[primaryFlowKey]);
    const score = rainPct != null && flowPct != null ? (rainPct + flowPct) / 2 : null;

    elements.selectedPlace.textContent = `${locationLabel(location)} · Indonesia`;
    elements.coordinates.textContent = `Koordinat: ${Number(location.latitude).toFixed(4)}, ${Number(location.longitude).toFixed(4)} · Data mengikuti pembaruan layanan sumber.`;
    elements.rainMetric.textContent = nextDay.precipitation_sum == null ? "—" : `${formatNumber(nextDay.precipitation_sum)} mm`;
    elements.flowMetric.textContent = nextDay[primaryFlowKey] == null ? "—" : formatNumber(nextDay[primaryFlowKey], 2);
    elements.riskMetric.textContent = score == null ? "Belum cukup data" : `${Math.round(score)}/100`;
    renderForecast(forecast, primaryFlowKey);

    elements.riskMessage.className = "notice";
    if (score == null) {
      elements.riskMessage.textContent = "Indeks gabungan belum dapat dihitung karena data historis atau prakiraan debit belum cukup.";
    } else if (score >= 85) {
      elements.riskMessage.classList.add("high");
      elements.riskMessage.textContent = "Indeks kewaspadaan tinggi. Hujan dan/atau debit berada pada persentil tinggi dibandingkan riwayat di titik ini.";
    } else if (score >= 65) {
      elements.riskMessage.classList.add("medium");
      elements.riskMessage.textContent = "Indeks kewaspadaan sedang. Pantau perubahan hujan dan debit sungai.";
    } else {
      elements.riskMessage.classList.add("low");
      elements.riskMessage.textContent = "Indeks kewaspadaan rendah berdasarkan perbandingan relatif dengan data historis.";
    }
    elements.percentileDetails.textContent = rainPct != null && flowPct != null
      ? `Persentil curah hujan: ${formatNumber(rainPct)} · Persentil debit: ${formatNumber(flowPct)}`
      : "";
    elements.rainChart.innerHTML = chartSvg(rows, "precipitation_sum", "#1483a3", "mm hujan");
    elements.flowChart.innerHTML = chartSvg(rows, primaryFlowKey, "#48a078", "m³/s");
    elements.dashboard.hidden = false;
    setStatus("");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Data gagal diambil. Silakan coba lagi.", true);
  } finally {
    elements.searchButton.disabled = false;
    elements.selectLocation.disabled = false;
  }
}

async function searchLocations(query, autoLoadFirst = false) {
  elements.searchButton.disabled = true;
  setStatus("Mencari lokasi…");
  try {
    const url = createUrl(API_URLS.geocode, { name: query, count: 8, language: "id", format: "json" });
    const payload = await getJson(url);
    locations.splice(0, locations.length, ...(payload.results || []));
    if (!locations.length) {
      elements.resultsWrap.hidden = true;
      setStatus("Lokasi tidak ditemukan. Coba nama kota atau kabupaten lain.", true);
      return;
    }
    elements.results.replaceChildren();
    for (const [index, place] of locations.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${locationLabel(place)} (${Number(place.latitude).toFixed(3)}, ${Number(place.longitude).toFixed(3)})`;
      elements.results.appendChild(option);
    }
    elements.resultsWrap.hidden = false;
    if (autoLoadFirst) {
      await loadLocation(locations[0]);
    } else {
      setStatus("Pilih hasil lokasi yang sesuai, lalu tekan “Pilih lokasi”.");
    }
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Pencarian lokasi gagal.", true);
  } finally {
    elements.searchButton.disabled = false;
  }
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = elements.query.value.trim();
  if (query) searchLocations(query);
});

elements.selectLocation.addEventListener("click", () => {
  const location = locations[Number(elements.results.value)];
  if (location) loadLocation(location);
});

searchLocations("Jakarta, Indonesia", true);
