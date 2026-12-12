// Commands in a crontab often carry passwords or tokens. They are removed before
// a command is shown in a share link or sent to Gemini.

export const REDACTED = '<redacted>'

const RULES: [RegExp, string][] = [
  // user:password@ in URLs
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@/]+@/gi, `$1${REDACTED}@`],
  // Authorization headers and bearer tokens
  [/(\bBearer\s+)[^\s'"]+/gi, `$1${REDACTED}`],
  [/(\b(?:authorization|x-api-key|api-key)\s*:\s*)[^'"]+/gi, `$1${REDACTED}`],
  // NAME=value where the name says it is secret, and --password=value style flags
  [/(\b[A-Za-z_]*(?:PASS|PASSWORD|SECRET|TOKEN|KEY|CREDENTIALS?|AUTH)[A-Za-z_]*\s*=\s*)(['"]?)[^\s'"]+\2/gi, `$1$2${REDACTED}$2`],
  [/(--?(?:password|passwd|pass|token|secret|api-key|key)(?:=|\s+))(['"]?)[^\s'"]+\2/gi, `$1$2${REDACTED}$2`],
  // mysql -pSECRET
  [/(\s-p)(?!\s)[^\s'"]+/g, `$1${REDACTED}`],
  // Long random-looking strings: hex, base64, JWTs
  [/\b(?:[A-Fa-f0-9]{32,}|[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|(?=[A-Za-z0-9+/_-]*\d)(?=[A-Za-z0-9+/_-]*[A-Z])[A-Za-z0-9+/_-]{32,}={0,2})\b/g, REDACTED],
]

export function redactCommand(command: string): string {
  let out = command
  for (const [re, to] of RULES) out = out.replace(re, to)
  return out.slice(0, 400)
}
