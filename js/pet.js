// 쭈일리언과 하늘이
import { $, el } from './dom.js';

const zone = $('#pet-zone'), pet = $('#pet'), bubble = $('#pet-bubble');
let timer, last = null, total = 9;

export function say(text, ms = 4800) {
  if (zone.hidden) return;
  clearTimeout(timer);
  bubble.textContent = text;
  bubble.hidden = false;
  pet.classList.remove('hop');
  void pet.offsetWidth;
  pet.classList.add('hop');
  timer = setTimeout(() => { bubble.hidden = true; pet.classList.remove('hop'); }, ms);
}

export function petProgress(n, max) {
  total = max;
  const before = last;
  last = n;
  if (before === null || n === before) return;
  if (n < before) { if (!n) say('쭈일리언: 다시 시작해 볼까?'); return; }
  if (n === total) return say('쭈니결산 완성! 올해도 고마워 ♡');
  if (n === total - 1) return say('쭈일리언: 하나만 더 채우면 완성이야!');
  say({ 1: '하늘이: 멍! 첫 번째 쭈니 발견!', 3: '쭈일리언: 좋은 순간들이 모이고 있어!', 5: '하늘이: 멍멍! 절반이나 모았다!' }[n] || `${n}개의 소중한 순간을 모았어!`);
}

export function initPet() {
  pet.addEventListener('click', () => {
    if (!bubble.hidden) { clearTimeout(timer); bubble.hidden = true; return; }
    say(last === total ? '쭈니결산 완성! 2026년 안녕!'
      : `${Math.random() < 0.5 ? '쭈일리언: 올해의 쭈니를 모아봐!' : '하늘이: 멍멍! 같이 모으자!'} (${last || 0}/${total})`);
  });
  $('#icons').append(el('button', { type: 'button', class: 'desktop-icon pet-launch', onclick: () => {
    zone.hidden = !zone.hidden;
    if (!zone.hidden) say('쭈일리언 & 하늘이: 쭈니결산 하러 가자!');
  } }, el('img', { src: 'assets/pet.png', alt: '' }), '쭈&하늘.exe'));
  setTimeout(() => say('안녕! 쭈일리언이랑 하늘이야. 올해의 쭈니를 모아보자!', 6500), 500);
}
