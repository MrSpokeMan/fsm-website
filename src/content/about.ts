import { siteName } from '../config';
import type { Page, Scene } from './types';

type Project = Pick<Scene, 'id' | 'nav' | 'formation' | 'heading' | 'text' | 'tags'>;

const projects: Project[] = [
  { id: 'processes', nav: 'Approvals and onboarding', formation: 'paths',
    heading: 'Agents for approvals and onboarding',
    text: 'Tool-using agents on an explicit state machine, with retries, policies and a full audit trail. Only real exceptions reach a person.',
    tags: ['PydanticAI', 'LangGraph', 'FastAPI', 'PostgreSQL'] },
  { id: 'documents', nav: 'Documents', formation: 'grid',
    heading: 'Documents, read and verified',
    text: 'OCR and structured extraction turn scanned documents into validated data. Business rules flag what needs a review.',
    tags: ['Azure AI Document Intelligence', 'Azure OpenAI', 'Pydantic'] },
  { id: 'search', nav: 'Search and chat', formation: 'stream',
    heading: 'Search and chat that cite sources',
    text: 'Hybrid retrieval with reranking over content that changes all the time. Each answer shows where it came from.',
    tags: ['pgvector', 'Milvus', 'Rerankers', 'Next.js'] },
  { id: 'llmops', nav: 'Prompt releases', formation: 'stack',
    heading: 'Prompt releases you can measure',
    text: 'Versioned prompts, tracing, cost limits and evaluation gates. Statistical tests replace impressions.',
    tags: ['Logfire', 'Arize Phoenix', 'LangSmith', 'OpenTelemetry'] },
  { id: 'voice', nav: 'Voice assistant', formation: 'wave',
    heading: 'An assistant you can talk to',
    text: 'A conversational agent with speech input, local speech-to-text, and guards on input and output.',
    tags: ['Speech-to-text', 'LLM agents', 'Audio ML'] },
  { id: 'knowledge', nav: 'Knowledge', formation: 'ring',
    heading: 'Scattered texts, one place to ask',
    text: 'Pipelines collect and structure documents in inconsistent formats, then make them searchable by meaning.',
    tags: ['BeautifulSoup', 'LLM pipelines', 'Vector stores', 'FastAPI'] },
];

export const about: Page = {
  title: `About | ${siteName}`,
  description: 'Agentic AI engineering and technical leadership in one team.',
  scenes: [
    { id: 'about', nav: 'About', formation: 'mark', layout: 'hero',
      heading: 'The people behind FSM.',
      text: 'Agentic AI engineering and technical leadership in one team.' },
    { id: 'filip', nav: 'Filip Mirski', formation: 'graph', layout: 'left',
      heading: 'Filip Mirski', role: 'AI/ML Agentic Engineer',
      text: 'Designs and builds LLM agents, retrieval systems and the evaluation that keeps them honest. Selected professional experience follows.' },
    ...projects.map((project, i): Scene => ({
      ...project,
      layout: i % 2 ? 'left' : 'right',
      label: 'Filip Mirski / Selected experience',
      counter: `${i + 1} / ${projects.length}`,
    })),
    { id: 'slawomir', nav: 'Sławomir Mirski', formation: 'stack', layout: 'right',
      heading: 'Sławomir Mirski', role: 'Technical Director, Design Engineer',
      text: 'Brings experience in running a business and working with clients. Leads consulting, solution design and strategy at FSM.' },
    { id: 'next', nav: 'Next', formation: 'mark', layout: 'center',
      heading: 'Engineering and judgement, together.',
      link: { label: 'See what we do', href: '/#agents' },
      contact: { button: 'Start a conversation' } },
  ],
};
