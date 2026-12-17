from datetime import datetime
import requests
import pandas as pd
import streamlit as st

st.set_page_config(page_title="HydroWatch Indonesia", page_icon="🌧️", layout="wide")

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
FLOOD_URL = "https://flood-api.open-meteo.com/v1/flood"

@st.cache_data(ttl=1800, show_spinner=False)
def geocode(place):
    r = requests.get(GEOCODE_URL, params={"name": place, "count": 8, "language": "id", "format": "json"}, timeout=30)
    r.raise_for_status()
    return r.json().get("results", [])

@st.cache_data(ttl=1800, show_spinner=False)
def get_weather(lat, lon):
    params = {
        "latitude": lat, "longitude": lon,
        "daily": ["precipitation_sum", "rain_sum", "precipitation_probability_max",
                  "temperature_2m_max", "temperature_2m_min"],
        "timezone": "Asia/Jakarta", "past_days": 30, "forecast_days": 7
    }
    r = requests.get(WEATHER_URL, params=params, timeout=45)
    r.raise_for_status()
    d = r.json()["daily"]
    return pd.DataFrame(d).rename(columns={"time": "date"})

@st.cache_data(ttl=1800, show_spinner=False)
def get_discharge(lat, lon):
    params = {
        "latitude": lat, "longitude": lon,
        "daily": ["river_discharge", "river_discharge_mean", "river_discharge_max"],
        "timezone": "Asia/Jakarta", "past_days": 90, "forecast_days": 7,
        "cell_selection": "nearest"
    }
    r = requests.get(FLOOD_URL, params=params, timeout=60)
    r.raise_for_status()
    payload = r.json()
    d = payload.get("daily", {})
    if not d or "time" not in d:
        raise ValueError("API GloFAS tidak mengembalikan deret debit untuk koordinat ini.")
    return pd.DataFrame(d).rename(columns={"time": "date"}), payload

def percentile_rank(reference, value):
    s = pd.to_numeric(pd.Series(reference), errors="coerce").dropna()
    if len(s) < 5 or pd.isna(value):
        return None
    return float((s <= float(value)).mean() * 100)

def risk_band(score):
    if score is None:
        return "Data belum cukup", "grey"
    if score >= 85:
        return "Indeks kewaspadaan tinggi", "red"
    if score >= 65:
        return "Indeks kewaspadaan sedang", "orange"
    return "Indeks kewaspadaan rendah", "green"

st.markdown("<div style='font-size:13px;letter-spacing:2px;color:#4F91B8;font-weight:700'>HYDROLOGICAL MONITORING • INDONESIA</div>", unsafe_allow_html=True)
st.title("🌧️ HydroWatch Indonesia")
st.caption("Pemantauan curah hujan dan prakiraan debit sungai berbasis data Open-Meteo dan GloFAS.")

with st.sidebar:
    st.header("Pilih lokasi")
    place = st.text_input("Nama kota/kabupaten/kecamatan", "Surabaya, Indonesia")
    search = st.button("Cari lokasi", type="primary", use_container_width=True)
    st.caption("Gunakan nama wilayah yang lebih spesifik jika hasil pencarian terlalu umum.")
    st.divider()
    st.caption("Data debit GloFAS adalah simulasi model hidrologi pada sungai terdekat (resolusi sekitar 5 km), bukan sensor muka air/debit lokal.")

if "places" not in st.session_state:
    try:
        st.session_state.places = geocode("Surabaya, Indonesia")
    except Exception as e:
        st.session_state.places = []
        st.error(f"Pencarian lokasi awal gagal: {e}")
if search:
    try:
        st.session_state.places = geocode(place)
    except Exception as e:
        st.error(f"Pencarian lokasi gagal: {e}")

places = st.session_state.places
if not places:
    st.warning("Lokasi tidak ditemukan. Coba nama kota/kabupaten lain.")
    st.stop()

options = {f"{p.get('name','')}, {p.get('admin1','')}, {p.get('country','')} ({p['latitude']:.3f}, {p['longitude']:.3f})": p for p in places}
selected_label = st.selectbox("Pilih hasil lokasi", list(options.keys()))
loc = options[selected_label]
lat, lon = float(loc["latitude"]), float(loc["longitude"])

st.subheader(f"📍 {loc.get('name','Lokasi')}, {loc.get('admin1','')}, Indonesia")
st.caption(f"Koordinat: {lat:.4f}, {lon:.4f} • Pembaruan data mengikuti pembaruan layanan sumber.")

try:
    with st.spinner("Mengambil data cuaca dan debit sungai..."):
        weather = get_weather(lat, lon)
        discharge, flood_meta = get_discharge(lat, lon)
except Exception as e:
    st.error(f"Data belum dapat diambil untuk lokasi ini: {e}")
    st.info("Coba pilih hasil geocoding lain yang lebih dekat dengan aliran sungai. Tidak semua koordinat memiliki sel GloFAS yang representatif.")
    st.stop()

