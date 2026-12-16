/**
 * Semester syllabus used by the Smart Daily Plan.
 *
 *  - Discrete Mathematics: built from the five uploaded slide decks
 *    (chapters 1-5). Chapters 1-3 are marked covered.
 *  - Java: covered up to do-while loops; the syllabus ends at inheritance.
 *    The topic list is a standard intro-course outline: edit it freely.
 *  - Probability: not started; the syllabus ends at estimating the
 *    difference between two means (two samples). Standard outline: edit freely.
 */

export interface SyllabusTopic {
  id: string;
  title: string;
  /** What to actually do in the study block. */
  how: string;
  /** Slide range or reading pointer, when there is one. */
  ref?: string;
  /** Approximate difficulty: shapes the XP of the study task. */
  weight: 1 | 2 | 3;
  /** Already covered before the plan started. */
  defaultDone: boolean;
}

export interface SyllabusSubject {
  id: string;
  name: string;
  short: string;
  color: string;
  topics: SyllabusTopic[];
}

const t = (
  id: string,
  title: string,
  how: string,
  weight: 1 | 2 | 3,
  defaultDone: boolean,
  ref?: string,
): SyllabusTopic => ({ id, title, how, weight, defaultDone, ref });

const READ = 'Read the slides, then redo every example on paper without looking.';
const PROVE = 'Read the slides, then re-prove the main theorem yourself and do 3 exercises.';

