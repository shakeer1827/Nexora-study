/**
 * Safe, deterministic BODMAS arithmetic parser and MCQ verifier.
 * Order of precedence:
 * 1. Brackets: (), [], {}
 * 2. Orders / Exponents: ^
 * 3. Division & Multiplication: /, * (left-to-right)
 * 4. Addition & Subtraction: +, - (left-to-right)
 */

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(expr: string): Token[] | null {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\[|\{/g, '(')
    .replace(/\]|\}/g, ')')
    .replace(/,/g, '');

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      // Handle unary minus at start or after '(' or operator
      const prev = tokens[tokens.length - 1];
      if (
        ch === '-' &&
        (!prev || prev.type === 'op' || prev.type === 'lparen') &&
        i + 1 < normalized.length &&
        /[\d.]/.test(normalized[i + 1])
      ) {
        let j = i + 1;
        while (j < normalized.length && /[\d.]/.test(normalized[j])) j += 1;
        const num = Number(normalized.slice(i, j));
        if (!Number.isFinite(num)) return null;
        tokens.push({ type: 'num', value: num });
        i = j;
        continue;
      }
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (/[\d.]/.test(ch)) {
      let j = i;
      while (j < normalized.length && /[\d.]/.test(normalized[j])) j += 1;
      const num = Number(normalized.slice(i, j));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', value: num });
      i = j;
      continue;
    }
    return null;
  }

  return tokens.length > 0 ? tokens : null;
}

export function evaluateBodmasExpression(expr: string): number | null {
  const tokens = tokenize(expr);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;

    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parsePower();
        if (right === null) return null;
        if (tok.value === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseFactor();
    if (base === null) return null;
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '^') {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseFactor(): number | null {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpr();
      const close = peek();
      if (inner === null || close?.type !== 'rparen') return null;
      consume();
      return inner;
    }
    return null;
  }

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return Math.round(result * 1e9) / 1e9;
}

export function extractArithmeticExpression(prompt: string): string | null {
  // Match pure numeric arithmetic expressions containing at least one operator (+, -, *, /, ×, ÷, ^)
  const withoutTrailingQ = prompt.replace(/[?=]+$/g, '').trim();
  const match = withoutTrailingQ.match(
    /(?:[-+]?[\d,(]+(?:\.\d+)?\s*[+\-*/×÷^]\s*)+[-+]?[\d,)]+(?:\.\d+)?/
  );
  if (!match) return null;

  const candidate = match[0].trim();
  // Ensure there are no alphabetic variables mixed in around the expression
  const idx = withoutTrailingQ.indexOf(candidate);
  const after = withoutTrailingQ.slice(idx + candidate.length).trim();
  if (/^[a-zA-Z]/.test(after)) return null;

  return candidate;
}

export interface QuizQuestionDraft {
  question_index: number;
  question_type: string;
  topic: string;
  difficulty: string;
  prompt: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export function verifyQuizQuestions<T extends QuizQuestionDraft>(questions: T[]): T[] {
  return questions.map((q) => {
    let correctAnswer = q.correct_answer.trim();
    let options = Array.from(new Set(q.options.map((o) => o.trim()).filter(Boolean)));
    let explanation = q.explanation.trim();

    // Verify pure arithmetic expressions strictly with BODMAS
    if (q.question_type === 'mcq' || q.question_type === 'fill_blank') {
      const expr = extractArithmeticExpression(q.prompt);
      if (expr) {
        const bodmasValue = evaluateBodmasExpression(expr);
        if (bodmasValue !== null) {
          const expectedStr = Number.isInteger(bodmasValue)
            ? String(bodmasValue)
            : String(Number(bodmasValue.toFixed(4)));

          if (Number(correctAnswer.replace(/,/g, '')) !== bodmasValue) {
            correctAnswer = expectedStr;
            explanation = `Using BODMAS (Brackets, Orders, Division & Multiplication left-to-right, Addition & Subtraction left-to-right), ${expr} = ${expectedStr}.`;
          }
        }
      }
    }

    // Guarantee true_false options
    if (q.question_type === 'true_false') {
      options = ['True', 'False'];
      const lower = correctAnswer.toLowerCase();
      correctAnswer = lower.startsWith('f') ? 'False' : 'True';
    }

    // Guarantee MCQ options always contain the exact correct_answer
    if (q.question_type === 'mcq' && correctAnswer) {
      const hasMatch = options.some((opt) => opt.toLowerCase() === correctAnswer.toLowerCase());
      if (!hasMatch) {
        if (options.length >= 4) {
          options = [correctAnswer, ...options.slice(0, 3)];
        } else {
          options = [correctAnswer, ...options];
        }
      }
      // If numeric MCQ still has fewer than 4 options, pad plausible nearby distractors
      const numVal = Number(correctAnswer);
      if (Number.isFinite(numVal) && options.length < 4) {
        for (const delta of [10, -10, 1, -1, 2, -2]) {
          if (options.length >= 4) break;
          const candidate = String(Number.isInteger(numVal) ? numVal + delta : Number((numVal + delta).toFixed(2)));
          if (!options.includes(candidate)) options.push(candidate);
        }
      }
    }

    return {
      ...q,
      options,
      correct_answer: correctAnswer,
      explanation,
    };
  });
}
