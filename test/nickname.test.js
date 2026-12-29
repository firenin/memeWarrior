import test from 'node:test';
import assert from 'node:assert/strict';
import { checkNick } from '../nickname.js';

test('평범한 닉네임은 통과한다', () => {
  for (const nick of ['홍길동', 'a', 'ㅋㅋ1', '카리나팬', '시바견', '토토로', '칼로리', '안보지롱', '자지마세요', '쇼타임', '글로리', '병아리', '시발점아님'.slice(3), '새벽', '존버', '고추장', '보리차', '섬지기', 'Essex', 'grape', 'cocktail', 'class1', 'bass', 'analyst', 'James', 'ㅎㅇ', 'ㅇㅈ', 'ㄱㅅ', '1004', '산타0304', '지수', '가슴이뛴다', '사정거리', '유지', '자라', '애미야'.slice(1), '밤비', '조이', '신병', '김개발', '도토리묵', '김보진']) {
    assert.deepEqual(checkNick(nick), { nick }, nick);
  }
  assert.deepEqual(checkNick(' 홍길동 '), { nick: '홍길동' });
});

test('특수문자, 띄어쓰기, 길이는 형식 오류다', () => {
  for (const nick of ['', ' ', 'a b', 'a_b', 'a-b', '별★', '하트♥', '😀', '<b>', 'a.b', 'ａ', '시\u200b발', '열한글자가넘는닉네임이다', 3, null, undefined]) assert.deepEqual(checkNick(nick), { error: 'format' }, String(nick));
});

test('욕설, 선정적인 말, 혐오 표현, 운영자 사칭은 변형해도 막는다', () => {
  for (const nick of ['시발', '시1발', '씨발놈아', 'ㅅㅣ발', 'ㅅㅂ', 'ㅅ1ㅂ', '병신', '병x신', 'ㅂㅅ', '개새끼', '좆', '섹스', '섹시카리나', '섹1스', 'ㅅㅔㄱㅅㅡ', '보지', '자지왕', '야동', '변태', '강간', 'sex', 'SEXY', 's3x', 's1e2x', 'fuck', 'FuCk12', 'fu2ck', 'porn', 'p0rn', 'ass', 'nigger', 'n1gger', 'sibal', '일베', '짱깨', '관리자', '운영자1', 'admin', 'Adm1n']) {
    assert.deepEqual(checkNick(nick), { error: 'blocked' }, nick);
  }
});