weather["date"] = pd.to_datetime(weather["date"])
discharge["date"] = pd.to_datetime(discharge["date"])
merged = pd.merge(weather, discharge, on="date", how="inner", suffixes=("_weather", "_flow")).sort_values("date")
if merged.empty:
    st.error("Tanggal data cuaca dan debit tidak beririsan.")
    st.stop()

now = pd.Timestamp.now(tz="Asia/Jakarta").tz_localize(None).normalize()
forecast = merged[merged["date"] >= now].head(7)
history = merged[merged["date"] < now].tail(30)
if forecast.empty:
    forecast = merged.tail(7)

rain_col = "precipitation_sum"
flow_col = "river_discharge"
if flow_col not in merged.columns or merged[flow_col].dropna().empty:
    flow_col = "river_discharge_mean"

# Ringkasan H+1: gunakan hari pertama forecast yang tersedia.
next_day = forecast.iloc[0]
rain_next = float(next_day[rain_col]) if pd.notna(next_day[rain_col]) else None
flow_next = float(next_day[flow_col]) if pd.notna(next_day[flow_col]) else None

# Baseline empiris dari data historis pada koordinat yang sama.
rain_hist = pd.to_numeric(history[rain_col], errors="coerce").dropna()
flow_hist = pd.to_numeric(history[flow_col], errors="coerce").dropna()
rain_pct = percentile_rank(rain_hist, rain_next) if rain_next is not None else None
flow_pct = percentile_rank(flow_hist, flow_next) if flow_next is not None else None
parts = [x for x in [rain_pct, flow_pct] if x is not None]
score = sum(parts) / len(parts) if len(parts) == 2 else None
label, color = risk_band(score)

c1, c2, c3 = st.columns(3)
c1.metric("Curah hujan prakiraan H+1", f"{rain_next:.1f} mm" if rain_next is not None else "—")
c2.metric("Debit sungai prakiraan H+1", f"{flow_next:.2f} m³/s" if flow_next is not None else "—")
c3.metric("Indeks kewaspadaan", f"{score:.0f}/100" if score is not None else "Belum cukup data")

if score is None:
    st.warning("Indeks gabungan belum dapat dihitung karena salah satu seri historis/forecast belum cukup. Periksa koordinat sungai terdekat.")
elif color == "red":
    st.error(f"{label}. Curah hujan dan/atau debit berada pada persentil tinggi dibandingkan data historis yang tersedia.")
elif color == "orange":
    st.warning(f"{label}. Pantau perubahan hujan dan debit sungai.")
else:
    st.success(f"{label}. Berdasarkan perbandingan relatif terhadap data historis di titik ini.")

st.caption("PENTING: angka 0–100 adalah indeks kewaspadaan relatif berbasis persentil hujan dan debit, BUKAN probabilitas banjir dan bukan status peringatan resmi. Indeks ini belum dikalibrasi terhadap label kejadian banjir lokal.")

st.divider()
st.subheader("Prakiraan 7 hari")
show = forecast[["date", "precipitation_sum", "precipitation_probability_max", flow_col]].copy()
show.columns = ["Tanggal", "Hujan (mm)", "Peluang hujan (%)", "Debit (m³/s)"]
st.dataframe(show, use_container_width=True, hide_index=True)

left, right = st.columns(2)
with left:
    st.markdown("**Curah hujan harian (mm)**")
    st.line_chart(merged.set_index("date")[[rain_col]])
with right:
    st.markdown("**Debit sungai harian (m³/s)**")
    st.line_chart(merged.set_index("date")[[flow_col]])

st.subheader("Bagaimana indeks dihitung?")
st.write("Indeks = rata-rata persentil prakiraan curah hujan H+1 dan persentil prakiraan debit sungai H+1 terhadap riwayat 30/90 hari yang tersedia di titik koordinat terpilih. Persentil tinggi menunjukkan nilai relatif lebih tinggi daripada kondisi historis pada titik tersebut.")
if rain_pct is not None and flow_pct is not None:
    st.write(f"- Persentil curah hujan: **{rain_pct:.1f}**")
    st.write(f"- Persentil debit sungai: **{flow_pct:.1f}**")
st.caption("Sumber: Open-Meteo Forecast API dan Open-Meteo Global Flood API (GloFAS). Resolusi dan pemilihan sungai terdekat dapat menyebabkan ketidakcocokan dengan sungai lokal. Untuk penggunaan operasional wajib validasi dengan data pos hujan, AWLR, BPBD/BMKG, dan otoritas sungai setempat.")
st.markdown("Sumber data: [Open-Meteo Weather](https://open-meteo.com/) · [Global Flood API / GloFAS](https://open-meteo.com/en/docs/flood-api) · [BNPB Satu Data](https://data.bnpb.go.id/)")
