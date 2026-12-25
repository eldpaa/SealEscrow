# **Spesifikasi Proyek SealEscrow BNB Privacy Hackathon (Track Zama)**

Dokumen panduan teknis, arsitektur, dan eksekusi komprehensif untuk implementasi SealEscrow pada BNB Privacy Hackathon.

# **Bagian 1: Ringkasan Hackathon & Syarat Track Zama**

## **Parameter Acara**

* **Nama Event:** BNB Privacy Hackathon (diselenggarakan oleh BNB Chain di HackQuest)  
* **Pilihan Track:** Zama — Confidential Onchain Finance (BNB Smart Chain Testnet)  
* **Total Hadiah Track:** 10.000 cUSDT untuk alokasi hingga 5 pemenang  
  * *Usulan Distribusi Hadiah:* Juara 1: 3.500 cUSDT; Juara 2: 2.500 cUSDT; Juara 3: 2.000 cUSDT; Juara 4: 1.000 cUSDT; Juara 5: 1.000 cUSDT (dapat disesuaikan oleh dewan juri Zama berdasarkan kualitas akhir submisi).  
* **Batas Waktu Submisi:** 15 Januari 2027 pukul 23:59 UTC (setara dengan 16 Januari 2027 pukul 06:59 WIB).

## **Syarat Wajib Submisi (HackQuest & Zama)**

1. **Repositori Kode Proyek Publik:** Menyediakan kode sumber lengkap mencakup smart contract, antarmuka web (frontend), serta dokumentasi proyek (README) yang terstruktur dan mudah direproduksi.  
2. **Deployment BNB Smart Chain Testnet & Web Demo:** Smart contract aktif ter-deploy di BSC Testnet yang berfungsi normal dan terhubung dengan demo aplikasi web publik (live web demo).  
3. **Publikasi Media Sosial:** Postingan atau thread di platform X (atau artikel mendalam) yang memperkenalkan produk, latar belakang masalah, dan arsitektur privasi yang dibangun.  
4. **Video Pitch & Demo End-to-End:** Video berdurasi maksimal 3 menit yang memperagakan implementasi teknis dan alur fungsional secara menyeluruh tanpa jeda rekayasa.

## **Kriteria Penilaian Evaluasi Juri Zama**

* **Use Case:** Relevansi pembuktian inovasi bisnis yang terwujud ketika data finansial sensitif terlindungi secara on-chain.  
* **Confidentiality Design:** Kejelasan penjelasan arsitektural terkait klasifikasi data terenkripsi dan pembagian hak kontrol dekripsi pihak-pihak terkait.  
* **Functionality:** Keandalan operasional aplikasi desentralisasi secara utuh (end-to-end) di jaringan BNB Smart Chain Testnet.  
* **User Experience:** Kemudahan antarmuka dalam menyajikan status state terenkripsi sehingga mudah dipahami dan digunakan oleh pengguna awam kriptografi.  
* **Mainnet Readiness:** Standar kebersihan kode, cakupan unit testing, kelengkapan dokumentasi, dan kejelasan roadmap transisi ke fase produksi.

# **Bagian 2: Spesifikasi Eksekusi Final (7 Poin Inti)**

## **1\. Nama Proyek**

**SealEscrow** (Confidential B2B Milestone Escrow on BNB Chain).

## **2\. Problem**

Tim bisnis, agensi, dan kontraktor lintas negara (cross-border) enggan mengadopsi pembayaran stablecoin on-chain karena nominal tagihan dan nilai total kontrak terpampang terbuka di explorer blockchain publik. Kondisi ini memungkinkan kompetitor membedah struktur biaya dan strategi operasional. Selain itu, proses penguncian dana bertahap serta rekonsiliasi audit finansial saat ini masih berjalan secara manual, lambat, dan rentan terhadap human error.

## **3\. Solusi**

Aplikasi escrow pembayaran vendor tanpa ketergantungan model kecerdasan buatan (Zero AI Call) yang memanfaatkan smart contract Zama Fully Homomorphic Encryption (FHE) di atas BNB Smart Chain Testnet. SealEscrow mengamankan nominal tagihan serta dana terkunci melalui standar token rahasia ERC-7984, mencairkan pembayaran otomatis saat tahapan milestone selesai disetujui, dan menyediakan otorisasi baca terbatas (read-only) kepada auditor tanpa memberikan kewenangan pemindahan likuiditas.

