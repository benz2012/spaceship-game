import './style.css';
import { Game } from './game/Game';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing #game canvas');

const game = new Game(canvas);
game.start();

// Dev server only: inspect state from the browser console via `__game`.
if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
