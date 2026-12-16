const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app/app.js'), 'utf8');
const uiBoundary = source.indexOf('$("loadPassageBtn").addEventListener');
assert(uiBoundary > 0, 'Review the test adapter if UI initialization changes');
const elements = new Map();
const sandbox = {
  console, structuredClone,
  document: { getElementById(id) { if (!elements.has(id)) elements.set(id, {}); return elements.get(id); } },
};
vm.createContext(sandbox);
const api = vm.runInContext(source.slice(0, uiBoundary) + '\n;({ruleAnalyze,buildReport,renderScores,renderVisual,passageProfile})', sandbox);
const packet = fs.readFileSync(path.join(__dirname, 'fixtures/dagaosim_v6_4_15_packet.txt'), 'utf8').replace(/\r/g, '');
const sermonText = packet.split('## 정제된 설교 전문\n')[1]?.split('## 프로그램 인용 근거 색인')[0]?.trim();
const passageText = packet.split('## 오늘 본문 내용\n')[1]?.split('## 정제된 설교 전문')[0]?.trim();
assert(sermonText && passageText, 'Original source packet must contain both sermon and Bible text');
const data = { title: '다가오심', passageRef: '엡 1:3-7', passageText, sermonText, previousText: '', sermonType: '교리설교', audience: '청소년' };
const full = api.ruleAnalyze(data);
const analyze = text => api.ruleAnalyze({ ...data, sermonText: text });
const adoption = '예수님께서는 그 자신의 몸으로 죄인인 우리의 죄인 노예의 상태이 된 우리를 십자가에서 그 우리의 모든 값을 치르시고 우리를 하나님의 아들로 삼아 주셨습니다.';

test('양자 됨과 그리스도의 인격을 구별하고 대속 근거는 유지한다', () => {
  const result = analyze(adoption);
  assert(!result.scores.christocentric.allPositive.some(x => x.cluster.includes('그리스도의 인격')));
  assert(result.scores.christocentric.allPositive.some(x => x.cluster.includes('십자가·대속')));
  assert(result.coreConcepts.find(x => x.id === 'adoption').evidence.length);
  const incarnation = analyze('하나님의 아들인 예수 그리스도께서는 우리를 위해 인간의 육신을 입으셨습니다.');
  assert(incarnation.scores.christocentric.allPositive.some(x => x.cluster.includes('그리스도의 인격')));
});

test('그리스도의 대속을 인간의 무능으로 배정하지 않는다', () => {
  const result = analyze('그분께서 십자가에서 하나님께 버림받고, 죄인으로 의인이지만 죄인으로서 심판받아 십자가에서 하나님의 무한한 진노를 다 감당하셨습니다.');
  assert(!result.scores.gospel.allPositive.some(x => x.cluster.includes('죄와 무능')));
  assert(result.scores.gospel.allPositive.some(x => x.cluster.includes('십자가·대속')));
});

test('품위 문자열 오탐을 막고 실제 소망 표현을 유지한다', () => {
  const falseComfort = analyze('하나님 나라의 품위 있는 왕자 공주로 살아가는 여러분 되기를 바랍니다.');
  assert(!falseComfort.scores.pastoral.allPositive.some(x => x.cluster.includes('소망')));
  const comfort = analyze('우리는 하나님 아버지 품에 안겨 영원히 안식할 소망을 가지고 살아갑니다.');
  assert(comfort.scores.pastoral.allPositive.some(x => x.cluster.includes('소망')));
});

test('전체 근거와 대표 인용을 분리하고 동일 문장 반복으로 집계를 부풀리지 않는다', () => {
  assert(full.scores.christocentric.evidenceCount > full.scores.christocentric.displayEvidenceCount);
  const once = analyze(adoption);
  const repeated = analyze(Array(12).fill(adoption).join(' '));
  assert.equal(repeated.scores.christocentric.evidenceCount, 1);
  assert.equal(repeated.scores.christocentric.score, once.scores.christocentric.score);
});

test('실제 적용 흐름은 확인하고 단순히 인접한 문장을 연결로 확정하지 않는다', () => {
  const bridge = full.relationships.find(x => x.id === 'text_application');
  assert.equal(bridge.status, '충분');
  assert.equal(bridge.evidence.length, 2);
  assert(bridge.evidence.every(x => sermonText.includes(x.replace(/…$/, ''))));
  const disconnected = analyze('하나님께서는 우리를 하나님의 아들로 삼아 주셨습니다. 여러분들은 학교 급식 메뉴를 확인하십시오.');
  assert.notEqual(disconnected.relationships.find(x => x.id === 'text_application').status, '충분');
});

test('본문 범위에 맞는 초점을 사용하고 보조 교리의 미언급을 필수 보완으로 요구하지 않는다', () => {
  const only7 = api.passageProfile({ ...data, passageRef: '엡1:7', passageText: passageText.split('\n').find(x => x.startsWith('1:7')) });
  assert.deepEqual(Array.from(only7.concepts, x => x.id), ['in_christ', 'redemption']);
  const adam = full.relationships.find(x => x.id === 'adam_christ');
  assert.equal(adam.relevance, '보조');
  assert(!adam.description.includes('보완해야'));
});

test('미탐지 항목은 평가를 보류하고 미언급 삼위일체를 제외한다', () => {
  assert.equal(full.scores.exegesis.status, 'deferred');
  assert.equal(full.scores.exegesis.score, null);
  assert.equal(full.scores.trinitarian.status, 'not_applicable');
  const empty = analyze('오늘은 학교에서 있었던 여러 이야기를 함께 나누었습니다.');
  assert.equal(empty.total, null);
  assert.equal(empty.availableWeight, 0);
  api.renderScores(empty); api.renderVisual(empty);
});

test('주의 후보를 표시하고 별개의 유효한 절은 보존한다', () => {
  for (const term of ['의지 자체', '자발적', '죽음 이후', '비하']) assert(full.factWarnings.some(x => x.term.includes(term)), term);
  const scoped = analyze('예수님께서는 우리를 위해 십자가에서 죽으셨고, 그분은 죽음 가운데 3일 동안 억지로 머무르셔야 했습니다.');
  assert(scoped.factWarnings.some(x => x.term.includes('자발적')));
  assert(scoped.scores.christocentric.allPositive.some(x => x.sentence === '예수님께서는 우리를 위해 십자가에서 죽으셨고'));
  assert(!scoped.scores.christocentric.allPositive.some(x => x.sentence.includes('억지로')));
});

test('보고서는 평가 범위와 대표 인용 수를 구별하며 임의의 부족 판정을 반복하지 않는다', () => {
  const report = api.buildReport(data, full, {});
  assert(report.includes('평가용 독립 문장'));
  assert(report.includes('보고서 대표 인용'));
  assert(report.includes('총점 산출 범위'));
  assert(report.includes('분석 정확도를 뜻하지 않음'));
  assert(report.includes('문맥/해석 정확성: 평가 보류'));
  assert(!report.includes('설교 주제상 필요한 관계 설명의 부족입니다'));
});

test('이전의 예정·테마 소개 오탐과 판정 없는 무자료 입력을 구별한다', () => {
  const result = analyze('여러분들은 오늘 누군가를 만날 예정입니다. 죄와 구원에 대한 테마입니다.');
  assert(!Object.values(result.scores).flatMap(x => x.allPositive).some(x => /만날 예정|테마입니다/.test(x.sentence)));
});