## **4\. Kenapa Harus On-Chain & Alur Kerja FHE**

* **Urgensi Arsitektur On-Chain:**  
  * Penguncian dan pencairan aset wajib tereksekusi tanpa perantara (trustless escrow) melalui kontrak terprogram.  
  * Menjamin asal-usul transaksi (provenance) dan audit trail yang permanen, mutlak, serta anti-manipulasi.  
  * Komputasi FHE memungkinkan evaluasi langsung terhadap nominal terenkripsi di dalam smart contract tanpa perlu mengekspos angka terbuka, didukung aturan kontrol akses baca (ACL) yang dapat diverifikasi dan dicabut sewaktu-waktu.  
* **Alur Kerja Pemrosesan FHE:**  
  * Klien mengenkripsi nominal tagihan di sisi peramban (client-side encryption via browser).  
  * Payload terenkripsi dikirim dan diproses di smart contract escrow dalam wujud ciphertext tanpa membuka nominal asli ke publik.  
  * Nilai nominal hanya dapat didekripsi oleh entitas pemegang hak akses sah (klien pemilik deal, vendor yang berhak menerima pembayaran, atau auditor terdaftar dalam ACL).

## **5\. Detail Tech Stack**

* **Smart Contract:** Solidity versi 0.8.27 ke atas, pustaka @fhevm/solidity (untuk tipe data rahasia euint64 dan externalEuint64), serta @openzeppelin/confidential-contracts (implementasi standar token rahasia ERC-7984 dan modul Access Control List bawaan).  
* **Tooling & Testing Kontrak:** Hardhat (memanfaatkan template resmi Zama FHEVM Hardhat) atau Foundry menggunakan pustaka @fhevm/forge untuk alur kompilasi, pengujian unit lokal, dan skrip deployment.  
* **Jaringan & Aset Uji:** BNB Smart Chain Testnet (Chain ID 97\) dengan memanfaatkan kontrak resmi Zama cUSDCMock (transfer rahasia) dan USDCMock (uji wrapping/unwrapping) melalui penyedia RPC publik gratis BSC Testnet.  
* **AI Layer:** Zero AI (0 panggilan API, 0 biaya inferensi/langganan model). Bantuan akselerasi coding lokal dialokasikan lewat Zama Skills gratis untuk coding agent.  
* **Frontend & Web3:** React 18, TypeScript, Vite 5, Tailwind CSS v3, pustaka komponen UI shadcn/ui, TanStack Query, viem, dan wagmi.  
* **SDK Enkripsi Klien:** @zama-fhe/sdk dan @zama-fhe/react-sdk untuk menangani proses enkripsi input transaksi di browser dan permohonan dekripsi terotorisasi.  
  * *Catatan Kritis:* Penggunaan @zama-fhe/relayer-sdk dilarang karena paket tersebut telah resmi dihentikan dukungannya (deprecated) sejak 6 November 2026\.  
* **Runtime & Deployment:** Runtime Bun atau Node.js untuk lingkungan lokal, repositori publik GitHub, dan infrastruktur hosting paket gratis Vercel untuk live web demo.  
* **Backend & Indexer:** Arsitektur tanpa backend (0 server backend). Status kontrak dibaca langsung dari state node via viem untuk memangkas latensi pengembangan serta menghindari batas kuota gratis layanan pihak ketiga seperti Goldsky.

## **6\. Cakupan MVP (1–2 Minggu)**

