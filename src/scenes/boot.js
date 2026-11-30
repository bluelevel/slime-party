import { makeArt } from '../art.js';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    makeArt(this);
    const q = new URLSearchParams(location.search);
    this.scene.start(q.has('debug') && q.has('play') ? 'Game' : 'Title');
  }
}
