/**
 * A heading with one word set in the serif italic: [before, emphasised, after].
 * Kept as data so each language can put the emphasis on its own word.
 */
export type Rich = readonly [string, string, string];

const en = {
    meta: {
        siteName: 'Soultan Muhammad Albar',
        homeTitle: 'Soultan Muhammad Albar | Product & Software Engineer',
        homeDescription: (years: number) =>
            `Soultan Muhammad Albar — Product & Software Engineer with ${years}+ years of product development across Indonesia, Hong Kong, and South Korea. Next.js, React, React Native, Python, Golang, and AI-powered products.`,
        ogLocale: 'en_US',
        workTitle: 'Work | Soultan Muhammad Albar',
        workDescription: 'Selected and less-selected work, 2020 — now. Web and mobile projects across Indonesia, Hong Kong, and South Korea.',
        writingTitle: 'Writing | Soultan Muhammad Albar',
        writingDescription: 'Notes on building things — TypeScript, React Native, and the boring infrastructure that keeps shipped products alive.',
        contactTitle: 'Contact | Soultan Muhammad Albar',
        contactDescription: 'Open to engineering work, contract or full-time. Email, WhatsApp, or send a message.',
        projectTitle: (title: string) => `${title} | Work | Soultan Muhammad Albar`,
        projectNotFound: 'Project Not Found',
        postTitle: (title: string) => `${title} | Writing | Soultan Muhammad Albar`,
        postNotFound: 'Post Not Found',
    },
    nav: {
        index: 'Index',
        work: 'Work',
        writing: 'Writing',
        contact: 'Contact',
        role: 'Product & Software Engineer · est. 2020',
        menu: 'Menu',
        switchTo: 'Bahasa Indonesia',
    },
    hero: {
        location: 'Yogyakarta, Indonesia · Open to work',
        lede: (years: number) =>
            `${years} years building web, mobile and AI products for teams in Indonesia, Hong Kong and South Korea.`,
        browse: 'Projects →',
        talk: 'Contact',
    },
    about: {
        title: 'About',
        body: (years: number) =>
            `Software engineer with ${years} years of experience building products for pre-Series B startups and enterprise clients in Indonesia, Hong Kong, and South Korea. Shipped 20+ projects across web, mobile, and backend with Go, Python, PHP, Next.js, React, React Native, Kotlin, Swift, and Java. From e-commerce, e-learning, and HRIS apps to AI products such as real-time AI chat streaming, AI-assisted legal document drafting, and a vision-model pipeline that validates location data against satellite imagery.`,
    },
    skills: {
        title: 'My Skills',
    },
    experience: {
        title: 'Experience',
    },
    loader: { label: 'Diving in' },
    achievement: {
        title: 'Achievement',
        year: '2023',
        name: 'Vidio Bug Bounty Hall of Fame',
        body: 'Listed for reporting a security vulnerability.',
    },
    education: {
        title: 'Education',
        items: [
            { school: 'Arkademy', program: 'Fullstack JavaScript Developer Bootcamp', duration: 'Dec 2019 — Jan 2020' },
            { school: 'SMA N 1 Depok', program: 'Natural Science', duration: 'Aug 2016 — May 2019' },
        ],
    },
    featured: {
        title: 'Projects',
        seeAll: (total: number) => `All ${total} projects →`,
    },
    work: {
        crumb: 'Work',
        title: 'Projects',
        lede: (count: number) =>
            `${count} projects across web and mobile, for clients in Indonesia, Hong Kong, and South Korea.`,
    },
    project: {
        technologies: (n: number) => `${n} technologies`,
        live: 'live ↗',
        source: 'source ↗',
        stack: 'Stack',
        year: 'Year',
        kind: 'Kind',
        visit: 'Visit live site →',
        viewSource: 'View source on GitHub ↗',
        overview: 'Overview',
        features: 'Key features',
        challenges: 'Challenges & solutions',
        previous: '← previous',
        next: 'next →',
        kinds: {
            Mobile: 'Mobile',
            Web: 'Web',
        } as Record<string, string>,
    },
    writing: {
        crumb: 'Writing',
        title: ['Notes on ', 'building', ' things.'] as Rich,
        lede: "Occasional essays on TypeScript, React Native, and the boring infrastructure that keeps shipped products alive. New posts arrive when there's something actually worth saying.",
        minRead: (n: number) => `${n} min read`,
        read: 'Read →',
        soon: '— soon',
        moreTitle: 'More notes in progress.',
        moreBody: 'React Native CodePush in production · designing CI/CD templates · what I learned from migrating Mobx to Recoil. Drafts in the editor.',
        by: 'by Soultan Muhammad Albar',
        end: '— end —',
        all: '← All writing',
    },
    contact: {
        crumb: 'Contact',
        title: 'Contact',
        lede: 'Open to engineering work, contract or full-time.',
        channels: 'Direct channels',
        availability: 'Availability',
        statusOn1: 'Product & software engineering',
        statusWarn: 'Full-time relocation (case-by-case)',
        name: 'name',
        email: 'email',
        message: 'message',
        namePh: 'Jane Doe',
        emailPh: 'jane@company.com',
        messagePh: "Tell me about the project, timeline, and team you're working with…",
        send: 'Send via WhatsApp →',
        sent: '✓ WhatsApp opened with your message.',
        fineBefore: 'Submitting opens a WhatsApp tab with the message pre-filled. Prefer email? ',
        /** Filled in the browser; {name}, {email} and {msg} are replaced. */
        waTemplate: "Hi Soultan!\nI'm {name} ({email}),\n{msg}",
    },
    footer: {
        tagBefore: 'Building durable web & mobile products. Currently working at ',
        elsewhere: 'Elsewhere',
        direct: 'Direct',
        location: 'Yogyakarta · Remote',
        rights: (year: number) => `© ${year} Soultan Muhammad Albar — All rights reserved.`,
        version: 'v2.0 · Editorial revamp',
    },
};

export type Dictionary = typeof en;
export default en;
