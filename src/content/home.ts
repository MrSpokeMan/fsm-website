import { siteName } from '../config';
import type { Page } from './types';

export const home: Page = {
  title: siteName,
  description: 'Software and agentic AI, engineered to stay reliable after launch.',
  scenes: [
    { id: 'intro', nav: 'Intro', formation: 'scatter', layout: 'hero',
      heading: 'AI that survives production.',
      text: 'Software and agentic AI, engineered to stay reliable after launch.' },
    { id: 'fsm', nav: 'FSM', formation: 'mark', layout: 'center',
      heading: siteName, hiddenHeading: true,
      text: 'Engineering Advisory Labs' },
    { id: 'agents', nav: 'Agents', formation: 'graph', layout: 'left',
      heading: 'Agents that finish the job.',
      text: 'Agents that use tools, follow explicit rules and pass real exceptions to people. Retrieval grounded in your data. Documents checked against business rules.' },
    { id: 'software', nav: 'Software', formation: 'stack', layout: 'right',
      heading: 'The software around them.',
      text: 'Python backends, web applications, integrations and data pipelines. An agent is only as good as the system it runs in.' },
    { id: 'advisory', nav: 'Advisory', formation: 'paths', layout: 'left',
      heading: 'Decide before you build.',
      text: 'Consulting, solution design and strategy. We help you choose what is worth building, plan it, and run the work with your clients and teams.' },
    { id: 'engineering', nav: 'Engineering', formation: 'grid', layout: 'right', tone: 'dark',
      heading: 'Built on engineering, not demos.',
      list: [
        { term: 'Evaluation', detail: 'scenario tests before each release.' },
        { term: 'Observability', detail: 'traces and cost for each call.' },
        { term: 'Security', detail: 'guardrails, PII masking, prompt-injection defence.' },
        { term: 'Delivery', detail: 'tested end to end.' },
      ] },
    { id: 'people', nav: 'Team', formation: 'ring', layout: 'left',
      heading: 'Two people. One accountable team.',
      text: 'Filip Mirski builds the AI. Sławomir Mirski leads the technical direction.',
      link: { label: 'Meet the team', href: '/about' },
      contact: { prompt: 'Tell us what is slow, manual or untrustworthy today.', button: 'Start a conversation' } },
  ],
};