| Komponen | Spesifikasi & Batasan Implementasi |
| :---- | :---- |
| **Smart Contract** | Berpusat pada SealEscrow.sol dengan fungsi utama:• createAndFundDeal: Mengunci dana cUSDCMock dan mencatat data deal dengan nominal euint64.• releaseDeal: Mencairkan dana terenkripsi ke alamat vendor setelah pekerjaan disetujui.• cancelDeal: Membatalkan deal belum dicairkan dan mengembalikan dana ke saldo klien.• grantAuditorAccess & revokeAuditorAccess: Manajemen hak baca auditor melalui ACL per-deal. |
| **Lapisan AI** | 0 AI Call (seluruh alur eksekusi murni di client browser dan smart contract). |
| **Antarmuka Web** | Single-Page Application (SPA) responsif yang memuat 3 Tab Peran dan 1 Panel Bukti:• **Tab Client:** Fasilitas wrap cUSDCMock, form pembuatan deal terenkripsi, tombol release/cancel, dan kontrol ACL auditor.• **Tab Vendor:** Tampilan daftar pekerjaan masuk beserta tombol dekripsi nominal terotorisasi.• **Tab Auditor:** Input deal ID, tombol dekripsi audit aktif, dan notifikasi status jika akses dicabut.• **Panel Bukti Explorer:** Tautan langsung transaksi ke BscScan Testnet pembuktian data ciphertext. |
| **Fitur yang Dipotong (Cut)** | Ditiadakan: autentikasi email, manajemen profil pengguna, ekspansi multi-chain, penerbitan token kustom, multi-milestone bertingkat (dibatasi 1 deal untuk 1 pencairan), mekanisme arbitrase sengketa, dan server backend terpusat. |

## **7\. Metrik Keberhasilan Proyek**

* **Keterbukaan Nominal di Explorer:** Berkurang dari 100% terbaca publik (pada token ERC-20 konvensional) menjadi 0% keterbacaan data nilai nominal di BscScan Testnet (hanya mengekspos handle euint64).  
* **Waktu Rekonsiliasi Audit:** Dipangkas dari proses manual berhari-hari (rekapitulasi spreadsheet/PDF terpisah) menjadi kurang dari 2 menit langsung melalui antarmuka web berizin ACL on-chain.  
* **Keamanan Pencabutan Akses Auditor:** Mengubah kebocoran data statis permanen (file rekap konvensional) menjadi akses dinamis yang dapat ditarik seketika lewat 1 transaksi on-chain.  
* **Kepatuhan Teknis Submisi:** 1 alur end-to-end lengkap (penguncian dana rahasia, verifikasi explorer, settlement ke vendor, dekripsi auditor, dan pencabutan ACL) berjalan stabil tanpa kegagalan di BSC Testnet pada video demo di bawah 3 menit dengan total biaya infrastruktur \$0.

# **Bagian 3: Analisis Masalah, Validasi Cepat & Posisi Pasar**

## **Detail Masalah Manual & Bisnis**

* **Fragmentasi Alur Transaksi:** Diskusi harga dilakukan melalui kanal terisolasi, sementara eksekusi escrow manual membebani tim finance dengan pembuatan rekapitulasi data privat untuk auditor agar tarif vendor tidak terpapar di ledger publik.  
* **Kebocoran Struktur Biaya ke Pesaing:** Ledger transparan membeberkan margin keuntungan, daya tampung modal, dan valuasi vendor ke publik, menghancurkan keunggulan kompetitif perusahaan.  
* **Erosi Posisi Tawar Kontraktor:** Alamat dompet vendor berubah menjadi riwayat portofolio finansial terbuka, menyulitkan negosiasi harga dinamis dengan klien baru.  
* **Beban Settlement Konvensional:** Alternatif perbankan konvensional memotong margin bisnis dengan rata-rata biaya transfer internasional mencapai 6% di samping lambatnya verifikasi kliring.  
* **Dilema Privasi vs Kepatuhan:** Organisasi membutuhkan auditabilitas finansial untuk investor dan pelaporan pajak tanpa harus membuka kontrol eksekusi transfer dana kepada pihak ketiga.

## **Ringkasan Validasi Cepat Proyek**

* **AI Solvable:** Tidak menggunakan AI. Pemilihan 100% Web3 murni memastikan nol pengeluaran operasional API sekaligus menjaga relevansi nilai tinggi pada Track Zama.  
* **Target Pengguna Riil:** Tervalidasi untuk lebih dari 3 profil pengguna nyata: agensi Web3 terdesentralisasi, kontraktor profesional lintas negara, dan entitas korporat pengadopsi stablecoin.  
* **Viabilitas Finansial & Catatan Regulasi:** Pasar B2B terbiasa membayar komisi escrow demi kepastian settlement. Fokus operasional diposisikan secara ketat pada segmen B2B lintas negara (cross-border) guna mematuhi payung hukum Indonesia (UU Mata Uang No. 7 Tahun 2011 dan UU P2SK) yang melarang kripto sebagai alat pembayaran domestik.  
* **Kelayakan Implementasi MVP:** Sangat realistis diselesaikan dalam kurun 1–2 minggu oleh pengembang tunggal (solo dev) berkat pembatasan skenario transaksi ke 1 siklus deal tanpa sengketa.

