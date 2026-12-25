/** Said in more than one place. Every item is confirmed in Brain.md. */
export const NAME = 'Gaurav Raj Gurjar';
export const EMAIL = 'gauravrajgurjar38@gmail.com';
export const GITHUB = 'https://github.com/GauravRaj997';
export const LINKEDIN = 'https://www.linkedin.com/in/gauravraj-gurjar/';
/** Four links, like the monogram's four plates. `to` is the section of the homepage that lights the link while it is being read. */
export const NAV = [
  { label: 'Layers', href: '/#layers', to: 'layers' },
  { label: 'Work', href: '/#work', to: 'work' },
  { label: 'About', href: '/about', to: 'about' },
  { label: 'Contact', href: '/contact', to: 'contact' },
] as const;

/** For search engines. Confirmed facts only. */
export const PERSON = {
  '@context': 'https://schema.org', '@type': 'Person', name: NAME, jobTitle: 'Software engineer', email: `mailto:${EMAIL}`, sameAs: [GITHUB, LINKEDIN],
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Indira Gandhi National Open University' },
} as const;
