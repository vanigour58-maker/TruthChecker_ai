import type { ClaimStatus, DemoPreset, SearchSource } from "../types/verification.ts";

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "jwst-ok",
    title: "James Webb Space Telescope (All Verified)",
    badge: "OK • 100% Verified",
    badgeTone: "ok",
    description: "Accurate response where every date, mirror spec, and agency detail passes live verification.",
    mode: "question",
    input: "What are the key facts about the James Webb Space Telescope (JWST)?",
  },
  {
    id: "tech-errors",
    title: "Programming Languages History (Deliberate Errors)",
    badge: "Flagged • Red Underline Demo",
    badgeTone: "error",
    description: "Contains realistic AI hallucinations on release years and creators so red underlines & corrections show immediately.",
    mode: "question",
    input: "Give me key historical facts about Python, TypeScript, and Node.js.",
  },
  {
    id: "paste-verify-mixed",
    title: "Verify Existing AI Answer (Mixed Results)",
    badge: "Mixed • Verified + Flagged + Ambiguous",
    badgeTone: "mixed",
    description: "Pre-pasted AI answer with verified landmarks, a contradicted Statue of Liberty claim, and an unverified 2027 Mars schedule.",
    mode: "answer",
    input:
      "The Eiffel Tower in Paris was completed in 1889 for the World's Fair and stands 330 meters tall including antennas. It was designed by Gustave Eiffel's engineering company. Meanwhile, the Statue of Liberty in New York was gifted by Spain and dedicated in 1895. Mars rover Perseverance landed in Jezero Crater in February 2021. Future NASA crewed Mars landings are currently scheduled for late 2027.",
  },
];

interface DemoAnswerTemplate {
  answer: string;
}

export const DEMO_STEP1_ANSWERS: Record<string, DemoAnswerTemplate> = {
  "jwst-ok": {
    answer:
      "The James Webb Space Telescope (JWST) launched on December 25, 2021 aboard an Ariane 5 rocket from Kourou, French Guiana. It operates in a halo orbit around the Sun-Earth L2 Lagrange point roughly 1.5 million kilometers from Earth. JWST features a 6.5-meter gold-coated beryllium primary mirror composed of 18 hexagonal segments. The observatory was developed through an international collaboration led by NASA with the European Space Agency (ESA) and the Canadian Space Agency (CSA).",
  },
  "tech-errors": {
    answer:
      "Python was created by Guido van Rossum and first released in 1991. Python 3.0 was released in 2015 and remained fully backwards-compatible with Python 2 codebases. TypeScript was developed by Google and first released in 2016 as a typed superset of JavaScript. Node.js was originally created by Ryan Dahl in 2009 on top of Chrome's V8 JavaScript engine.",
  },
};

export interface CuratedFactCheck {
  patterns: RegExp[];
  status: ClaimStatus;
  reason: string;
  correction?: string;
  confidence: number;
  sources: SearchSource[];
}

