// controllers/perjadinController.js
const db = require('../config/db');
const logController = require('./logController');
const { cleanMoney, hitungDurasiDinas, hitungDurasiHotel, hitungGrandTotal } = require('../utils/kalkulasi');

// ---------------------------------------------------------------
// Semua kalkulasi biaya (durasi, grand total) di-handle oleh
// utils/kalkulasi.js — jangan tulis ulang rumusnya di sini.
// ---------------------------------------------------------------

const syncPegawaiPivot = (perjadinId, namaArray) => {
    if (!namaArray || namaArray.length === 0) return;

    namaArray.forEach((nama) => {
        const cleanNama = nama.trim();
        if (!cleanNama) return;

        db.query(
            `SELECT id FROM master_pegawai WHERE nama_pegawai LIKE ? LIMIT 1`,
            [`%${cleanNama}%`],
            (err, rows) => {
                if (err || rows.length === 0) return;
                db.query(
                    `INSERT INTO perjadin_pegawai (perjadin_id, pegawai_id) VALUES (?, ?)`,
                    [perjadinId, rows[0].id]
                );
            }
        );
    });
};

exports.save = (req, res) => {
    const d = req.body;
    const editId = d.id_edit;

    const rawNama = d['nama_pegawai[]'] || d.nama_pegawai || [];
    const rawGol  = d['golongan[]']    || d.golongan      || [];
    const rawJab  = d['jabatan[]']     || d.jabatan       || [];

    try {
        // 1. NORMALISASI ARRAY DATA PEGAWAI
        const namaArray = Array.isArray(rawNama) ? rawNama : rawNama ? [rawNama] : [];
        const golArray  = Array.isArray(rawGol)  ? rawGol  : [rawGol].filter(Boolean);
        const jabArray  = Array.isArray(rawJab)  ? rawJab  : [rawJab].filter(Boolean);

        let namaPegawaiAll = namaArray.map((n) => n.trim()).filter(Boolean).join('||| ');
        if (!namaPegawaiAll) namaPegawaiAll = 'Tidak ada nama';

        const golonganAll   = golArray.map((g) => g.trim()).filter(Boolean).join('||| ');
        const jabatanAll    = jabArray.map((j) => j.trim()).filter(Boolean).join('||| ');
        const jumlahPegawai = namaArray.filter((n) => n.trim() !== '').length || 1;

        // 2. BERSIHKAN NOMINAL UANG
        const uangHarianClean = cleanMoney(d.uang_harian);
        const biayaTransClean = cleanMoney(d.biaya_transportasi);
        const tarifHotelClean = cleanMoney(d.tarif_hotel);

        // 3. HITUNG DURASI (via utils/kalkulasi.js)
        const durasiDinas = hitungDurasiDinas(d.tgl_berangkat, d.tgl_pulang);
        const durasiHotel = hitungDurasiHotel(d.tgl_checkin, d.tgl_checkout);

        // 4. HITUNG GRAND TOTAL (via utils/kalkulasi.js)
        const grandTotal = hitungGrandTotal({
            uangHarian:        uangHarianClean,
            biayaTransportasi: biayaTransClean,
            tarifHotel:        tarifHotelClean,
            jumlahPegawai,
            durasiDinas,
            durasiHotel,
        });

        // 5. TANGGAL KOSONG → NULL di MySQL
        const fixCheckin  = d.tgl_checkin  || null;
        const fixCheckout = d.tgl_checkout || null;

        // 6. SUSUN PARAMETER QUERY (urutan sesuai kolom DB)
        const params = [
            d.no_surat_tugas,     // 1
            d.tgl_surat_tugas,    // 2
            namaPegawaiAll,       // 3
            golonganAll,          // 4
            jabatanAll,           // 5
            jumlahPegawai,        // 6
            d.tujuan,             // 7
            d.maksud_dinas,       // 8
            d.tgl_berangkat,      // 9
            d.tgl_pulang,         // 10
            uangHarianClean,      // 11
            d.jenis_transportasi, // 12
            biayaTransClean,      // 13
            d.nama_hotel,         // 14
            tarifHotelClean,      // 15
            fixCheckin,           // 16
            fixCheckout,          // 17
            grandTotal,           // 18
        ];

        // 7. EKSEKUSI SQL
        if (editId && editId !== '') {
            // MODE UPDATE
            const sqlUpdate = `UPDATE perjadin SET 
                no_surat_tugas=?, tgl_surat_tugas=?, nama_pegawai=?, golongan=?, jabatan=?, 
                jumlah_sppd=?, tujuan=?, maksud_dinas=?, tgl_berangkat=?, tgl_pulang=?, 
                uang_harian=?, jenis_transportasi=?, biaya_transportasi=?, nama_hotel=?, 
                tarif_hotel=?, tgl_checkin=?, tgl_checkout=?, total_biaya=? 
                WHERE id=?`;

            db.query(sqlUpdate, [...params, editId], (err) => {
                if (err) {
                    console.error('SQL Update Error:', err);
                    return res.status(500).json({ success: false, message: err.message });
                }

                db.query('DELETE FROM perjadin_pegawai WHERE perjadin_id = ?', [editId], () => {
                    syncPegawaiPivot(editId, namaArray);
                });

                try { logController.catatLog(req, 'Edit Perjadin', `Mengubah data rekap biaya Surat Tugas: ${d.no_surat_tugas}`); } catch (e) {}

                res.json({ success: true, message: 'Data Berhasil Diupdate!' });
            });

        } else {
            // MODE INSERT
            const sqlInsert = `INSERT INTO perjadin (
                no_surat_tugas, tgl_surat_tugas, nama_pegawai, golongan, jabatan, 
                jumlah_sppd, tujuan, maksud_dinas, tgl_berangkat, tgl_pulang, 
                uang_harian, jenis_transportasi, biaya_transportasi, nama_hotel, 
                tarif_hotel, tgl_checkin, tgl_checkout, total_biaya
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;

            db.query(sqlInsert, params, (err, result) => {
                if (err) {
                    console.error('SQL Insert Error:', err);
                    return res.status(500).json({ success: false, message: err.message });
                }

                try { logController.catatLog(req, 'Tambah Data Perjadin', `Berhasil Menambah Data Perjadin`); } catch (e) {}

                syncPegawaiPivot(result.insertId, namaArray);
                res.json({ success: true, message: 'Data Berhasil Disimpan!' });
            });
        }

    } catch (error) {
        console.error('SERVER CRASH ERROR:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getAll = (req, res) => {
    db.query('SELECT * FROM perjadin ORDER BY id DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    db.query('SELECT * FROM perjadin WHERE id = ?', [req.params.id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows[0]);
    });
};

exports.delete = (req, res) => {
    db.query('DELETE FROM perjadin WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        try { logController.catatLog(req, 'Hapus Perjadin', `Menghapus data rekap biaya dengan ID: ${req.params.id}`); } catch (e) {}
        res.json({ success: true, message: 'Data Berhasil Dihapus!' });
    });
};

exports.getAnalitikPegawai = (req, res) => {
    const sql = `
        SELECT p.* FROM perjadin p
        JOIN perjadin_pegawai pp ON p.id = pp.perjadin_id
        WHERE pp.pegawai_id = ?
        ORDER BY p.tgl_berangkat ASC
    `;
    db.query(sql, [req.params.id], (err, rows) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        res.json({ success: true, data: rows });
    });
};
