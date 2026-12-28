# SejarahOne — Bean Loko Edu

Webapp ulang kaji Sejarah sekolah menengah. Versi 5 menambah penyediaan GitHub Pages sambil mengekalkan Google Login untuk penyumbang melalui Firebase Authentication CheckMath, tanpa kod jemputan atau kelulusan pentadbir.

## Portal guru

- Log masuk menggunakan akaun Google dengan e-mel disahkan.
- Pilih tingkatan, kurikulum, bab/subtopik dan jenis soalan.
- Pratonton, sahkan kandungan asal dan terbitkan secara terus selepas validasi format.
- Tarik balik soalan sendiri sahaja. Sumbangan guru disimpan dalam database D1 SejarahOne, bukan Firestore CheckMath.
- Google Login mengesahkan akaun Google, bukan status profesion guru. Semakan automatik format bukan jaminan ketepatan fakta.
- Soalan lama berstatus belum diluluskan tidak diterbitkan secara retroaktif.

## Jalankan secara tempatan

Node.js 24 atau lebih baharu diperlukan.

```sh
npm run build
npm test
npm run dev
```

Pratonton: http://localhost:4173. Pratonton menggunakan pangkalan data SQLite sementara. Ujian menggunakan simulasi respons Firebase yang tidak memerlukan akaun Google sebenar.

## Konfigurasi produksi

- `web/firebase-config.js` ialah konfigurasi aplikasi web Firebase awam bagi projek CheckMath. Ia bukan kata laluan atau kunci akaun perkhidmatan. Firebase hanya digunakan untuk pengesahan identiti.
- Firebase Console → Authentication → Settings → Authorized domains: pastikan domain SejarahOne (`checksejarah-beanloko.glisteningmackerel32.chatgpt.site`) dan mana-mana domain hosting baharu tersenarai. Google sign-in mesti diaktifkan.
- Worker mengesahkan Firebase ID Token menggunakan API rasmi Google sebelum membaca atau mengubah soalan milik penyumbang.
- Worker memerlukan binding pangkalan data D1 bernama `DB`. Jalankan migrasi `drizzle/0000_question_bank.sql` pada pangkalan data baharu.
- Pada GitHub, `.openai/hosting.json` ialah konfigurasi contoh (tanpa ID Site sebenar). `dist/` dijana semula dengan `npm run build`.
- Akaun pengguna, data pelajar, data produksi dan rahsia pelayan tidak dimasukkan ke repository.

## GitHub Pages

Alamat utama yang dirancang: https://beanloko.github.io/sejarahone/

Jalankan `npm run pages:build` untuk menyegerakkan fail web statik ke folder `docs/`.
Dalam GitHub, pilih Settings → Pages → Deploy from a branch → `main` → `/docs`.
API bank soalan kekal pada webapp SejarahOne asal dan menggunakan D1 yang sama.
Backend hanya menerima permintaan pelayar rentas asal dari `https://beanloko.github.io`;
API guru tetap memerlukan token Google Firebase. Domain `beanloko.github.io` perlu berada dalam
Firebase Authentication Authorized domains. Tiada data pelajar, rahsia atau salinan pangkalan data
produksi diterbitkan melalui Pages.
