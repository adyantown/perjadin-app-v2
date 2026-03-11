// utils/kalkulasi.js
// =============================================================
// SINGLE SOURCE OF TRUTH untuk semua kalkulasi biaya perjadin.
//
// ⚠️  ATURAN PENTING:
//     Jika ada perubahan rumus kalkulasi (misal: kebijakan uang harian
//     berubah, atau cara hitung durasi direvisi), CUKUP UBAH FILE INI.
//     Jangan pernah tulis ulang logika hitung di tempat lain.
//
//     File ini di-require oleh:
//       - controllers/perjadinController.js  (kalkulasi sebelum simpan ke DB)
//
//     Rumus yang sama juga di-mirror secara manual di:
//       - public/js/utils.js > hitungOtomatis()  (hanya untuk preview UI)
// =============================================================

/**
 * Bersihkan string format rupiah menjadi angka murni.
 * Contoh: "1.500.000" → 1500000
 *
 * @param {string|number} val
 * @returns {number}
 */
function cleanMoney(val) {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    return parseFloat(val.toString().replace(/\./g, '')) || 0;
}

/**
 * Hitung durasi dinas dalam hari (inklusif kedua ujungnya).
 * Contoh: berangkat Senin, pulang Rabu → 3 hari
 *
 * @param {string} tglBerangkat - format YYYY-MM-DD
 * @param {string} tglPulang    - format YYYY-MM-DD
 * @returns {number} durasi dalam hari, minimum 0
 */
function hitungDurasiDinas(tglBerangkat, tglPulang) {
    if (!tglBerangkat || !tglPulang) return 0;

    const tglB = new Date(tglBerangkat);
    const tglP = new Date(tglPulang);

    if (isNaN(tglB) || isNaN(tglP) || tglP < tglB) return 0;

    return Math.ceil((tglP - tglB) / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Hitung durasi menginap di hotel dalam malam.
 * Contoh: check-in Senin, check-out Rabu → 2 malam
 *
 * @param {string} tglCheckin  - format YYYY-MM-DD
 * @param {string} tglCheckout - format YYYY-MM-DD
 * @returns {number} jumlah malam, minimum 0
 */
function hitungDurasiHotel(tglCheckin, tglCheckout) {
    if (!tglCheckin || !tglCheckout) return 0;

    const tglIn  = new Date(tglCheckin);
    const tglOut = new Date(tglCheckout);

    if (isNaN(tglIn) || isNaN(tglOut) || tglOut <= tglIn) return 0;

    return Math.ceil((tglOut - tglIn) / (1000 * 60 * 60 * 24));
}

/**
 * Hitung grand total biaya perjadin.
 *
 * Rumus:
 *   Total Harian   = uangHarian × durasiDinas × jumlahPegawai
 *   Total Hotel    = tarifHotel × durasiHotel
 *   Grand Total    = Total Harian + biayaTransportasi + Total Hotel
 *
 * @param {object} param
 * @param {number} param.uangHarian         - tarif uang harian per orang per hari
 * @param {number} param.biayaTransportasi  - biaya transportasi (flat, bukan per orang)
 * @param {number} param.tarifHotel         - tarif hotel per malam
 * @param {number} param.jumlahPegawai      - jumlah orang yang berangkat
 * @param {number} param.durasiDinas        - hasil hitungDurasiDinas()
 * @param {number} param.durasiHotel        - hasil hitungDurasiHotel()
 * @returns {number} grand total dalam rupiah
 */
function hitungGrandTotal({ uangHarian, biayaTransportasi, tarifHotel, jumlahPegawai, durasiDinas, durasiHotel }) {
    const totalHarian = uangHarian * durasiDinas * jumlahPegawai;
    const totalHotel  = tarifHotel * durasiHotel;
    return totalHarian + biayaTransportasi + totalHotel;
}

module.exports = {
    cleanMoney,
    hitungDurasiDinas,
    hitungDurasiHotel,
    hitungGrandTotal,
};
