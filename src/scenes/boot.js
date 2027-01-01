import { makeArt } from '../art.js';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    makeArt(this);
    const l = document.getElementById('loading');   // 불러오는 중 화면 걷기 (index.html)
    if (l) { l.classList.add('done'); setTimeout(() => l.remove(), 300); }
    const q = new URLSearchParams(location.search);
    this.scene.start(q.has('debug') && q.has('play') ? 'Game' : 'Title');
  }
}
