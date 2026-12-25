import type { Formation } from '../lib/particles';
import type { Lang } from './ui';

export interface Scene {
  id: string;
  formation: Formation;
  heading: string;
  text?: string;
  /** Short name for the scene nav link. */
  nav: string;
  /** Wide screens: side the text takes. `hero` and `center` sit low, under the formation. */
  layout: 'hero' | 'center' | 'left' | 'right';
  /** The other theme's palette. */
  tone?: 'invert';
  hiddenHeading?: boolean;
  label?: string;
  counter?: string;
  role?: string;
  list?: { term: string; detail: string }[];
  tags?: string[];
  link?: { label: string; href: string };
  /** Rendered only when `contactHref` is set. */
  contact?: { prompt?: string; button: string };
}

export interface Page {
  lang: Lang;
  key: 'home' | 'about';
  title: string;
  description: string;
  scenes: Scene[];
}
