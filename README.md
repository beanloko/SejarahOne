# SejarahOne — Bean Loko Edu

Salinan kod sumber SejarahOne versi 3 untuk GitHub.

- Sumber: versi diterbitkan 3 (commit asal `456bace61db7ae14824182f2d81c8dc0a3fb7a23`).
- `web/`: antaramuka, nota, soalan dan aset grafik.
- `worker/`: logik pelayan dan API.
- `drizzle/`: skema pangkalan data.
- `scripts/`: arahan bina, pratonton tempatan dan ujian.

## Jalankan secara tempatan

Pasang Node.js 24 atau versi lebih baharu, kemudian buka terminal dalam folder ini.

```sh
npm run build
npm test
npm run dev
```

Pratonton setempat biasanya dibuka pada `http://localhost:4173`.

## Hosting dan keselamatan

Fail `.openai/hosting.json` mengandungi konfigurasi contoh; ID projek asal dan ID pangkalan data sengaja tidak disertakan. Fail binaan `dist/` dijana semula dengan `npm run build`. Kod ini memerlukan konfigurasi baharu untuk hosting produksi, pangkalan data D1, pengesahan pengguna, dan rahsia pelayan ADMIN_SETUP_CODE. Jangan masukkan rahsia sebenar ke GitHub.

Pangkalan data produksi, akaun pengguna, data pelajar, rekod guru dan rahsia pelayan tidak termasuk dalam eksport ini.
