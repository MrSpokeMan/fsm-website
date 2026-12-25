import { expect, test } from 'vitest';
import { about } from './about';
import { home } from './home';
import type { Page } from './types';
import { typeset } from './typeset';

const structure = ({ scenes }: Page) =>
  scenes.map((s) => [s.id, s.formation, s.layout, s.tone, s.hiddenHeading, s.counter, s.list?.length, s.tags?.length, !!s.link]);

test.each([['home', home], ['about', about]] as const)('%s has the same scenes in both languages', (_, page) => {
  expect(structure(page('pl'))).toEqual(structure(page('en')));
});

test('a one-letter word is tied to the next word', () => {
  expect(typeset(['z którym', 'I w domu, a potem', 'raz i dwa'])).toEqual(['z\u00a0którym', 'I\u00a0w\u00a0domu, a\u00a0potem', 'raz i\u00a0dwa']);
});

test.each([['home', home], ['about', about]] as const)('%s: no Polish text can end a line with one letter', (_, page) => {
  expect(JSON.stringify(page('pl'))).not.toMatch(/(?<=["\s])[aiouwz] /i);
});