## **Posisi Pasar & Diferensiasi Kompetitif**

Lanskap Track Zama di BSC Testnet didominasi oleh solusi penggajian massal (seperti Confidential Payroll, Veil, VeilLedger, SealedPayroll, Veilora, VeilPay, dan SlipSeal). SealEscrow mengambil posisi diferensiasi unik pada sektor B2B milestone escrow berbasis conditional release yang dilengkapi tata kelola izin audit (granular ACL) per transaksi tunggal.

# **Bagian 4: Mitigasi Teknis, Threat Model & Rencana Cadangan**

## **Penanganan Jebakan Silent Failure ERC-7984**

* **Karakteristik Protokol:** Pada arsitektur token rahasia @openzeppelin/confidential-contracts, transfer dana yang melebihi batas saldo tidak memicu eksekusi revert guna mencegah kebocoran informasi saldo aktual melalui status transaksi. Sebagai gantinya, sistem mentransfer nominal terenkripsi bernilai 0\.  
* **Dampak Risiko:** Tanpa penanganan khusus, kontrak escrow berpotensi menandai kesepakatan telah terdanai (funded) secara sah meskipun saldo riil yang terkunci bernilai 0\.  
* **Solusi Wajib:**  
  1. Wajib memanfaatkan nilai kembalian (transferred handle) dari pemanggilan confidentialTransferFrom untuk memastikan saldo aktual masuk.  
  2. Mengimplementasikan pola pemanggilan confidentialTransferAndCall yang didukung penuh oleh SDK Zama guna mengonfirmasi penerimaan aset sebelum status deal diperbarui.

## **Threat Model & Batasan Privasi**

| Kategori Data | Klasifikasi | Keterangan & Batas Privasi |
| :---- | :---- | :---- |
| **Nominal Tagihan / Kontrak** | Rahasia (Encrypted) | Terenkripsi penuh sebagai euint64. Tidak dapat dibaca via RPC publik atau BscScan. |
| **Saldo Terkunci Escrow** | Rahasia (Encrypted) | Nominal saldo kontrak terkunci dalam format ciphertext token rahasia cUSDCMock. |
| **Hak Akses Dekripsi** | Terbatas (Authorized) | Hanya dapat didekripsi oleh Klien, Vendor penerima, dan Auditor aktif via ACL berizin. |
| **Metadata Transaksi** | Terbuka (Public) | Alamat pengirim, alamat kontrak/vendor, dan timestamp tetap publik demi kepatuhan AML. |

Dokumentasi proyek wajib secara transparan menyatakan bahwa SealEscrow berfokus melindungi kerahasiaan valuasi transaksi, margin, dan data finansial komersial, bukan menyamarkan graf relasi alamat blockchain (transaction graph).

## **Strategi Efisiensi Anggaran (\$0 Budget)**

Seluruh fase riset, deployment, dan pengujian end-to-end beroperasi dengan anggaran nol melalui:

* Faucet gas resmi BNB Smart Chain Testnet untuk seluruh kebutuhan eksekusi transaksi.  
* Penggunaan public RPC endpoint gratis jaringan BSC Testnet.  
* Hosting frontend memanfaatkan paket hobi gratis (free-tier) Vercel tanpa database eksternal.

## **Rencana Cadangan Eksekusi (Fallback Strategy)**

Apabila integrasi penuh token rahasia cUSDCMock menemui hambatan arsitektur pada minggu pertama, eksekusi dipartisi menjadi dua tahapan independen:

1. **Fase 1 (Isolasi Logika Inti):** Implementasikan dan uji tuntas penyimpanan nilai terenkripsi euint64 bersama logika pemberian/pencabutan hak akses baca auditor (ACL) pada mock data lokal.  
2. **Fase 2 (Penyambungan Likuiditas):** Integrasikan modul transfer token rahasia cUSDCMock ke dalam alur settlement setelah logika kontrol akses FHE terverifikasi bebas bug.

