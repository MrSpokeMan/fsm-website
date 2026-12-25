import { siteName } from '../config';
import type { Page } from './types';
import { paths, type Lang } from './ui';
import { typeset } from './typeset';

const en = {
  intro: { nav: 'Intro',
    heading: 'AI that survives production.',
    text: 'Software and agentic AI, engineered to stay reliable after launch.' },
  fsm: { nav: 'FSM', heading: siteName, text: 'Engineering Advisory Labs' },
  agents: { nav: 'Agents',
    heading: 'Agents that finish the job.',
    text: 'Agents that use tools, follow explicit rules and pass real exceptions to people. Retrieval grounded in your data. Documents checked against business rules.' },
  software: { nav: 'Software',
    heading: 'The software around them.',
    text: 'Python backends, web applications, integrations and data pipelines. An agent is only as good as the system it runs in.' },
  advisory: { nav: 'Advisory',
    heading: 'Decide before you build.',
    text: 'Consulting, solution design and strategy. We help you choose what is worth building, plan it, and run the work with your clients and teams.' },
  engineering: { nav: 'Engineering',
    heading: 'Built on engineering, not demos.',
    list: [
      { term: 'Evaluation', detail: 'scenario tests before each release.' },
      { term: 'Observability', detail: 'traces and cost for each call.' },
      { term: 'Security', detail: 'guardrails, PII masking, prompt-injection defence.' },
      { term: 'Delivery', detail: 'tested end to end.' },
    ] },
  people: { nav: 'Team',
    heading: 'Two people. One accountable team.',
    text: 'Filip Mirski builds the AI. Sławomir Mirski leads the technical direction.' },
  meet: 'Meet the team',
  contact: { prompt: 'Tell us what is slow, manual or untrustworthy today.', button: 'Start a conversation' },
};

const pl = typeset<typeof en>({
  intro: { nav: 'Wstęp',
    heading: 'AI, które sprawdza się na produkcji.',
    text: 'Oprogramowanie i systemy agentowe AI, które działają niezawodnie także po wdrożeniu.' },
  fsm: { nav: 'FSM', heading: siteName, text: 'Engineering Advisory Labs' },
  agents: { nav: 'Agenci',
    heading: 'Agenci, którzy kończą zadanie.',
    text: 'Agenci korzystają z narzędzi, trzymają się jasnych reguł i przekazują ludziom prawdziwe wyjątki. Szukają odpowiedzi w Twoich danych. Sprawdzają dokumenty pod kątem reguł biznesowych.' },
  software: { nav: 'Oprogramowanie',
    heading: 'Oprogramowanie wokół nich.',
    text: 'Backendy w Pythonie, aplikacje webowe, integracje i potoki danych. Agent jest tak dobry jak system, w którym działa.' },
  advisory: { nav: 'Doradztwo',
    heading: 'Najpierw decyzja, potem budowa.',
    text: 'Doradztwo, projektowanie rozwiązań i strategia. Pomagamy wybrać to, co warto zbudować, zaplanować prace i poprowadzić je z Twoimi klientami i zespołami.' },
  engineering: { nav: 'Inżynieria',
    heading: 'Podstawą jest inżynieria, nie demo.',
    list: [
      { term: 'Ewaluacja', detail: 'testy scenariuszowe przed każdym wydaniem.' },
      { term: 'Obserwowalność', detail: 'ślady i koszt każdego wywołania.' },
      { term: 'Bezpieczeństwo', detail: 'guardrails, maskowanie danych osobowych, ochrona przed prompt injection.' },
      { term: 'Wdrożenie', detail: 'system przetestowany od początku do końca.' },
    ] },
  people: { nav: 'Zespół',
    heading: 'Dwie osoby. Jeden odpowiedzialny zespół.',
    text: 'Filip Mirski buduje AI. Sławomir Mirski prowadzi stronę techniczną.' },
  meet: 'Poznaj zespół',
  contact: { prompt: 'Napisz, co dziś działa wolno, wymaga ręcznej pracy albo nie budzi zaufania.', button: 'Porozmawiajmy' },
});

const copy = { en, pl };

export function home(lang: Lang): Page {
  const t = copy[lang];
  return {
    lang,
    key: 'home',
    title: siteName,
    description: t.intro.text,
    scenes: [
      { id: 'intro', formation: 'scatter', layout: 'hero', ...t.intro },
      { id: 'fsm', formation: 'mark', layout: 'center', hiddenHeading: true, ...t.fsm },
      { id: 'agents', formation: 'graph', layout: 'left', ...t.agents },
      { id: 'software', formation: 'stack', layout: 'right', ...t.software },
      { id: 'advisory', formation: 'paths', layout: 'left', ...t.advisory },
      { id: 'engineering', formation: 'grid', layout: 'right', tone: 'invert', ...t.engineering },
      { id: 'people', formation: 'ring', layout: 'left', ...t.people,
        link: { label: t.meet, href: paths[lang].about }, contact: t.contact },
    ],
  };
}
