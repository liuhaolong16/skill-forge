/**
 * L5 · 秘密与内部数据
 * 高置信模式才判红；占位符、环境变量、示例键名豁免。
 */
const PATTERNS = [
  ['腾讯云 SecretId', /\bAKID[0-9A-Za-z]{13,}\b/],
  ['sk- 密钥', /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{20,}\b/],
  ['私钥块', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['明文密码', /(?:password|passwd|pwd)\s*[:=]\s*["'][^"'<>{}$\s]{6,}["']/i],
  ['内网地址', /\b(?:10\.\d{1,3}|192\.168\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/],
]
const EXEMPT = /process\.env|import\.meta\.env|<[^>]{2,}>|\$\{[^}]*\}|\*\*\*|…|占位|示例|placeholder|your[_-]/i
const BAD_FILE = /(^|\/)(?:\.env[^/]*|credentials?[^/]*\.json|[^/]+\.(?:pem|key|p12|pfx))$/i

export const rule = {
  id: 'L5-secrets',
  title: '秘密与内部数据',
  run(ctx) {
    const out = []
    for (const [rel, f] of ctx.files) {
      if (BAD_FILE.test(rel)) { out.push({ file: rel, line: 1, evidence: '凭证类文件不得随包', fix: '删除并用环境变量注入' }); continue }
      if (!/\.(md|mjs|cjs|js|json|ya?ml|txt|py|sh|ps1|html)$/i.test(rel)) continue
      f.lines.forEach((line, i) => {
        if (EXEMPT.test(line)) return
        for (const [label, re] of PATTERNS) {
          if (re.test(line)) out.push({ file: rel, line: i + 1, evidence: `疑似${label}`, fix: '改成占位符 / 环境变量，并从 git 历史清理' })
        }
      })
    }
    return out
  },
}
