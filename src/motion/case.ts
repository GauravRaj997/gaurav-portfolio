import { chrome } from './chrome';
import { built, chose, hard, onward, opening, proof, why } from './scenes/case';
import { footer } from './scenes/closing';
import { run } from './setup';

void run([opening, why, built, hard, chose, proof, onward, footer, ...chrome]);
