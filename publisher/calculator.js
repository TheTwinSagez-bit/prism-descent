'use strict';
(() => {
  let count = 0, points = 0;
  function show(label) {
    const mult = Math.min(5, 1 + Math.max(0, count - 1) / 4);
    document.querySelector('#total').textContent = points + ' points · ×' + mult.toFixed(2) + label;
  }
  document.querySelector('#moves').addEventListener('click', e => {
    const move = e.target.closest('[data-points]');
    if (!move) return;
    if (!move.hasAttribute('data-shard')) count++;
    const gained = Math.round(Number(move.dataset.points) * Math.min(5, 1 + Math.max(0, count - 1) / 4));
    points += gained;
    show(' · +' + gained + ' ' + move.textContent);
  });
  document.querySelector('#wait').onclick = () => { count = 0; show(' · Combo ended'); };
  document.querySelector('#clear').onclick = () => { count = points = 0; show(''); };
})();
