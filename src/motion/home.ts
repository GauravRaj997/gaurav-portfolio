import { chrome } from './chrome';
import { clips } from './clips';
import { closing, footer } from './scenes/closing';
import { hero } from './scenes/hero';
import { layers } from './scenes/layers';
import { gateGard, igri, medRead, winterArc } from './scenes/work';
import { run } from './setup';
import { stage } from './stage';

// In the order of the page: what sits above has to be measured first.
void run([stage, hero, layers, igri, winterArc, gateGard, medRead, closing, footer, clips, ...chrome]);
