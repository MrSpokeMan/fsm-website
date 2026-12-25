import { siteName } from '../config';
import { typeset } from './typeset';

export type Lang = 'en' | 'pl';

export const paths: Record<Lang, { home: string; about: string }> = {
  en: { home: '/', about: '/about' },
  pl: { home: '/pl/', about: '/pl/about' },
};

const en = {
  home: 'Home',
  about: 'About',
  skip: 'Skip to content',
  main: 'Main',
  scenes: 'Scenes',
  brand: `${siteName}, home`,
  theme: 'Dark theme',
  language: 'Language',
};

const pl = typeset<typeof en>({
  home: 'Strona główna',
  about: 'O nas',
  skip: 'Przejdź do treści',
  main: 'Główna',
  scenes: 'Sceny',
  brand: `${siteName}, strona główna`,
  theme: 'Ciemny motyw',
  language: 'Język',
});

export const ui = { en, pl };
