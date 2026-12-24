// The literal copy of BRIEF.md. Do not import src/content here: the test must not agree with a wrong page.
import { expect } from '@playwright/test';
import { test } from './helpers';

const copy: Record<string, Record<string, string[]>> = {
  '/': {
    intro: ['AI that survives production.', 'Software and agentic AI, engineered to stay reliable after launch.'],
    fsm: ['FSM Engineering Advisory Labs', 'Engineering Advisory Labs'],
    agents: ['Agents that finish the job.', 'Agents that use tools, follow explicit rules and pass real exceptions to people. Retrieval grounded in your data. Documents checked against business rules.'],
    software: ['The software around them.', 'Python backends, web applications, integrations and data pipelines. An agent is only as good as the system it runs in.'],
    advisory: ['Decide before you build.', 'Consulting, solution design and strategy. We help you choose what is worth building, plan it, and run the work with your clients and teams.'],
    engineering: ['Built on engineering, not demos.', 'Evaluation: scenario tests before each release.', 'Observability: traces and cost for each call.', 'Security: guardrails, PII masking, prompt-injection defence.', 'Delivery: tested end to end.'],
    people: ['Two people. One accountable team.', 'Filip Mirski builds the AI. Sławomir Mirski leads the technical direction.', 'Meet the team'],
  },
  '/about': {
    about: ['The people behind FSM.', 'Agentic AI engineering and technical leadership in one team.'],
    filip: ['Filip Mirski', 'AI/ML Agentic Engineer', 'Designs and builds LLM agents, retrieval systems and the evaluation that keeps them honest. Selected professional experience follows.'],
    processes: ['Filip Mirski / Selected experience', '1 / 6', 'Agents for approvals and onboarding', 'Tool-using agents on an explicit state machine, with retries, policies and a full audit trail. Only real exceptions reach a person.', 'PydanticAI', 'LangGraph', 'FastAPI', 'PostgreSQL'],
    documents: ['2 / 6', 'Documents, read and verified', 'OCR and structured extraction turn scanned documents into validated data. Business rules flag what needs a review.', 'Azure AI Document Intelligence', 'Azure OpenAI', 'Pydantic'],
    search: ['3 / 6', 'Search and chat that cite sources', 'Hybrid retrieval with reranking over content that changes all the time. Each answer shows where it came from.', 'pgvector', 'Milvus', 'Rerankers', 'Next.js'],
    llmops: ['4 / 6', 'Prompt releases you can measure', 'Versioned prompts, tracing, cost limits and evaluation gates. Statistical tests replace impressions.', 'Logfire', 'Arize Phoenix', 'LangSmith', 'OpenTelemetry'],
    voice: ['5 / 6', 'An assistant you can talk to', 'A conversational agent with speech input, local speech-to-text, and guards on input and output.', 'Speech-to-text', 'LLM agents', 'Audio ML'],
    knowledge: ['6 / 6', 'Scattered texts, one place to ask', 'Pipelines collect and structure documents in inconsistent formats, then make them searchable by meaning.', 'BeautifulSoup', 'LLM pipelines', 'Vector stores', 'FastAPI'],
    slawomir: ['Sławomir Mirski', 'Technical Director, Design Engineer', 'Brings experience in running a business and working with clients. Leads consulting, solution design and strategy at FSM.'],
    next: ['Engineering and judgement, together.', 'See what we do'],
  },
};

for (const [path, scenes] of Object.entries(copy)) {
  test(`${path} has the copy of the brief`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('[data-scene]')).toHaveCount(Object.keys(scenes).length);
    for (const [id, texts] of Object.entries(scenes)) {
      const section = page.locator(`#${id}`);
      await expect(section.locator('h1, h2')).toHaveText(texts.find((t) => t.length && !/^\d|^Filip Mirski \//.test(t))!);
      for (const text of texts) await expect(section).toContainText(text);
      // the hidden heading contains this text too: check the visible line itself
      if (id === 'fsm') await expect(section.locator('.scene__text')).toHaveText('Engineering Advisory Labs');
    }
  });
}
