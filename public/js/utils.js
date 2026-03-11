// public/js/utils.js

// ================================================================
// PERHATIAN — ATURAN PENTING UNTUK DEVELOPER
//
// Fungsi hitungOtomatis() di bawah adalah MIRROR dari rumus yang
// ada di utils/kalkulasi.js (server-side).
//
// Fungsi ini HANYA dipakai untuk menampilkan preview total di UI
// secara real-time sebelum form dikirim.
//
// ⚠️  Nilai final yang tersimpan ke database SELALU dihitung ulang
//     oleh server (perjadinController.js → utils/kalkulasi.js).
//     Preview di sini bersifat informatif, BUKAN penentu nilai DB.
//
// Jika ada perubahan rumus kalkulasi:
//   1. Ubah utils/kalkulasi.js (server) → ini yang menentukan DB
//   2. Sesuaikan hitungOtomatis() di sini agar preview tetap akurat
// ================================================================


// --- 1. FUNGSI HELPER & FORMATTING ---

function bersihAngka(str) {
    if (!str) return 0;
    return parseFloat(str.replace(/\./g, '').replace(/[^0-9.-]+/g, '')) || 0;
}

function formatRupiah(angka) {
    let number_string = angka.replace(/[^,\d]/g, '').toString(),
        split         = number_string.split(','),
        sisa          = split[0].length % 3,
        rupiah        = split[0].substr(0, sisa),
        ribuan        = split[0].substr(sisa).match(/\d{3}/gi);

    if (ribuan) {
        let separator = sisa ? '.' : '';
        rupiah += separator + ribuan.join('.');
    }
    return rupiah;
}

function formatTanggalIndo(tgl) {
    if (!tgl || tgl === '') return '-';

    const bagian     = tgl.split('-');
    const tahun      = bagian[0];
    const bulanAngka = bagian[1];
    const tanggal    = bagian[2];

    const namaBulan = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                       'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

    return `${parseInt(tanggal)} ${namaBulan[parseInt(bulanAngka)]} ${tahun}`;
}


// --- 2. PREVIEW HITUNG OTOMATIS (mirror dari utils/kalkulasi.js) ---
//
// Rumus di bawah harus selalu sama dengan:
//   hitungDurasiDinas()  → Math.ceil((tglP - tglB) / 86400000) + 1
//   hitungDurasiHotel()  → Math.ceil((tglOut - tglIn) / 86400000)
//   hitungGrandTotal()   → (uangHarian × durasi × jmlPegawai) + transport + (hotel × malamInap)

function hitungOtomatis() {
    try {
        const rows         = document.querySelectorAll('.pegawai-row');
        const jumlahPegawai = rows.length;

        const uangHarian  = bersihAngka(document.querySelector('[name="uang_harian"]').value);
        const biayaTrans  = bersihAngka(document.querySelector('[name="biaya_transportasi"]').value);
        const tarifHotel  = bersihAngka(document.querySelector('[name="tarif_hotel"]').value);

        const tglB   = document.querySelector('[name="tgl_berangkat"]').value;
        const tglP   = document.querySelector('[name="tgl_pulang"]').value;
        const tglIn  = document.querySelector('[name="tgl_checkin"]').value;
        const tglOut = document.querySelector('[name="tgl_checkout"]').value;

        // Mirror: hitungDurasiDinas()
        let durasiDinas = 0;
        if (tglB && tglP) {
            const d1 = new Date(tglB);
            const d2 = new Date(tglP);
            if (d2 >= d1) durasiDinas = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
        }

        // Mirror: hitungDurasiHotel()
        let durasiHotel = 0;
        if (tglIn && tglOut) {
            const c1 = new Date(tglIn);
            const c2 = new Date(tglOut);
            if (c2 > c1) durasiHotel = Math.ceil((c2 - c1) / (1000 * 60 * 60 * 24));
        }

        // Mirror: hitungGrandTotal()
        const totalHarian = uangHarian * durasiDinas * jumlahPegawai;
        const totalHotel  = tarifHotel * durasiHotel;
        const grandTotal  = totalHarian + biayaTrans + totalHotel;

        document.getElementById('preview-total').innerText = 'Rp ' + grandTotal.toLocaleString('id-ID');
    } catch (err) {
        console.error('Hitung error:', err);
    }
}
