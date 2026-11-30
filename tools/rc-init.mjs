// Remote Config 매개변수를 Firebase에 만든다. 콘솔에 이미 있는 매개변수는 값을 건드리지 않고, 없는 것만 추가한다.
// GitHub Actions(.github/workflows/remote-config.yml)에서 서비스 계정으로 실행한다
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getRemoteConfig } from 'firebase-admin/remote-config';

const want = JSON.parse(readFileSync(new URL('./remote-config.json', import.meta.url), 'utf8'));
initializeApp({ credential: applicationDefault(), projectId: 'ai-game-studio-5d7d6' });
const rc = getRemoteConfig();
const t = await rc.getTemplate().catch(() => rc.createTemplateFromJSON(JSON.stringify({ parameters: {}, conditions: [], parameterGroups: {}, etag: '*' })));
const added = [];
for (const [k, p] of Object.entries(want)) {
  if (t.parameters[k]) continue;
  t.parameters[k] = { defaultValue: { value: p.value }, description: p.description, valueType: /^-?\d+(\.\d+)?$/.test(p.value) ? 'NUMBER' : 'STRING' };
  added.push(k);
}
if (!added.length) { console.log('모든 매개변수가 이미 있어요. 바꾼 것 없음'); process.exit(0); }
await rc.publishTemplate(await rc.validateTemplate(t));
console.log('추가한 매개변수:', added.join(', '));
