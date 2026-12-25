import { chrome } from './chrome';
import { checks } from './instruments/checks';
import { dial } from './instruments/dial';
import { gate } from './instruments/gate';
import { loupe } from './instruments/loupe';
import { midnight } from './instruments/midnight';
import { scoreboard } from './instruments/scoreboard';
import { swap } from './instruments/swap';
import { built, chose, onward, opening, pictures, problem, proof, way } from './scenes/case';
import { footer } from './scenes/closing';
import { run } from './setup';

void run([scoreboard, swap, dial, midnight, gate, loupe, checks, opening, problem, built, way, pictures, chose, proof, onward, footer, ...chrome]);
