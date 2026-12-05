export interface ToolInfo {
  slug: string
  name: string
  shortName: string
  category: string
  icon: string
  description: string
  keywords: string[]
  intro: string
  example: string
  faqs: { question: string; answer: string }[]
  related: string[]
  isFeatured?: boolean
  metaTitle?: string | null
  metaDescription?: string | null
  canonicalUrl?: string | null
}

export const categories = [
  'All tools', 'JSON Tools', 'Developer Tools', 'Encoders & Decoders',
  'SQL & Database', 'Date & Time', 'Text Utilities', 'Security Utilities'
]

export const tools: ToolInfo[] = [
  {
    slug: 'json-formatter', name: 'JSON Formatter & Validator', shortName: 'JSON Formatter',
    category: 'JSON Tools', icon: '{ }',
    description: 'Format, validate, and minify JSON in seconds.',
    keywords: ['json', 'pretty print', 'beautify', 'minify', 'validate'],
    intro: 'Make JSON easier to read, check it for syntax errors, or minify it for compact storage. Your data stays in this browser.',
    example: '{\"name\":\"BestOne\",\"tools\":[\"JSON\",\"Base64\"],\"active\":true}',
    faqs: [
      { question: 'Does this JSON formatter send my data to a server?', answer: 'No. JSON parsing and formatting happen locally in your browser; your input is not uploaded.' },
      { question: 'What does “minify” do?', answer: 'Minify removes insignificant whitespace while preserving the original JSON values and structure.' }
    ],
    related: ['jwt-decoder', 'xml-formatter', 'text-diff-checker']
  },
  {
    slug: 'json-validator', name: 'JSON Validator & Converter', shortName: 'JSON Validator',
    category: 'JSON Tools', icon: '✓{}',
    description: 'Validate JSON with exact error locations, then beautify or convert it to CSV, XML, or YAML.',
    keywords: ['json validator', 'json lint', 'json checker', 'json to csv', 'json to xml', 'json to yaml'],
    intro: 'Check JSON as you type with precise line and column error reporting, duplicate-key warnings, and structure statistics. Valid JSON can be beautified, minified, key-sorted, or converted to CSV, XML, or YAML — all locally in your browser.',
    example: '{\n  "menu": {\n    "id": "file",\n    "popup": { "menuitem": [{ "value": "New" }, { "value": "Open" }] }\n  }\n}',
    faqs: [
      { question: 'How does the validator find the exact error?', answer: 'Input is checked by a strict RFC 8259 parser that reports the line and column of the first problem, such as a trailing comma, single quotes, or a missing closing bracket.' },
      { question: 'How are nested objects converted to CSV?', answer: 'Each array item becomes a row. Nested object properties are flattened into dot-separated column names (for example address.city), and nested arrays are written as JSON text in a single cell.' },
      { question: 'Is my JSON uploaded?', answer: 'No. Validation and conversion run entirely in your browser, including files you upload with the file picker.' }
    ],
    related: ['json-formatter', 'xml-formatter', 'regex-tester']
  },
  {
    slug: 'regex-tester', name: 'Regex Tester & Debugger', shortName: 'Regex Tester',
    category: 'Developer Tools', icon: '.*',
    description: 'Test JavaScript regular expressions live with match highlighting, groups, explanations, and unit tests.',
    keywords: ['regex', 'regular expression', 'regexp', 'pattern', 'match', 'replace', 'tester'],
    intro: 'Build and debug JavaScript regular expressions with live match highlighting, capture group details, a token-by-token explanation, substitution preview, and unit tests. Patterns run in a background worker with a timeout, so a runaway expression cannot freeze the page.',
    example: 'Pattern: (?<user>[\\w.+-]+)@(?<domain>[\\w-]+\\.[\\w.-]+)\nFlags:   gi\nText:    Contact sales@bestone.dev or support@example.co.uk',
    faqs: [
      { question: 'Which regex flavor does this tester use?', answer: 'It uses your browser’s JavaScript (ECMAScript) regex engine, so results match what RegExp does in JavaScript and Node.js. Syntax specific to PCRE, Python, or Java may behave differently.' },
      { question: 'What happens if my pattern is very slow?', answer: 'Evaluation runs in a Web Worker and is stopped after two seconds. This usually indicates catastrophic backtracking caused by nested quantifiers such as (a+)+.' },
      { question: 'Is my test data sent anywhere?', answer: 'No. Patterns, test strings, and unit tests are processed locally in your browser.' }
    ],
    related: ['json-validator', 'text-diff-checker', 'url-encoder-decoder']
  },
  {
    slug: 'jwt-decoder', name: 'JWT Decoder', shortName: 'JWT Decoder',
    category: 'Security Utilities', icon: 'JWT',
    description: 'Inspect a JWT header and payload without sending it anywhere.',
    keywords: ['jwt', 'token', 'claims', 'base64url', 'security'],
    intro: 'Decode the Base64URL-encoded header and payload of a JSON Web Token to inspect claims such as expiration and issuer.',
    example: 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxMjM0NSIsImV4cCI6NDEwMjQ0NDgwMH0.',
    faqs: [
      { question: 'Does decoding verify a JWT signature?', answer: 'No. Decoding only reveals the encoded header and payload. It does not validate the signature or prove the token is authentic.' },
      { question: 'Are my tokens uploaded?', answer: 'No. JWT decoding happens locally in your browser. Avoid sharing real bearer tokens with anyone.' }
    ],
    related: ['base64-encoder-decoder', 'json-formatter', 'password-generator']
  },
  {
    slug: 'base64-encoder-decoder', name: 'Base64 Encoder / Decoder', shortName: 'Base64',
    category: 'Encoders & Decoders', icon: '64',
    description: 'Encode plain text to Base64 or decode Base64 as UTF-8.',
    keywords: ['base64', 'encode', 'decode', 'utf-8', 'text'],
    intro: 'Convert text to and from Base64 using UTF-8-safe browser APIs. Base64 is an encoding format, not encryption.',
    example: 'Hello, world! こんにちは',
    faqs: [
      { question: 'Is Base64 encryption?', answer: 'No. Anyone can decode Base64. Do not use it to protect secrets or sensitive data.' },
      { question: 'Does it support Unicode?', answer: 'Yes. Text is encoded as UTF-8 before conversion, including emoji and non-Latin characters.' }
    ],
    related: ['url-encoder-decoder', 'jwt-decoder', 'json-formatter']
  },
  {
    slug: 'url-encoder-decoder', name: 'URL Encoder / Decoder', shortName: 'URL Encoder',
    category: 'Encoders & Decoders', icon: '%',
    description: 'Encode and decode complete URLs or individual components.',
    keywords: ['url', 'percent encoding', 'uri', 'query string', 'encode'],
    intro: 'Encode a URL while preserving URL structure, or encode one component such as a query parameter value. Decode percent-encoded text just as easily.',
    example: 'https://example.com/search?q=hello world&lang=en',
    faqs: [
      { question: 'What is the difference between URL and component encoding?', answer: 'URL encoding preserves URL syntax separators such as slashes and question marks. Component encoding encodes those characters too, for one path or query value.' },
      { question: 'Why does a space become %20 or +?', answer: 'Percent encoding uses %20 for spaces. Form-encoded query strings may use +; this tool uses standard URI encoding.' }
    ],
    related: ['base64-encoder-decoder', 'json-formatter', 'unix-timestamp-converter']
  },
  {
    slug: 'sql-formatter', name: 'SQL Formatter', shortName: 'SQL Formatter',
    category: 'SQL & Database', icon: 'SQL',
    description: 'Format or compact SQL for easier review.',
    keywords: ['sql', 'format', 'mysql', 'postgresql', 'database', 'query'],
    intro: 'Improve the readability of SQL statements with consistent indentation. Choose a MySQL or PostgreSQL dialect; queries are never executed.',
    example: 'select users.name, count(orders.id) from users left join orders on orders.user_id = users.id where users.active = 1 group by users.name order by users.name;',
    faqs: [
      { question: 'Does this tool run my SQL?', answer: 'Never. It only formats the SQL text in your browser and does not connect to a database.' },
      { question: 'Which SQL dialects are supported?', answer: 'The formatter supports MySQL and PostgreSQL syntax. Some vendor-specific extensions may not be formatted exactly as intended.' }
    ],
    related: ['json-formatter', 'xml-formatter', 'text-diff-checker']
  },
  {
    slug: 'xml-formatter', name: 'XML Formatter & Validator', shortName: 'XML Formatter',
    category: 'Developer Tools', icon: '</>',
    description: 'Format, validate, and minify XML safely in your browser.',
    keywords: ['xml', 'format', 'pretty print', 'validate', 'minify'],
    intro: 'Indent XML for readability, check well-formedness, or remove formatting whitespace. The browser parser does not fetch external resources.',
    example: '<catalog><item id=\"1\"><name>Developer Tools</name></item></catalog>',
    faqs: [
      { question: 'Can XML input access external files?', answer: 'No. XML is parsed using the browser DOMParser; this tool does not resolve external entities or retrieve remote resources.' },
      { question: 'What does XML validation check?', answer: 'It checks whether your input is well-formed XML. It does not validate against a remote DTD or schema.' }
    ],
    related: ['json-formatter', 'sql-formatter', 'text-diff-checker']
  },
  {
    slug: 'unix-timestamp-converter', name: 'Unix Timestamp Converter', shortName: 'Timestamp',
    category: 'Date & Time', icon: 'UTC',
    description: 'Convert Unix seconds or milliseconds to readable dates.',
    keywords: ['unix timestamp', 'epoch', 'date', 'utc', 'milliseconds'],
    intro: 'Convert epoch timestamps into UTC, your local time zone, and ISO 8601. Convert a date back to Unix seconds or milliseconds.',
    example: '1735689600',
    faqs: [
      { question: 'How can I tell seconds from milliseconds?', answer: 'Millisecond timestamps are typically 13 digits. This tool detects common values and lets you choose explicitly.' },
      { question: 'Which time zone is used?', answer: 'Results show UTC and your browser’s local time zone. The ISO 8601 value is always UTC.' }
    ],
    related: ['uuid-generator', 'json-formatter', 'url-encoder-decoder']
  },
  {
    slug: 'uuid-generator', name: 'UUID v4 Generator', shortName: 'UUID Generator',
    category: 'Developer Tools', icon: 'ID',
    description: 'Generate random UUID v4 identifiers, one or in bulk.',
    keywords: ['uuid', 'guid', 'v4', 'random identifier', 'generate'],
    intro: 'Create RFC 4122-compatible version 4 UUIDs with the browser cryptographic random-number generator.',
    example: 'One UUID, or generate up to 1000 unique values at once.',
    faqs: [
      { question: 'Are UUIDs generated securely?', answer: 'This tool uses the browser Web Crypto API. UUID generation is not available in insecure contexts that lack cryptographic browser support.' },
      { question: 'Can UUIDs be guaranteed unique?', answer: 'UUID v4 collisions are extraordinarily unlikely, but no random identifier can provide a mathematical guarantee of uniqueness.' }
    ],
    related: ['password-generator', 'unix-timestamp-converter', 'jwt-decoder']
  },
  {
    slug: 'password-generator', name: 'Secure Password Generator', shortName: 'Password Generator',
    category: 'Security Utilities', icon: '•••',
    description: 'Create strong random passwords with customizable character sets.',
    keywords: ['password', 'secure', 'random', 'generator', 'strength'],
    intro: 'Generate passwords locally using cryptographic browser randomness. Choose length and character groups, and optionally exclude ambiguous characters.',
    example: 'Set a length between 8 and 128 characters; select one or more character groups.',
    faqs: [
      { question: 'Are generated passwords stored or sent?', answer: 'No. Passwords are generated in your browser and are never transmitted or stored by this site.' },
      { question: 'How is randomness generated?', answer: 'The generator uses Web Crypto and rejection sampling to avoid modulo bias. It does not use Math.random().' }
    ],
    related: ['uuid-generator', 'jwt-decoder', 'base64-encoder-decoder']
  },
  {
    slug: 'text-diff-checker', name: 'Text Diff Checker', shortName: 'Text Diff',
    category: 'Text Utilities', icon: '±',
    description: 'Compare two pieces of text and highlight additions and deletions.',
    keywords: ['diff', 'compare text', 'line diff', 'text comparison'],
    intro: 'Compare text line by line or character by character. Added and removed text is highlighted, and large comparisons run in a Web Worker.',
    example: 'Paste the original text on the left and the revised version on the right.',
    faqs: [
      { question: 'Can I compare large files?', answer: 'Comparisons run in a Web Worker to keep the page responsive. Inputs are limited to 1 MB per side.' },
      { question: 'Is compared text uploaded?', answer: 'No. Both inputs are compared locally in your browser and are not sent to a server.' }
    ],
    related: ['json-formatter', 'xml-formatter', 'sql-formatter']
  }
]

export const findTool = (slug: string) => tools.find(tool => tool.slug === slug)
