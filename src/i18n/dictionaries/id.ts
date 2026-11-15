import type { Dictionary, Rich } from './en';

const id: Dictionary = {
    meta: {
        siteName: 'Soultan Muhammad Albar',
        homeTitle: 'Soultan Muhammad Albar | Product & Software Engineer',
        homeDescription: (years: number) =>
            `Soultan Muhammad Albar — Product & Software Engineer dengan pengalaman ${years}+ tahun membangun produk untuk klien di Indonesia, Hong Kong, dan Korea Selatan. Next.js, React, React Native, Python, Golang, dan produk berbasis AI.`,
        ogLocale: 'id_ID',
        workTitle: 'Karya | Soultan Muhammad Albar',
        workDescription: 'Kumpulan proyek web dan mobile sejak 2020, untuk klien di Indonesia, Hong Kong, dan Korea Selatan.',
        writingTitle: 'Tulisan | Soultan Muhammad Albar',
        writingDescription: 'Catatan seputar membangun produk — TypeScript, React Native, dan infrastruktur membosankan yang menjaga produk tetap hidup.',
        contactTitle: 'Kontak | Soultan Muhammad Albar',
        contactDescription: 'Terbuka untuk pekerjaan engineering, kontrak maupun full-time. Hubungi lewat email, WhatsApp, atau kirim pesan.',
        projectTitle: (title: string) => `${title} | Karya | Soultan Muhammad Albar`,
        projectNotFound: 'Proyek tidak ditemukan',
        postTitle: (title: string) => `${title} | Tulisan | Soultan Muhammad Albar`,
        postNotFound: 'Tulisan tidak ditemukan',
    },
    nav: {
        index: 'Beranda',
        work: 'Karya',
        writing: 'Tulisan',
        contact: 'Kontak',
        role: 'Product & Software Engineer · sejak 2020',
        menu: 'Menu',
        switchTo: 'English',
    },
    hero: {
        location: 'Yogyakarta, Indonesia · Siap bekerja',
        lede: (years: number) =>
            `${years} tahun membangun produk web, mobile, dan AI untuk tim di Indonesia, Hong Kong, dan Korea Selatan.`,
        browse: 'Proyek →',
        talk: 'Kontak',
    },
    about: {
        title: 'Tentang',
        body: (years: number) =>
            `Software engineer dengan pengalaman ${years} tahun membangun produk untuk startup pra-Series B dan klien enterprise di Indonesia, Hong Kong, dan Korea Selatan. Merilis 20+ proyek web, mobile, dan backend dengan Go, Python, PHP, Next.js, React, React Native, Kotlin, Swift, dan Java. Mulai dari aplikasi e-commerce, e-learning, dan HRIS sampai produk AI seperti chat AI dengan streaming real-time, penyusunan dokumen hukum berbantuan AI, dan pipeline vision model yang memvalidasi data lokasi dengan citra satelit.`,
    },
    skills: {
        title: 'Keahlian',
    },
    experience: {
        title: 'Pengalaman',
    },
    loader: { label: 'Menyelam' },
    achievement: {
        title: 'Pencapaian',
        year: '2023',
        name: 'Hall of Fame Bug Bounty Vidio',
        body: 'Masuk daftar karena melaporkan celah keamanan.',
    },
    education: {
        title: 'Pendidikan',
        items: [
            { school: 'Arkademy', program: 'Bootcamp Fullstack JavaScript Developer', duration: 'Des 2019 — Jan 2020' },
            { school: 'SMA N 1 Depok', program: 'IPA', duration: 'Agu 2016 — Mei 2019' },
        ],
    },
    featured: {
        title: 'Proyek',
        seeAll: (total: number) => `Semua ${total} proyek →`,
    },
    work: {
        crumb: 'Karya',
        title: 'Proyek',
        lede: (count: number) =>
            `${count} proyek web dan mobile, untuk klien di Indonesia, Hong Kong, dan Korea Selatan.`,
    },
    project: {
        technologies: (n: number) => `${n} teknologi`,
        live: 'situs ↗',
        source: 'kode ↗',
        stack: 'Stack',
        year: 'Tahun',
        kind: 'Jenis',
        visit: 'Kunjungi situsnya →',
        viewSource: 'Lihat kode di GitHub ↗',
        overview: 'Ringkasan',
        features: 'Fitur utama',
        challenges: 'Tantangan & solusi',
        previous: '← sebelumnya',
        next: 'berikutnya →',
        kinds: {
            Mobile: 'Mobile',
            Web: 'Web',
        },
    },
    writing: {
        crumb: 'Tulisan',
        title: ['Catatan seputar ', 'membangun', ' produk.'] as Rich,
        lede: 'Esai sesekali tentang TypeScript, React Native, dan infrastruktur membosankan yang menjaga produk tetap hidup. Tulisan baru muncul kalau memang ada yang layak dibagikan.',
        minRead: (n: number) => `${n} menit baca`,
        read: 'Baca →',
        soon: '— segera',
        moreTitle: 'Catatan lain sedang ditulis.',
        moreBody: 'React Native CodePush di production · merancang template CI/CD · pelajaran dari migrasi MobX ke Recoil. Drafnya masih di editor.',
        by: 'oleh Soultan Muhammad Albar',
        end: '— selesai —',
        all: '← Semua tulisan',
    },
    contact: {
        crumb: 'Kontak',
        title: 'Kontak',
        lede: 'Terbuka untuk pekerjaan engineering, kontrak maupun full-time.',
        channels: 'Kontak langsung',
        availability: 'Ketersediaan',
        statusOn1: 'Product & software engineering',
        statusWarn: 'Pindah domisili untuk full-time (tergantung kasus)',
        name: 'nama',
        email: 'email',
        message: 'pesan',
        namePh: 'Budi Santoso',
        emailPh: 'budi@perusahaan.com',
        messagePh: 'Ceritakan proyeknya, timeline-nya, dan tim yang terlibat…',
        send: 'Kirim lewat WhatsApp →',
        sent: '✓ WhatsApp sudah terbuka dengan pesanmu.',
        fineBefore: 'Tombol di atas membuka WhatsApp dengan pesan yang sudah terisi. Lebih suka email? ',
        waTemplate: 'Halo Soultan!\nSaya {name} ({email}),\n{msg}',
    },
    footer: {
        tagBefore: 'Membangun produk web & mobile yang legit. Saat ini bekerja di ',
        elsewhere: 'Di tempat lain',
        direct: 'Langsung',
        location: 'Yogyakarta · Remote',
        rights: (year: number) => `© ${year} Soultan Muhammad Albar — Hak cipta dilindungi.`,
        version: 'v2.0 · Tampilan editorial',
    },
};

export default id;
