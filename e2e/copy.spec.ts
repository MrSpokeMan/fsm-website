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
    people: ['Two people. One accountable team.', 'Filip Mirski builds the AI. Sławomir Mirski leads the technical direction.', 'Meet the team', 'Tell us what is slow, manual or untrustworthy today.', 'Start a conversation'],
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
    next: ['Engineering and judgement, together.', 'See what we do', 'Start a conversation'],
  },
  '/pl/': {
    intro: ['AI, które sprawdza się na produkcji.', 'Oprogramowanie i systemy agentowe AI, które działają niezawodnie także po wdrożeniu.'],
    fsm: ['FSM Engineering Advisory Labs', 'Engineering Advisory Labs'],
    agents: ['Agenci, którzy kończą zadanie.', 'Agenci korzystają z narzędzi, trzymają się jasnych reguł i przekazują ludziom prawdziwe wyjątki. Szukają odpowiedzi w Twoich danych. Sprawdzają dokumenty pod kątem reguł biznesowych.'],
    software: ['Oprogramowanie wokół nich.', 'Backendy w Pythonie, aplikacje webowe, integracje i potoki danych. Agent jest tak dobry jak system, w którym działa.'],
    advisory: ['Najpierw decyzja, potem budowa.', 'Doradztwo, projektowanie rozwiązań i strategia. Pomagamy wybrać to, co warto zbudować, zaplanować prace i poprowadzić je z Twoimi klientami i zespołami.'],
    engineering: ['Podstawą jest inżynieria, nie demo.', 'Ewaluacja: testy scenariuszowe przed każdym wydaniem.', 'Obserwowalność: ślady i koszt każdego wywołania.', 'Bezpieczeństwo: guardrails, maskowanie danych osobowych, ochrona przed prompt injection.', 'Wdrożenie: system przetestowany od początku do końca.'],
    people: ['Dwie osoby. Jeden odpowiedzialny zespół.', 'Filip Mirski buduje AI. Sławomir Mirski prowadzi stronę techniczną.', 'Poznaj zespół', 'Napisz, co dziś działa wolno, wymaga ręcznej pracy albo nie budzi zaufania.', 'Porozmawiajmy'],
  },
  '/pl/about': {
    about: ['Ludzie, którzy tworzą FSM.', 'Inżynieria agentowego AI i kierownictwo techniczne w jednym zespole.'],
    filip: ['Filip Mirski', 'AI/ML Agentic Engineer', 'Projektuje i buduje agentów LLM, systemy wyszukiwania oraz ewaluację, która pilnuje ich rzetelności. Dalej: wybrane doświadczenie zawodowe.'],
    processes: ['Filip Mirski / Wybrane doświadczenie', '1 / 6', 'Agenci do akceptacji i onboardingu', 'Agenci z narzędziami działają na jawnej maszynie stanów, z ponowieniami, politykami i pełnym śladem audytowym. Do człowieka trafiają tylko prawdziwe wyjątki.', 'PydanticAI', 'LangGraph', 'FastAPI', 'PostgreSQL'],
    documents: ['2 / 6', 'Dokumenty odczytane i sprawdzone', 'OCR i ekstrakcja strukturalna zamieniają skany w zweryfikowane dane. Reguły biznesowe wskazują, co wymaga sprawdzenia.', 'Azure AI Document Intelligence', 'Azure OpenAI', 'Pydantic'],
    search: ['3 / 6', 'Wyszukiwanie i czat, które podają źródła', 'Wyszukiwanie hybrydowe z rerankingiem w treściach, które stale się zmieniają. Każda odpowiedź pokazuje, skąd pochodzi.', 'pgvector', 'Milvus', 'Rerankery', 'Next.js'],
    llmops: ['4 / 6', 'Zmiany promptów, które można zmierzyć', 'Wersjonowane prompty, śledzenie wywołań, limity kosztów i bramki ewaluacyjne. Testy statystyczne zamiast wrażeń.', 'Logfire', 'Arize Phoenix', 'LangSmith', 'OpenTelemetry'],
    voice: ['5 / 6', 'Asystent, z którym można porozmawiać', 'Agent konwersacyjny z obsługą mowy, lokalną transkrypcją oraz zabezpieczeniami wejścia i wyjścia.', 'Rozpoznawanie mowy', 'Agenci LLM', 'Audio ML'],
    knowledge: ['6 / 6', 'Rozproszone teksty, jedno miejsce na pytania', 'Potoki zbierają i porządkują dokumenty w niespójnych formatach, a potem pozwalają przeszukiwać je według znaczenia.', 'BeautifulSoup', 'Potoki LLM', 'Bazy wektorowe', 'FastAPI'],
    slawomir: ['Sławomir Mirski', 'Dyrektor techniczny, konstruktor', 'Wnosi doświadczenie w prowadzeniu firmy i pracy z klientami. W FSM prowadzi doradztwo, projektowanie rozwiązań i strategię.'],
    next: ['Inżynieria i rozsądek, razem.', 'Zobacz, co robimy', 'Porozmawiajmy'],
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
    const contact = page.getByRole('link', { name: path.startsWith('/pl/') ? 'Porozmawiajmy' : 'Start a conversation', includeHidden: true });
    await expect(contact).toHaveCount(1);
    await expect(contact).toHaveAttribute('href', 'mailto:contacts@fsmeng.eu');
  });
}

for (const [path, labels] of [
  ['/pl/', ['Wstęp', 'FSM', 'Agenci', 'Oprogramowanie', 'Doradztwo', 'Inżynieria', 'Zespół']],
  ['/pl/about', ['O nas', 'Filip Mirski', 'Akceptacje i onboarding', 'Dokumenty', 'Wyszukiwanie i czat', 'Zmiany promptów',
    'Asystent głosowy', 'Wiedza', 'Sławomir Mirski', 'Dalej']],
] as const) {
  test(`${path} has the scene names of the brief`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('[data-scene-nav] a')).toHaveText([...labels]);
  });
}
