import { siteName } from '../config';
import type { Page, Scene } from './types';
import { paths, type Lang } from './ui';
import { typeset } from './typeset';

const en = {
  title: 'About',
  about: { nav: 'About',
    heading: 'The people behind FSM.',
    text: 'Agentic AI engineering and technical leadership in one team.' },
  filip: { nav: 'Filip Mirski', heading: 'Filip Mirski', role: 'AI/ML Agentic Engineer',
    text: 'Designs and builds LLM agents, retrieval systems and the evaluation that keeps them honest. Selected professional experience follows.' },
  label: 'Filip Mirski / Selected experience',
  processes: { nav: 'Approvals and onboarding',
    heading: 'Agents for approvals and onboarding',
    text: 'Tool-using agents on an explicit state machine, with retries, policies and a full audit trail. Only real exceptions reach a person.',
    tags: ['PydanticAI', 'LangGraph', 'FastAPI', 'PostgreSQL'] },
  documents: { nav: 'Documents',
    heading: 'Documents, read and verified',
    text: 'OCR and structured extraction turn scanned documents into validated data. Business rules flag what needs a review.',
    tags: ['Azure AI Document Intelligence', 'Azure OpenAI', 'Pydantic'] },
  search: { nav: 'Search and chat',
    heading: 'Search and chat that cite sources',
    text: 'Hybrid retrieval with reranking over content that changes all the time. Each answer shows where it came from.',
    tags: ['pgvector', 'Milvus', 'Rerankers', 'Next.js'] },
  llmops: { nav: 'Prompt releases',
    heading: 'Prompt releases you can measure',
    text: 'Versioned prompts, tracing, cost limits and evaluation gates. Statistical tests replace impressions.',
    tags: ['Logfire', 'Arize Phoenix', 'LangSmith', 'OpenTelemetry'] },
  voice: { nav: 'Voice assistant',
    heading: 'An assistant you can talk to',
    text: 'A conversational agent with speech input, local speech-to-text, and guards on input and output.',
    tags: ['Speech-to-text', 'LLM agents', 'Audio ML'] },
  knowledge: { nav: 'Knowledge',
    heading: 'Scattered texts, one place to ask',
    text: 'Pipelines collect and structure documents in inconsistent formats, then make them searchable by meaning.',
    tags: ['BeautifulSoup', 'LLM pipelines', 'Vector stores', 'FastAPI'] },
  slawomir: { nav: 'Sławomir Mirski', heading: 'Sławomir Mirski', role: 'Technical Director, Design Engineer',
    text: 'Brings experience in running a business and working with clients. Leads consulting, solution design and strategy at FSM.' },
  next: { nav: 'Next', heading: 'Engineering and judgement, together.' },
  see: 'See what we do',
  contact: { button: 'Start a conversation' },
};

const pl = typeset<typeof en>({
  title: 'O nas',
  about: { nav: 'O nas',
    heading: 'Ludzie, którzy tworzą FSM.',
    text: 'Inżynieria agentowego AI i kierownictwo techniczne w jednym zespole.' },
  filip: { nav: 'Filip Mirski', heading: 'Filip Mirski', role: 'AI/ML Agentic Engineer',
    text: 'Projektuje i buduje agentów LLM, systemy wyszukiwania oraz ewaluację, która pilnuje ich rzetelności. Dalej: wybrane doświadczenie zawodowe.' },
  label: 'Filip Mirski / Wybrane doświadczenie',
  processes: { nav: 'Akceptacje i onboarding',
    heading: 'Agenci do akceptacji i onboardingu',
    text: 'Agenci z narzędziami działają na jawnej maszynie stanów, z ponowieniami, politykami i pełnym śladem audytowym. Do człowieka trafiają tylko prawdziwe wyjątki.',
    tags: en.processes.tags },
  documents: { nav: 'Dokumenty',
    heading: 'Dokumenty odczytane i sprawdzone',
    text: 'OCR i ekstrakcja strukturalna zamieniają skany w zweryfikowane dane. Reguły biznesowe wskazują, co wymaga sprawdzenia.',
    tags: en.documents.tags },
  search: { nav: 'Wyszukiwanie i czat',
    heading: 'Wyszukiwanie i czat, które podają źródła',
    text: 'Wyszukiwanie hybrydowe z rerankingiem w treściach, które stale się zmieniają. Każda odpowiedź pokazuje, skąd pochodzi.',
    tags: ['pgvector', 'Milvus', 'Rerankery', 'Next.js'] },
  llmops: { nav: 'Zmiany promptów',
    heading: 'Zmiany promptów, które można zmierzyć',
    text: 'Wersjonowane prompty, śledzenie wywołań, limity kosztów i bramki ewaluacyjne. Testy statystyczne zamiast wrażeń.',
    tags: en.llmops.tags },
  voice: { nav: 'Asystent głosowy',
    heading: 'Asystent, z którym można porozmawiać',
    text: 'Agent konwersacyjny z obsługą mowy, lokalną transkrypcją oraz zabezpieczeniami wejścia i wyjścia.',
    tags: ['Rozpoznawanie mowy', 'Agenci LLM', 'Audio ML'] },
  knowledge: { nav: 'Wiedza',
    heading: 'Rozproszone teksty, jedno miejsce na pytania',
    text: 'Potoki zbierają i porządkują dokumenty w niespójnych formatach, a potem pozwalają przeszukiwać je według znaczenia.',
    tags: ['BeautifulSoup', 'Potoki LLM', 'Bazy wektorowe', 'FastAPI'] },
  slawomir: { nav: 'Sławomir Mirski', heading: 'Sławomir Mirski', role: 'Dyrektor techniczny, konstruktor',
    text: 'Wnosi doświadczenie w prowadzeniu firmy i pracy z klientami. W FSM prowadzi doradztwo, projektowanie rozwiązań i strategię.' },
  next: { nav: 'Dalej', heading: 'Inżynieria i rozsądek, razem.' },
  see: 'Zobacz, co robimy',
  contact: { button: 'Porozmawiajmy' },
});

const copy = { en, pl };

const projects = [
  ['processes', 'paths'],
  ['documents', 'grid'],
  ['search', 'stream'],
  ['llmops', 'stack'],
  ['voice', 'wave'],
  ['knowledge', 'ring'],
] as const;

export function about(lang: Lang): Page {
  const t = copy[lang];
  return {
    lang,
    key: 'about',
    title: `${t.title} | ${siteName}`,
    description: t.about.text,
    scenes: [
      { id: 'about', formation: 'mark', layout: 'hero', ...t.about },
      { id: 'filip', formation: 'graph', layout: 'left', ...t.filip },
      ...projects.map(([id, formation], i): Scene => ({
        id,
        formation,
        layout: i % 2 ? 'left' : 'right',
        label: t.label,
        counter: `${i + 1} / ${projects.length}`,
        ...t[id],
      })),
      { id: 'slawomir', formation: 'stack', layout: 'right', ...t.slawomir },
      { id: 'next', formation: 'mark', layout: 'center', ...t.next,
        link: { label: t.see, href: `${paths[lang].home}#agents` }, contact: t.contact },
    ],
  };
}
