// Draws any figures at any moment, for checking them by eye. See scripts/figures3d.py.
import { Stage } from '../src/figures/3d/stage';
import { SCENES } from '../src/figures/scenes';

const stage = new Stage();
document.body.appendChild(stage.canvas);
Object.assign(window, {
  ids: Object.keys(SCENES),
  load: () => Promise.all([stage.load('male'), stage.load('female')]),
  shot(id: string, sex: 'male' | 'female', p: number, turn: number, width = 300) {
    stage.canvas.style.width = `${width}px`;
    stage.canvas.style.height = `${(width * 335) / 450}px`;
    stage.draw(id, SCENES[id]!, sex, p, 1, turn);
    return stage.canvas.toDataURL();
  },
});