export const CURATED_FACT_CHECKS: CuratedFactCheck[] = [
  // JWST claims
  {
    patterns: [/james webb space telescope/i, /december 25,\s*2021/i, /ariane 5/i],
    status: "verified",
    reason: "Confirmed: NASA, ESA, and Arianespace records verify JWST launched on December 25, 2021 on an Ariane 5 ECA rocket from Europe's Spaceport in Kourou, French Guiana.",
    confidence: 98,
    sources: [
      {
        title: "James Webb Space Telescope — NASA Science",
        url: "https://science.nasa.gov/mission/webb/",
        domain: "science.nasa.gov",
        snippet: "The James Webb Space Telescope launched on Dec. 25, 2021, on an Ariane 5 rocket from Europe's Spaceport in French Guiana.",
      },
      {
        title: "James Webb Space Telescope — Wikipedia",
        url: "https://en.wikipedia.org/wiki/James_Webb_Space_Telescope",
        domain: "en.wikipedia.org",
        snippet: "JWST was launched on 25 December 2021 on an Ariane 5 rocket from Kourou, French Guiana, and arrived at the Sun-Earth L2 Lagrange point in January 2022.",
      },
    ],
  },
  {
    patterns: [/sun-earth l2/i, /1\.5 million kilometers/i],
    status: "verified",
    reason: "Confirmed: JWST orbits the Sun-Earth L2 Lagrange point at approximately 1.5 million kilometers (about 1 million miles) from Earth.",
    confidence: 97,
    sources: [
      {
        title: "Webb Orbit — NASA Webb Space Telescope",
        url: "https://webb.nasa.gov/content/about/orbit.html",
        domain: "webb.nasa.gov",
        snippet: "Webb orbits the Sun at the second Lagrange point (L2), roughly 1.5 million kilometers (1 million miles) away from the Earth.",
      },
    ],
  },
  {
    patterns: [/6\.5-meter/i, /18 hexagonal segments/i],
    status: "verified",
    reason: "Confirmed: JWST's primary mirror measures 6.5 meters in diameter and consists of 18 gold-coated beryllium hexagonal mirror segments.",
    confidence: 99,
    sources: [
      {
        title: "Webb's Mirrors — NASA",
        url: "https://webb.nasa.gov/content/observatory/ote/mirrors/index.html",
        domain: "webb.nasa.gov",
        snippet: "Webb's primary mirror is 6.5 meters (21.3 feet) across and is made of 18 hexagonal gold-coated beryllium segments.",
      },
    ],
  },
  {
    patterns: [/nasa/i, /european space agency/i, /canadian space agency/i],
    status: "verified",
    reason: "Confirmed: JWST is an international partnership between NASA, the European Space Agency (ESA), and the Canadian Space Agency (CSA).",
    confidence: 98,
    sources: [
      {
        title: "ESA — James Webb Space Telescope Overview",
        url: "https://www.esa.int/Science_Exploration/Space_Science/Webb",
        domain: "esa.int",
        snippet: "The James Webb Space Telescope is an international partnership between NASA, ESA and the Canadian Space Agency (CSA).",
      },
    ],
  },

  // Tech errors demo claims
  {
    patterns: [/guido van rossum/i, /1991/i],
    status: "verified",
    reason: "Confirmed: Guido van Rossum began designing Python in the late 1980s and first released Python 0.9.0 in February 1991.",
    confidence: 98,
    sources: [
      {
        title: "History of Python — Python Software Foundation Docs",
        url: "https://docs.python.org/3/license.html",
        domain: "docs.python.org",
        snippet: "Python was created by Guido van Rossum and first released in 1991.",
      },
    ],
  },
  {
    patterns: [/python 3\.0/i, /2015/i, /backwards-compatible/i],
    status: "incorrect",
    reason: "Contradicts historical release records on two counts: Python 3.0 was released on December 3, 2008 (not 2015), and it was explicitly a backwards-incompatible major revision of the language.",
    correction: "Python 3.0 was released on December 3, 2008, and intentionally broke backwards compatibility with Python 2.",
    confidence: 99,
    sources: [
      {
        title: "Python 3.0 Release — Python.org",
        url: "https://www.python.org/download/releases/3.0/",
        domain: "python.org",
        snippet: "Python 3.0 (also called Python 3000) was released on December 3, 2008. It is the first ever intentionally backwards-incompatible Python release.",
      },
      {
        title: "Python (programming language) — Wikipedia",
        url: "https://en.wikipedia.org/wiki/Python_(programming_language)",
        domain: "en.wikipedia.org",
        snippet: "Python 3.0, released in 2008, was a major revision not completely backward-compatible with earlier versions.",
      },
    ],
  },
  {
    patterns: [/typescript/i, /google/i, /2016/i],
    status: "incorrect",
    reason: "Contradicts official TypeScript history: TypeScript was developed and maintained by Microsoft (led by Anders Hejlsberg), not Google, and was first publicly released in October 2012 (not 2016).",
    correction: "TypeScript was developed by Microsoft and first publicly released on October 1, 2012.",
    confidence: 99,
    sources: [
      {
        title: "TypeScript — Official Documentation & History",
        url: "https://www.typescriptlang.org/",
        domain: "typescriptlang.org",
        snippet: "TypeScript is a strongly typed programming language developed and maintained by Microsoft.",
      },
      {
        title: "TypeScript — Wikipedia",
        url: "https://en.wikipedia.org/wiki/TypeScript",
        domain: "en.wikipedia.org",
        snippet: "TypeScript is a free and open-source high-level programming language developed by Microsoft. It was first made public in October 2012 (version 0.8).",
      },
    ],
  },
  {
    patterns: [/node\.js/i, /ryan dahl/i, /2009/i],
    status: "verified",
    reason: "Confirmed: Ryan Dahl created Node.js in 2009 using Google Chrome's V8 JavaScript runtime engine.",
    confidence: 98,
    sources: [
      {
        title: "About Node.js — Official Site",
        url: "https://nodejs.org/en/about",
        domain: "nodejs.org",
        snippet: "Node.js was originally written by Ryan Dahl in 2009, built on Chrome's V8 JavaScript engine.",
      },
    ],
  },

  // Mixed pasted answer demo claims
  {
    patterns: [/eiffel tower/i, /1889/i, /330 meters/i],
    status: "verified",
    reason: "Confirmed: The Eiffel Tower was completed in 1889 for the Exposition Universelle (World's Fair) and stands 330 meters tall including its broadcast antennas.",
    confidence: 97,
    sources: [
      {
        title: "The Eiffel Tower at a glance — Official Site",
        url: "https://www.toureiffel.paris/en/the-monument/key-figures",
        domain: "toureiffel.paris",
        snippet: "Completed in 1889 for the World's Fair in Paris, the Eiffel Tower currently reaches 330 meters in height including antennas.",
      },
    ],
  },
  {
    patterns: [/gustave eiffel/i],
    status: "verified",
    reason: "Confirmed: Gustave Eiffel's engineering company (Compagnie des Établissements Eiffel) designed and built the tower.",
    confidence: 97,
    sources: [
      {
        title: "Eiffel Tower — Wikipedia",
        url: "https://en.wikipedia.org/wiki/Eiffel_Tower",
        domain: "en.wikipedia.org",
        snippet: "Constructed from 1887 to 1889, it is named after engineer Gustave Eiffel, whose company designed and built the tower.",
      },
    ],
  },
  {
    patterns: [/statue of liberty/i, /spain/i, /1895/i],
    status: "incorrect",
    reason: "Contradicts historical records: The Statue of Liberty was a gift from the people of France (designed by Frédéric Auguste Bartholdi), not Spain, and was dedicated on October 28, 1886 (not 1895).",
    correction: "The Statue of Liberty was gifted by France and dedicated on October 28, 1886.",
    confidence: 99,
    sources: [
      {
        title: "Statue of Liberty National Monument — National Park Service",
        url: "https://www.nps.gov/stli/learn/historyculture/index.htm",
        domain: "nps.gov",
        snippet: "The Statue of Liberty Enlightening the World was a gift of friendship from the people of France to the United States and was dedicated on October 28, 1886.",
      },
    ],
  },
  {
    patterns: [/perseverance/i, /jezero crater/i, /february 2021/i],
    status: "verified",
    reason: "Confirmed: NASA's Mars Perseverance rover successfully landed in Jezero Crater on February 18, 2021.",
    confidence: 99,
    sources: [
      {
        title: "Mars 2020 Perseverance Rover — NASA",
        url: "https://science.nasa.gov/mission/mars-2020-perseverance/",
        domain: "science.nasa.gov",
        snippet: "Perseverance landed in Mars' Jezero Crater on Feb. 18, 2021, to seek signs of ancient life and collect samples.",
      },
    ],
  },
  {
    patterns: [/crewed mars landings/i, /late 2027/i],
    status: "unverified",
    reason: "Ambiguous / unconfirmed: Live search results show NASA's Moon-to-Mars architecture targets crewed Artemis lunar missions in the mid-to-late 2020s, with human Mars missions targeted for the 2030s or later—no confirmed late-2027 crewed NASA Mars landing is verified.",
    confidence: 45,
    sources: [
      {
        title: "NASA Humans to Mars — Moon to Mars Architecture",
        url: "https://www.nasa.gov/humans-in-space/humans-to-mars/",
        domain: "nasa.gov",
        snippet: "NASA is working toward sending astronauts to Mars in the 2030s, building on Artemis missions to the Moon.",
      },
    ],
  },
];

export function matchDemoPresetByInput(input: string): DemoPreset | undefined {
  const normalized = input.trim().toLowerCase();
  return DEMO_PRESETS.find((preset) => preset.input.trim().toLowerCase() === normalized);
}

export function findCuratedFactCheck(claimText: string): CuratedFactCheck | undefined {
  return CURATED_FACT_CHECKS.find((entry) =>
    entry.patterns.every((pattern) => pattern.test(claimText))
  );
}
