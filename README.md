# Website Pondok Pesantren

Website statis berbasis HTML, CSS, dan JavaScript module. Artikel dan data PPDB tersimpan di Firebase Cloud Firestore; login admin memakai Firebase Authentication. Hosting publik dapat menggunakan GitHub Pages.

## Struktur folder

```text
pondok-pesantren/
├── index.html
├── firestore.rules
├── README.md
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── firebase-config.js
│       └── app.js
└── admin-tools/
    ├── set-admin-claim.mjs
    ├── package.json
    └── .gitignore
```

## 1. Sesuaikan identitas pondok

1. Buka `index.html`, ganti tulisan `Nama Pondok Pesantren` dan `PONDOK PESANTREN` dengan nama resmi pondok.
2. Buka `app.js`, ubah objek `PONDOK` di bagian paling atas: `nama`, `alamat`, `whatsapp`, `email`, dan `maps`.
3. Sesuaikan visi, misi, program, fasilitas, dan pilihan jenjang pada `index.html` dengan informasi yang benar. Hapus fasilitas atau program yang tidak tersedia.
4. Artikel demo hanya untuk contoh tampilan. Setelah Firebase tersambung, artikel dari Firestore yang berstatus publik akan menggantikannya.

## 2. Buat project Firebase gratis

1. Buka [Firebase Console](https://console.firebase.google.com/) dan masuk menggunakan akun Google milik pengelola pondok.
2. Pilih **Add project / Create a project**. Beri nama project, misalnya `website-pondok`. Google Analytics boleh dinonaktifkan bila tidak diperlukan.
3. Setelah project dibuat, pilih ikon **Web (</>)** untuk mendaftarkan aplikasi web. Beri nickname, misalnya `Website Pondok`, lalu pilih **Register app**.
4. Firebase menampilkan objek `firebaseConfig`. Salin nilai `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, dan `appId`.
5. Buka `firebase-config.js`, lalu ganti seluruh nilai `GANTI_...` dengan nilai dari Firebase Console. Jangan menambahkan password atau private key ke file ini. Konfigurasi web Firebase memang berada di sisi browser; perlindungan data harus dilakukan melalui Security Rules.
6. Di menu **Build → Authentication → Get started → Sign-in method**, aktifkan **Email/Password** dan simpan.
7. Di menu **Build → Firestore Database → Create database**, pilih lokasi database yang dekat dengan pengguna (misalnya lokasi Asia yang tersedia). Pilih **Production mode**.
8. Buka tab **Rules** pada Firestore. Salin isi file `firestore.rules` dari proyek ini, tempelkan, lalu tekan **Publish**. Jangan memakai aturan `allow read, write: if true`.
9. Di **Authentication → Settings → Authorized domains**, tambahkan domain GitHub Pages setelah website diterbitkan, misalnya `username.github.io`. Tambahkan `localhost` secara manual bila ingin menguji login dari server lokal.

### Kuota paket gratis

Firebase Spark tidak memerlukan metode pembayaran untuk memulai. Kuota gratis Firestore Standard saat panduan ini dibuat mencakup 1 GiB penyimpanan, 50.000 pembacaan dokumen/hari, 20.000 penulisan dokumen/hari, 20.000 penghapusan dokumen/hari, dan 10 GiB transfer keluar/bulan. Jika kuota terlampaui, layanan terkait dapat berhenti sampai periode kuota berikutnya pada paket Spark. Periksa halaman harga Firebase sebelum digunakan untuk penerimaan santri dalam jumlah besar.

## 3. Buat akun admin yang aman

Akun admin dibuat oleh pengelola, bukan lewat formulir publik website.

1. Di Firebase Console buka **Authentication → Users → Add user**. Masukkan email dan password admin yang kuat. Simpan akun ini dengan aman.
2. Klik pengguna yang baru dibuat dan salin **User UID**.
3. Pada komputer pengelola, instal Node.js versi LTS. Buka terminal lalu masuk ke folder `admin-tools`.
4. Buat kredensial Admin SDK dari Firebase Console: **Project settings → Service accounts → Generate new private key**. Simpan file yang diunduh dengan nama `service-account.json` di folder `admin-tools` pada komputer pengelola. File ini sangat rahasia.
5. Pastikan file `service-account.json` tidak diunggah ke GitHub. `.gitignore` di folder admin-tools sudah mengecualikannya, tetapi tetap periksa sebelum melakukan commit.
6. Jalankan perintah berikut di terminal:

   ```bash
   npm install
   node set-admin-claim.mjs MASUKKAN_UID_ADMIN_DI_SINI
   ```

7. Kembali ke website, login menggunakan email dan password tadi. Jika masih terbuka dalam sesi lama, keluar dan masuk kembali. Panel admin hanya muncul setelah token memuat custom claim `admin: true`.
8. Untuk mencabut hak admin, jalankan:

   ```bash
   node set-admin-claim.mjs MASUKKAN_UID_ADMIN_DI_SINI --remove
   ```

**Penting:** file service account memberi akses istimewa ke project. Jangan mengirimkannya melalui chat, jangan memasukkannya ke website, dan jangan pernah mengunggahnya ke GitHub. Jika bocor, cabut/ganti key tersebut di Google Cloud Console.

## 4. Uji website sebelum dibagikan

1. Jalankan website melalui server lokal (jangan membuka `index.html` dengan alamat `file://`, karena Firebase memakai JavaScript module). Salah satu cara jika Python sudah terpasang:

   ```bash
   python -m http.server 8000
   ```

2. Buka `http://localhost:8000` di browser. Untuk fitur login Firebase, daftarkan `localhost` pada Authorized domains bila belum ada.
3. Tes formulir pendaftaran menggunakan data uji yang bukan data pribadi orang sungguhan. Pastikan data masuk ke koleksi `registrations` dan tidak dapat dibaca dari kondisi publik.
4. Tes login admin, tambah/edit/hapus artikel, ubah status pendaftar, dan ekspor CSV.
5. Periksa koleksi `articles` dan `registrations` di Firestore Console. Pastikan tidak ada data tes yang tertinggal sebelum dipakai.

## 5. Upload ke GitHub dan aktifkan GitHub Pages

1. Masuk ke [GitHub](https://github.com/) dan buat repository baru, misalnya `website-pondok`. Untuk kemudahan, pilih **Public**.
2. Upload isi folder proyek ini ke root repository. Pastikan `index.html` berada langsung di root repository, bukan di dalam folder bertingkat lain.
3. Commit perubahan.
4. Buka repository → **Settings → Pages**.
5. Pada bagian **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main` dan folder `/(root)`, lalu tekan **Save**.
7. Tunggu proses deployment GitHub Pages selesai. Alamat situs biasanya berbentuk `https://USERNAME.github.io/website-pondok/`.
8. Salin domain `USERNAME.github.io` ke Firebase Console → **Authentication → Settings → Authorized domains** → **Add domain**. Simpan.
9. Buka alamat situs GitHub Pages dan uji ulang formulir serta login admin melalui HTTPS.

## 6. Privasi dan keamanan data

- Data pendaftar memuat informasi pribadi. Minta persetujuan orang tua/wali sebelum pengiriman, batasi akun admin, dan jangan bagikan ekspor CSV sembarangan.
- Firestore Rules di proyek ini mengizinkan publik membuat dokumen PPDB, tetapi hanya admin dengan custom claim yang dapat membaca, mengubah status, atau menghapus data pendaftar.
- Artikel yang `published: true` dapat dibaca publik. Artikel draft tidak ditampilkan kepada pengunjung.
- Periksa data secara berkala dan hapus data pendaftar yang sudah tidak diperlukan sesuai kebijakan pondok dan ketentuan perlindungan data yang berlaku.
- Form publik dapat menerima spam karena endpoint pendaftaran harus dapat diakses pengunjung. Sebelum dipakai secara luas, pertimbangkan App Check / proteksi abuse yang sesuai, pantau penggunaan Firebase, dan tetapkan prosedur verifikasi pendaftar.
- Website ini adalah template awal. Sebelum digunakan untuk pendaftaran resmi, minta pengelola pondok memeriksa isi, kebijakan privasi, aturan akses, dan alur penanganan data.

## 7. Catatan teknis

- SDK memakai Firebase JavaScript modular melalui CDN versi `13.4.0`.
- Tidak ada backend server khusus. Operasi browser berkomunikasi langsung dengan Firebase dan tunduk pada Firestore Security Rules.
- CSV dapat dibuka menggunakan Microsoft Excel atau aplikasi spreadsheet.
- Firebase `apiKey` pada web config bukan kredensial admin. Jangan pernah memasukkan Admin SDK service account ke kode browser.
