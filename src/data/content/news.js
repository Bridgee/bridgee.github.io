export const selectedNews = [
  {
    date: '2027-01-14',
    title: 'Human-Centered AI for Connected and Automated Vehicles',
    description: 'I’ll speak in LMU’s Global Seminar Series online from 7–8 p.m. Pacific time for students and faculty at LMU partner universities.',
    href: 'https://www.lmu.edu/global/cse-speaker-series/',
    linkText: 'LMU seminar details',
  },
  {
    date: '2026-12-17',
    title: 'LMU Newsroom features my research on intelligent transportation',
    description: 'I spoke with LMU Newsroom about how drivers and pedestrians make decisions and what that means for the design of automated vehicles.',
    href: 'https://newsroom.lmu.edu/campusnews/bridge-zhao-intelligent-transportation-systems/',
    linkText: 'Read the feature',
  },
  {
    date: '2026-12-11',
    title: 'CE-CERT research seminar at UC Riverside',
    description: 'I spoke at UC Riverside about how models of human behavior can guide the design of connected and automated vehicles.',
    href: 'https://events.ucr.edu/event/research-seminar-dr-zhouqiao-zhao',
    linkText: 'UC Riverside seminar details',
  },
  {
    date: '2026-11-16',
    title: 'Los Angeles Loyolan interview on Waymo’s expansion',
    description: 'I spoke with the Loyolan about Waymo’s expansion and the future of autonomous ride services.',
    href: 'https://www.laloyolan.com/videos/waymo-s-expansion-highlights-the-future-of-autonomous-ride-services/video_5cd26951-5ce9-49da-9d1e-67c5f55e9cf6.html',
    linkText: 'Watch the report',
  },
  {
    date: '2026-11-02',
    title: 'Presentation at the INFORMS Annual Meeting',
    description: 'I presented work on using language feedback to train reinforcement learning models for logistics routing under constraints.',
    href: 'https://submissions.mirasmart.com/InformsAnnual2026/Itinerary/default.aspx',
    linkText: 'INFORMS program',
  },
  {
    date: '2026-10-26',
    title: 'IEEE Distinguished Lecture at Cal State Long Beach',
    description: 'I spoke about how human-centered AI can connect people, vehicles, and transportation systems.',
    href: 'https://events.vtools.ieee.org/m/588544',
    linkText: 'IEEE event details',
  },
  {
    date: '2026-10-20',
    title: 'Driver experience study presented at HFES ASPIRE 2026',
    description: 'The study used a large language model to analyze driver interviews and compare experiences across three partial automation systems.',
    href: 'https://hfesam2026.conference-program.com/presentation/?id=LECT443&sess=sess199',
    linkText: 'Conference program',
  },
];

const newsDateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

export function formatNewsDate(date) {
  return newsDateFormat.format(new Date(date));
}
