HYDROWATCH INDONESIA — PEMANTAUAN HUJAN & DEBIT SUNGAI

ISI PAKET
- index.html, styles.css, app.js : situs publik statis untuk GitHub Pages.
- app.py : versi aplikasi Streamlit untuk dijalankan mandiri.
- requirements.txt : dependensi versi Streamlit.
- HydroWatch_Indonesia_Colab.ipynb : notebook Google Colab untuk pengambilan dan pemeriksaan data.

CARA MEMBUKA SITUS PUBLIK
https://freyakalyca7-web.github.io/HydroWatch-Indonesia/
Situs statis meminta data langsung dari browser pengunjung ke API Open-Meteo. Data lokasi dan koordinat dikirim ke layanan tersebut; browser menyimpan cache data selama 30 menit.

MENGAKTIFKAN / MEMPERBARUI GITHUB PAGES
1. Buka Settings > Pages di repository GitHub.
2. Pilih Deploy from a branch, branch main, folder /(root), lalu Save.
3. Tunggu proses build. Commit baru di branch main akan menerbitkan ulang situs.

MENJALANKAN VERSI STREAMLIT DI KOMPUTER
1. Pasang dependensi: pip install -r requirements.txt
2. Jalankan: streamlit run app.py

BATASAN ILMIAH PENTING
- Debit Global Flood API adalah simulasi GloFAS untuk sungai terdekat, bukan pengukuran aktual di pos AWLR.
- Indeks 0–100 adalah indeks kewaspadaan relatif berbasis persentil, BUKAN probabilitas banjir atau peringatan resmi.
- Ambang indeks belum dikalibrasi dengan label kejadian banjir setempat. Jangan gunakan prototipe ini sebagai dasar evakuasi.
- Validasi operasional dengan data pos hujan, AWLR, BPBD/BMKG, dan otoritas sungai setempat.

SUMBER
- Open-Meteo Forecast API: https://open-meteo.com/en/docs
- Open-Meteo Global Flood API (GloFAS): https://open-meteo.com/en/docs/flood-api
- Open-Meteo Geocoding API: https://open-meteo.com/en/docs/geocoding-api
- BNPB Satu Data: https://data.bnpb.go.id/
