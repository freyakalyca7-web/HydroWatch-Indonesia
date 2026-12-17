HYDROWATCH INDONESIA — PROTOTIPE PEMANTAUAN HUJAN & DEBIT SUNGAI

ISI PAKET
- HydroWatch_Indonesia_Colab.ipynb : notebook Google Colab untuk pengambilan data, pemeriksaan, visualisasi, dan persiapan aplikasi.
- app.py                         : aplikasi web Streamlit dengan pencarian lokasi Indonesia.
- requirements.txt               : dependensi aplikasi.

CARA MENJALANKAN NOTEBOOK
1. Upload HydroWatch_Indonesia_Colab.ipynb ke Google Colab.
2. Runtime > Run all.
3. Notebook menguji pengambilan data curah hujan Open-Meteo dan debit sungai simulasi GloFAS pada lokasi contoh. Ganti lokasi pada sel konfigurasi untuk lokasi lain.
4. Unduh app.py dari sel terakhir atau gunakan app.py yang ada dalam ZIP ini.

CARA MENJALANKAN APLIKASI DI KOMPUTER
1. Ekstrak ZIP.
2. Buka terminal pada folder hasil ekstrak.
3. Jalankan: pip install -r requirements.txt
4. Jalankan: streamlit run app.py
5. Browser akan membuka aplikasi (umumnya http://localhost:8501).

CARA MEMPUBLIKASIKAN SEBAGAI WEB OPEN ACCESS
Aplikasi dapat dipublikasikan gratis melalui Streamlit Community Cloud:
1. Unggah app.py, requirements.txt, dan README.txt ke repository GitHub publik.
2. Buka https://share.streamlit.io/ dan masuk dengan akun GitHub.
3. Pilih "Create app", lalu pilih repository dan branch yang berisi berkas aplikasi.
4. Isi path aplikasi dengan app.py, kemudian pilih "Deploy".
5. Setelah deployment selesai, bagikan URL aplikasi yang diberikan Streamlit. Pengunjung dapat membukanya tanpa akun aplikasi.

Setiap perubahan yang dikirim ke branch terpilih akan memicu deployment ulang.
Aplikasi ini tidak memerlukan API key atau rahasia konfigurasi. Nama lokasi yang dicari
dan koordinat terpilih dikirim ke layanan Open-Meteo untuk mengambil data.

BATASAN ILMIAH PENTING
- Debit dari Global Flood API adalah simulasi GloFAS pada sungai terdekat dengan resolusi sekitar 5 km, bukan pengukuran debit aktual di pos AWLR.
- Indeks 0–100 pada aplikasi adalah indeks kewaspadaan relatif berbasis persentil, BUKAN probabilitas banjir.
- Ambang indeks adalah penyaring awal untuk eksplorasi, belum dikalibrasi dengan label kejadian banjir setempat.
- Notebook tidak membuat label tidak-banjir secara otomatis. Dataset BNPB berisi catatan kejadian banjir (event-only) dan tidak cukup untuk menganggap semua tanggal tanpa catatan sebagai hari tidak banjir.
- Sebelum menyebut hasil sebagai prediksi banjir tervalidasi, gabungkan data hujan, debit/muka air AWLR, dan label kejadian banjir harian yang tervalidasi pada lokasi serta periode yang sama. Pisahkan data train/validasi/test secara kronologis.
- Jangan gunakan prototipe ini sebagai sistem peringatan dini resmi atau dasar evakuasi.

SUMBER
- Open-Meteo Forecast API: https://open-meteo.com/en/docs
- Open-Meteo Global Flood API (GloFAS): https://open-meteo.com/en/docs/flood-api
- Open-Meteo Geocoding API: https://open-meteo.com/en/docs/geocoding-api
- BNPB Satu Data: https://data.bnpb.go.id/