export const SYLLABUS: SyllabusSubject[] = [
  {
    id: 'discrete',
    name: 'Discrete Mathematics',
    short: 'Discrete',
    color: '#ffc933',
    topics: [
      // Chapters 1-3: covered
      t('d1', 'Ch1 · Propositional logic', 'Covered', 2, true, 'chapter-1'),
      t('d2', 'Ch2 · Predicate logic', 'Covered', 2, true, 'chapter-2'),
      t('d3', 'Ch3 · Inference and reasoning', 'Covered', 2, true, 'chapter-3'),
      // Chapter 4: sets, relations, functions
      t('d4-1', 'Ch4 · Sets, naive set theory and paradoxes', READ + ' Focus on Russell’s and the barber paradox.', 2, false, 'chapter-4 · slides 2-13'),
      t('d4-2', 'Ch4 · ZF axioms I: extensionality, subset, empty set, pairing, union', READ, 3, false, 'chapter-4 · slides 14-25'),
      t('d4-3', 'Ch4 · ZF axioms II: power set, Cantor’s theorem, infinity', PROVE, 3, false, 'chapter-4 · slides 26-33'),
      t('d4-4', 'Ch4 · ZF axioms III: replacement, regularity, choice', READ, 3, false, 'chapter-4 · slides 34-50'),
      t('d4-5', 'Ch4 · Continuum hypothesis and independence (light read)', 'Skim for the big ideas and write a 5-line summary.', 1, false, 'chapter-4 · slides 51-60'),
      t('d4-6', 'Ch4 · Set relations and operations: union, intersection, De Morgan', PROVE, 2, false, 'chapter-4 · slides 61-75'),
      t('d4-7', 'Ch4 · Cartesian products', READ, 1, false, 'chapter-4 · slides 76-79'),
      t('d4-8', 'Ch4 · Relations: domain, range, inverse, composition', READ, 2, false, 'chapter-4 · slides 80-86'),
      t('d4-9', 'Ch4 · Properties of relations: reflexive, symmetric, transitive, antisymmetric', 'Make a table of every example relation and check each property by hand.', 3, false, 'chapter-4 · slides 87-94'),
      t('d4-10', 'Ch4 · Equivalence relations, partitions, quotient sets', PROVE, 3, false, 'chapter-4 · slides 95-101'),
      t('d4-11', 'Ch4 · Partial and total orders, posets', 'Draw a Hasse diagram for three different posets.', 3, false, 'chapter-4 · slides 102-111'),
      t('d4-12', 'Ch4 · Bounds, supremum and infimum', READ, 2, false, 'chapter-4 · slides 112-119'),
      t('d4-13', 'Ch4 · Functions: definition, composition, images', READ, 2, false, 'chapter-4 · slides 120-132'),
      t('d4-14', 'Ch4 · Injective, surjective and bijective functions', 'Prove one example of each type by hand.', 3, false, 'chapter-4 · slides 133-135'),
      t('d4-15', 'Ch4 · Review and problem set', 'Closed-book: list every definition from chapter 4, then check against the slides.', 2, false, 'chapter-4 · slides 136-143'),
      // Chapter 5: graphs
      t('d5-1', 'Ch5 · Graphs intro, Königsberg and multisets', READ, 1, false, 'chapter-5 · slides 2-6'),
      t('d5-2', 'Ch5 · Graph definitions: graphs, digraphs, loops, mixed graphs', READ, 1, false, 'chapter-5 · slides 7-12'),
      t('d5-3', 'Ch5 · Adjacency, degree and the handshaking theorem', PROVE, 2, false, 'chapter-5 · slides 13-21'),
      t('d5-4', 'Ch5 · Special graphs: complete, cycles, wheels, hypercubes', 'Draw K4, C5, W5 and Q3 and count their edges.', 2, false, 'chapter-5 · slides 22-25'),
      t('d5-5', 'Ch5 · Bipartite graphs and matchings', READ, 2, false, 'chapter-5 · slides 26-31'),
      t('d5-6', 'Ch5 · Subgraphs and graph operations', READ, 2, false, 'chapter-5 · slides 32-43'),
      t('d5-7', 'Ch5 · Graph representations: adjacency list and matrix, incidence matrix', 'Convert three graphs between all three representations.', 3, false, 'chapter-5 · slides 44-51'),
      t('d5-8', 'Ch5 · Isomorphism and graph invariants', 'Decide isomorphism for 3 pairs of graphs using invariants.', 3, false, 'chapter-5 · slides 52-56'),
      t('d5-9', 'Ch5 · Paths and connectedness', READ, 2, false, 'chapter-5 · slides 58-63'),
      t('d5-10', 'Ch5 · Connectivity: cuts, k-connected graphs', READ, 2, false, 'chapter-5 · slides 64-70'),
      t('d5-11', 'Ch5 · Directed graph connectivity', READ, 2, false, 'chapter-5 · slides 72-75'),
      t('d5-12', 'Ch5 · Counting paths with the adjacency matrix', 'Compute A², A³ for one graph and interpret the entries.', 3, false, 'chapter-5 · slides 76-78'),
      t('d5-13', 'Ch5 · Euler and Hamilton paths and circuits', 'Apply the Euler criteria to 4 graphs.', 3, false, 'chapter-5 · slides 79-82'),
      t('d5-14', 'Ch5 · Planar graphs and trees', READ, 2, false, 'chapter-5 · slides 83-87'),
      t('d5-15', 'Ch5 · Review and problem set', 'Closed-book: list every definition from chapter 5, then check against the slides.', 2, false, 'chapter-5 · slides 88-91'),
    ],
  },
  {
    id: 'java',
    name: 'Java Programming',
    short: 'Java',
    color: '#ff5a3c',
    topics: [
      t('j1', 'Variables, types, operators and input', 'Covered', 1, true),
      t('j2', 'Conditionals: if/else and switch', 'Covered', 1, true),
      t('j3', 'Loops: for, while and do-while', 'Covered', 1, true),
      t('j4', 'Nested loops, break and continue', 'Write 3 programs: a multiplication table, a star pyramid and a prime checker.', 2, false),
      t('j5', 'Methods: parameters, return values, overloading', 'Rewrite two earlier programs using methods. Write one overloaded method.', 2, false),
      t('j6', 'Arrays (1D)', 'Write: max/min, sum/average, reverse, linear search. Run each.', 2, false),
      t('j7', 'Array algorithms: sorting and binary search', 'Implement bubble sort and binary search from scratch.', 3, false),
      t('j8', 'Two-dimensional arrays', 'Write a matrix add, a matrix transpose and a row-sum program.', 3, false),
      t('j9', 'Strings and StringBuilder', 'Write: palindrome check, vowel counter, word reverser.', 2, false),
      t('j10', 'Classes and objects', 'Model a Student class with fields and a method. Create 3 objects.', 2, false),
      t('j11', 'Constructors, this and static members', 'Add two constructors and a static counter to your class.', 2, false),
      t('j12', 'Encapsulation: access modifiers, getters and setters', 'Make all fields private and add validation in the setters.', 2, false),
      t('j13', 'Arrays of objects and composition', 'Store 5 Student objects in an array and print the top scorer.', 3, false),
      t('j14', 'Inheritance: extends, super and overriding', 'Build Person → Student → Teacher. Override toString().', 3, false),
    ],
  },
  {
    id: 'probability',
    name: 'Probability',
    short: 'Probability',
    color: '#5ee08a',
    topics: [
      t('p1', 'Sample spaces, events and counting', 'Solve 6 counting problems: permutations and combinations.', 2, false),
      t('p2', 'Probability axioms and basic rules', 'Prove the complement and addition rules, then do 5 problems.', 2, false),
      t('p3', 'Conditional probability and independence', 'Do 6 problems, including a tree diagram.', 3, false),
      t('p4', 'Total probability and Bayes’ theorem', 'Solve the classic medical-test problem by hand.', 3, false),
      t('p5', 'Discrete random variables, expectation and variance', 'Compute E[X] and Var(X) for 3 distributions by hand.', 3, false),
      t('p6', 'Binomial and Poisson distributions', 'Solve 3 binomial and 3 Poisson problems.', 3, false),
      t('p7', 'Continuous random variables and densities', 'Integrate two pdfs and find a CDF.', 3, false),
      t('p8', 'The normal distribution and z-scores', 'Solve 6 problems with the z-table.', 2, false),
      t('p9', 'Sampling distributions and the central limit theorem', 'Explain the CLT in your own words, then solve 3 problems.', 3, false),
      t('p10', 'Point estimation', 'Compute and compare estimators for a small dataset.', 2, false),
      t('p11', 'Confidence intervals for a mean', 'Build 3 confidence intervals (known and unknown variance).', 3, false),
      t('p12', 'Hypothesis testing basics', 'Walk through one full test: hypotheses, statistic, p-value, decision.', 3, false),
      t('p13', 'One-sample t-test', 'Do 3 one-sample t-test problems end to end.', 3, false),
      t('p14', 'Two samples: estimating the difference between two means', 'Build a confidence interval and run a test for two independent samples.', 3, false),
    ],
  },
];

export function topicDoneDefault(id: string): boolean {
  for (const s of SYLLABUS) {
    const tp = s.topics.find((x) => x.id === id);
    if (tp) return tp.defaultDone;
  }
  return false;
}
